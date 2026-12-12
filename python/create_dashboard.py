"""
Production Analysis & Before/After Matplotlib Dashboard Generator
-----------------------------------------------------------------
Generates two multi-panel PNG dashboards from the simulated CSV logs:
  1. reports/figures/baseline_dashboard.png
  2. reports/figures/before_after_comparison.png

Note: All charts explicitly state that data and improvements are simulated.
"""

from __future__ import annotations

from pathlib import Path

import matplotlib.dates as mdates
import matplotlib.pyplot as plt
import pandas as pd

from production_analysis import (
    compare_scenarios,
    identify_bottlenecks,
    load_and_calculate_kpis,
    summarize_line_daily_output,
)


plt.rcParams.update(
    {
        "font.family": "DejaVu Sans",
        "axes.edgecolor": "#CBD5E1",
        "axes.linewidth": 0.9,
        "axes.grid": True,
        "grid.color": "#E2E8F0",
        "grid.linestyle": "--",
        "grid.linewidth": 0.7,
    }
)


def plot_baseline_dashboard(baseline_df: pd.DataFrame, out_path: Path) -> None:
    stage_summary, cause_pareto = identify_bottlenecks(baseline_df)
    daily_line = summarize_line_daily_output(baseline_df)

    short_labels = [s.split(": ")[1] for s in stage_summary["production_stage"]]

    fig = plt.figure(figsize=(15, 9.5), dpi=180, facecolor="#F8FAFC")
    gs = fig.add_gridspec(2, 2, hspace=0.34, wspace=0.25, top=0.86, bottom=0.08)

    fig.suptitle(
        "Manufacturing Production Performance & Bottleneck Dashboard (Simulated Baseline)",
        fontsize=15,
        fontweight="bold",
        color="#0F172A",
        y=0.95,
    )
    fig.text(
        0.5,
        0.91,
        "22 Working Days (Oct 2026)  |  5-Stage Precision Manifold Line  |  Note: Simulated Operational Dataset",
        ha="center",
        fontsize=10,
        color="#475569",
    )

    # Panel 1: Planned vs Actual & Achievement %
    ax1 = fig.add_subplot(gs[0, 0])
    x = range(len(short_labels))
    width = 0.36
    ax1.bar(
        [i - width / 2 for i in x],
        stage_summary["planned_total"],
        width=width,
        color="#94A3B8",
        label="Planned Qty",
    )
    bar_colors = [
        "#DC2626" if pct < 80 else "#1D4ED8"
        for pct in stage_summary["achievement_pct"]
    ]
    bars = ax1.bar(
        [i + width / 2 for i in x],
        stage_summary["actual_total"],
        width=width,
        color=bar_colors,
        label="Actual Qty (Red = Bottleneck)",
    )
    for idx, bar in enumerate(bars):
        pct = stage_summary["achievement_pct"].iloc[idx]
        ax1.text(
            bar.get_x() + bar.get_width() / 2,
            bar.get_height() + 90,
            f"{pct:.1f}%",
            ha="center",
            va="bottom",
            fontsize=8.5,
            fontweight="bold",
            color="#0F172A",
        )
    ax1.set_title("1. Planned vs. Actual Volume & Achievement %", fontsize=11, fontweight="bold", color="#0F172A", pad=10)
    ax1.set_xticks(list(x))
    ax1.set_xticklabels(short_labels, rotation=18, ha="right", fontsize=8.5)
    ax1.set_ylabel("Total Units (22 Shifts)", fontsize=9)
    ax1.set_ylim(0, 6200)
    ax1.legend(frameon=True, facecolor="white", edgecolor="#E2E8F0", fontsize=8)

    # Panel 2: Downtime % vs Rejection Rate % by Stage
    ax2 = fig.add_subplot(gs[0, 1])
    ax2.bar(
        [i - width / 2 for i in x],
        stage_summary["downtime_pct"],
        width=width,
        color="#D97706",
        label="Downtime (% of Shift)",
    )
    ax2.bar(
        [i + width / 2 for i in x],
        stage_summary["rejection_rate_pct"],
        width=width,
        color="#DC2626",
        label="Rejection Rate (%)",
    )
    for i in x:
        ax2.text(
            i - width / 2,
            stage_summary["downtime_pct"].iloc[i] + 0.5,
            f"{stage_summary['downtime_pct'].iloc[i]:.1f}%",
            ha="center",
            fontsize=8,
            color="#92400E",
            fontweight="bold",
        )
        ax2.text(
            i + width / 2,
            stage_summary["rejection_rate_pct"].iloc[i] + 0.5,
            f"{stage_summary['rejection_rate_pct'].iloc[i]:.1f}%",
            ha="center",
            fontsize=8,
            color="#991B1B",
            fontweight="bold",
        )
    ax2.set_title("2. Downtime % vs. Rejection Rate % by Stage", fontsize=11, fontweight="bold", color="#0F172A", pad=10)
    ax2.set_xticks(list(x))
    ax2.set_xticklabels(short_labels, rotation=18, ha="right", fontsize=8.5)
    ax2.set_ylabel("Percentage (%)", fontsize=9)
    ax2.set_ylim(0, 24)
    ax2.legend(frameon=True, facecolor="white", edgecolor="#E2E8F0", fontsize=8)

    # Panel 3: Daily Line Output Trend (Stage 5 Shippable Good Units)
    ax3 = fig.add_subplot(gs[1, 0])
    ax3.plot(
        daily_line["production_date"],
        daily_line["line_planned_output"],
        linestyle="--",
        color="#64748B",
        linewidth=1.6,
        label="Planned Line Output (210/day)",
    )
    ax3.plot(
        daily_line["production_date"],
        daily_line["line_daily_good_output"],
        marker="o",
        markersize=4.5,
        color="#1D4ED8",
        linewidth=2.0,
        label="Actual Good Daily Output",
    )
    mean_out = daily_line["line_daily_good_output"].mean()
    ax3.axhline(mean_out, color="#0F766E", linestyle=":", linewidth=1.4, label=f"22-Day Avg ({mean_out:.1f} units/day)")
    ax3.set_title("3. Daily Shippable Output Trend (Stage 5 Good Units)", fontsize=11, fontweight="bold", color="#0F172A", pad=10)
    ax3.xaxis.set_major_formatter(mdates.DateFormatter("%b %d"))
    ax3.tick_params(axis="x", rotation=25, labelsize=8)
    ax3.set_ylabel("Good Units / Shift", fontsize=9)
    ax3.set_ylim(140, 230)
    ax3.legend(frameon=True, facecolor="white", edgecolor="#E2E8F0", fontsize=8, loc="lower right")

    # Panel 4: Top Downtime Root Causes Pareto
    ax4 = fig.add_subplot(gs[1, 1])
    top_causes = cause_pareto.head(6).iloc[::-1]
    cause_labels = [
        f"{r['primary_downtime_cause']}\n({r['production_stage'].split(': ')[1]})"
        for _, r in top_causes.iterrows()
    ]
    colors_p = ["#DC2626" if "CNC" in c or "Grinding" in c else "#64748B" for c in cause_labels]
    bars4 = ax4.barh(cause_labels, top_causes["total_downtime_min"], color=colors_p)
    for bar in bars4:
        ax4.text(
            bar.get_width() + 18,
            bar.get_y() + bar.get_height() / 2,
            f"{int(bar.get_width())} min",
            va="center",
            fontsize=8.5,
            color="#0F172A",
        )
    ax4.set_title("4. Leading Downtime Root Causes (Total Minutes)", fontsize=11, fontweight="bold", color="#0F172A", pad=10)
    ax4.set_xlabel("Cumulative Downtime (Minutes over 22 Shifts)", fontsize=9)
    ax4.set_xlim(0, max(top_causes["total_downtime_min"]) * 1.22)
    ax4.tick_params(axis="y", labelsize=8)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out_path, dpi=180)
    plt.close(fig)


