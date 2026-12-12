import type {
  CauseParetoItem,
  ComputedShiftLog,
  DailyLinePoint,
  ScenarioType,
  ShiftLogRow,
  StageSummary,
} from '../types/production';

const NET_TARGET_MINUTES = 450.0; // 480 min shift - 30 min standard allowance

export function parseCsvLogs(csvText: string): ComputedShiftLog[] {
  const lines = csvText.trim().split(/\r?\n/);
  if (lines.length < 2) return [];

  const headers = lines[0].split(',').map((h) => h.trim());
  const rows: ComputedShiftLog[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const values = line.split(',');
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = (values[idx] ?? '').trim();
    });

    const planned = Number(record.planned_quantity) || 0;
    const actual = Number(record.actual_quantity) || 0;
    const processing = Number(record.processing_time_min) || 0;
    const downtime = Number(record.downtime_min) || 0;
    const rejected = Number(record.rejected_units) || 0;

    const rawRow: ShiftLogRow = {
      production_date: record.production_date,
      production_stage: record.production_stage,
      planned_quantity: planned,
      actual_quantity: actual,
      processing_time_min: processing,
      downtime_min: downtime,
      rejected_units: rejected,
      primary_downtime_cause: record.primary_downtime_cause,
      scenario: (record.scenario === 'Simulated_Improved'
        ? 'Simulated_Improved'
        : 'Baseline') as ScenarioType,
    };

    const stdCycle = planned > 0 ? NET_TARGET_MINUTES / planned : 0;
    const stdEarned = actual * stdCycle;
    const totalShift = processing + downtime;
    const goodUnits = actual - rejected;

    rows.push({
      ...rawRow,
      std_cycle_time_min: stdCycle,
      std_earned_minutes: stdEarned,
      total_shift_min: totalShift,
      good_units: goodUnits,
      achievement_pct: planned > 0 ? (actual / planned) * 100 : 0,
      production_efficiency_pct: processing > 0 ? (stdEarned / processing) * 100 : 0,
      downtime_pct: totalShift > 0 ? (downtime / totalShift) * 100 : 0,
      rejection_rate_pct: actual > 0 ? (rejected / actual) * 100 : 0,
    });
  }

  return rows;
}

export function summarizeStages(logs: ComputedShiftLog[]): StageSummary[] {
  const stageOrder: string[] = [];
  const grouped = new Map<string, ComputedShiftLog[]>();

  for (const row of logs) {
    if (!grouped.has(row.production_stage)) {
      grouped.set(row.production_stage, []);
      stageOrder.push(row.production_stage);
    }
    grouped.get(row.production_stage)!.push(row);
  }

  return stageOrder.map((stage) => {
    const items = grouped.get(stage)!;
    const shifts = items.length;
    const plannedTotal = items.reduce((s, r) => s + r.planned_quantity, 0);
    const actualTotal = items.reduce((s, r) => s + r.actual_quantity, 0);
    const goodTotal = items.reduce((s, r) => s + r.good_units, 0);
    const rejectedTotal = items.reduce((s, r) => s + r.rejected_units, 0);
    const processingTotal = items.reduce((s, r) => s + r.processing_time_min, 0);
    const downtimeTotal = items.reduce((s, r) => s + r.downtime_min, 0);
    const stdEarnedTotal = items.reduce((s, r) => s + r.std_earned_minutes, 0);

    const achievementPct = plannedTotal > 0 ? (actualTotal / plannedTotal) * 100 : 0;
    const efficiencyPct =
      processingTotal > 0 ? (stdEarnedTotal / processingTotal) * 100 : 0;
    const downtimePct =
      processingTotal + downtimeTotal > 0
        ? (downtimeTotal / (processingTotal + downtimeTotal)) * 100
        : 0;
    const rejectionPct = actualTotal > 0 ? (rejectedTotal / actualTotal) * 100 : 0;
    const planGapPct = Math.max(0, 100 - achievementPct);
    const bottleneckIndex =
      planGapPct * 0.45 + downtimePct * 0.35 + rejectionPct * 2.0 * 0.2;

    let constraintLabel: StageSummary['constraint_label'] = 'Nominal Flow';
    if (downtimePct >= 15 || achievementPct < 80) {
      constraintLabel = 'Primary Capacity Bottleneck';
    } else if (rejectionPct >= 4.0 || (downtimePct >= 10 && rejectionPct >= 2.5)) {
      constraintLabel = 'Quality & Changeover Bottleneck';
    } else if (efficiencyPct < 86 && downtimePct < 10) {
      constraintLabel = 'Upstream Starved';
    }

    const parts = stage.split(': ');
    const shortName = parts.length > 1 ? parts[1] : stage;

    return {
      production_stage: stage,
      short_name: shortName,
      shifts,
      planned_total: plannedTotal,
      actual_total: actualTotal,
      good_total: goodTotal,
      rejected_total: rejectedTotal,
      processing_min_total: processingTotal,
      downtime_min_total: downtimeTotal,
      std_earned_total: stdEarnedTotal,
      achievement_pct: achievementPct,
      production_efficiency_pct: efficiencyPct,
      downtime_pct: downtimePct,
      rejection_rate_pct: rejectionPct,
      avg_daily_output: shifts > 0 ? goodTotal / shifts : 0,
      avg_daily_downtime_min: shifts > 0 ? downtimeTotal / shifts : 0,
      plan_gap_pct: planGapPct,
      bottleneck_severity_index: bottleneckIndex,
      constraint_label: constraintLabel,
    };
  });
}

export function buildCausePareto(logs: ComputedShiftLog[]): CauseParetoItem[] {
  const map = new Map<
    string,
    { stage: string; cause: string; count: number; totalMin: number }
  >();

  let grandTotalMin = 0;
  for (const row of logs) {
    grandTotalMin += row.downtime_min;
    const key = `${row.production_stage}|||${row.primary_downtime_cause}`;
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
      existing.totalMin += row.downtime_min;
    } else {
      map.set(key, {
        stage: row.production_stage,
        cause: row.primary_downtime_cause,
        count: 1,
        totalMin: row.downtime_min,
      });
    }
  }

  const sorted = Array.from(map.values()).sort((a, b) => b.totalMin - a.totalMin);
  let cumulative = 0;

  return sorted.map((item) => {
    const sharePct = grandTotalMin > 0 ? (item.totalMin / grandTotalMin) * 100 : 0;
    cumulative += sharePct;
    const parts = item.stage.split(': ');
    return {
      production_stage: item.stage,
      short_stage: parts.length > 1 ? parts[1] : item.stage,
      primary_downtime_cause: item.cause,
      occurrences: item.count,
      total_downtime_min: item.totalMin,
      avg_downtime_min: item.count > 0 ? item.totalMin / item.count : 0,
      share_pct: sharePct,
      cumulative_pct: cumulative,
    };
  });
}

export function extractDailyLineOutput(logs: ComputedShiftLog[]): DailyLinePoint[] {
  return logs
    .filter((r) => r.production_stage === 'Stage 5: Final Inspection')
    .map((r) => ({
      production_date: r.production_date,
      planned_line_output: r.planned_quantity,
      actual_gross_output: r.actual_quantity,
      rejected_units: r.rejected_units,
      good_output: r.good_units,
    }))
    .sort((a, b) => a.production_date.localeCompare(b.production_date));
}
