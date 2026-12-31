import type { ChartConfiguration } from 'chart.js'
import './dashboard.css'
import {
  EMISSION_CATEGORIES,
  QUICK_ACTIONS,
} from '../lib/constants'
import {
  bestScenario,
  buildFlowDiagram,
  estimatedReductionOpportunity,
  formatCurrency,
  formatKgPerAttendee,
  formatNumber,
  formatTons,
  intensityBand,
  labelize,
  scenarioGapToBest,
  scenarioRank,
  scope2DualCaption,
  selectedScenarioCategoryRows,
  selectedScenarioFactorRows,
  selectedScenarioOpportunityRows,
  selectedScenarioScopeRows,
  shortScenarioName,
  sortScenariosByTotal,
  topEmissionSource,
} from '../lib/format'
import { DATA_QUALITY_LABELS } from '../types'
import type {
  ComplianceReport,
  FinancialCalcState,
  FinancialResult,
  ReductionSuggestion,
  Scenario,
  TabId,
} from '../types'
import { Badge, Button, ChartSurface, EmptyState, MermaidSurface, MetricCard, Panel } from './primitives'

interface DashboardViewProps {
  scenarios: Scenario[]
  selectedScenario: Scenario | null
  suggestions: ReductionSuggestion[]
  financialCalc: FinancialCalcState
  financialResult: FinancialResult | null
  complianceReport: ComplianceReport | null
  onSelectScenario: (scenario: Scenario) => void
  onOpenTab: (tab: TabId) => void
  onLoadSuggestions: (scenario: Scenario) => void
}

