import { type Dispatch, type FormEvent, type SetStateAction, type ReactNode, useDeferredValue, useState } from 'react'
import './auth.css'
import {
  ACCOMMODATION_OPTIONS,
  APPLIES_LABELS,
  AVAILABLE_ACTIONS,
  BOUNDARY_CONTROL_OPTIONS,
  CATERING_OPTIONS,
  DATA_QUALITY_CATEGORIES,
  EMISSION_CATEGORIES,
  EMPLOYEE_BANDS,
  EVENT_TYPES,
  FINANCIAL_REGIONS,
  FRAMEWORK_STATUS_LABELS,
  GRID_OPTIONS,
  INTERNAL_CARBON_PRICE_PRESETS,
  LISTING_STATUSES,
  RENEWABLE_INSTRUMENT_OPTIONS,
  START_SUGGESTIONS,
  TRAVEL_CLASS_OPTIONS,
  TRAVEL_MODE_OPTIONS,
  TSHIRT_OPTIONS,
  TURNOVER_BANDS,
} from '../lib/constants'
import {
  cn,
  formatCurrency,
  formatDateTime,
  formatKgPerAttendee,
  formatTons,
  labelize,
} from '../lib/format'
import { DATA_QUALITY_LABELS } from '../types'
import type {
  AgentRun,
  AgentStatus,
  AuthMode,
  CategoryDataQuality,
  ChatMessage,
  ComplianceInput,
  ComplianceReport,
  ReportingProfile,
  FinancialCalcState,
  FinancialResult,
  NewOffsetPurchase,
  OffsetMarket,
  OffsetPortfolioSummary,
  OffsetProject,
  OffsetPurchase,
  OffsetRecommendation,
  OffsetRegistry,
  ReductionSuggestion,
  Scenario,
  ScenarioDraft,
  ScenarioReportFormat,
} from '../types'
import { Badge, Button, EmptyState, Glyph, Panel } from './primitives'

interface AuthViewProps {
  mode: AuthMode
  email: string
  password: string
  error: string
  busy: boolean
  onModeChange: (mode: AuthMode) => void
  onEmailChange: (value: string) => void
  onPasswordChange: (value: string) => void
  onSubmit: () => void
  onForgotPassword: () => void
}

function CitedMessage({ message }: { message: ChatMessage }) {
  const nodes: ReactNode[] = []
  let cursor = 0
  for (const citation of [...(message.citations ?? [])].sort((a, b) => a.start_index - b.start_index)) {
    const { start_index: start, end_index: end } = citation
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < cursor || end <= start || end > message.content.length) continue
    let safe = false
    try {
      const url = new URL(citation.url)
      safe = ['https:', 'http:'].includes(url.protocol) && !url.username
    } catch { /* Ignore malformed source links. */ }
    if (!safe) continue
    nodes.push(message.content.slice(cursor, start))
    nodes.push(<a key={`${start}-${end}-${citation.url}`} href={citation.url} title={citation.title} target="_blank" rel="noopener noreferrer">{message.content.slice(start, end)}</a>)
    cursor = end
  }
  nodes.push(message.content.slice(cursor))
  return <span>{nodes}</span>
}

