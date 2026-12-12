import { useState } from 'react';
import type {
  CauseParetoItem,
  DailyLinePoint,
  StageSummary,
} from '../types/production';

interface StageVolumeChartProps {
  stages: StageSummary[];
  selectedStage: string | null;
}

export function StageVolumeAchievementChart({
  stages,
  selectedStage,
}: StageVolumeChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const width = 560;
  const height = 270;
  const pad = { top: 24, right: 20, bottom: 54, left: 52 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const maxVal = 6000;
  const yTicks = [0, 1500, 3000, 4500, 6000];

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Planned versus actual production volume by stage"
      >
        {yTicks.map((tick) => {
          const y = pad.top + plotH - (tick / maxVal) * plotH;
          return (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 text-[10px] font-mono tabular-nums"
              >
                {tick.toLocaleString()}
              </text>
            </g>
          );
        })}

        {stages.map((st, idx) => {
          const groupW = plotW / stages.length;
          const cx = pad.left + groupW * idx + groupW / 2;
          const barW = Math.min(26, groupW * 0.28);

          const plannedH = (st.planned_total / maxVal) * plotH;
          const actualH = (st.actual_total / maxVal) * plotH;
          const isBottleneck = st.achievement_pct < 80;
          const isDimmed =
            selectedStage !== null && selectedStage !== st.production_stage;

          return (
            <g
              key={st.production_stage}
              opacity={isDimmed ? 0.35 : 1}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer transition-opacity duration-150"
            >
              {/* Planned Bar */}
              <rect
                x={cx - barW - 2}
                y={pad.top + plotH - plannedH}
                width={barW}
                height={plannedH}
                rx={2}
                fill="#94A3B8"
              />
              {/* Actual Bar */}
              <rect
                x={cx + 2}
                y={pad.top + plotH - actualH}
                width={barW}
                height={actualH}
                rx={2}
                fill={isBottleneck ? '#DC2626' : '#1D4ED8'}
              />
              {/* Achievement Label */}
              <text
                x={cx + 2 + barW / 2}
                y={pad.top + plotH - actualH - 6}
                textAnchor="middle"
                className={`text-[10px] font-mono font-semibold tabular-nums ${
                  isBottleneck ? 'fill-red-700' : 'fill-slate-800'
                }`}
              >
                {st.achievement_pct.toFixed(1)}%
              </text>
              {/* Stage Label */}
              <text
                x={cx}
                y={height - pad.bottom + 16}
                textAnchor="middle"
                className="fill-slate-700 text-[10px] font-medium"
              >
                {st.short_name.split(' ')[0]}
              </text>
              <text
                x={cx}
                y={height - pad.bottom + 29}
                textAnchor="middle"
                className="fill-slate-500 text-[9.5px]"
              >
                {st.short_name.split(' ').slice(1).join(' ')}
              </text>
            </g>
          );
        })}
      </svg>

      {hoveredIdx !== null && stages[hoveredIdx] && (
        <div className="mt-2 px-3 py-2 bg-slate-900 text-white rounded text-xs flex flex-wrap items-center justify-between gap-3 font-mono tabular-nums">
          <span className="font-sans font-medium">
            {stages[hoveredIdx].production_stage}
          </span>
          <span>
            Planned: {stages[hoveredIdx].planned_total.toLocaleString()} · Actual:{' '}
            {stages[hoveredIdx].actual_total.toLocaleString()} · Good:{' '}
            {stages[hoveredIdx].good_total.toLocaleString()}
          </span>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-5 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-xs bg-slate-400 inline-block" />
          Planned Total
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-xs bg-blue-700 inline-block" />
          Actual Total (Nominal)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-xs bg-red-600 inline-block" />
          Actual Total (&lt;80% Bottleneck)
        </span>
      </div>
    </div>
  );
}

interface DailyOutputTrendChartProps {
  baselinePoints: DailyLinePoint[];
  improvedPoints?: DailyLinePoint[];
  showComparison?: boolean;
}

export function DailyOutputTrendChart({
  baselinePoints,
  improvedPoints,
  showComparison = false,
}: DailyOutputTrendChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const width = 560;
  const height = 270;
  const pad = { top: 24, right: 20, bottom: 44, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const minY = 140;
  const maxY = 235;
  const yTicks = [140, 160, 180, 200, 220];

  const toX = (i: number, len: number) =>
    pad.left + (len > 1 ? (i / (len - 1)) * plotW : plotW / 2);
  const toY = (val: number) =>
    pad.top + plotH - ((val - minY) / (maxY - minY)) * plotH;

  const buildPath = (pts: DailyLinePoint[]) =>
    pts
      .map(
        (p, i) =>
          `${i === 0 ? 'M' : 'L'} ${toX(i, pts.length).toFixed(1)} ${toY(
            p.good_output
          ).toFixed(1)}`
      )
      .join(' ');

  const bAvg =
    baselinePoints.reduce((s, p) => s + p.good_output, 0) /
    Math.max(1, baselinePoints.length);
  const iAvg = improvedPoints
    ? improvedPoints.reduce((s, p) => s + p.good_output, 0) /
      Math.max(1, improvedPoints.length)
    : 0;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Daily shippable good output trend over 22 shifts"
      >
        {yTicks.map((tick) => {
          const y = toY(tick);
          return (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 text-[10px] font-mono tabular-nums"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Target line (210 baseline / 220 improved) */}
        <line
          x1={pad.left}
          x2={width - pad.right}
          y1={toY(showComparison ? 220 : 210)}
          y2={toY(showComparison ? 220 : 210)}
          stroke="#64748B"
          strokeDasharray="5 4"
          strokeWidth={1.3}
        />

        {/* Baseline Path */}
        {baselinePoints.length > 0 && (
          <path
            d={buildPath(baselinePoints)}
            fill="none"
            stroke={showComparison ? '#64748B' : '#1D4ED8'}
            strokeWidth={2.2}
          />
        )}

        {/* Simulated Improved Path */}
        {showComparison && improvedPoints && improvedPoints.length > 0 && (
          <path
            d={buildPath(improvedPoints)}
            fill="none"
            stroke="#0F766E"
            strokeWidth={2.4}
          />
        )}

        {/* Hover points & x-axis labels */}
        {baselinePoints.map((pt, i) => {
          const cx = toX(i, baselinePoints.length);
          const cyB = toY(pt.good_output);
          const cyI =
            showComparison && improvedPoints?.[i]
              ? toY(improvedPoints[i].good_output)
              : null;

          return (
            <g key={pt.production_date}>
              <circle
                cx={cx}
                cy={cyB}
                r={hoverIdx === i ? 4.5 : 3}
                fill={showComparison ? '#64748B' : '#1D4ED8'}
              />
              {cyI !== null && (
                <circle
                  cx={cx}
                  cy={cyI}
                  r={hoverIdx === i ? 4.5 : 3}
                  fill="#0F766E"
                />
              )}
              {i % 4 === 0 && (
                <text
                  x={cx}
                  y={height - 14}
                  textAnchor="middle"
                  className="fill-slate-500 text-[9.5px] font-mono"
                >
                  {pt.production_date.slice(5)}
                </text>
              )}
              <rect
                x={cx - 10}
                y={pad.top}
                width={20}
                height={plotH}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
              />
            </g>
          );
        })}
      </svg>

      {hoverIdx !== null && baselinePoints[hoverIdx] && (
        <div className="mt-2 px-3 py-2 bg-slate-900 text-white rounded text-xs flex flex-wrap items-center justify-between gap-2 font-mono tabular-nums">
          <span>Date: {baselinePoints[hoverIdx].production_date}</span>
          <span>
            Baseline: {baselinePoints[hoverIdx].good_output} good units
            {showComparison && improvedPoints?.[hoverIdx]
              ? ` · Simulated Improved: ${improvedPoints[hoverIdx].good_output} good units`
              : ''}
          </span>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-5 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`w-3 h-0.5 inline-block ${
              showComparison ? 'bg-slate-500' : 'bg-blue-700'
            }`}
          />
          Baseline Output (Avg {bAvg.toFixed(1)}/day)
        </span>
        {showComparison && improvedPoints && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-teal-700 inline-block" />
            Simulated Improved (Avg {iAvg.toFixed(1)}/day)
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 border-t border-dashed border-slate-500 inline-block" />
          Planned Line Target ({showComparison ? '220' : '210'}/day)
        </span>
      </div>
    </div>
  );
}

interface DowntimeRejectionChartProps {
  stages: StageSummary[];
}

export function DowntimeRejectionChart({ stages }: DowntimeRejectionChartProps) {
  const width = 560;
  const height = 260;
  const pad = { top: 22, right: 20, bottom: 52, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const maxPct = 24;
  const yTicks = [0, 6, 12, 18, 24];

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Downtime percentage versus rejection rate by production stage"
      >
        {yTicks.map((tick) => {
          const y = pad.top + plotH - (tick / maxPct) * plotH;
          return (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 text-[10px] font-mono tabular-nums"
              >
                {tick}%
              </text>
            </g>
          );
        })}

        {stages.map((st, idx) => {
          const groupW = plotW / stages.length;
          const cx = pad.left + groupW * idx + groupW / 2;
          const barW = Math.min(24, groupW * 0.27);
          const dtH = (st.downtime_pct / maxPct) * plotH;
          const rejH = (st.rejection_rate_pct / maxPct) * plotH;

          return (
            <g key={st.production_stage}>
              <rect
                x={cx - barW - 2}
                y={pad.top + plotH - dtH}
                width={barW}
                height={dtH}
                rx={2}
                fill="#D97706"
              />
              <text
                x={cx - barW / 2 - 2}
                y={pad.top + plotH - dtH - 5}
                textAnchor="middle"
                className="fill-amber-800 text-[9.5px] font-mono font-semibold tabular-nums"
              >
                {st.downtime_pct.toFixed(1)}%
              </text>

              <rect
                x={cx + 2}
                y={pad.top + plotH - rejH}
                width={barW}
                height={rejH}
                rx={2}
                fill="#DC2626"
              />
              <text
                x={cx + 2 + barW / 2}
                y={pad.top + plotH - rejH - 5}
                textAnchor="middle"
                className="fill-red-700 text-[9.5px] font-mono font-semibold tabular-nums"
              >
                {st.rejection_rate_pct.toFixed(1)}%
              </text>

              <text
                x={cx}
                y={height - pad.bottom + 16}
                textAnchor="middle"
                className="fill-slate-700 text-[10px] font-medium"
              >
                {st.short_name.split(' ')[0]}
              </text>
              <text
                x={cx}
                y={height - pad.bottom + 29}
                textAnchor="middle"
                className="fill-slate-500 text-[9.5px]"
              >
                {st.short_name.split(' ').slice(1).join(' ')}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-3 flex flex-wrap items-center gap-5 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-xs bg-amber-600 inline-block" />
          Downtime (% of 480-min Shift)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-xs bg-red-600 inline-block" />
          Rejection Rate (% of Actual Qty)
        </span>
      </div>
    </div>
  );
}

interface DowntimeParetoChartProps {
  causes: CauseParetoItem[];
}

export function DowntimeParetoChart({ causes }: DowntimeParetoChartProps) {
  const top = causes.slice(0, 8);
  const maxMin = Math.max(...top.map((c) => c.total_downtime_min), 1);

  return (
    <div className="space-y-2.5">
      {top.map((item) => {
        const pctWidth = (item.total_downtime_min / maxMin) * 100;
        const isCritical =
          item.production_stage.includes('Stage 2') ||
          item.production_stage.includes('Stage 4');

        return (
          <div key={`${item.production_stage}-${item.primary_downtime_cause}`} className="space-y-1">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <div className="min-w-0 truncate">
                <span className="font-medium text-slate-900">
                  {item.primary_downtime_cause}
                </span>
                <span className="text-slate-500 ml-1.5">
                  ({item.short_stage} · {item.occurrences} shifts)
                </span>
              </div>
              <div className="font-mono tabular-nums text-slate-800 shrink-0">
                {item.total_downtime_min} min ({item.share_pct.toFixed(1)}%)
              </div>
            </div>
            <div className="h-2.5 w-full bg-slate-100 rounded-sm overflow-hidden">
              <div
                className={`h-full rounded-sm ${
                  isCritical ? 'bg-red-600' : 'bg-slate-500'
                }`}
                style={{ width: `${pctWidth.toFixed(1)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface BeforeAfterChartProps {
  baselineStages: StageSummary[];
  improvedStages: StageSummary[];
  metric: 'avg_daily_output' | 'downtime_pct' | 'rejection_rate_pct';
}

export function BeforeAfterComparisonChart({
  baselineStages,
  improvedStages,
  metric,
}: BeforeAfterChartProps) {
  const width = 560;
  const height = 260;
  const pad = { top: 24, right: 20, bottom: 52, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxVal =
    metric === 'avg_daily_output'
      ? 260
      : metric === 'downtime_pct'
      ? 24
      : 8;
  const yTicks =
    metric === 'avg_daily_output'
      ? [0, 65, 130, 195, 260]
      : metric === 'downtime_pct'
      ? [0, 6, 12, 18, 24]
      : [0, 2, 4, 6, 8];

  const unitSuffix = metric === 'avg_daily_output' ? '' : '%';

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Baseline versus simulated improved stage comparison chart"
      >
        {yTicks.map((tick) => {
          const y = pad.top + plotH - (tick / maxVal) * plotH;
          return (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 text-[10px] font-mono tabular-nums"
              >
                {tick}
                {unitSuffix}
              </text>
            </g>
          );
        })}

        {baselineStages.map((bSt, idx) => {
          const iSt = improvedStages[idx];
          if (!iSt) return null;

          const groupW = plotW / baselineStages.length;
          const cx = pad.left + groupW * idx + groupW / 2;
          const barW = Math.min(26, groupW * 0.28);

          const bVal = bSt[metric];
          const iVal = iSt[metric];
          const bH = (bVal / maxVal) * plotH;
          const iH = (iVal / maxVal) * plotH;

          return (
            <g key={bSt.production_stage}>
              <rect
                x={cx - barW - 2}
                y={pad.top + plotH - bH}
                width={barW}
                height={bH}
                rx={2}
                fill="#64748B"
              />
              <text
                x={cx - barW / 2 - 2}
                y={pad.top + plotH - bH - 5}
                textAnchor="middle"
                className="fill-slate-600 text-[9.5px] font-mono tabular-nums"
              >
                {bVal.toFixed(1)}
                {unitSuffix}
              </text>

              <rect
                x={cx + 2}
                y={pad.top + plotH - iH}
                width={barW}
                height={iH}
                rx={2}
                fill="#0F766E"
              />
              <text
                x={cx + 2 + barW / 2}
                y={pad.top + plotH - iH - 5}
                textAnchor="middle"
                className="fill-teal-800 text-[9.5px] font-mono font-semibold tabular-nums"
              >
                {iVal.toFixed(1)}
                {unitSuffix}
              </text>

              <text
                x={cx}
                y={height - pad.bottom + 16}
                textAnchor="middle"
                className="fill-slate-700 text-[10px] font-medium"
              >
                {bSt.short_name.split(' ')[0]}
              </text>
              <text
                x={cx}
                y={height - pad.bottom + 29}
                textAnchor="middle"
                className="fill-slate-500 text-[9.5px]"
              >
                {bSt.short_name.split(' ').slice(1).join(' ')}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-3 flex flex-wrap items-center gap-5 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-xs bg-slate-500 inline-block" />
          Baseline (Simulated)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-xs bg-teal-700 inline-block" />
          Post-Improvement (Simulated)
        </span>
      </div>
    </div>
  );
}
