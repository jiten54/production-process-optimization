import { ArrowRight, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import type { ScenarioType, StageSummary } from '../types/production';

interface WorkflowPipelineProps {
  stages: StageSummary[];
  scenario: ScenarioType;
  selectedStage: string | null;
  onSelectStage: (stage: string | null) => void;
}

export function WorkflowPipeline({
  stages,
  scenario,
  selectedStage,
  onSelectStage,
}: WorkflowPipelineProps) {
  const getConstraintStyle = (label: StageSummary['constraint_label']) => {
    switch (label) {
      case 'Primary Capacity Bottleneck':
        return {
          border: 'border-red-300 bg-red-50/40',
          textColor: 'text-red-700',
          icon: <AlertTriangle className="h-3.5 w-3.5 text-red-600 shrink-0" />,
        };
      case 'Quality & Changeover Bottleneck':
        return {
          border: 'border-amber-300 bg-amber-50/40',
          textColor: 'text-amber-800',
          icon: <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />,
        };
      case 'Upstream Starved':
        return {
          border: 'border-slate-300 bg-slate-50',
          textColor: 'text-slate-700',
          icon: <Clock className="h-3.5 w-3.5 text-slate-500 shrink-0" />,
        };
      default:
        return {
          border: 'border-slate-200 bg-white',
          textColor: 'text-emerald-700',
          icon: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />,
        };
    }
  };

  return (
    <section aria-label="Manufacturing workflow stages" className="bg-white border border-slate-200 rounded-lg p-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            5-Stage Serial Manufacturing Workflow
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {scenario === 'Baseline'
              ? 'Simulated baseline flow · Click any stage to filter metrics below'
              : 'Simulated post-improvement flow · Hypothetical SMED & Poka-Yoke scenario'}
          </p>
        </div>
        {selectedStage && (
          <button
            type="button"
            onClick={() => onSelectStage(null)}
            className="text-xs font-medium text-blue-700 hover:text-blue-900 underline underline-offset-4 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Show All 5 Stages
          </button>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 lg:grid-cols-5 gap-3">
        {stages.map((st, idx) => {
          const isSelected = selectedStage === st.production_stage;
          const style = getConstraintStyle(st.constraint_label);
          const stageNum = `Stage ${idx + 1}`;

          return (
            <div key={st.production_stage} className="flex items-stretch gap-2">
              <button
                type="button"
                onClick={() =>
                  onSelectStage(isSelected ? null : st.production_stage)
                }
                className={`w-full text-left rounded-md border p-3.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/40 ring-1 ring-blue-600'
                    : `${style.border} hover:border-slate-400`
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-mono font-medium">{stageNum}</span>
                  <span className="font-mono tabular-nums">
                    {st.achievement_pct.toFixed(1)}% ach
                  </span>
                </div>

                <div className="mt-1.5 font-semibold text-sm text-slate-900 leading-snug">
                  {st.short_name}
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-200/70 space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Good Output</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {st.avg_daily_output.toFixed(1)}/day
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Downtime</span>
                    <span className="font-mono tabular-nums text-slate-800">
                      {st.downtime_pct.toFixed(1)}% ({st.avg_daily_downtime_min.toFixed(0)}m)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Rejection</span>
                    <span className="font-mono tabular-nums text-slate-800">
                      {st.rejection_rate_pct.toFixed(2)}%
                    </span>
                  </div>
                </div>

                <div className={`mt-3 flex items-center gap-1.5 text-[11px] font-medium ${style.textColor}`}>
                  {style.icon}
                  <span className="truncate">{st.constraint_label}</span>
                </div>
              </button>

              {idx < stages.length - 1 && (
                <div
                  className="hidden lg:flex items-center justify-center text-slate-300 shrink-0"
                  aria-hidden="true"
                >
                  <ArrowRight className="h-4 w-4" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
