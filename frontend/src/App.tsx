import { startTransition, useCallback, useEffect, useState } from 'react'
import { DashboardView } from './components/dashboard'
import { ToastViewport, Button } from './components/primitives'
import {
  AuthView,
  ChatView,
  ComplianceView,
  DataView,
  FinancialView,
  OffsetsView,
  PasswordRecoveryView,
  ScenariosView,
} from './components/views'
import './App.css'
import { api } from './lib/api'
import { supabase } from './lib/supabase'
import {
  NAV_ITEMS,
  createDefaultComplianceInput,
  createDefaultFinancialCalc,
  createDefaultOffsetPurchase,
  createDefaultScenarioDraft,
} from './lib/constants'
import {
  applyExtractedData,
  buildScenarioPayload,
  financialPresetFromScenario,
  formatTons,
} from './lib/format'
import type {
  AgentRun,
  AgentStatus,
  AuthMode,
  ChatMessage,
  RefreshSummary,
  ComplianceReport,
  FinancialResult,
  OffsetMarket,
  OffsetPortfolioSummary,
  OffsetProject,
  OffsetPurchase,
  OffsetRecommendation,
  OffsetRegistry,
  ReportDownloadOptions,
  ReductionSuggestion,
  Scenario,
  ScenarioDraft,
  ScenarioReportFormat,
  TabId,
  Toast,
  UserOut,
} from './types'

