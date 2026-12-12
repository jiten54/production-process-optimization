import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  BarChart3,
  ClipboardList,
  FolderCode,
  GitCompare,
  Menu,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  BeforeAfterComparisonChart,
  DailyOutputTrendChart,
  DowntimeParetoChart,
  DowntimeRejectionChart,
  StageVolumeAchievementChart,
} from './components/Charts';
import { DeliverablesView } from './components/DeliverablesView';
import { WorkflowPipeline } from './components/WorkflowPipeline';
import type { ComputedShiftLog, ScenarioType } from './types/production';
import {
  buildCausePareto,
  extractDailyLineOutput,
  parseCsvLogs,
  summarizeStages,
} from './utils/csvParser';

type NavView =
  | 'overview'
  | 'bottlenecks'
  | 'comparison'
  | 'logs'
  | 'deliverables';

const NAV_ITEMS: { id: NavView; label: string; icon: typeof BarChart3 }[] = [
  { id: 'overview', label: 'Overview & KPIs', icon: BarChart3 },
  { id: 'bottlenecks', label: 'Bottleneck Analysis', icon: AlertTriangle },
  { id: 'comparison', label: 'Before vs. After', icon: GitCompare },
  { id: 'logs', label: 'Shift Logs Explorer', icon: ClipboardList },
  { id: 'deliverables', label: 'Figures & Deliverables', icon: FolderCode },
];

const RECOMMENDATIONS = [
  {
    title: '01. Zero-Point Palletization & SMED Setup Reduction',
    target: 'Stage 2: CNC Machining & Stage 4: Grinding & Assembly',
    finding:
      'Manual chuck re-zeroing (705 min) and manual fixture changeovers (512 min) account for 1,217 minutes of lost run time across 22 shifts.',
    action:
      'Replace manual 3-jaw alignment with repeatable zero-point hydraulic sub-plates and pre-stage the next batch fixture externally while the spindle is running.',
    expectedEffect: 'Targets a 55%–62% reduction in changeover & re-zeroing downtime (simulated).',
  },
  {
    title: '02. Predictive Tool-Life Indexing & Chip Auger Schedule',
    target: 'Stage 2: CNC Machining',
    finding:
      'Chip conveyor jams (755 min) and unplanned tool breakage (680 min) drove 20.3% total downtime and 4.02% scrap.',
    action:
      'Institute cycle-counter insert indexing at 80% rated tool life instead of run-to-failure, paired with a 5-minute mid-shift swarf auger inspection and high-pressure coolant flush.',
    expectedEffect: 'Eliminates unplanned spindle stops and halves tool-wear scrap (simulated).',
  },
  {
    title: '03. Automated Wheel Dressing & Poka-Yoke Seal Verification',
    target: 'Stage 4: Grinding & Assembly',
    finding:
      'Stage 4 logged a 6.09% rejection rate (243 defective units), primarily from bore surface chatter and misaligned seal press strokes.',
    action:
      'Program fixed wheel-dressing intervals every 45 parts, add in-process air-gage bore verification, and install a go/no-go poka-yoke nest ahead of the seal press.',
    expectedEffect: 'Lowers Stage 4 rejection rate from 6.09% toward ~2.1% (simulated).',
  },
  {
    title: '04. 25-Unit ConWIP Buffer Cap Ahead of CNC Machining',
    target: 'Stage 1 -> Stage 2 Hand-off',
    finding:
      'Stage 1 outputs 229.3 blanks/day while Stage 2 consumes 175.8, creating excess WIP buildup and masking Stage 3 upstream starvation.',
    action:
      'Cap upstream WIP with a 25-unit Constant Work-In-Process lane; redeploy Stage 1 operator time to Stage 2 external pallet staging once the lane reaches capacity.',
    expectedEffect: 'Balances serial flow and eliminates downstream WIP starvation (simulated).',
  },
];