def plot_before_after_dashboard(
    baseline_df: pd.DataFrame, improved_df: pd.DataFrame, out_path: Path
) -> None:
    comp = compare_scenarios(baseline_df, improved_df)
    b_line = summarize_line_daily_output(baseline_df)
    i_line = summarize_line_daily_output(improved_df)

    short_labels = [s.split(": ")[1] for s in comp["production_stage"]]
    x = range(len(short_labels))
    width = 0.36

    fig = plt.figure(figsize=(15, 9.2), dpi=180, facecolor="#F8FAFC")
    gs = fig.add_gridspec(2, 2, hspace=0.35, wspace=0.25, top=0.86, bottom=0.08)

    fig.suptitle(
        "Before vs. After Process Optimization Comparison (Simulated Scenario)",
        fontsize=15,
        fontweight="bold",
        color="#0F172A",
        y=0.95,
    )
    fig.text(
        0.5,
        0.91,
        "SIMULATED RESULTS ONLY — Hypothetical Impact of SMED Quick-Changeover, Predictive Tool Indexing & Poka-Yoke Gauging",
        ha="center",
        fontsize=10,
        fontweight="bold",
        color="#B45309",
    )

    # Panel 1: Daily Output per Stage (Baseline vs Simulated Improved)
    ax1 = fig.add_subplot(gs[0, 0])
    ax1.bar(
        [i - width / 2 for i in x],
        comp["Baseline_Daily_Output"],
        width=width,
        color="#64748B",
        label="Baseline (Simulated)",
    )
    bars_i = ax1.bar(
        [i + width / 2 for i in x],
        comp["Simulated_Improved_Daily_Output"],
        width=width,
        color="#0F766E",
        label="Post-Improvement (Simulated)",
    )
    for idx, bar in enumerate(bars_i):
        gain = comp["Simulated_Output_Gain_Pct"].iloc[idx]
        ax1.text(
            bar.get_x() + bar.get_width() / 2,
            bar.get_height() + 3,
            f"+{gain:.1f}%",
            ha="center",
            fontsize=8.5,
            fontweight="bold",
            color="#0F766E",
        )
    ax1.set_title("1. Avg Daily Good Output per Stage (Simulated)", fontsize=11, fontweight="bold", color="#0F172A", pad=10)
    ax1.set_xticks(list(x))
    ax1.set_xticklabels(short_labels, rotation=18, ha="right", fontsize=8.5)
    ax1.set_ylabel("Good Units / Day", fontsize=9)
    ax1.set_ylim(0, 275)
    ax1.legend(frameon=True, facecolor="white", edgecolor="#E2E8F0", fontsize=8)

    # Panel 2: Downtime % Reduction
    ax2 = fig.add_subplot(gs[0, 1])
    ax2.bar(
        [i - width / 2 for i in x],
        comp["Baseline_Downtime_Pct"],
        width=width,
        color="#D97706",
        label="Baseline Downtime %",
    )
    ax2.bar(
        [i + width / 2 for i in x],
        comp["Simulated_Improved_Downtime_Pct"],
        width=width,
        color="#1D4ED8",
        label="Simulated Improved Downtime %",
    )
    ax2.set_title("2. Shift Downtime % Reduction (Simulated)", fontsize=11, fontweight="bold", color="#0F172A", pad=10)
    ax2.set_xticks(list(x))
    ax2.set_xticklabels(short_labels, rotation=18, ha="right", fontsize=8.5)
    ax2.set_ylabel("Downtime (% of 480-min Shift)", fontsize=9)
    ax2.set_ylim(0, 24)
    ax2.legend(frameon=True, facecolor="white", edgecolor="#E2E8F0", fontsize=8)

    # Panel 3: Rejection Rate % Reduction
    ax3 = fig.add_subplot(gs[1, 0])
    ax3.bar(
        [i - width / 2 for i in x],
        comp["Baseline_Rejection_Pct"],
        width=width,
        color="#DC2626",
        label="Baseline Rejection %",
    )
    ax3.bar(
        [i + width / 2 for i in x],
        comp["Simulated_Improved_Rejection_Pct"],
        width=width,
        color="#16A34A",
        label="Simulated Improved Rejection %",
    )
    ax3.set_title("3. Stage Rejection Rate % Reduction (Simulated)", fontsize=11, fontweight="bold", color="#0F172A", pad=10)
    ax3.set_xticks(list(x))
    ax3.set_xticklabels(short_labels, rotation=18, ha="right", fontsize=8.5)
    ax3.set_ylabel("Rejection Rate (%)", fontsize=9)
    ax3.set_ylim(0, 8)
    ax3.legend(frameon=True, facecolor="white", edgecolor="#E2E8F0", fontsize=8)

    # Panel 4: End-of-Line Daily Output Comparison Trajectory
    ax4 = fig.add_subplot(gs[1, 1])
    ax4.plot(
        b_line["production_date"],
        b_line["line_daily_good_output"],
        marker="o",
        markersize=4,
        color="#64748B",
        linewidth=1.8,
        label=f"Baseline Output ({b_line['line_daily_good_output'].mean():.1f}/day)",
    )
    ax4.plot(
        i_line["production_date"],
        i_line["line_daily_good_output"],
        marker="s",
        markersize=4,
        color="#0F766E",
        linewidth=2.0,
        label=f"Simulated Improved ({i_line['line_daily_good_output'].mean():.1f}/day)",
    )
    ax4.fill_between(
        b_line["production_date"],
        b_line["line_daily_good_output"],
        i_line["line_daily_good_output"],
        color="#0F766E",
        alpha=0.12,
        label="Simulated Daily Throughput Gain",
    )
    ax4.set_title("4. Daily Shippable Line Output: Baseline vs. Simulated", fontsize=11, fontweight="bold", color="#0F172A", pad=10)
    ax4.xaxis.set_major_formatter(mdates.DateFormatter("%b %d"))
    ax4.tick_params(axis="x", rotation=25, labelsize=8)
    ax4.set_ylabel("Good Units / Shift", fontsize=9)
    ax4.set_ylim(150, 235)
    ax4.legend(frameon=True, facecolor="white", edgecolor="#E2E8F0", fontsize=8, loc="lower right")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out_path, dpi=180)
    plt.close(fig)


def main() -> None:
    root = Path(__file__).resolve().parent.parent
    baseline_df = load_and_calculate_kpis(root / "data" / "production_logs_baseline.csv")
    improved_df = load_and_calculate_kpis(
        root / "data" / "production_logs_simulated_improved.csv"
    )

    plot_baseline_dashboard(
        baseline_df, root / "reports" / "figures" / "baseline_dashboard.png"
    )
    plot_before_after_dashboard(
        baseline_df,
        improved_df,
        root / "reports" / "figures" / "before_after_comparison.png",
    )
    print("Dashboard figures generated under reports/figures/.")


if __name__ == "__main__":
    main()
