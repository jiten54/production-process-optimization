"""
Production Process Optimization & KPI Analysis
----------------------------------------------
Reads the simulated baseline and post-improvement manufacturing shift logs,
calculates core operational KPIs using Pandas, identifies production bottlenecks,
and compares Baseline vs. Simulated Improved performance.

Disclaimer: All datasets and improvement outcomes are simulated for educational
and portfolio demonstration purposes and do not represent real factory results.
"""

from __future__ import annotations

from pathlib import Path
from typing import Tuple

import pandas as pd

SHIFT_MINUTES = 480.0
NET_TARGET_MINUTES = 450.0  # 480 min shift minus 30 min standard allowance


def load_and_calculate_kpis(csv_path: Path) -> pd.DataFrame:
    """Load production shift logs and compute row-level operational KPIs."""
    df = pd.read_csv(csv_path, parse_dates=["production_date"])

    # Standard cycle time per unit (min/unit) derived from net target shift minutes
    df["std_cycle_time_min"] = NET_TARGET_MINUTES / df["planned_quantity"]
    df["std_earned_minutes"] = df["actual_quantity"] * df["std_cycle_time_min"]
    df["total_shift_min"] = df["processing_time_min"] + df["downtime_min"]
    df["good_units"] = df["actual_quantity"] - df["rejected_units"]

    # 1. Production Achievement Percentage
    df["achievement_pct"] = (df["actual_quantity"] / df["planned_quantity"]) * 100.0

    # 2. Production Efficiency (%) = Standard Earned Time / Actual Processing Time
    df["production_efficiency_pct"] = (
        df["std_earned_minutes"] / df["processing_time_min"]
    ) * 100.0

    # 3. Downtime Percentage (%) = Downtime / Total Scheduled Shift Time
    df["downtime_pct"] = (df["downtime_min"] / df["total_shift_min"]) * 100.0

    # 4. Rejection Rate (%) = Rejected Units / Actual Production Quantity
    df["rejection_rate_pct"] = (df["rejected_units"] / df["actual_quantity"]) * 100.0

    # 5. Daily Output (Good Units per shift)
    df["daily_output_units"] = df["good_units"]

    return df


def summarize_by_stage(df: pd.DataFrame) -> pd.DataFrame:
    """Aggregate KPIs by production stage using exact weighted totals."""
    grouped = (
        df.groupby("production_stage", sort=False)
        .agg(
            shifts=("production_date", "count"),
            planned_total=("planned_quantity", "sum"),
            actual_total=("actual_quantity", "sum"),
            good_total=("good_units", "sum"),
            rejected_total=("rejected_units", "sum"),
            processing_min_total=("processing_time_min", "sum"),
            downtime_min_total=("downtime_min", "sum"),
            std_earned_total=("std_earned_minutes", "sum"),
        )
        .reset_index()
    )

    grouped["achievement_pct"] = (
        grouped["actual_total"] / grouped["planned_total"] * 100.0
    ).round(2)
    grouped["production_efficiency_pct"] = (
        grouped["std_earned_total"] / grouped["processing_min_total"] * 100.0
    ).round(2)
    grouped["downtime_pct"] = (
        grouped["downtime_min_total"]
        / (grouped["processing_min_total"] + grouped["downtime_min_total"])
        * 100.0
    ).round(2)
    grouped["rejection_rate_pct"] = (
        grouped["rejected_total"] / grouped["actual_total"] * 100.0
    ).round(2)
    grouped["avg_daily_output"] = (grouped["good_total"] / grouped["shifts"]).round(1)
    grouped["avg_daily_downtime_min"] = (
        grouped["downtime_min_total"] / grouped["shifts"]
    ).round(1)

    return grouped


def summarize_line_daily_output(df: pd.DataFrame) -> pd.DataFrame:
    """Compute line-wide daily output using final inspection good units."""
    final_stage = df[df["production_stage"] == "Stage 5: Final Inspection"].copy()
    daily = final_stage[
        [
            "production_date",
            "planned_quantity",
            "actual_quantity",
            "rejected_units",
            "good_units",
        ]
    ].rename(
        columns={
            "planned_quantity": "line_planned_output",
            "actual_quantity": "line_gross_output",
            "good_units": "line_daily_good_output",
        }
    )
    return daily