export default function App() {
  const [activeView, setActiveView] = useState<NavView>('overview');
  const [scenario, setScenario] = useState<ScenarioType>('Baseline');
  const [selectedStage, setSelectedStage] = useState<string | null>(null);
  const [comparisonMetric, setComparisonMetric] = useState<
    'avg_daily_output' | 'downtime_pct' | 'rejection_rate_pct'
  >('avg_daily_output');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [baselineLogs, setBaselineLogs] = useState<ComputedShiftLog[]>([]);
  const [improvedLogs, setImprovedLogs] = useState<ComputedShiftLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Shift logs explorer state
  const [searchQuery, setSearchQuery] = useState('');
  const [logStageFilter, setLogStageFilter] = useState<string>('ALL');
  const [logScenarioFilter, setLogScenarioFilter] =
    useState<ScenarioType>('Baseline');

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      fetch('/data/production_logs_baseline.csv').then((r) => {
        if (!r.ok) throw new Error('Failed to load baseline CSV');
        return r.text();
      }),
      fetch('/data/production_logs_simulated_improved.csv').then((r) => {
        if (!r.ok) throw new Error('Failed to load simulated improved CSV');
        return r.text();
      }),
    ])
      .then(([bCsv, iCsv]) => {
        if (!active) return;
        setBaselineLogs(parseCsvLogs(bCsv));
        setImprovedLogs(parseCsvLogs(iCsv));
        setLoadError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Data loading error');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const baselineStages = useMemo(
    () => summarizeStages(baselineLogs),
    [baselineLogs]
  );
  const improvedStages = useMemo(
    () => summarizeStages(improvedLogs),
    [improvedLogs]
  );

  const activeLogs = scenario === 'Baseline' ? baselineLogs : improvedLogs;
  const activeStages = scenario === 'Baseline' ? baselineStages : improvedStages;

  const baselineDaily = useMemo(
    () => extractDailyLineOutput(baselineLogs),
    [baselineLogs]
  );
  const improvedDaily = useMemo(
    () => extractDailyLineOutput(improvedLogs),
    [improvedLogs]
  );
  const activeDaily = scenario === 'Baseline' ? baselineDaily : improvedDaily;

  const baselinePareto = useMemo(
    () => buildCausePareto(baselineLogs),
    [baselineLogs]
  );
  const activePareto = useMemo(
    () => buildCausePareto(activeLogs),
    [activeLogs]
  );

  // Aggregate line metrics for KPI strip
  const lineKpis = useMemo(() => {
    const calcSummary = (logs: ComputedShiftLog[], dailyPts: typeof baselineDaily) => {
      const totalPlanned = logs.reduce((s, r) => s + r.planned_quantity, 0);
      const totalActual = logs.reduce((s, r) => s + r.actual_quantity, 0);
      const totalRejected = logs.reduce((s, r) => s + r.rejected_units, 0);
      const totalDowntime = logs.reduce((s, r) => s + r.downtime_min, 0);
      const totalShift = logs.reduce((s, r) => s + r.total_shift_min, 0);
      const totalStdEarned = logs.reduce((s, r) => s + r.std_earned_minutes, 0);
      const totalProcessing = logs.reduce((s, r) => s + r.processing_time_min, 0);

      const avgDailyOutput =
        dailyPts.length > 0
          ? dailyPts.reduce((s, p) => s + p.good_output, 0) / dailyPts.length
          : 0;

      return {
        avgDailyOutput,
        achievementPct: totalPlanned > 0 ? (totalActual / totalPlanned) * 100 : 0,
        efficiencyPct:
          totalProcessing > 0 ? (totalStdEarned / totalProcessing) * 100 : 0,
        downtimePct: totalShift > 0 ? (totalDowntime / totalShift) * 100 : 0,
        avgStageDowntimeMin: logs.length > 0 ? totalDowntime / logs.length : 0,
        rejectionPct: totalActual > 0 ? (totalRejected / totalActual) * 100 : 0,
        totalRejected,
      };
    };

    const base = calcSummary(baselineLogs, baselineDaily);
    const imp = calcSummary(improvedLogs, improvedDaily);
    return {
      current: scenario === 'Baseline' ? base : imp,
      base,
      imp,
    };
  }, [baselineLogs, improvedLogs, baselineDaily, improvedDaily, scenario]);

  const filteredShiftLogs = useMemo(() => {
    const source =
      logScenarioFilter === 'Baseline' ? baselineLogs : improvedLogs;
    const q = searchQuery.trim().toLowerCase();

    return source.filter((row) => {
      if (logStageFilter !== 'ALL' && row.production_stage !== logStageFilter) {
        return false;
      }
      if (!q) return true;
      return (
        row.production_date.toLowerCase().includes(q) ||
        row.production_stage.toLowerCase().includes(q) ||
        row.primary_downtime_cause.toLowerCase().includes(q)
      );
    });
  }, [baselineLogs, improvedLogs, logScenarioFilter, logStageFilter, searchQuery]);

  const handleExportActiveCsv = () => {
    const rows =
      activeView === 'logs' ? filteredShiftLogs : activeLogs;
    if (rows.length === 0) return;

    const headers = [
      'production_date',
      'production_stage',
      'planned_quantity',
      'actual_quantity',
      'processing_time_min',
      'downtime_min',
      'rejected_units',
      'primary_downtime_cause',
      'scenario',
      'achievement_pct',
      'production_efficiency_pct',
      'downtime_pct',
      'rejection_rate_pct',
      'good_units',
    ];
    const lines = [
      headers.join(','),
      ...rows.map((r) =>
        [
          r.production_date,
          r.production_stage,
          r.planned_quantity,
          r.actual_quantity,
          r.processing_time_min,
          r.downtime_min,
          r.rejected_units,
          `"${r.primary_downtime_cause}"`,
          r.scenario,
          r.achievement_pct.toFixed(2),
          r.production_efficiency_pct.toFixed(2),
          r.downtime_pct.toFixed(2),
          r.rejection_rate_pct.toFixed(2),
          r.good_units,
        ].join(',')
      ),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `production_kpis_${
      activeView === 'logs' ? logScenarioFilter.toLowerCase() : scenario.toLowerCase()
    }.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const viewTitleMap: Record<NavView, string> = {
    overview: 'Operations Overview & KPIs',
    bottlenecks: 'Bottleneck Diagnostics & Recommendations',
    comparison: 'Before vs. After Scenario (Simulated)',
    logs: 'Shift Logs & KPI Data Grid',
    deliverables: 'Dashboard Figures & Deliverables',
  };

  const outputGainPct =
    lineKpis.base.avgDailyOutput > 0
      ? ((lineKpis.imp.avgDailyOutput - lineKpis.base.avgDailyOutput) /
          lineKpis.base.avgDailyOutput) *
        100
      : 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Mobile Drawer Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-14 px-5 border-b border-slate-200 flex items-center justify-between">
          <span className="font-bold text-base tracking-tight text-slate-900 whitespace-nowrap">
            LinePulse Operations
          </span>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-4 py-4 border-b border-slate-100">
          <div className="text-xs font-medium text-slate-500">
            Process Optimization Study
          </div>
          <div className="text-sm font-semibold text-slate-900 mt-0.5">
            Hydraulic Manifold Line
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Simulated · 22 Shifts · 5 Stages
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Dashboard sections">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveView(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-500 space-y-1.5">
          <div className="font-medium text-slate-700">Simulation Notice</div>
          <p className="leading-relaxed">
            All production logs and improvement gains are synthetically generated for portfolio analysis—not actual factory results.
          </p>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Top Header Bar */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-1 text-slate-600 hover:text-slate-900 rounded-md"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                Manufacturing Analytics
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 truncate">
                {viewTitleMap[activeView]}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportActiveCsv}
            disabled={loading || activeLogs.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowDownToLine className="h-3.5 w-3.5" />
            Export KPI CSV
          </button>
        </header>

        {/* Workspace Toolbar (Scenario Toggle & Metadata) */}
        <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="font-medium text-slate-900">
              Simulated Manufacturing Dataset
            </span>
            <span aria-hidden="true">·</span>
            <span>Oct 2026 (22 Working Shifts)</span>
            <span aria-hidden="true">·</span>
            <span>480 min / Shift</span>
            <span aria-hidden="true">·</span>
            <span>
              {scenario === 'Baseline'
                ? 'Viewing Baseline Operations'
                : 'Viewing Simulated Improved Scenario'}
            </span>
          </div>

          {(activeView === 'overview' || activeView === 'bottlenecks') && (
            <div
              className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start md:self-auto"
              role="group"
              aria-label="Select production scenario"
            >
              <button
                type="button"
                onClick={() => setScenario('Baseline')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  scenario === 'Baseline'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Baseline Operations
              </button>
              <button
                type="button"
                onClick={() => setScenario('Simulated_Improved')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  scenario === 'Simulated_Improved'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Simulated Improved
              </button>
            </div>
          )}
        </div>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto space-y-6">
          {loadError ? (
            <div className="bg-white border border-red-200 rounded-lg p-6 text-sm text-red-700">
              Error loading simulated shift datasets: {loadError}
            </div>
          ) : loading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-28 bg-white border border-slate-200 rounded-lg animate-pulse"
                  />
                ))}
              </div>
              <div className="h-64 bg-white border border-slate-200 rounded-lg animate-pulse" />
            </div>
          ) : (
            <>
              {/* VIEW 1: OVERVIEW & KPIS */}
              {activeView === 'overview' && (
                <div className="space-y-6">
                  {/* 4-Column KPI Strip */}
                  <section
                    aria-label="Key performance indicators"
                    className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
                  >
                    <div className="bg-white border border-slate-200 rounded-lg p-4">
                      <div className="text-xs font-medium text-slate-500">
                        Line Shippable Daily Output
                      </div>
                      <div className="mt-2 flex items-baseline gap-2">
                        <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                          {lineKpis.current.avgDailyOutput.toFixed(1)}
                        </span>
                        <span className="text-xs text-slate-500">
                          good units / day
                        </span>
                      </div>
                      <div className="mt-2 text-xs text-slate-600">
                        {scenario === 'Baseline'
                          ? 'Target: 210 units/day at Stage 5'
                          : `+${outputGainPct.toFixed(1)}% vs. baseline (simulated)`}
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-lg p-4">
                      <div className="text-xs font-medium text-slate-500">
                        Overall Plan Achievement
                      </div>
                      <div className="mt-2 flex items-baseline gap-2">
                        <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                          {lineKpis.current.achievementPct.toFixed(1)}%
                        </span>
                        <span className="text-xs text-slate-500">
                          eff: {lineKpis.current.efficiencyPct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="mt-2 text-xs text-slate-600">
                        {scenario === 'Baseline'
                          ? 'Stage 2 CNC drags line attainment to 76.3%'
                          : 'Balanced line attainment above 95% (simulated)'}
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-lg p-4">
                      <div className="text-xs font-medium text-slate-500">
                        Average Shift Downtime
                      </div>
                      <div className="mt-2 flex items-baseline gap-2">
                        <span
                          className={`text-2xl font-bold font-mono tabular-nums ${
                            lineKpis.current.downtimePct > 8
                              ? 'text-amber-700'
                              : 'text-slate-900'
                          }`}
                        >
                          {lineKpis.current.downtimePct.toFixed(1)}%
                        </span>
                        <span className="text-xs font-mono tabular-nums text-slate-500">
                          ({lineKpis.current.avgStageDowntimeMin.toFixed(1)} min/stage)
                        </span>
                      </div>
                      <div className="mt-2 text-xs text-slate-600">
                        {scenario === 'Baseline'
                          ? 'Stage 2 & 4 account for 64.5% of total stops'
                          : 'Reclaimed ~124.5 machine-min/day (simulated)'}
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-lg p-4">
                      <div className="text-xs font-medium text-slate-500">
                        Line Rejection Rate
                      </div>
                      <div className="mt-2 flex items-baseline gap-2">
                        <span
                          className={`text-2xl font-bold font-mono tabular-nums ${
                            lineKpis.current.rejectionPct > 2.5
                              ? 'text-red-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {lineKpis.current.rejectionPct.toFixed(2)}%
                        </span>
                        <span className="text-xs font-mono tabular-nums text-slate-500">
                          ({lineKpis.current.totalRejected} scrap units)
                        </span>
                      </div>
                      <div className="mt-2 text-xs text-slate-600">
                        {scenario === 'Baseline'
                          ? 'Highest scrap at Stage 4 Grinding (6.09%)'
                          : 'Scrap reduced by 239 units/month (simulated)'}
                      </div>
                    </div>
                  </section>

                  {/* 5-Stage Serial Workflow Diagram */}
                  <WorkflowPipeline
                    stages={activeStages}
                    scenario={scenario}
                    selectedStage={selectedStage}
                    onSelectStage={setSelectedStage}
                  />

                  {/* Primary Chart Grid */}
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                    <section className="bg-white border border-slate-200 rounded-lg p-5">
                      <h3 className="text-sm font-semibold text-slate-900">
                        Planned vs. Actual Production & Achievement %
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5 mb-4">
                        Cumulative volume across 22 shifts · Red indicates stage below 80% attainment
                      </p>
                      <StageVolumeAchievementChart
                        stages={activeStages}
                        selectedStage={selectedStage}
                      />
                    </section>

                    <section className="bg-white border border-slate-200 rounded-lg p-5">
                      <h3 className="text-sm font-semibold text-slate-900">
                        Daily Shippable Line Output Trajectory
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5 mb-4">
                        Stage 5 Final Inspection good units packed per 8-hour shift
                      </p>
                      <DailyOutputTrendChart
                        baselinePoints={activeDaily}
                        showComparison={false}
                      />
                    </section>
                  </div>

                  {/* Stage KPI Summary Table & Formula Reference */}
                  <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">
                          Stage-Level Operational Metrics ({scenario === 'Baseline' ? 'Baseline' : 'Simulated Improved'})
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Weighted totals across 22 working shifts (480 min scheduled, 450 min net target per shift)
                        </p>
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                            <th className="py-2.5 px-4 font-semibold">Production Stage</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Planned</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Actual</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Daily Good</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Achievement</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Efficiency</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Downtime</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Rejection</th>
                            <th className="py-2.5 px-4 font-semibold">Flow Diagnosis</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {activeStages
                            .filter(
                              (s) =>
                                !selectedStage || s.production_stage === selectedStage
                            )
                            .map((st) => (
                              <tr
                                key={st.production_stage}
                                className="hover:bg-slate-50/80 transition-colors"
                              >
                                <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                                  {st.production_stage}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                                  {st.planned_total.toLocaleString()}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                                  {st.actual_total.toLocaleString()}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                                  {st.avg_daily_output.toFixed(1)}
                                </td>
                                <td
                                  className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${
                                    st.achievement_pct < 80
                                      ? 'text-red-700'
                                      : 'text-slate-900'
                                  }`}
                                >
                                  {st.achievement_pct.toFixed(1)}%
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                                  {st.production_efficiency_pct.toFixed(1)}%
                                </td>
                                <td
                                  className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                                    st.downtime_pct >= 12
                                      ? 'text-amber-700 font-semibold'
                                      : 'text-slate-700'
                                  }`}
                                >
                                  {st.downtime_pct.toFixed(1)}% ({st.avg_daily_downtime_min.toFixed(0)}m)
                                </td>
                                <td
                                  className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                                    st.rejection_rate_pct >= 4
                                      ? 'text-red-700 font-semibold'
                                      : 'text-slate-700'
                                  }`}
                                >
                                  {st.rejection_rate_pct.toFixed(2)}%
                                </td>
                                <td className="py-2.5 px-4 whitespace-nowrap text-slate-700">
                                  {st.constraint_label}
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  {/* Industrial KPI Formulas Reference */}
                  <section className="bg-white border border-slate-200 rounded-lg p-5">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Standardized KPI Calculation Formulas
                    </h3>
                    <div className="mt-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                      <div className="p-3 bg-slate-50 rounded border border-slate-200/80">
                        <div className="font-semibold text-slate-900">
                          Production Achievement %
                        </div>
                        <div className="font-mono text-slate-700 mt-1">
                          (Actual Qty / Planned Qty) × 100
                        </div>
                      </div>
                      <div className="p-3 bg-slate-50 rounded border border-slate-200/80">
                        <div className="font-semibold text-slate-900">
                          Production Efficiency %
                        </div>
                        <div className="font-mono text-slate-700 mt-1">
                          (Actual Qty × (450 / Planned)) / Processing Min × 100
                        </div>
                      </div>
                      <div className="p-3 bg-slate-50 rounded border border-slate-200/80">
                        <div className="font-semibold text-slate-900">
                          Downtime % & Rejection Rate %
                        </div>
                        <div className="font-mono text-slate-700 mt-1">
                          DT / (Proc + DT) × 100 · Rejected / Actual × 100
                        </div>
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {/* VIEW 2: BOTTLENECK ANALYSIS & RECOMMENDATIONS */}
              {activeView === 'bottlenecks' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                    <section className="bg-white border border-slate-200 rounded-lg p-5">
                      <h2 className="text-sm font-semibold text-slate-900">
                        Downtime % vs. Rejection Rate % by Stage
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5 mb-4">
                        Identifies capacity downtime constraints (Stage 2) vs. quality scrap constraints (Stage 4)
                      </p>
                      <DowntimeRejectionChart stages={activeStages} />
                    </section>

                    <section className="bg-white border border-slate-200 rounded-lg p-5">
                      <h2 className="text-sm font-semibold text-slate-900">
                        Root-Cause Downtime Pareto (Top Causes)
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5 mb-4">
                        Cumulative downtime minutes over 22 shifts · Red bars highlight Stage 2 & Stage 4 constraints
                      </p>
                      <DowntimeParetoChart causes={activePareto} />
                    </section>
                  </div>

                  {/* Bottleneck Severity Ranking Table */}
                  <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-200">
                      <h3 className="text-sm font-semibold text-slate-900">
                        Bottleneck Severity Ranking & Root-Cause Evidence
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Severity index weights plan gap (45%), shift downtime % (35%), and rejection impact (20%)
                      </p>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                            <th className="py-2.5 px-4 font-semibold">Stage</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Severity Index</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Plan Gap</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Total Downtime</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Rejected Units</th>
                            <th className="py-2.5 px-4 font-semibold">Constraint Classification</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {[...baselineStages]
                            .sort(
                              (a, b) =>
                                b.bottleneck_severity_index -
                                a.bottleneck_severity_index
                            )
                            .map((st) => (
                              <tr key={st.production_stage} className="hover:bg-slate-50/70">
                                <td className="py-2.5 px-4 font-medium text-slate-900">
                                  {st.production_stage}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                                  {st.bottleneck_severity_index.toFixed(2)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                                  {st.plan_gap_pct.toFixed(1)}%
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                                  {st.downtime_min_total.toLocaleString()} min
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                                  {st.rejected_total.toLocaleString()} units
                                </td>
                                <td className="py-2.5 px-4 font-medium text-slate-800">
                                  {st.constraint_label}
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  {/* Practical Improvement Recommendations */}
                  <section className="space-y-3">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">
                        Practical Engineering & Lean Process Recommendations
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Targeted corrective actions mapped directly to the top baseline Pareto causes
                      </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {RECOMMENDATIONS.map((rec) => (
                        <div
                          key={rec.title}
                          className="bg-white border border-slate-200 rounded-lg p-5 space-y-2.5"
                        >
                          <div className="text-xs font-medium text-blue-700">
                            {rec.target}
                          </div>
                          <h4 className="text-sm font-semibold text-slate-900">
                            {rec.title}
                          </h4>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            <span className="font-semibold text-slate-800">
                              Data Finding:{' '}
                            </span>
                            {rec.finding}
                          </p>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            <span className="font-semibold text-slate-800">
                              Recommended Countermeasure:{' '}
                            </span>
                            {rec.action}
                          </p>
                          <div className="pt-2 border-t border-slate-100 text-xs font-medium text-teal-800">
                            {rec.expectedEffect}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              )}

              {/* VIEW 3: BEFORE VS. AFTER (SIMULATED) */}
              {activeView === 'comparison' && (
                <div className="space-y-6">
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
                    <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
                    <div className="text-xs text-amber-950 space-y-1">
                      <div className="font-semibold text-sm">
                        Simulated Improvement Scenario — Hypothetical Outcomes Only
                      </div>
                      <p className="leading-relaxed">
                        The post-improvement dataset models theoretical throughput, downtime, and scrap reductions following SMED quick-changeover, predictive tool indexing, and poka-yoke seal verification. These results are simulated projections for portfolio analysis and do not represent actual factory performance.
                      </p>
                    </div>
                  </div>

                  {/* Comparison Summary Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-slate-200 rounded-lg p-4">
                      <div className="text-xs text-slate-500">
                        Daily Shippable Output (Simulated)
                      </div>
                      <div className="mt-2 font-mono tabular-nums text-lg font-bold text-slate-900">
                        {lineKpis.base.avgDailyOutput.toFixed(1)} →{' '}
                        <span className="text-teal-700">
                          {lineKpis.imp.avgDailyOutput.toFixed(1)}
                        </span>{' '}
                        <span className="text-xs font-normal text-slate-500">
                          units/d
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-medium text-teal-700">
                        +{outputGainPct.toFixed(1)}% simulated gain
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-lg p-4">
                      <div className="text-xs text-slate-500">
                        Stage 2 Bottleneck Downtime (Simulated)
                      </div>
                      <div className="mt-2 font-mono tabular-nums text-lg font-bold text-slate-900">
                        {baselineStages[1]?.downtime_pct.toFixed(1)}% →{' '}
                        <span className="text-teal-700">
                          {improvedStages[1]?.downtime_pct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-medium text-teal-700">
                        97.3m → 36.6m per shift (simulated)
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-lg p-4">
                      <div className="text-xs text-slate-500">
                        Stage 4 Rejection Rate (Simulated)
                      </div>
                      <div className="mt-2 font-mono tabular-nums text-lg font-bold text-slate-900">
                        {baselineStages[3]?.rejection_rate_pct.toFixed(2)}% →{' '}
                        <span className="text-teal-700">
                          {improvedStages[3]?.rejection_rate_pct.toFixed(2)}%
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-medium text-teal-700">
                        -3.93 pts scrap reduction (simulated)
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-lg p-4">
                      <div className="text-xs text-slate-500">
                        Line-Wide Rejection Rate (Simulated)
                      </div>
                      <div className="mt-2 font-mono tabular-nums text-lg font-bold text-slate-900">
                        {lineKpis.base.rejectionPct.toFixed(2)}% →{' '}
                        <span className="text-teal-700">
                          {lineKpis.imp.rejectionPct.toFixed(2)}%
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-medium text-teal-700">
                        239 fewer rejected units / 22 shifts
                      </div>
                    </div>
                  </div>

                  {/* Interactive Before vs After Charts */}
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                    <section className="bg-white border border-slate-200 rounded-lg p-5">
                      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">
                            Stage-by-Stage Before vs. After (Simulated)
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Select metric to compare Baseline vs. Simulated Improved
                          </p>
                        </div>
                        <div className="inline-flex items-center p-1 bg-slate-100 rounded-md">
                          {(
                            [
                              ['avg_daily_output', 'Daily Output'],
                              ['downtime_pct', 'Downtime %'],
                              ['rejection_rate_pct', 'Rejection %'],
                            ] as const
                          ).map(([key, label]) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setComparisonMetric(key)}
                              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                                comparisonMetric === key
                                  ? 'bg-white text-slate-900 shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <BeforeAfterComparisonChart
                        baselineStages={baselineStages}
                        improvedStages={improvedStages}
                        metric={comparisonMetric}
                      />
                    </section>

                    <section className="bg-white border border-slate-200 rounded-lg p-5">
                      <h3 className="text-sm font-semibold text-slate-900 mb-1">
                        Daily Shippable Output: Baseline vs. Simulated Improved
                      </h3>
                      <p className="text-xs text-slate-500 mb-4">
                        22-day End-of-Line (Stage 5) good units per shift comparison
                      </p>
                      <DailyOutputTrendChart
                        baselinePoints={baselineDaily}
                        improvedPoints={improvedDaily}
                        showComparison={true}
                      />
                    </section>
                  </div>

                  {/* Before vs After Detailed Comparison Table */}
                  <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-200">
                      <h3 className="text-sm font-semibold text-slate-900">
                        Before vs. After Quantitative Delta Matrix (Simulated Results)
                      </h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                            <th className="py-2.5 px-4 font-semibold">Production Stage</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Baseline Output (/d)</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Simulated Improved (/d)</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Simulated Gain</th>
                            <th className="py-2.5 px-3 font-semibold text-right">Downtime Before → After</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Rejection Before → After</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {baselineStages.map((bSt, idx) => {
                            const iSt = improvedStages[idx];
                            if (!iSt) return null;
                            const gain =
                              ((iSt.avg_daily_output - bSt.avg_daily_output) /
                                bSt.avg_daily_output) *
                              100;
                            return (
                              <tr key={bSt.production_stage} className="hover:bg-slate-50/80">
                                <td className="py-2.5 px-4 font-medium text-slate-900">
                                  {bSt.production_stage}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                                  {bSt.avg_daily_output.toFixed(1)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-teal-800">
                                  {iSt.avg_daily_output.toFixed(1)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-teal-700">
                                  +{gain.toFixed(1)}%
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                                  {bSt.downtime_pct.toFixed(1)}% →{' '}
                                  <span className="font-semibold text-slate-900">
                                    {iSt.downtime_pct.toFixed(1)}%
                                  </span>
                                </td>
                                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                                  {bSt.rejection_rate_pct.toFixed(2)}% →{' '}
                                  <span className="font-semibold text-slate-900">
                                    {iSt.rejection_rate_pct.toFixed(2)}%
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </div>
              )}

              {/* VIEW 4: SHIFT LOGS EXPLORER */}
              {activeView === 'logs' && (
                <div className="space-y-4">
                  <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="relative">
                        <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search date or downtime cause..."
                          className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-md w-64 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                        />
                      </div>

                      <select
                        value={logStageFilter}
                        onChange={(e) => setLogStageFilter(e.target.value)}
                        aria-label="Filter by production stage"
                        className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      >
                        <option value="ALL">All 5 Stages</option>
                        {baselineStages.map((s) => (
                          <option key={s.production_stage} value={s.production_stage}>
                            {s.production_stage}
                          </option>
                        ))}
                      </select>

                      <div className="inline-flex items-center p-1 bg-slate-100 rounded-md">
                        <button
                          type="button"
                          onClick={() => setLogScenarioFilter('Baseline')}
                          className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                            logScenarioFilter === 'Baseline'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Baseline
                        </button>
                        <button
                          type="button"
                          onClick={() => setLogScenarioFilter('Simulated_Improved')}
                          className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                            logScenarioFilter === 'Simulated_Improved'
                              ? 'bg-white text-teal-800 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Simulated Improved
                        </button>
                      </div>
                    </div>

                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      Showing {filteredShiftLogs.length} shift records
                    </div>
                  </div>

                  <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                    {filteredShiftLogs.length === 0 ? (
                      <div className="py-12 px-4 text-center space-y-3">
                        <div className="text-sm font-medium text-slate-900">
                          No matching shift records found
                        </div>
                        <p className="text-xs text-slate-500">
                          Adjust your stage selection or downtime cause search filter to inspect simulated records.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            setLogStageFilter('ALL');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reset Filters
                        </button>
                      </div>
                    ) : (
                      <div className="overflow-x-auto max-h-[600px]">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 z-10">
                            <tr>
                              <th className="py-2.5 px-4 font-semibold">Date</th>
                              <th className="py-2.5 px-3 font-semibold">Stage</th>
                              <th className="py-2.5 px-3 font-semibold text-right">Planned</th>
                              <th className="py-2.5 px-3 font-semibold text-right">Actual</th>
                              <th className="py-2.5 px-3 font-semibold text-right">Proc (min)</th>
                              <th className="py-2.5 px-3 font-semibold text-right">Downtime</th>
                              <th className="py-2.5 px-3 font-semibold text-right">Rejected</th>
                              <th className="py-2.5 px-3 font-semibold text-right">Ach %</th>
                              <th className="py-2.5 px-3 font-semibold text-right">Eff %</th>
                              <th className="py-2.5 px-4 font-semibold">Logged Downtime Cause</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {filteredShiftLogs.map((row) => (
                              <tr
                                key={`${row.scenario}-${row.production_date}-${row.production_stage}`}
                                className="hover:bg-slate-50/80"
                              >
                                <td className="py-2 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                                  {row.production_date}
                                </td>
                                <td className="py-2 px-3 font-medium text-slate-900 whitespace-nowrap">
                                  {row.production_stage}
                                </td>
                                <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600">
                                  {row.planned_quantity}
                                </td>
                                <td className="py-2 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                                  {row.actual_quantity}
                                </td>
                                <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                                  {row.processing_time_min}
                                </td>
                                <td
                                  className={`py-2 px-3 text-right font-mono tabular-nums ${
                                    row.downtime_min >= 75
                                      ? 'text-amber-700 font-semibold'
                                      : 'text-slate-700'
                                  }`}
                                >
                                  {row.downtime_min}m ({row.downtime_pct.toFixed(1)}%)
                                </td>
                                <td
                                  className={`py-2 px-3 text-right font-mono tabular-nums ${
                                    row.rejection_rate_pct >= 5
                                      ? 'text-red-700 font-semibold'
                                      : 'text-slate-700'
                                  }`}
                                >
                                  {row.rejected_units} ({row.rejection_rate_pct.toFixed(1)}%)
                                </td>
                                <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900">
                                  {row.achievement_pct.toFixed(1)}%
                                </td>
                                <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                                  {row.production_efficiency_pct.toFixed(1)}%
                                </td>
                                <td className="py-2 px-4 text-slate-600 whitespace-nowrap">
                                  {row.primary_downtime_cause}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </div>
              )}

              {/* VIEW 5: FIGURES & DELIVERABLES */}
              {activeView === 'deliverables' && (
                <DeliverablesView
                  baselineStages={baselineStages}
                  improvedStages={improvedStages}
                  baselineDaily={baselineDaily}
                  improvedDaily={improvedDaily}
                  causes={baselinePareto}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