function App() {
  const [activeTab, setActiveTab] = useState<TabId>(() => tabFromHash())

  useEffect(() => {
    function followNavigation() {
      setActiveTab(tabFromHash())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', followNavigation)
    return () => window.removeEventListener('hashchange', followNavigation)
  }, [])
  const [authMode, setAuthMode] = useState<AuthMode>('login')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  // Set by the PASSWORD_RECOVERY auth event (a reset link was opened). Supabase signs
  // the user in when they follow that link, so without this panel they would land in
  // the workspace with their password silently unchanged.
  const [recoveryMode, setRecoveryMode] = useState(false)
  const [recoveryPassword, setRecoveryPassword] = useState('')
  const [recoveryConfirm, setRecoveryConfirm] = useState('')
  const [currentUser, setCurrentUser] = useState<UserOut | null>(null)
  // The access token is owned by the Supabase session (see the auth-listener effect
  // below), not localStorage. It stays in state so the existing api.*(token) calls
  // and `if (!token)` guards keep working unchanged.
  const [token, setToken] = useState<string | null>(null)
  // True until the initial Supabase session check settles and — when a session
  // exists — the profile load finishes. Without it, returning users see the
  // sign-in screen flash before their session is restored.
  const [bootstrapping, setBootstrapping] = useState(true)
  const [scenarios, setScenarios] = useState<Scenario[]>([])
  const [selectedScenarioId, setSelectedScenarioId] = useState<string | null>(
    () => localStorage.getItem('cc_selected_scenario_id'),
  )
  const [scenarioDraft, setScenarioDraft] = useState<ScenarioDraft>(createDefaultScenarioDraft)
  const [editingScenario, setEditingScenario] = useState<Scenario | null>(null)
  const [scenarioLoading, setScenarioLoading] = useState(false)
  const [comparisonIds, setComparisonIds] = useState<string[]>([])
  const [suggestions, setSuggestions] = useState<ReductionSuggestion[]>([])
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [chatContext, setChatContext] = useState<Record<string, unknown>>({})
  const [sessionId, setSessionId] = useState<string>(() => crypto.randomUUID())
  const [financialCalc, setFinancialCalc] = useState(createDefaultFinancialCalc)
  const [financialResult, setFinancialResult] = useState<FinancialResult | null>(null)
  const [financialLoading, setFinancialLoading] = useState(false)
  const [offsetProjects, setOffsetProjects] = useState<Record<string, OffsetProject>>({})
  const [offsetRegistries, setOffsetRegistries] = useState<Record<string, OffsetRegistry>>({})
  const [offsetMarket, setOffsetMarket] = useState<OffsetMarket | null>(null)
  const [offsetPurchases, setOffsetPurchases] = useState<OffsetPurchase[]>([])
  const [offsetPortfolio, setOffsetPortfolio] = useState<OffsetPortfolioSummary | null>(null)
  const [offsetRecommendations, setOffsetRecommendations] = useState<OffsetRecommendation[]>([])
  const [offsetDraft, setOffsetDraft] = useState(createDefaultOffsetPurchase)
  const [offsetReductionPct, setOffsetReductionPct] = useState(0)
  const [offsetLoading, setOffsetLoading] = useState(false)
  const [complianceInput, setComplianceInput] = useState(createDefaultComplianceInput)
  const [complianceReport, setComplianceReport] = useState<ComplianceReport | null>(null)
  const [complianceLoading, setComplianceLoading] = useState(false)
  const [agentStatus, setAgentStatus] = useState<AgentStatus[]>([])
  const [agentHistory, setAgentHistory] = useState<AgentRun[]>([])
  const [agentsRunning, setAgentsRunning] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])

  const selectedScenario = scenarios.find((scenario) => scenario.scenario_id === selectedScenarioId) ?? scenarios[0] ?? null
  const currentNav = NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0]
  // Agent-run endpoints are gated by the ADMIN_EMAILS allowlist server-side; hide
  // the controls that would only return 403 for everyone else.
  const isAdmin = currentUser?.is_admin ?? false

  const pushToast = useCallback((
    message: string,
    tone: Toast['tone'] = 'success',
  ) => {
    const id = Date.now() + Math.floor(Math.random() * 1000)
    setToasts((current) => [...current, { id, message, tone }])
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id))
    }, 3200)
  }, [])

  const clearSession = () => {
    void supabase.auth.signOut()
    setToken(null)
    setCurrentUser(null)
    setScenarios([])
    setSelectedScenarioId(null)
    setComparisonIds([])
    setSuggestions([])
    setFinancialResult(null)
    setOffsetPurchases([])
    setOffsetPortfolio(null)
    setOffsetRecommendations([])
    setComplianceReport(null)
    localStorage.removeItem('cc_selected_scenario_id')
  }

  // Mirror the Supabase session into `token`: hydrate on mount, then follow sign-in,
  // sign-out, and silent token-refresh events. supabase-js persists/refreshes the
  // session itself, so there's no localStorage token handling here.
  useEffect(() => {
    let mounted = true
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return
        setToken(data.session?.access_token ?? null)
        // No stored session — nothing left to restore, so stop the splash here.
        // With a session, the profile effect below clears `bootstrapping`.
        if (!data.session) setBootstrapping(false)
      })
      .catch(() => {
        if (!mounted) return
        setToken(null)
        setBootstrapping(false)
      })
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      setToken(session?.access_token ?? null)
      if (!session) setBootstrapping(false)
      // Fired when the user lands from a reset email; the session is a recovery
      // session, so hold them on the "Set a new password" panel until they finish.
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true)
    })
    return () => {
      mounted = false
      sub.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (selectedScenario?.scenario_id) {
      localStorage.setItem('cc_selected_scenario_id', selectedScenario.scenario_id)
      return
    }
    localStorage.removeItem('cc_selected_scenario_id')
  }, [selectedScenario?.scenario_id])

  useEffect(() => {
    if (!scenarios.length) {
      setSelectedScenarioId(null)
      return
    }
    if (!selectedScenarioId || !scenarios.some((scenario) => scenario.scenario_id === selectedScenarioId)) {
      setSelectedScenarioId(scenarios[0].scenario_id)
    }
  }, [scenarios, selectedScenarioId])

  useEffect(() => {
    if (!selectedScenario) return
    const preset = financialPresetFromScenario(selectedScenario)
    setFinancialCalc((current) => ({
      ...current,
      baseline: preset.baseline ?? current.baseline,
      energy_kwh: preset.energy_kwh ?? current.energy_kwh,
      meal_switches: preset.meal_switches ?? current.meal_switches,
      linked_scenario_id: preset.linked_scenario_id ?? current.linked_scenario_id,
      linked_scenario_name: preset.linked_scenario_name ?? current.linked_scenario_name,
    }))
    setComplianceInput((current) => ({
      ...current,
      total_tco2e: selectedScenario.emissions.total_tco2e,
      attendees: selectedScenario.attendees,
      event_days: selectedScenario.event_days,
    }))
  }, [selectedScenario])

  useEffect(() => {
    if (!token) return
    let active = true

    ;(async () => {
      try {
        const [user, loadedScenarios] = await Promise.all([
          api.me(token),
          api.listScenarios(token),
        ])
        if (!active) return
        startTransition(() => {
          setCurrentUser(user)
          setScenarios(loadedScenarios)
        })
      } catch (error) {
        if (!active) return
        clearSession()
        pushToast(error instanceof Error ? error.message : 'Session expired', 'warning')
      } finally {
        if (active) setBootstrapping(false)
      }
    })()

    return () => {
      active = false
    }
  }, [pushToast, token])

  const loadOffsetWorkspace = useCallback(async () => {
    if (!token) return
    try {
      const [projects, registries, market, purchases, portfolio] = await Promise.all([
        api.listOffsetProjects(),
        api.listOffsetRegistries(),
        api.getOffsetMarket(),
        api.listOffsetPurchases(token),
        api.getOffsetPortfolio(token, selectedScenario?.scenario_id ?? null),
      ])
      setOffsetProjects(projects)
      setOffsetRegistries(registries)
      setOffsetMarket(market)
      setOffsetPurchases(purchases)
      setOffsetPortfolio(portfolio)
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Failed to load offsets', 'warning')
    }
  }, [pushToast, selectedScenario?.scenario_id, token])

  const loadAgentPanels = useCallback(async () => {
    if (!token) return
    try {
      const [status, history] = await Promise.all([
        api.getAgentStatus(token),
        api.getAgentHistory(token),
      ])
      setAgentStatus(status)
      setAgentHistory(history)
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Failed to load agent data', 'warning')
    }
  }, [pushToast, token])

  useEffect(() => {
    if (!token) return
    if (activeTab === 'offsets') {
      void loadOffsetWorkspace()
    }
    if (activeTab === 'data') {
      void loadAgentPanels()
    }
  }, [activeTab, loadAgentPanels, loadOffsetWorkspace, token, selectedScenario?.scenario_id])

  async function handleAuthSubmit() {
    setAuthLoading(true)
    setAuthError('')
    try {
      if (authMode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: authEmail,
          password: authPassword,
        })
        if (error) throw error
        pushToast('Signed in successfully', 'success')
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: authEmail,
          password: authPassword,
        })
        if (error) throw error
        if (!data.session) {
          // Email confirmation is enabled on the project — no session yet.
          pushToast('Check your email to confirm your account, then sign in.', 'neutral')
          setAuthMode('login')
        } else {
          pushToast('Account created', 'success')
        }
      }
      // On success the onAuthStateChange listener sets the token, which triggers the
      // bootstrap effect to load the profile (api.me) and scenarios.
      setAuthEmail('')
      setAuthPassword('')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Authentication failed'
      setAuthError(message)
    } finally {
      setAuthLoading(false)
    }
  }

  async function handleForgotPassword() {
    const email = authEmail.trim()
    if (!email) {
      setAuthError('Enter your email address first, then choose "Forgot password?".')
      return
    }
    setAuthLoading(true)
    setAuthError('')
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin,
      })
      if (error) throw error
      pushToast('Password reset link sent — check your email.', 'neutral')
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Could not send the reset email')
    } finally {
      setAuthLoading(false)
    }
  }

  async function handleSetNewPassword() {
    if (recoveryPassword !== recoveryConfirm) {
      setAuthError('The two passwords do not match.')
      return
    }
    setAuthLoading(true)
    setAuthError('')
    try {
      const { error } = await supabase.auth.updateUser({ password: recoveryPassword })
      if (error) throw error
      setRecoveryPassword('')
      setRecoveryConfirm('')
      setRecoveryMode(false)
      pushToast('Password updated', 'success')
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Could not update the password')
    } finally {
      setAuthLoading(false)
    }
  }

  function handleOpenTab(tab: TabId) {
    window.location.hash = tab
    startTransition(() => setActiveTab(tab))
  }

  function handleLogout() {
    clearSession()
    pushToast('Signed out', 'neutral')
  }

  async function handleScenarioSubmit() {
    if (!token) return
    setScenarioLoading(true)
    try {
      const payload = buildScenarioPayload(scenarioDraft, scenarios.length)
      const nextScenario = editingScenario
        ? await api.updateScenario(editingScenario.scenario_id, payload, token)
        : await api.createScenario(payload, token)

      setScenarios((current) => {
        const next = editingScenario
          ? current.map((scenario) =>
              scenario.scenario_id === editingScenario.scenario_id ? nextScenario : scenario,
            )
          : [nextScenario, ...current]
        return next
      })
      setEditingScenario(null)
      setScenarioDraft(createDefaultScenarioDraft())
      setSelectedScenarioId(nextScenario.scenario_id)
      pushToast(
        `${editingScenario ? 'Updated' : 'Created'} ${nextScenario.name} · ${nextScenario.emissions.total_tco2e.toFixed(2)} tCO2e`,
      )
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Scenario calculation failed', 'danger')
    } finally {
      setScenarioLoading(false)
    }
  }

  function handleEditScenario(scenario: Scenario) {
    const payload = scenario.input_payload
    setEditingScenario(scenario)
    setScenarioDraft({
      name: scenario.name,
      event_type: scenario.event_type,
      attendees: scenario.attendees,
      event_days: scenario.event_days,
      location: payload?.location ?? scenario.location,
      venue_grid: payload?.venue_energy?.grid_region ?? 'singapore',
      catering_type: payload?.catering?.catering_type ?? 'mixed_buffet',
      include_alcohol: payload?.catering?.include_alcohol ?? false,
      accommodation_type: payload?.accommodation?.accommodation_type ?? 'standard_hotel',
      renewable_pct: payload?.venue_energy?.renewable_pct ?? 0,
      venue_control: payload?.venue_energy?.control ?? 'contracted',
      renewable_instrument: payload?.venue_energy?.renewable_instrument ?? 'none',
      travel_segments: payload?.travel_segments ?? [],
      stage_m2: payload?.equipment?.stage_m2 ?? 0,
      lighting_days: payload?.equipment?.lighting_days ?? 0,
      sound_system_days: payload?.equipment?.sound_system_days ?? 0,
      led_screen_m2: payload?.equipment?.led_screen_m2 ?? 0,
      generator_hours: payload?.equipment?.generator_hours ?? 0,
      tshirts: payload?.swag?.tshirts ?? 0,
      tshirt_type: payload?.swag?.tshirt_type ?? 'cotton',
      tote_bags: payload?.swag?.tote_bags ?? 0,
      lanyards: payload?.swag?.lanyards ?? 0,
      badges: payload?.swag?.badges ?? 0,
      virtual_attendees: payload?.digital?.virtual_attendees ?? 0,
      streaming_hours_per_day: payload?.digital?.streaming_hours_per_day ?? 6,
      event_app_users: payload?.digital?.event_app_users ?? 0,
      emails_sent: payload?.digital?.emails_sent ?? 0,
      exclusions: payload?.exclusions ?? '',
    })
    handleOpenTab('scenarios')
  }

  function handleCancelEdit() {
    setEditingScenario(null)
    setScenarioDraft(createDefaultScenarioDraft())
  }

  function handleToggleCompare(id: string) {
    if (!comparisonIds.includes(id) && comparisonIds.length >= 4) {
      pushToast('Comparison is limited to 4 scenarios', 'warning')
      return
    }
    setComparisonIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
  }

  async function handleCloneScenario(scenario: Scenario) {
    if (!token) return
    const nextName = window.prompt('Name for cloned scenario', `Copy of ${scenario.name}`)
    if (!nextName) return
    try {
      const cloned = await api.cloneScenario(scenario.scenario_id, nextName, token)
      setScenarios((current) => [cloned, ...current])
      setSelectedScenarioId(cloned.scenario_id)
      pushToast(`Cloned ${nextName}`, 'success')
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Clone failed', 'danger')
    }
  }

  async function handleDeleteScenario(id: string) {
    if (!token) return
    if (!window.confirm('Delete this scenario?')) return
    try {
      await api.deleteScenario(id, token)
      setScenarios((current) => current.filter((scenario) => scenario.scenario_id !== id))
      setComparisonIds((current) => current.filter((comparisonId) => comparisonId !== id))
      setSuggestions([])
      pushToast('Scenario deleted', 'neutral')
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Delete failed', 'danger')
    }
  }

  async function handleDownloadScenarioReport(
    scenario: Scenario,
    format: ScenarioReportFormat,
    options?: ReportDownloadOptions,
  ) {
    if (!token) return
    try {
      await api.downloadScenarioReport(scenario.scenario_id, format, token, options)
      pushToast(`${format.toUpperCase()} report downloaded`, 'success')
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Export failed', 'danger')
    }
  }

  async function handleLoadSuggestions(scenario: Scenario) {
    if (!token) return
    try {
      const loaded = await api.getScenarioSuggestions(scenario.scenario_id, token)
      setSuggestions(loaded)
      setSelectedScenarioId(scenario.scenario_id)
      pushToast('Reduction suggestions loaded', 'success')
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Suggestions failed', 'danger')
    }
  }

  async function handleSendChat(messageOverride?: string) {
    if (!token) return
    const content = (messageOverride ?? chatInput).trim()
    if (!content) return
    const nextMessage: ChatMessage = { role: 'user', content }
    const nextMessages = [...chatMessages, nextMessage]
    setChatMessages(nextMessages)
    setChatInput('')
    setChatLoading(true)
    try {
      const response = await api.sendChat(
        nextMessages,
        { ...chatContext, session_id: sessionId },
        token,
        selectedScenario?.scenario_id,
      )
      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: response.reply,
        citations: response.citations ?? [],
        extracted_data: response.extracted_data ?? undefined,
        financial_analysis: response.financial_analysis ?? undefined,
      }
      setChatMessages((current) => [...current, assistantMessage])
      if (response.session_id && response.session_id !== sessionId) {
        setSessionId(response.session_id)
      }
      setChatContext((current) => ({
        ...current,
        event_name: response.extracted_data?.event_name ?? current.event_name,
        attendees: response.extracted_data?.attendees ?? current.attendees,
        location: response.extracted_data?.location ?? current.location,
      }))
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Chat failed', 'danger')
    } finally {
      setChatLoading(false)
    }
  }

  function handleApplyExtracted(data: Record<string, unknown>) {
    setScenarioDraft((current) => applyExtractedData(current, data))
    handleOpenTab('scenarios')
    pushToast('Extracted data applied to scenario builder', 'success')
  }

  async function handleCalculateSavings() {
    if (!token) return
    setFinancialLoading(true)
    try {
      const reduced = financialCalc.baseline * (1 - financialCalc.reduction_pct / 100)
      const result = await api.calculateSavings(
        {
          scenario_id: financialCalc.linked_scenario_id,
          baseline_tco2e: financialCalc.baseline,
          reduced_tco2e: reduced,
          region: financialCalc.region,
          energy_kwh_saved: financialCalc.energy_kwh,
          meal_switches: financialCalc.meal_switches,
          attendees: financialCalc.attendees,
          actions_taken: financialCalc.actions,
          covered_by_carbon_pricing: financialCalc.covered_by_carbon_pricing,
          internal_carbon_price_usd: financialCalc.internal_carbon_price_usd,
        },
        token,
      )
      setFinancialResult(result)
      pushToast(`Modeled ${result.co2e_reduction_pct.toFixed(1)}% reduction`, 'success')
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Savings calculation failed', 'danger')
    } finally {
      setFinancialLoading(false)
    }
  }

  async function handleCreateOffset() {
    if (!token) return
    setOffsetLoading(true)
    try {
      const { methodology, retirement_serial, retirement_date, country, ...rest } = offsetDraft
      await api.createOffsetPurchase(
        {
          scenario_id: selectedScenario?.scenario_id ?? null,
          ...rest,
          // Blank integrity fields are absent evidence, not empty values — the API
          // types them as optional string/date, so send null rather than ''.
          methodology: methodology.trim() || null,
          retirement_serial: retirement_serial.trim() || null,
          retirement_date: retirement_date || null,
          country: country.trim() || null,
        },
        token,
      )
      setOffsetDraft(createDefaultOffsetPurchase())
      await loadOffsetWorkspace()
      pushToast('Offset purchase recorded', 'success')
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Offset purchase failed', 'danger')
    } finally {
      setOffsetLoading(false)
    }
  }

  async function handleRetireOffset(id: number) {
    if (!token) return
    try {
      await api.retireOffset(id, token)
      await loadOffsetWorkspace()
      pushToast('Credit retired', 'success')
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Retirement failed', 'danger')
    }
  }

  async function handleCancelOffset(id: number) {
    if (!token) return
    if (!window.confirm('Cancel this offset purchase?')) return
    try {
      await api.cancelOffset(id, token)
      await loadOffsetWorkspace()
      pushToast('Purchase cancelled', 'neutral')
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Cancellation failed', 'danger')
    }
  }

  async function handleLoadOffsetRecommendations() {
    if (!token || !selectedScenario) return
    try {
      const recommendations = await api.getOffsetRecommendations(
        selectedScenario.scenario_id,
        token,
        offsetReductionPct,
      )
      setOffsetRecommendations(recommendations)
      pushToast('Offset recommendations generated', 'success')
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Recommendation load failed', 'danger')
    }
  }

  async function handleCheckCompliance() {
    if (!token) return
    setComplianceLoading(true)
    try {
      const profile = complianceInput.profile
      const report = await api.checkCompliance(
        {
          total_tco2e: complianceInput.total_tco2e,
          has_scope3: complianceInput.has_scope3,
          has_ghg_report: complianceInput.has_ghg_report,
          region: complianceInput.region,
          event_days: complianceInput.event_days,
          attendees: complianceInput.attendees,
          // Unselected bands are sent as null, so the backend reports the
          // frameworks that need them as informational instead of guessing.
          reporting_profile: {
            employee_band: profile.employee_band || null,
            annual_turnover_band: profile.annual_turnover_band || null,
            listing_status: profile.listing_status || null,
            reporting_fy: profile.reporting_fy,
            does_business_in_california: profile.does_business_in_california,
          },
        },
        token,
      )
      setComplianceReport(report)
      const mandatory = report.mandatory_frameworks.length
      pushToast(
        report.profile_complete
          ? `${mandatory} mandatory framework${mandatory === 1 ? '' : 's'} for this profile`
          : 'Profile incomplete — frameworks shown for information only',
        report.profile_complete ? 'success' : 'neutral',
      )
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Compliance check failed', 'danger')
    } finally {
      setComplianceLoading(false)
    }
  }

  async function handleDownload(path: string, filename: string, auth = false) {
    try {
      await api.download(path, filename, auth ? token : null)
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Download failed', 'danger')
    }
  }

  function showRefreshOutcome(summary: RefreshSummary) {
    const outcomes = Object.values(summary.agent_results)
    const cached = outcomes.filter((item) => item.status === 'cached').length
    const failed = outcomes.filter((item) => !['success', 'cached'].includes(item.status)).length
    pushToast(
      `${summary.merge_summary.total} factors updated, ${cached} tasks cached${failed ? `, ${failed} tasks unavailable — previous factors retained` : ''}.`,
      summary.status === 'completed' ? 'success' : 'warning',
    )
  }

  async function handleRefreshAgents() {
    if (!token) return
    setAgentsRunning(true)
    try {
      // The factor sync is admin-only (ADMIN_EMAILS allowlist); the recalculation
      // that follows is not, so non-admins skip straight to it rather than being
      // locked out of "Recalculate all" entirely.
      if (isAdmin) {
        try {
          const summary = await api.runAgentsSync(token)
          showRefreshOutcome(summary)
        } catch {
          pushToast('Factor refresh agent unavailable, recalculating with current factors.', 'warning')
        }
      }
      const recalc = await api.recalculateScenarios(token)
      setScenarios(recalc.scenarios)
      pushToast(
        `${recalc.updated_count} scenario${recalc.updated_count === 1 ? '' : 's'} recalculated`,
        recalc.failed_count ? 'warning' : 'success',
      )
      await loadAgentPanels()
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Refresh failed', 'danger')
    } finally {
      setAgentsRunning(false)
    }
  }

  async function handleForceRefreshAgents() {
    if (!token || !isAdmin) return
    setAgentsRunning(true)
    try {
      const summary = await api.runAgentsForce(token)
      showRefreshOutcome(summary)
      await loadAgentPanels()
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Force refresh failed', 'danger')
    } finally {
      setAgentsRunning(false)
    }
  }

  let workspace = null

  switch (activeTab) {
    case 'dashboard':
      workspace = (
        <DashboardView
          scenarios={scenarios}
          selectedScenario={selectedScenario}
          suggestions={suggestions}
          financialCalc={financialCalc}
          financialResult={financialResult}
          complianceReport={complianceReport}
          onSelectScenario={(scenario) => setSelectedScenarioId(scenario.scenario_id)}
          onOpenTab={handleOpenTab}
          onLoadSuggestions={handleLoadSuggestions}
        />
      )
      break
    case 'chat':
      workspace = (
        <ChatView
          messages={chatMessages}
          chatInput={chatInput}
          chatLoading={chatLoading}
          selectedScenario={selectedScenario}
          onChatInputChange={setChatInput}
          onSend={() => void handleSendChat()}
          onApplyExtracted={handleApplyExtracted}
          onUseSuggestion={(prompt) => {
            void handleSendChat(prompt)
          }}
        />
      )
      break
    case 'scenarios':
      workspace = (
        <ScenariosView
          draft={scenarioDraft}
          setDraft={setScenarioDraft}
          scenarioLoading={scenarioLoading}
          editingScenario={editingScenario}
          scenarios={scenarios}
          selectedScenario={selectedScenario}
          suggestions={suggestions}
          comparisonIds={comparisonIds}
          onSubmit={handleScenarioSubmit}
          onCancelEdit={handleCancelEdit}
          onEdit={handleEditScenario}
          onClone={handleCloneScenario}
          onDelete={handleDeleteScenario}
          onDownloadReport={handleDownloadScenarioReport}
          onSelectScenario={(scenario) => setSelectedScenarioId(scenario.scenario_id)}
          onLoadSuggestions={handleLoadSuggestions}
          onToggleCompare={handleToggleCompare}
        />
      )
      break
    case 'financial':
      workspace = (
        <FinancialView
          calc={financialCalc}
          setCalc={setFinancialCalc}
          result={financialResult}
          loading={financialLoading}
          scenarios={scenarios}
          selectedScenario={selectedScenario}
          onCalculate={handleCalculateSavings}
        />
      )
      break
    case 'offsets':
      workspace = (
        <OffsetsView
          selectedScenario={selectedScenario}
          projects={offsetProjects}
          registries={offsetRegistries}
          market={offsetMarket}
          purchases={offsetPurchases}
          portfolio={offsetPortfolio}
          recommendations={offsetRecommendations}
          draft={offsetDraft}
          setDraft={setOffsetDraft}
          reductionPct={offsetReductionPct}
          setReductionPct={setOffsetReductionPct}
          loading={offsetLoading}
          onCreate={handleCreateOffset}
          onRetire={handleRetireOffset}
          onCancel={handleCancelOffset}
          onLoadRecommendations={handleLoadOffsetRecommendations}
        />
      )
      break
    case 'compliance':
      workspace = (
        <ComplianceView
          input={complianceInput}
          setInput={setComplianceInput}
          report={complianceReport}
          loading={complianceLoading}
          scenarios={scenarios}
          selectedScenario={selectedScenario}
          onSelectScenario={(scenario) => setSelectedScenarioId(scenario.scenario_id)}
          onCheck={handleCheckCompliance}
          onDownloadReport={(format) => {
            if (!selectedScenario) return
            void handleDownloadScenarioReport(selectedScenario, format, complianceInput)
          }}
        />
      )
      break
    case 'data':
      workspace = (
        <DataView
          selectedScenario={selectedScenario}
          agentStatus={agentStatus}
          agentHistory={agentHistory}
          agentsRunning={agentsRunning}
          isAdmin={isAdmin}
          onDownload={handleDownload}
          onDownloadReport={(format) => {
            if (!selectedScenario) return
            void handleDownloadScenarioReport(selectedScenario, format)
          }}
          onRefreshStatus={loadAgentPanels}
          onForceRefresh={handleForceRefreshAgents}
        />
      )
      break
  }

  if (bootstrapping) {
    return (
      <div className="boot-splash" role="status" aria-live="polite">
        <img className="app-logo" src="/favicon.svg" alt="" />
        <span>Restoring your workspace…</span>
      </div>
    )
  }

  // Gated on `token` too: without a live recovery session `updateUser` cannot
  // succeed, so fall through to the sign-in screen rather than show a dead form.
  if (recoveryMode && token) {
    return (
      <>
        <PasswordRecoveryView
          password={recoveryPassword}
          confirmPassword={recoveryConfirm}
          error={authError}
          busy={authLoading}
          onPasswordChange={setRecoveryPassword}
          onConfirmPasswordChange={setRecoveryConfirm}
          onSubmit={handleSetNewPassword}
        />
        <ToastViewport toasts={toasts} />
      </>
    )
  }

  if (!currentUser || !token) {
    return (
      <>
        <AuthView
          mode={authMode}
          email={authEmail}
          password={authPassword}
          error={authError}
          busy={authLoading}
          onModeChange={setAuthMode}
          onEmailChange={setAuthEmail}
          onPasswordChange={setAuthPassword}
          onSubmit={handleAuthSubmit}
          onForgotPassword={handleForgotPassword}
        />
        <ToastViewport toasts={toasts} />
      </>
    )
  }

  return (
    <>
      <div className="app-shell">
        <header className="workspace-topbar">
          <div className="topbar-brand">
            <img className="app-logo" src="/favicon.svg" alt="" />
            <div>
              <strong>CutCarbon</strong>
              <span>Carbon operations suite</span>
            </div>
          </div>

          <select className="mobile-navigation" aria-label="Open workspace section"
            value={activeTab} onChange={(event) => handleOpenTab(event.target.value as TabId)}>
            {NAV_ITEMS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
          <nav className="workspace-tabs" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                aria-current={item.id === activeTab ? 'page' : undefined}
                className={item.id === activeTab ? 'workspace-tab is-active' : 'workspace-tab'}
                onClick={() => handleOpenTab(item.id)}
                type="button"
              >
                <span className="workspace-tab-mark" style={{ background: item.accent }} />
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="topbar-actions">
            <Button tone="soft" busy={agentsRunning} onClick={handleRefreshAgents}>
              {isAdmin ? 'Refresh factors' : 'Recalculate'}
            </Button>
            <Button tone="primary" onClick={() => handleOpenTab('chat')}>
              Ask co-pilot
            </Button>
            <div className="account-menu">
              <span>{currentUser.email}</span>
              <Button tone="ghost" onClick={handleLogout}>
                Sign out
              </Button>
            </div>
          </div>
        </header>

        <main className="workspace-main">
          <section className="workspace-command">
            <div>
              <span className="eyebrow">Workspace</span>
              <h1>{currentNav.label}</h1>
              <p>{currentNav.description}</p>
            </div>
            <div className="workspace-context">
              <span>Active scenario</span>
              <strong>{selectedScenario ? selectedScenario.name : 'No scenario selected'}</strong>
              {selectedScenario ? <small>{formatTons(selectedScenario.emissions.total_tco2e, 3)}</small> :
                activeTab !== 'scenarios' && <Button tone="soft" onClick={() => handleOpenTab('scenarios')}>Create a scenario</Button>}
            </div>
          </section>

          {workspace}
        </main>
      </div>
      <ToastViewport toasts={toasts} />
    </>
  )
}

export default App

function tabFromHash(): TabId {
  return NAV_ITEMS.find(item => item.id === window.location.hash.slice(1))?.id ?? 'dashboard'
}
