export type ScenarioType = 'Baseline' | 'Simulated_Improved';

export interface ShiftLogRow {
  production_date: string;
  production_stage: string;
  planned_quantity: number;
  actual_quantity: number;
  processing_time_min: number;
  downtime_min: number;
  rejected_units: number;
  primary_downtime_cause: string;
  scenario: ScenarioType;
}

export interface ComputedShiftLog extends ShiftLogRow {
  std_cycle_time_min: number;
  std_earned_minutes: number;
  total_shift_min: number;
  good_units: number;
  achievement_pct: number;
  production_efficiency_pct: number;
  downtime_pct: number;
  rejection_rate_pct: number;
}

export interface StageSummary {
  production_stage: string;
  short_name: string;
  shifts: number;
  planned_total: number;
  actual_total: number;
  good_total: number;
  rejected_total: number;
  processing_min_total: number;
  downtime_min_total: number;
  std_earned_total: number;
  achievement_pct: number;
  production_efficiency_pct: number;
  downtime_pct: number;
  rejection_rate_pct: number;
  avg_daily_output: number;
  avg_daily_downtime_min: number;
  plan_gap_pct: number;
  bottleneck_severity_index: number;
  constraint_label:
    | 'Primary Capacity Bottleneck'
    | 'Quality & Changeover Bottleneck'
    | 'Upstream Starved'
    | 'Nominal Flow';
}

export interface CauseParetoItem {
  production_stage: string;
  short_stage: string;
  primary_downtime_cause: string;
  occurrences: number;
  total_downtime_min: number;
  avg_downtime_min: number;
  share_pct: number;
  cumulative_pct: number;
}

export interface DailyLinePoint {
  production_date: string;
  planned_line_output: number;
  actual_gross_output: number;
  rejected_units: number;
  good_output: number;
}