export function DashboardView({
  scenarios,
  selectedScenario,
  suggestions,
  financialCalc,
  financialResult,
  complianceReport,
  onSelectScenario,
  onOpenTab,
  onLoadSuggestions,
}: DashboardViewProps) {
  if (!scenarios.length || !selectedScenario) {
    return (
      <div className="dashboard-empty">
        <section className="empty-command">
          <div>
            <span className="eyebrow">Carbon intelligence workspace</span>
            <h2>Start with one measured event baseline.</h2>
            <p>
              Build the first scenario, then CutCarbon will unlock portfolio analytics,
              reduction pathways, financial impact, offsets, and compliance outputs.
            </p>
          </div>
          <div className="hero-actions hero-actions-row">
            <Button tone="primary" onClick={() => onOpenTab('scenarios')}>
              Create scenario
            </Button>
            <Button tone="soft" onClick={() => onOpenTab('chat')}>
              Open AI assistant
            </Button>
          </div>
        </section>
        <div className="quick-actions">
          {QUICK_ACTIONS.map((action, index) => (
            <article key={action.title} className="quick-action-card">
              <span>{String(index + 1).padStart(2, '0')}</span>
              <strong>{action.title}</strong>
              <p>{action.body}</p>
            </article>
          ))}
        </div>
        <EmptyState
          title="No scenario data available"
          body="Create a baseline event or use the AI assistant to draft one from natural language."
        />
      </div>
    )
  }

  const sortedScenarios = sortScenariosByTotal(scenarios)
  const selectedCategories = selectedScenarioCategoryRows(selectedScenario)
  const categoryTotal = selectedCategories.reduce((sum, row) => sum + row.value, 0)
  const selectedScopes = selectedScenarioScopeRows(selectedScenario)
  const scope2Caption = scope2DualCaption(selectedScenario)
  const selectedOpportunities = selectedScenarioOpportunityRows(selectedScenario)
  const factorRows = selectedScenarioFactorRows(selectedScenario.factors_snapshot)
  const hotspot = topEmissionSource(selectedScenario)
  const best = bestScenario(scenarios)
  // Obligation scoping is a count of what binds, not a score — and a report run
  // without a reporting profile determines nothing at all.
  const mandatoryFrameworks =
    complianceReport && complianceReport.profile_complete
      ? complianceReport.mandatory_frameworks.length
      : null

  const portfolioConfig: ChartConfiguration<'bar' | 'line'> | null = sortedScenarios.length
    ? {
        type: 'bar',
        data: {
          labels: sortedScenarios.map((scenario) => shortScenarioName(scenario.name)),
          datasets: [
            {
              type: 'bar',
              label: 'Total tCO2e',
              data: sortedScenarios.map((scenario) => Number(scenario.emissions.total_tco2e.toFixed(3))),
              backgroundColor: sortedScenarios.map((scenario) =>
                scenario.scenario_id === selectedScenario.scenario_id ? 'rgba(20,111,72,0.72)' : 'rgba(20,111,72,0.14)',
              ),
              borderColor: 'rgba(20,111,72,0.35)',
              borderRadius: 6,
              borderWidth: 0,
              yAxisID: 'y',
            },
            {
              type: 'line',
              label: 'kg / attendee',
              data: sortedScenarios.map((scenario) =>
                Number((scenario.emissions.per_attendee_tco2e * 1000).toFixed(1)),
              ),
              borderColor: '#247b92',
              tension: 0.4,
              borderDash: [5, 4],
              pointRadius: 3,
              pointBackgroundColor: '#247b92',
              yAxisID: 'y1',
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: {
              labels: { color: '#647268', boxWidth: 10, padding: 16 },
            },
          },
          scales: {
            x: {
              ticks: { color: '#647268', font: { size: 11 } },
              grid: { display: false },
              border: { display: false },
            },
            y: {
              ticks: {
                color: '#146f48',
                font: { size: 11 },
                callback: (value) => `${value} t`,
              },
              grid: { color: '#dce4d8' },
              border: { display: false },
            },
            y1: {
              position: 'right',
              ticks: {
                color: '#247b92',
                font: { size: 11 },
                callback: (value) => `${value} kg`,
              },
              grid: { drawOnChartArea: false },
              border: { display: false },
            },
          },
        },
      }
    : null

  const stackConfig: ChartConfiguration<'bar'> | null = sortedScenarios.length
    ? {
        type: 'bar',
        data: {
          labels: sortedScenarios.map((scenario) => shortScenarioName(scenario.name)),
          datasets: EMISSION_CATEGORIES.map((category) => ({
            label: category.label,
            data: sortedScenarios.map((scenario) =>
              Number((scenario.emissions[category.key as keyof typeof scenario.emissions] as number).toFixed(3)),
            ),
            backgroundColor: category.color,
            borderRadius: 4,
            borderSkipped: false,
          })),
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          indexAxis: 'y',
          plugins: {
            legend: {
              labels: { color: '#647268', boxWidth: 10, padding: 16 },
            },
          },
          scales: {
            x: {
              stacked: true,
              ticks: { color: '#647268', font: { size: 11 }, callback: (value) => `${value} t` },
              grid: { color: '#dce4d8' },
              border: { display: false },
            },
            y: {
              stacked: true,
              ticks: { color: '#647268', font: { size: 11 } },
              grid: { display: false },
              border: { display: false },
            },
          },
        },
      }
    : null

  const mixConfig: ChartConfiguration<'doughnut'> | null = selectedCategories.length
    ? {
        type: 'doughnut',
        data: {
          labels: selectedCategories.map((row) => row.label),
          datasets: [
            {
              data: selectedCategories.map((row) => row.value),
              backgroundColor: selectedCategories.map((row) => row.color),
              borderWidth: 0,
              hoverOffset: 8,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (item) => formatTons(item.parsed, 3),
              },
            },
          },
        },
      }
    : null

  const scopeConfig: ChartConfiguration<'bar'> | null = selectedScopes.length
    ? {
        type: 'bar',
        data: {
          labels: selectedScopes.map((row) => row.label),
          datasets: [
            {
              data: selectedScopes.map((row) => row.value),
              backgroundColor: selectedScopes.map((row) => row.color),
              borderRadius: 8,
              borderSkipped: false,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          indexAxis: 'y',
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                // The Scope 2 bar shows one basis; its tooltip carries the other.
                afterLabel: (item) => selectedScopes[item.dataIndex]?.note ?? '',
              },
            },
          },
          scales: {
            x: {
              ticks: { color: '#647268', font: { size: 11 }, callback: (value) => `${value} t` },
              grid: { color: '#dce4d8' },
              border: { display: false },
            },
            y: {
              ticks: { color: '#647268', font: { size: 11 } },
              grid: { display: false },
              border: { display: false },
            },
          },
        },
      }
    : null

  const opportunityConfig: ChartConfiguration<'bar'> | null = selectedOpportunities.length
    ? {
        type: 'bar',
        data: {
          labels: selectedOpportunities.map((row) => row.label),
          datasets: [
            {
              label: 'Illustrative tCO2e reduction',
              data: selectedOpportunities.map((row) => row.value),
              backgroundColor: selectedOpportunities.map((row) => row.color),
              borderRadius: 8,
              borderSkipped: false,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: '#647268', font: { size: 11 }, callback: (value) => `${value} t` }, grid: { color: '#dce4d8' }, border: { display: false } },
            y: { ticks: { color: '#647268', font: { size: 11 } }, grid: { display: false }, border: { display: false } },
          },
        },
      }
    : null

  const factorConfig: ChartConfiguration<'bar'> | null = factorRows.length
    ? {
        type: 'bar',
        data: {
          labels: factorRows.map((row) => row.label),
          datasets: [
            {
              label: 'Applied factor',
              data: factorRows.map((row) => row.value),
              backgroundColor: factorRows.map((row) => row.color),
              borderRadius: 6,
              borderSkipped: false,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (context) => {
                  const row = factorRows[context.dataIndex]
                  return ` ${context.raw} ${row?.unit ?? ''}`
                },
              },
            },
          },
          scales: {
            x: {
              ticks: { color: '#647268', font: { size: 11 }, maxRotation: 25, autoSkip: true },
              grid: { display: false },
              border: { display: false },
            },
            y: { ticks: { color: '#647268', font: { size: 11 } }, grid: { color: '#dce4d8' }, border: { display: false } },
          },
        },
      }
    : null

  // The line stops at the residual footprint. It used to end on a hardcoded 0,
  // which drew a "net zero achieved" conclusion the model never produced.
  const illustrativeResidual = Math.max(
    selectedScenario.emissions.total_tco2e - estimatedReductionOpportunity(selectedScenario),
    0,
  )

  const pathwayConfig: ChartConfiguration<'line'> = {
    type: 'line',
    data: {
      labels: ['Current footprint', 'After illustrative cuts'],
      datasets: [
        {
          label: 'tCO2e',
          data: [selectedScenario.emissions.total_tco2e, illustrativeResidual],
          borderColor: '#146f48',
          backgroundColor: 'rgba(20,111,72,0.08)',
          fill: true,
          tension: 0.4,
          pointRadius: 4,
          pointBackgroundColor: '#146f48',
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: '#647268', font: { size: 11 } }, grid: { display: false }, border: { display: false } },
        y: { ticks: { color: '#647268', font: { size: 11 }, callback: (value) => `${value} t` }, grid: { color: '#dce4d8' }, border: { display: false } },
      },
    },
  }

  return (
    <div className="dashboard-canvas">
      <section className="dashboard-command-center">
        <div className="active-plan">
          <span className="eyebrow">Active event plan</span>
          <h2>{selectedScenario.name}</h2>
          <p>
            {selectedScenario.location} · {labelize(selectedScenario.event_type)} · {selectedScenario.attendees} attendees
          </p>
          <div className="active-plan-ledger">
            <div>
              <span>Largest source</span>
              <strong>{categoryTotal ? `${hotspot.label} · ${formatNumber(100 * hotspot.value / categoryTotal, 1)}%` : 'No emissions'}</strong>
            </div>
            <div>
              <span>Portfolio rank</span>
              <strong>#{scenarioRank(selectedScenario, scenarios)} of {scenarios.length}</strong>
            </div>
            <div>
              <span>Intensity band</span>
              <strong>{intensityBand(selectedScenario)}</strong>
            </div>
            <div>
              <span>Data quality</span>
              <strong>{DATA_QUALITY_LABELS[selectedScenario.emissions.data_quality] ?? DATA_QUALITY_LABELS.modelled}</strong>
            </div>
          </div>
          <div className="hero-actions hero-actions-row">
            <Button tone="soft" onClick={() => onOpenTab('scenarios')}>
              Edit scenario
            </Button>
            <Button tone="primary" onClick={() => onOpenTab('financial')}>
              Model savings
            </Button>
            <Button tone="ghost" onClick={() => onLoadSuggestions(selectedScenario)}>
              Load reductions
            </Button>
          </div>
        </div>

        <div className="scenario-queue">
          <div className="scenario-picker-head">
            <span className="eyebrow">Lowest emissions first</span>
            <span>{sortedScenarios.length} saved</span>
          </div>
          <div className="scenario-chip-row" role="group" aria-label="Select a scenario">
            {sortedScenarios.map((scenario, index) => (
              <button
                key={scenario.scenario_id}
                aria-pressed={scenario.scenario_id === selectedScenario.scenario_id}
                title={scenario.name}
                className={scenario.scenario_id === selectedScenario.scenario_id ? 'scenario-chip is-active' : 'scenario-chip'}
                onClick={() => onSelectScenario(scenario)}
                type="button"
              >
                <span className="scenario-position" aria-hidden="true">
                  {scenario.scenario_id === selectedScenario.scenario_id ? '✓' : index + 1}
                </span>
                <span>{scenario.name}</span>
                <small>{formatTons(scenario.emissions.total_tco2e)}</small>
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="metric-grid metric-ledger">
        <MetricCard
          eyebrow="Current total"
          value={formatTons(selectedScenario.emissions.total_tco2e, 3)}
          detail="Absolute event footprint"
        />
        <MetricCard
          eyebrow="Intensity / attendee"
          value={formatKgPerAttendee(selectedScenario.emissions.per_attendee_tco2e)}
          detail="Per attendee emissions efficiency"
          tone="cyan"
        />
        <MetricCard
          eyebrow="Gap to best"
          value={`${formatNumber(scenarioGapToBest(selectedScenario, scenarios), 1)}%`}
          detail={best ? `Best current plan: ${best.name}` : 'No portfolio baseline'}
          tone="amber"
        />
        <MetricCard
          eyebrow="Reduction opportunity (illustrative)"
          value={formatTons(estimatedReductionOpportunity(selectedScenario))}
          detail="Illustrative default fractions — load Suggestions for the modelled plan"
          tone="rose"
        />
      </div>

      <div className="analysis-grid">
        <Panel>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Portfolio comparison</span>
              <h3>Scenario scorecard</h3>
            </div>
            <p>Lowest total emissions rank first. The active scenario stays highlighted.</p>
          </div>
          <ChartSurface config={portfolioConfig} empty="Create at least one scenario to compare totals." />
        </Panel>

        <Panel>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Category view</span>
              <h3>Category stack across all scenarios</h3>
            </div>
            <p>Travel, energy, catering, waste, and production compared side by side.</p>
          </div>
          <ChartSurface config={stackConfig} empty="Create at least one scenario to unlock comparison analytics." />
        </Panel>
      </div>

      <div className="analysis-grid analysis-grid-tight">
        <Panel>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Selected mix</span>
              <h3>Category breakdown</h3>
            </div>
          </div>
          <ChartSurface config={mixConfig} empty="No category data for this scenario." height={170} />
          {mixConfig && (
            <ul className="category-shares">
              {selectedCategories.map((row) => (
                <li key={row.key}>
                  <span style={{ backgroundColor: row.color }} />
                  {row.label}
                  <strong>{formatNumber(100 * row.value / categoryTotal, 1)}%</strong>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">GHG scopes</span>
              <h3>Scope distribution</h3>
            </div>
            {scope2Caption ? <p>{scope2Caption}</p> : null}
          </div>
          <ChartSurface config={scopeConfig} empty="Scope data not available yet." height={260} />
        </Panel>

        <Panel>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Abatement model</span>
              <h3>Reduction opportunity (illustrative)</h3>
            </div>
            <p>Illustrative default fractions per category — load Suggestions for the modelled plan.</p>
          </div>
          <ChartSurface config={opportunityConfig} empty="No illustrative reductions available yet." height={260} />
        </Panel>
      </div>

      <div className="analysis-grid">
        <Panel>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Pathway</span>
              <h3>Illustrative reduction pathway</h3>
            </div>
            <p>
              Illustrative only — built from default per-category abatement fractions, not a modelled plan. The line
              ends at the residual footprint, not at zero. Load Suggestions for the modelled reductions.
            </p>
          </div>
          <ChartSurface config={pathwayConfig} empty="Pathway data unavailable." />
        </Panel>

        <Panel>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Decision signals</span>
              <h3>What matters most right now</h3>
            </div>
          </div>
          <div className="signal-grid">
            <article className="signal-card">
              <span className="eyebrow">Primary hotspot</span>
              <strong>{hotspot.label}</strong>
              <p>{formatTons(hotspot.value)}</p>
            </article>
            <article className="signal-card">
              <span className="eyebrow">Scenario rank</span>
              <strong>#{scenarioRank(selectedScenario, scenarios)} of {scenarios.length}</strong>
              <p>Ranked by lowest total emissions.</p>
            </article>
            <article className="signal-card">
              <span className="eyebrow">Savings signal</span>
              <strong>
                {financialResult && financialCalc.linked_scenario_id === selectedScenario.scenario_id
                  ? formatCurrency(financialResult.total_financial_savings_usd)
                  : '—'}
              </strong>
              <p>
                {financialResult && financialCalc.linked_scenario_id === selectedScenario.scenario_id
                  ? 'From linked financial analysis.'
                  : 'Run financial analysis for a real estimate.'}
              </p>
            </article>
            <article className="signal-card">
              <span className="eyebrow">Mandatory frameworks</span>
              <strong>{mandatoryFrameworks === null ? 'Scope obligations' : mandatoryFrameworks}</strong>
              <p>
                {mandatoryFrameworks === null
                  ? 'Enter a reporting profile on the Compliance tab to scope them.'
                  : 'Frameworks determined mandatory for the reporting profile you entered.'}
              </p>
            </article>
          </div>
        </Panel>
      </div>

      <div className="analysis-grid">
        <Panel>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Factor snapshot</span>
              <h3>Applied emission factors</h3>
            </div>
            <p>
              {selectedScenario.factors_snapshot?.ef_version
                ? `Emission factors v${String(selectedScenario.factors_snapshot.ef_version)}`
                : 'Latest factor snapshot when available.'}
            </p>
          </div>
          <ChartSurface
            config={factorConfig}
            empty="Factor snapshot unavailable. Run factor refresh to populate this view."
            height={260}
          />
        </Panel>

        <Panel>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Flow</span>
              <h3>Emission flow diagram</h3>
            </div>
            <Button tone="soft" onClick={() => onLoadSuggestions(selectedScenario)}>
              Load reduction moves
            </Button>
          </div>
          <MermaidSurface
            diagram={buildFlowDiagram(selectedScenario)}
            empty="Select a scenario to generate its flow diagram."
          />
        </Panel>
      </div>

      {selectedScenario.benchmark ? (
        <Panel>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Benchmarking</span>
              <h3>Industry positioning</h3>
            </div>
            <p>Quick comparison against typical and best-practice event intensity.</p>
          </div>
          <div className="benchmark-grid">
            <article className="benchmark-card">
              <span className="eyebrow">Your footprint / attendee / day</span>
              <strong>{formatTons(selectedScenario.benchmark.your_per_attendee_day, 3)}</strong>
            </article>
            <article className="benchmark-card">
              <span className="eyebrow">Industry typical</span>
              <strong>{formatTons(selectedScenario.benchmark.industry_typical, 3)}</strong>
            </article>
            <article className="benchmark-card">
              <span className="eyebrow">Best practice</span>
              <strong>{formatTons(selectedScenario.benchmark.industry_best_practice, 3)}</strong>
            </article>
            <article className="benchmark-card">
              <span className="eyebrow">Position</span>
              <strong>{selectedScenario.benchmark.percentile_rank}</strong>
            </article>
          </div>
        </Panel>
      ) : null}

      {suggestions.length ? (
        <Panel>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Reduction moves</span>
              <h3>Top suggestions for the active scenario</h3>
            </div>
            <Badge tone="amber">Target: -30%</Badge>
          </div>
          <div className="suggestion-grid">
            {suggestions.map((suggestion) => (
              <article key={suggestion.action} className="suggestion-card">
                <div className="suggestion-meta">
                  <Badge
                    tone={
                      suggestion.difficulty === 'easy'
                        ? 'fresh'
                        : suggestion.difficulty === 'medium'
                          ? 'amber'
                          : 'rose'
                    }
                  >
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
    </div>
  )
}