def identify_bottlenecks(baseline_df: pd.DataFrame) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """Identify primary capacity and quality bottlenecks and root downtime causes."""
    stage_summary = summarize_by_stage(baseline_df)

    # Composite bottleneck pressure index: gap to plan + downtime % + rejection impact
    stage_summary["plan_gap_pct"] = (100.0 - stage_summary["achievement_pct"]).round(2)
    stage_summary["bottleneck_severity_index"] = (
        stage_summary["plan_gap_pct"] * 0.45
        + stage_summary["downtime_pct"] * 0.35
        + stage_summary["rejection_rate_pct"] * 2.0 * 0.20
    ).round(2)

    cause_pareto = (
        baseline_df.groupby(["production_stage", "primary_downtime_cause"])
        .agg(
            occurrences=("production_date", "count"),
            total_downtime_min=("downtime_min", "sum"),
            avg_downtime_min=("downtime_min", "mean"),
        )
        .reset_index()
        .sort_values("total_downtime_min", ascending=False)
    )
    cause_pareto["avg_downtime_min"] = cause_pareto["avg_downtime_min"].round(1)
    return stage_summary, cause_pareto


def compare_scenarios(
    baseline_df: pd.DataFrame, improved_df: pd.DataFrame
) -> pd.DataFrame:
    """Build Before vs. After comparison table (clearly labeled as simulated)."""
    b_stage = summarize_by_stage(baseline_df).set_index("production_stage")
    i_stage = summarize_by_stage(improved_df).set_index("production_stage")

    comparison = pd.DataFrame(
        {
            "Baseline_Achievement_Pct": b_stage["achievement_pct"],
            "Simulated_Improved_Achievement_Pct": i_stage["achievement_pct"],
            "Baseline_Efficiency_Pct": b_stage["production_efficiency_pct"],
            "Simulated_Improved_Efficiency_Pct": i_stage["production_efficiency_pct"],
            "Baseline_Downtime_Pct": b_stage["downtime_pct"],
            "Simulated_Improved_Downtime_Pct": i_stage["downtime_pct"],
            "Baseline_Rejection_Pct": b_stage["rejection_rate_pct"],
            "Simulated_Improved_Rejection_Pct": i_stage["rejection_rate_pct"],
            "Baseline_Daily_Output": b_stage["avg_daily_output"],
            "Simulated_Improved_Daily_Output": i_stage["avg_daily_output"],
        }
    )
    comparison["Simulated_Output_Gain_Pct"] = (
        (
            comparison["Simulated_Improved_Daily_Output"]
            - comparison["Baseline_Daily_Output"]
        )
        / comparison["Baseline_Daily_Output"]
        * 100.0
    ).round(1)

    return comparison.reset_index()


def main() -> None:
    root = Path(__file__).resolve().parent.parent
    baseline_csv = root / "data" / "production_logs_baseline.csv"
    improved_csv = root / "data" / "production_logs_simulated_improved.csv"

    baseline_df = load_and_calculate_kpis(baseline_csv)
    improved_df = load_and_calculate_kpis(improved_csv)

    stage_summary, cause_pareto = identify_bottlenecks(baseline_df)
    comparison = compare_scenarios(baseline_df, improved_df)

    b_line = summarize_line_daily_output(baseline_df)
    i_line = summarize_line_daily_output(improved_df)

    print("=== BASELINE STAGE PERFORMANCE (SIMULATED DATA) ===")
    print(
        stage_summary[
            [
                "production_stage",
                "achievement_pct",
                "production_efficiency_pct",
                "downtime_pct",
                "rejection_rate_pct",
                "avg_daily_output",
                "bottleneck_severity_index",
            ]
        ].to_string(index=False)
    )

    print("\n=== TOP DOWNTIME CAUSES PARETO (SIMULATED BASELINE) ===")
    print(cause_pareto.head(8).to_string(index=False))

    print("\n=== BEFORE VS. AFTER COMPARISON (SIMULATED IMPROVEMENT SCENARIO) ===")
    print(comparison.to_string(index=False))

    b_out = b_line["line_daily_good_output"].mean()
    i_out = i_line["line_daily_good_output"].mean()
    gain = ((i_out - b_out) / b_out) * 100.0
    print(
        f"\nSimulated Line Shippable Daily Output: "
        f"Baseline = {b_out:.1f} units/day | "
        f"Simulated Improved = {i_out:.1f} units/day (+{gain:.1f}% simulated)"
    )


if __name__ == "__main__":
    main()