export function AuthView({
  mode,
  email,
  password,
  error,
  busy,
  onModeChange,
  onEmailChange,
  onPasswordChange,
  onSubmit,
  onForgotPassword,
}: AuthViewProps) {
  const isLogin = mode === 'login'
  const [showPassword, setShowPassword] = useState(false)
  const [capsLock, setCapsLock] = useState(false)
  return (
    <div className="auth-shell auth-entry">
      <div className="auth-poster">
        <span className="eyebrow">CutCarbon Co-Pilot</span>
        <h1>Plan lower-carbon events.</h1>
        <p>
          Compare emissions, estimate costs, and see which changes make the biggest difference.
        </p>
        <div className="auth-poster-grid">
          <article>
            <span>Scenarios</span>
            <strong>What-if modeling</strong>
          </article>
          <article>
            <span>Finance</span>
            <strong>Tax and incentive upside</strong>
          </article>
          <article>
            <span>Agents</span>
            <strong>Live factor refresh</strong>
          </article>
        </div>
      </div>
      <Panel className="auth-panel">
        <div className="auth-panel-head">
          <img className="app-logo" src="/favicon.svg" alt="CutCarbon logo" />
          <div>
            <strong>{isLogin ? 'Welcome back' : 'Create your workspace'}</strong>
            <p>
              {isLogin
                ? 'Use your workspace credentials to access your carbon workspace.'
                : 'Register with a work email and password to start modelling event emissions.'}
            </p>
          </div>
        </div>
        <div className="toggle-row">
          <button
            type="button"
            className={isLogin ? 'toggle-pill is-active' : 'toggle-pill'}
            aria-pressed={isLogin}
            onClick={() => {
              setShowPassword(false)
              onModeChange('login')
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'toggle-pill is-active' : 'toggle-pill'}
            aria-pressed={!isLogin}
            onClick={() => {
              setShowPassword(false)
              onModeChange('register')
            }}
          >
            Register
          </button>
        </div>
        <form
          className="auth-form"
          onSubmit={(event) => {
            event.preventDefault()
            onSubmit()
          }}
        >
          <label className="field">
            <span>Email</span>
            <input
              value={email}
              onChange={(event) => onEmailChange(event.target.value)}
              placeholder="you@example.com"
              type="email"
              name="email"
              autoComplete="email"
              required
            />
          </label>
          <div className="field">
            <div className="auth-password-row">
              <label htmlFor="auth-password">Password</label>
              <button
                type="button"
                className="auth-link"
                onClick={() => setShowPassword(!showPassword)}
                aria-controls="auth-password"
              >
                {showPassword ? 'Hide password' : 'Show password'}
              </button>
            </div>
            <input
              id="auth-password"
              value={password}
              onKeyDown={(event) => setCapsLock(event.getModifierState('CapsLock'))}
              onKeyUp={(event) => setCapsLock(event.getModifierState('CapsLock'))}
              onBlur={() => setCapsLock(false)}
              onChange={(event) => onPasswordChange(event.target.value)}
              placeholder="••••••••"
              type={showPassword ? 'text' : 'password'}
              name="password"
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              required
            />
            {capsLock && <small role="status">Caps Lock is on</small>}
          </div>
          {isLogin ? (
            <button type="button" className="auth-link" onClick={onForgotPassword}>
              Forgot password?
            </button>
          ) : null}
          {error ? <p role="alert" className="field-error">{error}</p> : null}
          <Button tone="primary" busy={busy} type="submit">
            {isLogin ? 'Enter workspace' : 'Create account'}
          </Button>
        </form>
      </Panel>
    </div>
  )
}

interface PasswordRecoveryViewProps {
  password: string
  confirmPassword: string
  error: string
  busy: boolean
  onPasswordChange: (value: string) => void
  onConfirmPasswordChange: (value: string) => void
  onSubmit: () => void
}

/** Shown after a Supabase reset link is opened (the PASSWORD_RECOVERY event). The
 *  recovery link signs the user in, so without this panel their password would be
 *  silently left unchanged. */
export function PasswordRecoveryView({
  password,
  confirmPassword,
  error,
  busy,
  onPasswordChange,
  onConfirmPasswordChange,
  onSubmit,
}: PasswordRecoveryViewProps) {
  return (
    <div className="auth-shell">
      <div className="auth-poster">
        <span className="eyebrow">CutCarbon Co-Pilot</span>
        <h1>Choose a new password to finish recovering your workspace.</h1>
        <p>
          You opened a password reset link. Set a new password below — until you do, your old
          password is still the one on your account.
        </p>
      </div>
      <Panel className="auth-panel">
        <div className="auth-panel-head">
          <img className="app-logo" src="/favicon.svg" alt="CutCarbon logo" />
          <div>
            <strong>Set a new password</strong>
            <p>Enter it twice so we can be sure it is what you meant to type.</p>
          </div>
        </div>
        <form
          className="auth-form"
          onSubmit={(event) => {
            event.preventDefault()
            onSubmit()
          }}
        >
          <label className="field">
            <span>New password</span>
            <input
              value={password}
              onChange={(event) => onPasswordChange(event.target.value)}
              placeholder="••••••••"
              type="password"
              name="new-password"
              autoComplete="new-password"
              required
            />
          </label>
          <label className="field">
            <span>Confirm new password</span>
            <input
              value={confirmPassword}
              onChange={(event) => onConfirmPasswordChange(event.target.value)}
              placeholder="••••••••"
              type="password"
              name="confirm-password"
              autoComplete="new-password"
              required
            />
          </label>
          {error ? <p className="field-error">{error}</p> : null}
          <Button tone="primary" busy={busy} type="submit">
            Update password
          </Button>
        </form>
      </Panel>
    </div>
  )
}

interface ChatViewProps {
  messages: ChatMessage[]
  chatInput: string
  chatLoading: boolean
  selectedScenario: Scenario | null
  onChatInputChange: (value: string) => void
  onSend: () => void
  onApplyExtracted: (data: Record<string, unknown>) => void
  onUseSuggestion: (prompt: string) => void
}

export function ChatView({
  messages,
  chatInput,
  chatLoading,
  selectedScenario,
  onChatInputChange,
  onSend,
  onApplyExtracted,
  onUseSuggestion,
}: ChatViewProps) {
  return (
    <div className="split-view">
      <Panel className="chat-thread">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Conversation</span>
            <h3>AI co-pilot</h3>
          </div>
        </div>

        {!messages.length ? (
          <div className="chat-empty">
            <Glyph label="AI" tone="cyan" />
            <h3>Describe your event</h3>
            <div className="prompt-grid">
              {START_SUGGESTIONS.map((suggestion) => (
                <button key={suggestion} className="prompt-chip" onClick={() => onUseSuggestion(suggestion)} type="button">
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="message-list">
            {messages.map((message, index) => (
              <article key={`${message.role}-${index}`} className={message.role === 'user' ? 'message-bubble user' : 'message-bubble assistant'}>
                <div className="message-copy">
                  <CitedMessage message={message} />
                </div>
                {message.financial_analysis ? (
                  <div className="signal-grid">
                    <article className="signal-card">
                      <span className="eyebrow">CO2e reduced</span>
                      <strong>{formatTons(message.financial_analysis.total_co2e_reduced)}</strong>
                    </article>
                    <article className="signal-card">
                      <span className="eyebrow">Carbon tax savings</span>
                      <strong>
                        {formatCurrency(message.financial_analysis.carbon_tax_savings[0]?.savings_usd ?? 0)}
                      </strong>
                    </article>
                    <article className="signal-card">
                      <span className="eyebrow">Total savings</span>
                      <strong>{formatCurrency(message.financial_analysis.total_financial_savings_usd)}</strong>
                    </article>
                  </div>
                ) : null}
                {message.extracted_data && Object.keys(message.extracted_data).length ? (
                  <div className="extracted-box">
                    <Button tone="soft" onClick={() => onApplyExtracted(message.extracted_data ?? {})}>
                      Apply to scenario
                    </Button>
                  </div>
                ) : null}
              </article>
            ))}
            {chatLoading ? <div className="typing-row">Drafting…</div> : null}
          </div>
        )}

        <div className="chat-composer">
          <textarea
            value={chatInput}
            onChange={(event) => onChatInputChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                onSend()
              }
            }}
            placeholder="Describe the event, ask for reduction ideas, or request financial analysis…"
            rows={3}
          />
          <Button tone="primary" busy={chatLoading} onClick={onSend}>
            Send
          </Button>
        </div>
      </Panel>

      <div className="stacked-panels">
        <Panel>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Active scenario</span>
              <h3>Context</h3>
            </div>
          </div>
          {selectedScenario ? (
            <div className="signal-grid">
              <article className="signal-card">
                <span className="eyebrow">{selectedScenario.location}</span>
                <strong>{selectedScenario.name}</strong>
              </article>
              <article className="signal-card">
                <span className="eyebrow">Footprint</span>
                <strong>{formatTons(selectedScenario.emissions.total_tco2e)}</strong>
                <p>{formatKgPerAttendee(selectedScenario.emissions.per_attendee_tco2e)} per attendee</p>
              </article>
            </div>
          ) : (
            <EmptyState title="No scenario selected" body="Create a scenario to give the co-pilot context." />
          )}
        </Panel>
      </div>
    </div>
  )
}

// Per-category provenance flags carry their own reason text ("not applicable
// (virtual event)"), so tone is matched on the leading word rather than the
// whole string.
function categoryFlagTone(flag: string): 'fresh' | 'cyan' | 'amber' | 'neutral' {
  if (flag.startsWith('actual')) return 'fresh'
  if (flag.startsWith('partial')) return 'cyan'
  if (flag.startsWith('proxy')) return 'amber'
  return 'neutral'
}

/**
 * Audit trail for the selected scenario: which categories were measured, which
 * were modelled, what the engine assumed, and what the organizer declared out of
 * scope. The dashboard's active-plan ledger states the headline tier; this panel
 * is the evidence behind it.
 */
function ProvenancePanel({ scenario }: { scenario: Scenario }) {
  const assumptions = scenario.assumptions ?? {}
  const flags = (assumptions.category_data_quality ?? {}) as CategoryDataQuality
  const flaggedCategories = DATA_QUALITY_CATEGORIES.filter(([key]) => typeof flags[key] === 'string')
  // Every other assumption the engine recorded is a human-readable note (travel
  // coverage, venue basis, netting disclosures) — rendered verbatim, never reworded.
  const notes = Object.entries(assumptions).filter(
    (entry): entry is [string, string] =>
      entry[0] !== 'category_data_quality' && typeof entry[1] === 'string' && entry[1].trim() !== '',
  )
  const tier = DATA_QUALITY_LABELS[scenario.emissions.data_quality] ?? DATA_QUALITY_LABELS.modelled
  const exclusions = scenario.exclusions?.trim()

  return (
    <Panel>
      <div className="panel-heading">
        <div>
          <span className="eyebrow">Provenance</span>
          <h3>How this number was built</h3>
        </div>
        <Badge tone={scenario.emissions.data_quality === 'modelled' ? 'amber' : 'cyan'}>{tier}</Badge>
      </div>

      <div className="metric-grid">
        <div className="mini-metric">
          <span>Primary-data coverage</span>
          <strong>
            {typeof scenario.coverage_pct === 'number' ? `${scenario.coverage_pct}%` : '—'}
          </strong>
        </div>
        <div className="mini-metric">
          <span>Measured categories</span>
          <strong>
            {flaggedCategories.filter(([key]) => flags[key].startsWith('actual')).length} of{' '}
            {DATA_QUALITY_CATEGORIES.length}
          </strong>
        </div>
      </div>
      <p className="subtle-copy">
        Coverage is the share of tCO2e coming from categories with measured inputs, weighted by tonnes —
        not the share of categories filled in.
      </p>

      <div className="subpanel provenance-block">
        <div className="subpanel-header">
          <div>
            <span className="eyebrow">Per category</span>
            <h4>Measured vs modelled</h4>
          </div>
        </div>
        {flaggedCategories.length ? (
          <ul className="provenance-list">
            {flaggedCategories.map(([key, label]) => (
              <li key={key}>
                <span>{label}</span>
                <Badge tone={categoryFlagTone(flags[key])}>{flags[key]}</Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="subtle-copy">
            No per-category disclosure was recorded for this scenario. Run “Recalculate all” to
            regenerate it.
          </p>
        )}
      </div>

      <div className="subpanel provenance-block">
        <div className="subpanel-header">
          <div>
            <span className="eyebrow">Boundary</span>
            <h4>Exclusions (user-declared)</h4>
          </div>
        </div>
        <p className={exclusions ? 'provenance-note-body' : 'subtle-copy'}>
          {exclusions || 'None declared'}
        </p>
      </div>

      {notes.length ? (
        <div className="subpanel provenance-block">
          <div className="subpanel-header">
            <div>
              <span className="eyebrow">Assumptions</span>
              <h4>What the engine assumed</h4>
            </div>
          </div>
          <dl className="provenance-notes">
            {notes.map(([key, value]) => (
              <div key={key}>
                <dt>{labelize(key)}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
    </Panel>
  )
}

interface ScenariosViewProps {
  draft: ScenarioDraft
  setDraft: Dispatch<SetStateAction<ScenarioDraft>>
  scenarioLoading: boolean
  editingScenario: Scenario | null
  scenarios: Scenario[]
  selectedScenario: Scenario | null
  suggestions: ReductionSuggestion[]
  comparisonIds: string[]
  onSubmit: () => void
  onCancelEdit: () => void
  onEdit: (scenario: Scenario) => void
  onClone: (scenario: Scenario) => void
  onDelete: (id: string) => void
  onDownloadReport: (scenario: Scenario, format: ScenarioReportFormat) => void
  onSelectScenario: (scenario: Scenario) => void
  onLoadSuggestions: (scenario: Scenario) => void
  onToggleCompare: (id: string) => void
}

export function ScenariosView({
  draft,
  setDraft,
  scenarioLoading,
  editingScenario,
  scenarios,
  selectedScenario,
  suggestions,
  comparisonIds,
  onSubmit,
  onCancelEdit,
  onEdit,
  onClone,
  onDelete,
  onDownloadReport,
  onSelectScenario,
  onLoadSuggestions,
  onToggleCompare,
}: ScenariosViewProps) {
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const reportFormats: ScenarioReportFormat[] = ['pdf', 'csv', 'xlsx', 'json']
  const filteredScenarios = scenarios.filter((scenario) =>
    `${scenario.name} ${scenario.location} ${scenario.event_type}`.toLowerCase().includes(deferredQuery.toLowerCase()),
  )
  const comparisonScenarios = comparisonIds
    .map((id) => scenarios.find((scenario) => scenario.scenario_id === id))
    .filter((scenario): scenario is Scenario => Boolean(scenario))
    .slice(0, 4)
  const comparisonRows: Array<{ label: string; digits: number; value: (scenario: Scenario) => number }> = [
    { label: 'Total tCO2e', digits: 2, value: (scenario) => scenario.emissions.total_tco2e },
    { label: 'Per attendee', digits: 3, value: (scenario) => scenario.emissions.per_attendee_tco2e },
    { label: 'Per attendee-day', digits: 3, value: (scenario) => scenario.emissions.per_attendee_day_tco2e },
    ...EMISSION_CATEGORIES.map((category) => ({
      label: category.label,
      digits: 2,
      value: (scenario: Scenario) =>
        Number(scenario.emissions[category.key as keyof typeof scenario.emissions] ?? 0),
    })),
    { label: 'Scope 1', digits: 2, value: (scenario) => scenario.emissions.scopes?.scope1_tco2e ?? 0 },
    { label: 'Scope 2 (headline basis)', digits: 2, value: (scenario) => scenario.emissions.scopes?.scope2_tco2e ?? 0 },
    // GHG Protocol Scope 2 Guidance requires both bases side by side. Rows saved
    // before dual reporting carry only the headline figure, which stands in for both.
    {
      label: 'Scope 2 (location-based)',
      digits: 2,
      value: (scenario) =>
        scenario.emissions.scopes?.scope2_location_tco2e ?? scenario.emissions.scopes?.scope2_tco2e ?? 0,
    },
    {
      label: 'Scope 2 (market-based)',
      digits: 2,
      value: (scenario) =>
        scenario.emissions.scopes?.scope2_market_tco2e ?? scenario.emissions.scopes?.scope2_tco2e ?? 0,
    },
    { label: 'Scope 3', digits: 2, value: (scenario) => scenario.emissions.scopes?.scope3_tco2e ?? 0 },
  ]

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSubmit()
  }

  return (
    <div className="split-view split-view-forms">
      <Panel className="scenario-form-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Scenario builder</span>
            <h3>{editingScenario ? 'Update active scenario' : 'Create a new scenario'}</h3>
          </div>
          {editingScenario ? <Badge tone="amber">Editing {editingScenario.name}</Badge> : null}
        </div>

        <form className="scenario-form" onSubmit={handleSubmit}>
          <div className="form-grid">
            <label className="field">
              <span>Scenario name</span>
              <input
                value={draft.name}
                onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
                placeholder="APAC Summit baseline"
              />
            </label>
            <label className="field">
              <span>Event type</span>
              <select
                value={draft.event_type}
                onChange={(event) => setDraft((current) => ({ ...current, event_type: event.target.value }))}
              >
                {EVENT_TYPES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Attendees</span>
              <input
                type="number"
                min="1"
                value={draft.attendees}
                onChange={(event) => setDraft((current) => ({ ...current, attendees: Number(event.target.value) }))}
              />
            </label>
            <label className="field">
              <span>Event days</span>
              <input
                type="number"
                min="1"
                value={draft.event_days}
                onChange={(event) => setDraft((current) => ({ ...current, event_days: Number(event.target.value) }))}
              />
            </label>
            <label className="field">
              <span>Location</span>
              <input
                value={draft.location}
                onChange={(event) => setDraft((current) => ({ ...current, location: event.target.value }))}
              />
            </label>
            <label className="field">
              <span>Grid region</span>
              <select
                value={draft.venue_grid}
                onChange={(event) => setDraft((current) => ({ ...current, venue_grid: event.target.value }))}
              >
                {GRID_OPTIONS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Catering</span>
              <select
                value={draft.catering_type}
                onChange={(event) => setDraft((current) => ({ ...current, catering_type: event.target.value }))}
              >
                {CATERING_OPTIONS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Accommodation</span>
              <select
                value={draft.accommodation_type}
                onChange={(event) => setDraft((current) => ({ ...current, accommodation_type: event.target.value }))}
              >
                {ACCOMMODATION_OPTIONS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="field">
            <span>Venue &amp; equipment boundary</span>
            <select
              value={draft.venue_control}
              onChange={(event) => setDraft((current) => ({ ...current, venue_control: event.target.value }))}
            >
              {BOUNDARY_CONTROL_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <p className="subtle-copy">
            GHG Protocol control approach. A hired venue and its production kit are a purchased
            service, so they are reported as Scope 3 — the emissions still count in the total,
            only the scope they land in changes.
          </p>

          <label className="slider-field">
            <span>Renewable energy mix</span>
            <div className="slider-line">
              <input
                type="range"
                min={0}
                max={100}
                value={draft.renewable_pct}
                onChange={(event) => setDraft((current) => ({ ...current, renewable_pct: Number(event.target.value) }))}
              />
              <strong>{draft.renewable_pct}%</strong>
            </div>
          </label>

          <label className="field">
            <span>Renewable instrument</span>
            <select
              value={draft.renewable_instrument}
              onChange={(event) =>
                setDraft((current) => ({ ...current, renewable_instrument: event.target.value }))
              }
            >
              {RENEWABLE_INSTRUMENT_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <p className="subtle-copy">
            Without a retired instrument the renewable share cannot be deducted on the market
            basis, so it does not reduce the footprint. With one, the remaining grid supply is
            priced at a residual-mix factor rather than the grid average.
          </p>

          <label className="check-field">
            <input
              checked={draft.include_alcohol}
              onChange={(event) => setDraft((current) => ({ ...current, include_alcohol: event.target.checked }))}
              type="checkbox"
            />
            <span>Include alcohol service</span>
          </label>

          <div className="subpanel">
            <div className="subpanel-header">
              <div>
                <span className="eyebrow">Travel segments</span>
                <h4>Travel assumptions</h4>
              </div>
              <Button
                tone="soft"
                onClick={() =>
                  setDraft((current) => ({
                    ...current,
                    travel_segments: [
                      ...current.travel_segments,
                      {
                        mode: 'long_haul_flight',
                        travel_class: 'economy',
                        attendees: 100,
                        distance_km: 2000,
                        round_trip: false,
                        label: '',
                      },
                    ],
                  }))
                }
                type="button"
              >
                Add segment
              </Button>
            </div>
            <div className="travel-list">
              {draft.travel_segments.length ? (
                draft.travel_segments.map((segment, index) => (
                  <div key={`${segment.mode}-${index}`} className="travel-row">
                    <select
                      value={segment.mode}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          travel_segments: current.travel_segments.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, mode: event.target.value } : item,
                          ),
                        }))
                      }
                    >
                      {TRAVEL_MODE_OPTIONS.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={segment.travel_class}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          travel_segments: current.travel_segments.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, travel_class: event.target.value } : item,
                          ),
                        }))
                      }
                    >
                      {TRAVEL_CLASS_OPTIONS.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="0"
                      value={segment.attendees}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          travel_segments: current.travel_segments.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, attendees: Number(event.target.value) } : item,
                          ),
                        }))
                      }
                    />
                    <input
                      type="number"
                      min="0"
                      value={segment.distance_km}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          travel_segments: current.travel_segments.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, distance_km: Number(event.target.value) } : item,
                          ),
                        }))
                      }
                    />
                    <label className="travel-roundtrip" title="Distance is one-way; tick to count the return leg too">
                      <input
                        type="checkbox"
                        checked={Boolean(segment.round_trip)}
                        onChange={(event) =>
                          setDraft((current) => ({
                            ...current,
                            travel_segments: current.travel_segments.map((item, itemIndex) =>
                              itemIndex === index ? { ...item, round_trip: event.target.checked } : item,
                            ),
                          }))
                        }
                      />
                      <span>Round trip</span>
                    </label>
                    <button
                      className="mini-action danger"
                      onClick={() =>
                        setDraft((current) => ({
                          ...current,
                          travel_segments: current.travel_segments.filter((_, itemIndex) => itemIndex !== index),
                        }))
                      }
                      type="button"
                    >
                      Remove
                    </button>
                  </div>
                ))
              ) : (
                <p className="subtle-copy">No travel segments yet. Add one for more realistic footprint estimates.</p>
              )}
            </div>
          </div>

          <div className="form-grid">
            <label className="field">
              <span>Stage area (m²)</span>
              <input
                type="number"
                min="0"
                value={draft.stage_m2}
                onChange={(event) => setDraft((current) => ({ ...current, stage_m2: Number(event.target.value) }))}
              />
            </label>
            <label className="field">
              <span>Lighting days</span>
              <input
                type="number"
                min="0"
                value={draft.lighting_days}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, lighting_days: Number(event.target.value) }))
                }
              />
            </label>
            <label className="field">
              <span>Sound system days</span>
              <input
                type="number"
                min="0"
                value={draft.sound_system_days}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, sound_system_days: Number(event.target.value) }))
                }
              />
            </label>
            <label className="field">
              <span>LED screen area (m²)</span>
              <input
                type="number"
                min="0"
                value={draft.led_screen_m2}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, led_screen_m2: Number(event.target.value) }))
                }
              />
            </label>
            <label className="field">
              <span>Generator hours</span>
              <input
                type="number"
                min="0"
                value={draft.generator_hours}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, generator_hours: Number(event.target.value) }))
                }
              />
            </label>
            <label className="field">
              <span>T-shirt type</span>
              <select
                value={draft.tshirt_type}
                onChange={(event) => setDraft((current) => ({ ...current, tshirt_type: event.target.value }))}
              >
                {TSHIRT_OPTIONS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>T-shirts</span>
              <input
                type="number"
                min="0"
                value={draft.tshirts}
                onChange={(event) => setDraft((current) => ({ ...current, tshirts: Number(event.target.value) }))}
              />
            </label>
            <label className="field">
              <span>Tote bags</span>
              <input
                type="number"
                min="0"
                value={draft.tote_bags}
                onChange={(event) => setDraft((current) => ({ ...current, tote_bags: Number(event.target.value) }))}
              />
            </label>
            <label className="field">
              <span>Lanyards</span>
              <input
                type="number"
                min="0"
                value={draft.lanyards}
                onChange={(event) => setDraft((current) => ({ ...current, lanyards: Number(event.target.value) }))}
              />
            </label>
            <label className="field">
              <span>Badges</span>
              <input
                type="number"
                min="0"
                value={draft.badges}
                onChange={(event) => setDraft((current) => ({ ...current, badges: Number(event.target.value) }))}
              />
            </label>
          </div>

          <div className="subpanel">
            <div className="subpanel-header">
              <div>
                <span className="eyebrow">Digital & virtual</span>
                <h4>Online reach assumptions</h4>
              </div>
            </div>
            <div className="form-grid">
              <label className="field">
                <span>Virtual attendees</span>
                <input
                  type="number"
                  min="0"
                  value={draft.virtual_attendees}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, virtual_attendees: Number(event.target.value) }))
                  }
                />
              </label>
              <label className="field">
                <span>Streaming hours / day</span>
                <input
                  type="number"
                  min="0"
                  value={draft.streaming_hours_per_day}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, streaming_hours_per_day: Number(event.target.value) }))
                  }
                />
              </label>
              <label className="field">
                <span>Event app users</span>
                <input
                  type="number"
                  min="0"
                  value={draft.event_app_users}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, event_app_users: Number(event.target.value) }))
                  }
                />
              </label>
              <label className="field">
                <span>Emails sent</span>
                <input
                  type="number"
                  min="0"
                  value={draft.emails_sent}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, emails_sent: Number(event.target.value) }))
                  }
                />
              </label>
            </div>
          </div>

          <label className="field">
            <span>Boundary exclusions (optional)</span>
            <textarea
              rows={3}
              maxLength={2000}
              value={draft.exclusions}
              onChange={(event) => setDraft((current) => ({ ...current, exclusions: event.target.value }))}
              placeholder="e.g. Excludes attendee commuting within the host city and pre-event site visits."
            />
            <small className="field-hint">
              What you have deliberately left outside the reporting boundary. Stated verbatim in every
              exported report; reports say “None declared” if you leave this empty.
            </small>
          </label>

          <div className="hero-actions">
            <Button tone="primary" busy={scenarioLoading} type="submit">
              {editingScenario ? 'Update scenario' : 'Calculate scenario'}
            </Button>
            {editingScenario ? (
              <Button tone="ghost" onClick={onCancelEdit} type="button">
                Cancel edit
              </Button>
            ) : null}
          </div>
        </form>
      </Panel>

      <div className="stacked-panels">
        <Panel>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Scenario library</span>
              <h3>Saved scenarios</h3>
            </div>
            <input
              className="search-input"
              placeholder="Search scenarios"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          {filteredScenarios.length ? (
            <div className="scenario-list">
              {filteredScenarios.map((scenario) => (
                <article
                  key={scenario.scenario_id}
                  className={cn(
                    'scenario-card',
                    selectedScenario?.scenario_id === scenario.scenario_id && 'is-selected',
                  )}
                >
                  <button className="scenario-card-main" onClick={() => onSelectScenario(scenario)} type="button">
                    <div className="scenario-card-top">
                      <div>
                        <strong>{scenario.name}</strong>
                        <p>
                          {scenario.location} · {labelize(scenario.event_type)} · {scenario.attendees} attendees
                        </p>
                        {scenario.factors_stale ? (
                          <Badge
                            tone="amber"
                            style={{ marginTop: '0.4rem' }}
                            title={`Calculated with emission factors v${scenario.factors_snapshot?.ef_version ?? '?'} / engine v${scenario.factors_snapshot?.engine_version ?? '?'}; current is v${scenario.current_ef_version ?? '?'} / engine v${scenario.current_engine_version ?? '?'}. Run "Recalculate all" to refresh.`}
                          >
                            factors v{scenario.factors_snapshot?.ef_version ?? '?'} — recalc available
                          </Badge>
                        ) : null}
                      </div>
                      <div className="scenario-card-metric">
                        <strong>{formatTons(scenario.emissions.total_tco2e)}</strong>
                        <span>{formatKgPerAttendee(scenario.emissions.per_attendee_tco2e)} / attendee</span>
                      </div>
                    </div>
                    <div className="scenario-progress-list">
                      {[
                        ['Travel', scenario.emissions.travel_tco2e, 'var(--accent-lake)'],
                        ['Energy', scenario.emissions.venue_energy_tco2e, 'var(--accent-fresh)'],
                        ['Catering', scenario.emissions.catering_tco2e, 'var(--accent-amber)'],
                      ].map(([label, value, color]) => (
                        <div key={label} className="scenario-progress-row">
                          <span>{label}</span>
                          <div className="scenario-progress-bar">
                            <span
                              style={{
                                width: `${scenario.emissions.total_tco2e ? (Number(value) / scenario.emissions.total_tco2e) * 100 : 0}%`,
                                background: String(color),
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </button>
                  <div className="scenario-card-actions">
                    <Button tone="soft" onClick={() => onEdit(scenario)} type="button">
                      Edit
                    </Button>
                    <Button tone="soft" onClick={() => onClone(scenario)} type="button">
                      Clone
                    </Button>
                    <Button tone="soft" onClick={() => onLoadSuggestions(scenario)} type="button">
                      Reduce
                    </Button>
                    <Button
                      tone={comparisonIds.includes(scenario.scenario_id) ? 'primary' : 'soft'}
                      onClick={() => onToggleCompare(scenario.scenario_id)}
                      type="button"
                    >
                      Compare
                    </Button>
                    <Button tone="danger" onClick={() => onDelete(scenario.scenario_id)} type="button">
                      Delete
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState title="No scenarios found" body="Create a baseline or clear the search query to see everything again." />
          )}
        </Panel>

        {comparisonScenarios.length >= 2 ? (
          <Panel>
            <div className="panel-heading">
              <div>
                <span className="eyebrow">Comparison</span>
                <h3>Side-by-side scenarios</h3>
              </div>
              <Badge tone="cyan">Baseline: {comparisonScenarios[0].name}</Badge>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Metric</th>
                    {comparisonScenarios.map((scenario) => (
                      <th key={scenario.scenario_id}>{scenario.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {comparisonRows.map((row) => {
                    const baselineValue = row.value(comparisonScenarios[0])
                    const minDelta = 0.5 / 10 ** row.digits
                    return (
                      <tr key={row.label}>
                        <td>{row.label}</td>
                        {comparisonScenarios.map((scenario, index) => {
                          const value = row.value(scenario)
                          const delta = value - baselineValue
                          return (
                            <td key={scenario.scenario_id}>
                              {formatTons(value, row.digits)}{' '}
                              {index > 0 && Math.abs(delta) >= minDelta ? (
                                <Badge tone={delta < 0 ? 'fresh' : 'rose'}>
                                  {`${delta > 0 ? '+' : ''}${delta.toFixed(row.digits)}`}
                                </Badge>
                              ) : null}
                            </td>
                          )
                        })}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        ) : null}

        {suggestions.length ? (
          <Panel>
            <div className="panel-heading">
              <div>
                <span className="eyebrow">Suggestions</span>
                <h3>Reduction actions for the selected scenario</h3>
              </div>
              <Badge tone="amber">Target -30%</Badge>
            </div>
            <div className="suggestion-grid">
              {suggestions.map((suggestion) => (
                <article key={suggestion.action} className="suggestion-card">
                  <div className="suggestion-meta">
                    <Badge tone={suggestion.difficulty === 'easy' ? 'fresh' : suggestion.difficulty === 'medium' ? 'amber' : 'rose'}>
                      {suggestion.difficulty}
                    </Badge>
                    <span>{suggestion.category}</span>
                  </div>
                  <strong>{suggestion.label}</strong>
                  <div className="suggestion-metrics">
                    <span>{formatTons(suggestion.co2e_saved_tco2e, 3)}</span>
                    <span>
                      {suggestion.estimated_cost_usd < 0
                        ? `Saves ${formatCurrency(Math.abs(suggestion.estimated_cost_usd))}`
                        : `+${formatCurrency(suggestion.estimated_cost_usd)}`}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </Panel>
        ) : null}

        {selectedScenario ? <ProvenancePanel scenario={selectedScenario} /> : null}

        {selectedScenario ? (
          <Panel>
            <div className="panel-heading">
              <div>
                <span className="eyebrow">Report package</span>
                <h3>Download reporting outputs</h3>
              </div>
              <Badge tone="fresh">{selectedScenario.name}</Badge>
            </div>
            <p className="subtle-copy">
              Export the selected scenario as a compliance-ready PDF, CSV, Excel workbook, or JSON package.
            </p>
            <div className="hero-actions">
              {reportFormats.map((format) => (
                <Button
                  key={format}
                  tone={format === 'pdf' ? 'primary' : 'soft'}
                  onClick={() => onDownloadReport(selectedScenario, format)}
                  type="button"
                >
                  {format.toUpperCase()}
                </Button>
              ))}
            </div>
          </Panel>
        ) : null}
      </div>
    </div>
  )
}

interface FinancialViewProps {
  calc: FinancialCalcState
  setCalc: Dispatch<SetStateAction<FinancialCalcState>>
  result: FinancialResult | null
  loading: boolean
  scenarios: Scenario[]
  selectedScenario: Scenario | null
  onCalculate: () => void
}

export function FinancialView({
  calc,
  setCalc,
  result,
  loading,
  scenarios,
  selectedScenario,
  onCalculate,
}: FinancialViewProps) {
  const taxLines = result?.carbon_tax_savings ?? []
  // Every component that actually makes up total_financial_savings_usd. Only the first
  // carbon-tax line counts; any others are labelled forward projections.
  const lineItems = result
    ? [
        ...(taxLines[0] ? [{ label: taxLines[0].scheme, value: taxLines[0].savings_usd }] : []),
        { label: 'Energy cost savings', value: result.energy_cost_savings_usd },
        { label: 'Catering cost savings', value: result.catering_cost_savings_usd },
      ].filter((item) => item.value !== 0)
    : []
  const internalCarbonValue = result?.internal_carbon_value_usd ?? 0
  const notes = result?.notes ?? []

  return (
    <div className="split-view split-view-forms">
      <Panel className="input-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Financial lens</span>
            <h3>Savings calculator</h3>
          </div>
          {calc.linked_scenario_name ? <Badge tone="fresh">Linked to {calc.linked_scenario_name}</Badge> : null}
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Linked scenario</span>
            <select
              value={calc.linked_scenario_id ?? ''}
              onChange={(event) => {
                const nextId = event.target.value || null
                const nextScenario = scenarios.find((scenario) => scenario.scenario_id === nextId) ?? null
                setCalc((current) => ({
                  ...current,
                  linked_scenario_id: nextScenario?.scenario_id ?? null,
                  linked_scenario_name: nextScenario?.name ?? null,
                }))
              }}
            >
              <option value="">General calculator</option>
              {scenarios.map((scenario) => (
                <option key={scenario.scenario_id} value={scenario.scenario_id}>
                  {scenario.name}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Region</span>
            <select
              value={calc.region}
              onChange={(event) => setCalc((current) => ({ ...current, region: event.target.value }))}
            >
              {FINANCIAL_REGIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Baseline emissions</span>
            <input
              type="number"
              min="0"
              value={calc.baseline}
              onChange={(event) => setCalc((current) => ({ ...current, baseline: Number(event.target.value) }))}
            />
          </label>

          <label className="slider-field">
            <span>Target reduction</span>
            <div className="slider-line">
              <input
                type="range"
                min={5}
                max={95}
                value={calc.reduction_pct}
                onChange={(event) => setCalc((current) => ({ ...current, reduction_pct: Number(event.target.value) }))}
              />
              <strong>{calc.reduction_pct}%</strong>
            </div>
          </label>

          <label className="field">
            <span>Energy saved (kWh)</span>
            <input
              type="number"
              min="0"
              value={calc.energy_kwh}
              onChange={(event) => setCalc((current) => ({ ...current, energy_kwh: Number(event.target.value) }))}
            />
          </label>

          <label className="field">
            <span>Meal switches</span>
            <input
              type="number"
              min="0"
              value={calc.meal_switches}
              onChange={(event) => setCalc((current) => ({ ...current, meal_switches: Number(event.target.value) }))}
            />
          </label>
        </div>

        <div className="check-grid">
          <label className="check-field">
            <input
              checked={calc.covered_by_carbon_pricing}
              onChange={(event) =>
                setCalc((current) => ({ ...current, covered_by_carbon_pricing: event.target.checked }))
              }
              type="checkbox"
            />
            <span>My organisation is covered by a carbon pricing scheme</span>
          </label>
        </div>
        {calc.covered_by_carbon_pricing ? (
          <p className="subtle-copy">
            Statutory carbon tax / ETS liability avoided will be priced into the total.
          </p>
        ) : (
          <>
            <label className="field">
              <span>Internal carbon price (USD/tCO2e)</span>
              <select
                value={calc.internal_carbon_price_usd}
                onChange={(event) =>
                  setCalc((current) => ({ ...current, internal_carbon_price_usd: Number(event.target.value) }))
                }
              >
                {INTERNAL_CARBON_PRICE_PRESETS.map((price) => (
                  <option key={price} value={price}>
                    ${price} / tCO2e
                  </option>
                ))}
              </select>
            </label>
            <p className="subtle-copy">
              Reference value for decision-making — reported separately, never added to the total.
            </p>
          </>
        )}

        <div className="check-grid">
          {AVAILABLE_ACTIONS.map((action) => (
            <label key={action.key} className="check-field">
              <input
                checked={calc.actions.includes(action.key)}
                onChange={(event) =>
                  setCalc((current) => ({
                    ...current,
                    actions: event.target.checked
                      ? [...current.actions, action.key]
                      : current.actions.filter((item) => item !== action.key),
                  }))
                }
                type="checkbox"
              />
              <span>{action.label}</span>
            </label>
          ))}
        </div>

        <div className="hero-actions">
          <Button tone="primary" busy={loading} onClick={onCalculate}>
            Calculate financial upside
          </Button>
          {selectedScenario ? <p className="subtle-copy">Selected scenario: {selectedScenario.name}</p> : null}
        </div>
      </Panel>

      <div className="stacked-panels">
        {result ? (
          <>
            <Panel className="highlight-panel">
              <span className="eyebrow">Total financial benefit</span>
              <strong>{formatCurrency(result.total_financial_savings_usd)}</strong>
              <p>
                {formatTons(result.total_co2e_reduced)} reduced · {result.co2e_reduction_pct.toFixed(1)}% cut
              </p>
            </Panel>
            <Panel>
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">Breakdown</span>
                  <h3>What makes up the total</h3>
                </div>
              </div>
              <div className="stack-list">
                {lineItems.length ? (
                  lineItems.map((item) => (
                    <article key={item.label} className="stack-row">
                      <div>
                        <strong>{item.label}</strong>
                      </div>
                      <strong>{formatCurrency(item.value)}</strong>
                    </article>
                  ))
                ) : (
                  <p className="subtle-copy">No cash savings for this configuration.</p>
                )}
                <article className="stack-row">
                  <div>
                    <strong>Total financial benefit</strong>
                  </div>
                  <strong>{formatCurrency(result.total_financial_savings_usd)}</strong>
                </article>
              </div>
            </Panel>
            {result.carbon_price_basis === 'internal' ? (
              <Panel>
                <div className="panel-heading">
                  <div>
                    <span className="eyebrow">Internal carbon price</span>
                    <h3>Reference value, not a tax liability</h3>
                  </div>
                  <Badge tone="cyan">Excluded from total</Badge>
                </div>
                <div className="stack-list">
                  <article className="stack-row">
                    <div>
                      <strong>
                        {formatCurrency(result.internal_carbon_price_usd ?? 0)} / tCO2e ×{' '}
                        {formatTons(result.total_co2e_reduced)}
                      </strong>
                      <p>Shadow price for internal decision-making — no cash or tax effect.</p>
                    </div>
                    <strong>{formatCurrency(internalCarbonValue)}</strong>
                  </article>
                </div>
              </Panel>
            ) : (
              <Panel>
                <div className="panel-heading">
                  <div>
                    <span className="eyebrow">Tax savings</span>
                    <h3>Jurisdictional savings</h3>
                  </div>
                </div>
                <div className="stack-list">
                  {taxLines.length ? (
                    taxLines.map((saving, index) => (
                      <article key={saving.scheme} className="stack-row">
                        <div>
                          <strong>{saving.scheme}</strong>
                          <p>{saving.description}</p>
                          {index > 0 ? <Badge tone="cyan">Projection — not in total</Badge> : null}
                        </div>
                        <strong>{formatCurrency(saving.savings_usd)}</strong>
                      </article>
                    ))
                  ) : (
                    <p className="subtle-copy">No statutory carbon price configured for this region.</p>
                  )}
                </div>
              </Panel>
            )}
            {notes.length ? (
              <Panel>
                <div className="panel-heading">
                  <div>
                    <span className="eyebrow">Basis</span>
                    <h3>How these numbers were derived</h3>
                  </div>
                </div>
                <div className="stack-list">
                  {notes.map((note) => (
                    <p key={note} className="subtle-copy">
                      {note}
                    </p>
                  ))}
                </div>
              </Panel>
            ) : null}
            <Panel>
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">Incentives</span>
                  <h3>Matched programs</h3>
                </div>
              </div>
              <div className="stack-list">
                {result.available_incentives.length ? (
                  result.available_incentives.map((incentive, index) => (
                    <article key={`${String(incentive.name ?? 'incentive')}-${index}`} className="stack-row">
                      <div>
                        <strong>{String(incentive.name ?? 'Incentive')}</strong>
                        <p>{String(incentive.benefit ?? incentive.type ?? 'Program detail')}</p>
                      </div>
                      <Badge tone="cyan">{String(incentive.type ?? 'program')}</Badge>
                    </article>
                  ))
                ) : (
                  <p className="subtle-copy">No incentives returned for this configuration.</p>
                )}
              </div>
            </Panel>
          </>
        ) : (
          <EmptyState
            title="No financial report yet"
            body="Run the calculator to translate modeled emissions cuts into savings and incentive value."
            className="compact-empty-state"
          />
        )}
      </div>
    </div>
  )
}

interface OffsetsViewProps {
  selectedScenario: Scenario | null
  projects: Record<string, OffsetProject>
  registries: Record<string, OffsetRegistry>
  market: OffsetMarket | null
  purchases: OffsetPurchase[]
  portfolio: OffsetPortfolioSummary | null
  recommendations: OffsetRecommendation[]
  draft: NewOffsetPurchase
  setDraft: Dispatch<SetStateAction<NewOffsetPurchase>>
  reductionPct: number
  setReductionPct: Dispatch<SetStateAction<number>>
  loading: boolean
  onCreate: () => void
  onRetire: (id: number) => void
  onCancel: (id: number) => void
  onLoadRecommendations: () => void
}

export function OffsetsView({
  selectedScenario,
  projects,
  registries,
  market,
  purchases,
  portfolio,
  recommendations,
  draft,
  setDraft,
  reductionPct,
  setReductionPct,
  loading,
  onCreate,
  onRetire,
  onCancel,
  onLoadRecommendations,
}: OffsetsViewProps) {
  const registryOptions = Object.entries(registries)
  const projectOptions = Object.entries(projects)
  const selectedProject = projects[draft.project_type]
  const sizingBasis = recommendations[0]?.basis
  const sizedAgainst = recommendations[0]?.residual_tco2e

  return (
    <div className="split-view">
      <Panel>
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Offset portfolio</span>
            <h3>Purchase and retire credits</h3>
          </div>
          {selectedScenario ? <Badge tone="fresh">Linked scenario: {selectedScenario.name}</Badge> : null}
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Project type</span>
            <select
              value={draft.project_type}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  project_type: event.target.value,
                  price_per_tco2e_usd: projects[event.target.value]?.avg_price_usd ?? current.price_per_tco2e_usd,
                }))
              }
            >
              {projectOptions.map(([value, project]) => (
                <option key={value} value={value}>
                  {project.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Registry</span>
            <select
              value={draft.registry}
              onChange={(event) => setDraft((current) => ({ ...current, registry: event.target.value }))}
            >
              {registryOptions.map(([value, registry]) => (
                <option key={value} value={value}>
                  {registry.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Quantity (tCO2e)</span>
            <input
              type="number"
              min="0"
              value={draft.quantity_tco2e}
              onChange={(event) =>
                setDraft((current) => ({ ...current, quantity_tco2e: Number(event.target.value) }))
              }
            />
          </label>
          <label className="field">
            <span>Price per tCO2e</span>
            <input
              type="number"
              min="0"
              value={draft.price_per_tco2e_usd}
              onChange={(event) =>
                setDraft((current) => ({ ...current, price_per_tco2e_usd: Number(event.target.value) }))
              }
            />
          </label>
          <label className="field">
            <span>Vintage year</span>
            <input
              type="number"
              min="2000"
              value={draft.vintage_year}
              onChange={(event) => setDraft((current) => ({ ...current, vintage_year: Number(event.target.value) }))}
            />
          </label>
          <label className="field">
            <span>Retirement serial</span>
            <input
              type="text"
              placeholder="Registry retirement serial block"
              value={draft.retirement_serial}
              onChange={(event) =>
                setDraft((current) => ({ ...current, retirement_serial: event.target.value }))
              }
            />
          </label>
          <label className="field">
            <span>Retirement date</span>
            <input
              type="date"
              value={draft.retirement_date}
              onChange={(event) =>
                setDraft((current) => ({ ...current, retirement_date: event.target.value }))
              }
            />
          </label>
          <label className="field">
            <span>Methodology</span>
            <input
              type="text"
              placeholder="Crediting methodology + version"
              value={draft.methodology}
              onChange={(event) => setDraft((current) => ({ ...current, methodology: event.target.value }))}
            />
          </label>
          <label className="field">
            <span>Host country</span>
            <input
              type="text"
              placeholder="Project host country"
              value={draft.country}
              onChange={(event) => setDraft((current) => ({ ...current, country: event.target.value }))}
            />
          </label>
          <label className="check-field">
            <input
              type="checkbox"
              checked={draft.ccp_approved}
              onChange={(event) => setDraft((current) => ({ ...current, ccp_approved: event.target.checked }))}
            />
            <span>ICVCM CCP-approved</span>
          </label>
          <label className="check-field">
            <input
              type="checkbox"
              checked={draft.article6_adjustment}
              onChange={(event) =>
                setDraft((current) => ({ ...current, article6_adjustment: event.target.checked }))
              }
            />
            <span>Article 6.4 adjustment</span>
          </label>
          <p className="field-full subtle-copy">
            A retirement from 1 Jan 2026 only backs a compensation statement with a CCP or
            Article 6.4 label plus a registry retirement serial and date (VCMI Claims Code).
          </p>
          <label className="field field-full">
            <span>Notes</span>
            <textarea
              rows={3}
              value={draft.notes}
              onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))}
            />
          </label>
        </div>

        {selectedProject ? (
          <div className="subpanel">
            <div className="subpanel-header">
              <div>
                <span className="eyebrow">Selected project</span>
                <h4>{selectedProject.label}</h4>
              </div>
              <Badge tone="cyan">{selectedProject.additionality_risk} risk</Badge>
            </div>
            <p className="subtle-copy">{selectedProject.description}</p>
            <div className="tag-row">
              {selectedProject.co_benefits.map((benefit) => (
                <Badge key={benefit} tone="neutral">
                  {benefit}
                </Badge>
              ))}
            </div>
          </div>
        ) : null}

        <div className="hero-actions">
          <Button tone="primary" busy={loading} onClick={onCreate}>
            Record purchase
          </Button>
          <Button tone="soft" onClick={onLoadRecommendations}>
            Build recommendation mix
          </Button>
        </div>
      </Panel>

      <div className="stacked-panels">
        {portfolio ? (
          <Panel>
            <div className="panel-heading">
              <div>
                <span className="eyebrow">Portfolio summary</span>
                <h3>Coverage and spend</h3>
              </div>
            </div>
            <div className="metric-grid">
              <div className="mini-metric">
                <span>Purchased</span>
                <strong>{formatTons(portfolio.total_purchased_tco2e)}</strong>
              </div>
              <div className="mini-metric">
                <span>Retired</span>
                <strong>{formatTons(portfolio.total_retired_tco2e)}</strong>
              </div>
              <div className="mini-metric">
                <span>Total spend</span>
                <strong>{formatCurrency(portfolio.total_cost_usd)}</strong>
              </div>
              <div className="mini-metric">
                <span>Coverage</span>
                <strong>{portfolio.coverage_pct ? `${portfolio.coverage_pct}%` : '—'}</strong>
              </div>
            </div>
            {portfolio.claim_statement ? (
              <div className="subpanel">
                <span className="eyebrow">Compliant wording</span>
                {/* Coverage % on its own reads as neutrality; this is the
                    measured / reduced / residual-compensated construction the API
                    returns instead (ISO 14068-1, EU 2024/825). */}
                <p className="subtle-copy">{portfolio.claim_statement}</p>
              </div>
            ) : (
              <p className="subtle-copy">
                Select a scenario to state this coverage against a measured total.
              </p>
            )}
          </Panel>
        ) : null}

        <Panel>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Recommended mix</span>
              <h3>Residual offset portfolio</h3>
            </div>
            {sizingBasis ? (
              <Badge tone={sizingBasis === 'net_of_reductions' ? 'fresh' : 'amber'}>
                {sizingBasis === 'net_of_reductions' ? 'Net of reductions' : 'Gross total'}
              </Badge>
            ) : null}
          </div>
          <div className="form-grid">
            <label className="field">
              <span>Committed reduction (%)</span>
              <input
                type="number"
                min="0"
                max="100"
                value={reductionPct}
                onChange={(event) => setReductionPct(Number(event.target.value))}
              />
            </label>
            <p className="subtle-copy">
              Enter your committed reduction target. Offsetting applies to residual
              emissions only, so the mix is sized against what is left after it.
            </p>
          </div>
          {recommendations.length ? (
            <>
              <p className="subtle-copy">
                Sized against {formatTons(sizedAgainst ?? 0)}{' '}
                {sizingBasis === 'net_of_reductions'
                  ? 'residual after the stated reduction'
                  : 'gross measured total (no reduction stated)'}
                .
              </p>
              <div className="stack-list">
                {recommendations.map((recommendation) => (
                  <article key={recommendation.project_type} className="stack-row">
                    <div>
                      <strong>{recommendation.label}</strong>
                      <p>{recommendation.description}</p>
                      <div className="tag-row">
                        <Badge tone="neutral">Permanence: {recommendation.permanence}</Badge>
                        <Badge
                          tone={recommendation.risk_warning ? 'rose' : 'neutral'}
                        >
                          {recommendation.additionality_risk} additionality risk
                        </Badge>
                      </div>
                      {recommendation.risk_warning ? (
                        <p className="subtle-copy">{recommendation.risk_warning}</p>
                      ) : null}
                    </div>
                    <div className="stack-row-side">
                      <strong>{formatTons(recommendation.recommended_qty_tco2e)}</strong>
                      <span>{formatCurrency(recommendation.estimated_cost_usd)}</span>
                    </div>
                  </article>
                ))}
              </div>
            </>
          ) : (
            <p className="subtle-copy">
              Build a recommendation mix to see project types, risk and sizing.
            </p>
          )}
        </Panel>

        <Panel>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Purchases</span>
              <h3>Credit activity</h3>
            </div>
            {market ? <Badge tone="amber">VCM avg {formatCurrency(Number(market.average_price_2024_usd ?? 0))}</Badge> : null}
          </div>
          <div className="stack-list">
            {purchases.length ? (
              purchases.map((purchase) => (
                <article key={purchase.id} className="stack-row">
                  <div>
                    <strong>{labelize(purchase.project_type)}</strong>
                    <p>
                      {purchase.quantity_tco2e} tCO2e · {purchase.registry} · {formatDateTime(purchase.created_at)}
                    </p>
                    <div className="tag-row">
                      {/* Claim eligibility is evidence, not lifecycle: a retired credit
                          without a CCP/Article 6.4 label and a registry serial + date
                          cannot back a compensation statement (VCMI Claims Code). */}
                      <Badge tone={purchase.claim_eligible ? 'fresh' : 'amber'}>
                        {purchase.claim_eligible ? 'Claim-eligible' : 'Integrity evidence pending'}
                      </Badge>
                      {purchase.vintage_stale ? (
                        <Badge tone="rose">Vintage {purchase.vintage_year} predates the event</Badge>
                      ) : null}
                    </div>
                  </div>
                  <div className="stack-row-actions">
                    <Badge tone={purchase.status === 'retired' ? 'fresh' : purchase.status === 'cancelled' ? 'rose' : 'amber'}>
                      {purchase.status}
                    </Badge>
                    <strong>{formatCurrency(purchase.total_cost_usd)}</strong>
                    {purchase.status === 'purchased' ? (
                      <>
                        <Button tone="soft" onClick={() => onRetire(purchase.id)}>
                          Retire
                        </Button>
                        <Button tone="danger" onClick={() => onCancel(purchase.id)}>
                          Cancel
                        </Button>
                      </>
                    ) : null}
                  </div>
                </article>
              ))
            ) : (
              <p className="subtle-copy">No purchases recorded yet.</p>
            )}
          </div>
        </Panel>
      </div>
    </div>
  )
}

/** Merge a patch into the nested reporting profile without disturbing the rest. */
function setProfile(
  setInput: Dispatch<SetStateAction<ComplianceInput>>,
  patch: Partial<ReportingProfile>,
) {
  setInput((current) => ({ ...current, profile: { ...current.profile, ...patch } }))
}

/** Chip colour by how binding the determination is — an enjoined or merely
 *  informational framework must never read as a live obligation. */
function appliesTone(applies: string): 'fresh' | 'cyan' | 'amber' | 'rose' | 'neutral' {
  switch (applies) {
    case 'mandatory':
      return 'rose'
    case 'not_in_force':
      return 'amber'
    case 'enjoined':
      return 'amber'
    case 'voluntary':
      return 'cyan'
    case 'out_of_scope':
      return 'fresh'
    default:
      return 'neutral'
  }
}

interface ComplianceViewProps {
  input: ComplianceInput
  setInput: Dispatch<SetStateAction<ComplianceInput>>
  report: ComplianceReport | null
  loading: boolean
  scenarios: Scenario[]
  selectedScenario: Scenario | null
  onSelectScenario: (scenario: Scenario) => void
  onCheck: () => void
  onDownloadReport: (format: ScenarioReportFormat) => void
}

export function ComplianceView({
  input,
  setInput,
  report,
  loading,
  scenarios,
  selectedScenario,
  onSelectScenario,
  onCheck,
  onDownloadReport,
}: ComplianceViewProps) {
  const reportFormats: ScenarioReportFormat[] = ['pdf', 'csv', 'xlsx', 'json']

  return (
    <div className="split-view split-view-forms">
      <Panel className="input-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Compliance</span>
            <h3>Disclosure readiness</h3>
          </div>
          {selectedScenario ? <Badge tone="fresh">Selected {selectedScenario.name}</Badge> : null}
        </div>
        <div className="form-grid">
          <label className="field">
            <span>Linked scenario</span>
            <select
              value={selectedScenario?.scenario_id ?? ''}
              onChange={(event) => {
                const nextId = event.target.value
                const nextScenario = scenarios.find((scenario) => scenario.scenario_id === nextId) ?? null
                if (nextScenario) {
                  onSelectScenario(nextScenario)
                  setInput((current) => ({
                    ...current,
                    total_tco2e: nextScenario.emissions.total_tco2e,
                    attendees: nextScenario.attendees,
                    event_days: nextScenario.event_days,
                  }))
                }
              }}
            >
              <option value="">General checker</option>
              {scenarios.map((scenario) => (
                <option key={scenario.scenario_id} value={scenario.scenario_id}>
                  {scenario.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Region</span>
            <select
              value={input.region}
              onChange={(event) => setInput((current) => ({ ...current, region: event.target.value }))}
            >
              {FINANCIAL_REGIONS.slice(0, 5).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Total tCO2e</span>
            <input
              type="number"
              min="0"
              value={input.total_tco2e}
              onChange={(event) => setInput((current) => ({ ...current, total_tco2e: Number(event.target.value) }))}
            />
          </label>
          <label className="field">
            <span>Attendees</span>
            <input
              type="number"
              min="1"
              value={input.attendees}
              onChange={(event) => setInput((current) => ({ ...current, attendees: Number(event.target.value) }))}
            />
          </label>
          <label className="field">
            <span>Event days</span>
            <input
              type="number"
              min="1"
              value={input.event_days}
              onChange={(event) => setInput((current) => ({ ...current, event_days: Number(event.target.value) }))}
            />
          </label>
        </div>
        <div className="check-grid">
          <label className="check-field">
            <input
              checked={input.has_scope3}
              onChange={(event) => setInput((current) => ({ ...current, has_scope3: event.target.checked }))}
              type="checkbox"
            />
            <span>Scope 3 included</span>
          </label>
          <label className="check-field">
            <input
              checked={input.has_ghg_report}
              onChange={(event) => setInput((current) => ({ ...current, has_ghg_report: event.target.checked }))}
              type="checkbox"
            />
            <span>GHG report drafted</span>
          </label>
        </div>

        {/* Reporting profile — without it no obligation can be determined, so every
            regulated framework comes back informational rather than asserted. */}
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Reporting profile</span>
            <h3>Who is reporting</h3>
          </div>
        </div>
        <p className="muted-note">
          Disclosure duties turn on the reporting entity, not the event. Leave a field blank and the
          frameworks that need it stay informational.
        </p>
        <div className="form-grid">
          <label className="field">
            <span>Employees</span>
            <select
              value={input.profile.employee_band}
              onChange={(event) => setProfile(setInput, { employee_band: event.target.value })}
            >
              {EMPLOYEE_BANDS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Annual turnover / revenue</span>
            <select
              value={input.profile.annual_turnover_band}
              onChange={(event) => setProfile(setInput, { annual_turnover_band: event.target.value })}
            >
              {TURNOVER_BANDS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Listing status</span>
            <select
              value={input.profile.listing_status}
              onChange={(event) => setProfile(setInput, { listing_status: event.target.value })}
            >
              {LISTING_STATUSES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Reporting FY (year it starts)</span>
            <input
              type="number"
              min="2000"
              max="2100"
              placeholder="Not specified"
              value={input.profile.reporting_fy ?? ''}
              onChange={(event) =>
                setProfile(setInput, {
                  reporting_fy: event.target.value ? Number(event.target.value) : null,
                })
              }
            />
          </label>
        </div>
        <div className="check-grid">
          <label className="check-field">
            <input
              checked={input.profile.does_business_in_california}
              onChange={(event) => setProfile(setInput, { does_business_in_california: event.target.checked })}
              type="checkbox"
            />
            <span>Does business in California</span>
          </label>
        </div>

        <Button tone="primary" busy={loading} onClick={onCheck}>
          Scope reporting obligations
        </Button>
        <div className="hero-actions">
          {reportFormats.map((format) => (
            <Button
              key={format}
              tone={format === 'pdf' ? 'soft' : 'ghost'}
              disabled={!selectedScenario}
              onClick={() => onDownloadReport(format)}
              type="button"
            >
              {format.toUpperCase()} report
            </Button>
          ))}
        </div>
      </Panel>

      <div className="stacked-panels">
        {report ? (
          <>
            {/* No overall dial: averaging a methodology, a certifiable management
                system and several statutes produced a number that meant nothing. */}
            <Panel className="highlight-panel">
              <span className="eyebrow">Mandatory frameworks</span>
              <strong>{report.mandatory_frameworks.length}</strong>
              <p>
                {/* The zero case is stated as "none determined mandatory", never as
                    "nothing binds you" — the latter is a negative obligation claim,
                    and it is only ever safe when every framework was actually scoped. */}
                {report.mandatory_frameworks.length
                  ? report.mandatory_frameworks.join(', ')
                  : report.profile_complete
                    ? 'No framework in this region was determined mandatory for this profile.'
                    : report.profile_note}
              </p>
            </Panel>
            <Panel>
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">Obligation scoping</span>
                  <h3>Framework applicability</h3>
                </div>
                {report.frameworks_as_of ? (
                  <Badge tone="neutral">Data as of {report.frameworks_as_of}</Badge>
                ) : null}
              </div>
              <div className="stack-list">
                {report.checks.map((check) => (
                  <article key={check.framework_key || check.framework} className="framework-card">
                    <div className="framework-header">
                      <strong>{check.framework}</strong>
                      <span className="framework-chips">
                        <Badge tone={appliesTone(check.applies)}>
                          {APPLIES_LABELS[check.applies] ?? labelize(check.applies)}
                        </Badge>
                        <Badge tone="neutral">
                          {FRAMEWORK_STATUS_LABELS[check.status] ?? labelize(check.status)}
                        </Badge>
                      </span>
                    </div>
                    <p className="framework-meta">
                      As of {check.as_of || 'n/a'}
                      {check.first_reporting_fy ? ` · First reporting FY${check.first_reporting_fy}` : ''}
                      {check.scope3_required === null
                        ? ''
                        : ` · Scope 3 ${check.scope3_required ? 'required' : 'not required'}`}
                    </p>
                    {check.reason ? <p className="framework-reason">{check.reason}</p> : null}
                    {/* A completeness bar only where the tool can actually assess one —
                        never for ISO 20121 or a statutory scoping decision. Labelled,
                        so the bar reads as inventory completeness and not as conformance. */}
                    {check.score_pct !== null ? (
                      <>
                        <p className="framework-meta">
                          Inventory completeness {check.score_pct.toFixed(0)}%
                          {check.readiness ? ` · ${labelize(check.readiness)}` : ''}
                        </p>
                        <div className="framework-score">
                          <span style={{ width: `${check.score_pct}%` }} />
                        </div>
                      </>
                    ) : null}
                    {check.clause_checklist.length ? (
                      <div className="framework-list">
                        <strong>Clause evidence checklist</strong>
                        {check.clause_checklist.map((clause) => (
                          <p key={clause.clause}>
                            <b>{clause.clause}</b> — {clause.requirement} ({labelize(clause.evidence_status)})
                          </p>
                        ))}
                      </div>
                    ) : null}
                    {check.gaps.length ? (
                      <div className="framework-list">
                        <strong>Gaps</strong>
                        {check.gaps.map((gap) => (
                          <p key={gap}>{gap}</p>
                        ))}
                      </div>
                    ) : null}
                    {check.recommendations.length ? (
                      <div className="framework-list">
                        <strong>Recommendations</strong>
                        {check.recommendations.map((recommendation) => (
                          <p key={recommendation}>{recommendation}</p>
                        ))}
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
              {report.disclaimer ? <p className="muted-note">{report.disclaimer}</p> : null}
            </Panel>
          </>
        ) : (
          <EmptyState
            title="No scoping result yet"
            body="Enter the reporting profile and run the check to see which frameworks bind this entity, and why."
            className="compact-empty-state"
          />
        )}
      </div>
    </div>
  )
}

interface DataViewProps {
  selectedScenario: Scenario | null
  agentStatus: AgentStatus[]
  agentHistory: AgentRun[]
  agentsRunning: boolean
  isAdmin: boolean
  onDownload: (path: string, filename: string, auth?: boolean) => void
  onDownloadReport: (format: ScenarioReportFormat) => void
  onRefreshStatus: () => void
  onForceRefresh: () => void
}

export function DataView({
  selectedScenario,
  agentStatus,
  agentHistory,
  agentsRunning,
  isAdmin,
  onDownload,
  onDownloadReport,
  onRefreshStatus,
  onForceRefresh,
}: DataViewProps) {
  const reportFormats: ScenarioReportFormat[] = ['pdf', 'csv', 'xlsx', 'json']
  const downloadCards = [
    ['/api/exports/scenarios.xlsx', 'scenarios.xlsx', 'Scenarios (Excel)', true],
    ['/api/exports/scenarios.json', 'scenarios.json', 'Scenarios (JSON)', true],
    ['/api/exports/emission-factors.xlsx', 'emission-factors.xlsx', 'Emission Factors (Excel)', true],
    ['/api/exports/emission-factors.json', 'emission-factors.json', 'Emission Factors (JSON)', true],
    ['/api/exports/agent-runs.xlsx', 'agent-runs.xlsx', 'Agent Runs (Excel)', true],
  ] as const

  return (
    <div className="workspace-grid">
      {selectedScenario ? (
        <Panel>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Scenario reports</span>
              <h3>{selectedScenario.name}</h3>
            </div>
            <Badge tone="fresh">{formatTons(selectedScenario.emissions.total_tco2e)}</Badge>
          </div>
          <p className="subtle-copy">
            Download the selected scenario as a PDF, CSV, Excel workbook, or JSON package.
          </p>
          <div className="hero-actions">
            {reportFormats.map((format) => (
              <Button
                key={format}
                tone={format === 'pdf' ? 'primary' : 'soft'}
                onClick={() => onDownloadReport(format)}
                type="button"
              >
                {format.toUpperCase()}
              </Button>
            ))}
          </div>
        </Panel>
      ) : null}

      <div className="download-grid">
        {downloadCards.map(([path, filename, label, auth]) => (
          <button key={filename} className="download-card" onClick={() => onDownload(path, filename, auth)} type="button">
            <span className="eyebrow">Export</span>
            <strong>{label}</strong>
            <p>{filename}</p>
          </button>
        ))}
      </div>

      <div className="analysis-grid">
        <Panel>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Agent status</span>
              <h3>OpenAI factor refresh</h3>
              {agentsRunning ? <p className="subtle-copy" role="status">Searching sources and saving validated results. This can take up to four minutes.</p> : null}
            </div>
            <div className="hero-actions">
              <Button tone="soft" onClick={onRefreshStatus}>
                Refresh
              </Button>
              {/* Agent runs are admin-only server-side (ADMIN_EMAILS allowlist). */}
              {isAdmin ? (
                <Button tone="primary" busy={agentsRunning} onClick={onForceRefresh}>
                  Force re-fetch
                </Button>
              ) : null}
            </div>
          </div>
          {agentStatus.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Agent</th>
                    <th>Category</th>
                    <th>Last run</th>
                    <th>Status</th>
                    <th>Cache</th>
                  </tr>
                </thead>
                <tbody>
                  {agentStatus.map((agent) => (
                    <tr key={agent.name}>
                      <td>{agent.name}</td>
                      <td>{agent.category}</td>
                      <td>{formatDateTime(agent.last_run ?? null)}</td>
                      <td>{agent.last_status ?? 'pending'}</td>
                      <td>{agent.cache_valid ? 'Valid' : 'Stale'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="subtle-copy">No agent data loaded yet.</p>
          )}
        </Panel>

        <Panel>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Run history</span>
              <h3>Latest agent activity</h3>
            </div>
          </div>
          {agentHistory.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Agent</th>
                    <th>Status</th>
                    <th>Run ID</th>
                    <th>Steps</th>
                    <th>Fetched</th>
                  </tr>
                </thead>
                <tbody>
                  {agentHistory.map((run) => (
                    <tr key={run.id}>
                      <td>{run.agent_name}</td>
                      <td>{run.status}</td>
                      <td>{run.run_id ? run.run_id.slice(0, 12) : '—'}</td>
                      <td>{run.num_steps ?? '—'}</td>
                      <td>{formatDateTime(run.fetched_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="subtle-copy">No run history loaded yet.</p>
          )}
        </Panel>
      </div>
    </div>
  )
}
