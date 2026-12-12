"""
Simulated Manufacturing Dataset Generator
---------------------------------------
Generates realistic 22-working-day shift logs for a 5-stage precision
hydraulic manifold manufacturing line across two scenarios:
  1. Baseline Operations (current-state simulation with bottlenecks)
  2. Simulated Improved Operations (post-Kaizen / SMED / Poka-Yoke simulation)

Note: All records are synthetically generated for portfolio analysis and
process optimization demonstration; they do not represent real factory data.
"""

from __future__ import annotations

import csv
import os
import random
from datetime import date, timedelta
from pathlib import Path
from typing import Dict, List


STAGE_CONFIG_BASELINE: List[Dict] = [
    {
        "stage": "Stage 1: Material Cutting",
        "planned_qty": 240,
        "downtime_range": (16, 32),
        "efficiency_range": (0.93, 0.99),
        "rejection_range": (0.008, 0.018),
        "causes": ["Bar stock reload", "Blade tension check", "Coolant top-up"],
    },
    {
        "stage": "Stage 2: CNC Machining",
        "planned_qty": 240,
        "downtime_range": (78, 118),
        "efficiency_range": (0.86, 0.94),
        "rejection_range": (0.032, 0.048),
        "causes": [
            "Unplanned tool breakage & offset",
            "Manual chuck re-zeroing",
            "Chip conveyor jam",
        ],
    },
    {
        "stage": "Stage 3: Heat Treatment",
        "planned_qty": 220,
        "downtime_range": (24, 46),
        "efficiency_range": (0.88, 0.96),
        "rejection_range": (0.012, 0.024),
        "causes": [
            "Upstream WIP starvation",
            "Batch furnace soak wait",
            "Thermocouple calibration",
        ],
    },
    {
        "stage": "Stage 4: Grinding & Assembly",
        "planned_qty": 220,
        "downtime_range": (48, 76),
        "efficiency_range": (0.87, 0.95),
        "rejection_range": (0.050, 0.072),
        "causes": [
            "Manual fixture changeover",
            "Wheel dressing & bore chatter",
            "Seal press alignment stop",
        ],
    },
    {
        "stage": "Stage 5: Final Inspection",
        "planned_qty": 210,
        "downtime_range": (15, 29),
        "efficiency_range": (0.92, 0.98),
        "rejection_range": (0.014, 0.025),
        "causes": [
            "CMM probe recalibration",
            "Pressure test rig purge",
            "Packaging label change",
        ],
    },
]

STAGE_CONFIG_IMPROVED: List[Dict] = [
    {
        "stage": "Stage 1: Material Cutting",
        "planned_qty": 240,
        "downtime_range": (12, 22),
        "efficiency_range": (0.95, 1.00),
        "rejection_range": (0.006, 0.013),
        "causes": ["Standard bar reload", "Scheduled blade check"],
    },
    {
        "stage": "Stage 2: CNC Machining",
        "planned_qty": 240,
        "downtime_range": (28, 44),
        "efficiency_range": (0.94, 1.00),
        "rejection_range": (0.013, 0.022),
        "causes": [
            "Scheduled tool index (SMED)",
            "Quick-zero pallet swap",
            "Routine coolant filter check",
        ],
    },
    {
        "stage": "Stage 3: Heat Treatment",
        "planned_qty": 225,
        "downtime_range": (16, 30),
        "efficiency_range": (0.93, 0.99),
        "rejection_range": (0.009, 0.017),
        "causes": [
            "Planned batch transition",
            "Scheduled quench check",
        ],
    },
    {
        "stage": "Stage 4: Grinding & Assembly",
        "planned_qty": 225,
        "downtime_range": (18, 32),
        "efficiency_range": (0.93, 0.99),
        "rejection_range": (0.016, 0.026),
        "causes": [
            "Quick-lock modular changeover",
            "Scheduled wheel dressing",
        ],
    },
    {
        "stage": "Stage 5: Final Inspection",
        "planned_qty": 220,
        "downtime_range": (12, 22),
        "efficiency_range": (0.95, 1.00),
        "rejection_range": (0.010, 0.018),
        "causes": [
            "Scheduled CMM verification",
            "Carton replenishment",
        ],
    },
]

SHIFT_MINUTES = 480  # Standard 8-hour production shift
ALLOWANCE_MINUTES = 30  # Planned break / standard shift allowance (450 net target min)


def get_working_days(start: date, count: int) -> List[date]:
    days: List[date] = []
    cur = start
    while len(days) < count:
        if cur.weekday() < 5:  # Mon-Fri
            days.append(cur)
        cur += timedelta(days=1)
    return days


def simulate_records(
    configs: List[Dict],
    working_days: List[date],
    seed: int,
    scenario_label: str,
) -> List[Dict]:
    rng = random.Random(seed)
    rows: List[Dict] = []

    for day in working_days:
        prev_good_output = None
        for idx, cfg in enumerate(configs):
            planned_qty = cfg["planned_qty"]
            downtime_min = rng.randint(*cfg["downtime_range"])
            processing_time_min = SHIFT_MINUTES - downtime_min

            net_target_min = SHIFT_MINUTES - ALLOWANCE_MINUTES
            std_min_per_unit = net_target_min / planned_qty
            eff_factor = rng.uniform(*cfg["efficiency_range"])

            # Potential output based on available processing time and run efficiency
            raw_actual = int(round((processing_time_min * eff_factor) / std_min_per_unit))

            # Downstream serial flow constraint: cannot process materially more than upstream good supply + small buffer
            if prev_good_output is not None:
                buffer_cap = prev_good_output + rng.randint(2, 8)
                actual_qty = min(raw_actual, buffer_cap)
            else:
                actual_qty = raw_actual

            actual_qty = max(120, min(actual_qty, planned_qty + 4))

            rej_rate = rng.uniform(*cfg["rejection_range"])
            rejected_units = max(1, int(round(actual_qty * rej_rate)))
            good_units = actual_qty - rejected_units
            prev_good_output = good_units

            cause = rng.choice(cfg["causes"])

            rows.append(
                {
                    "production_date": day.isoformat(),
                    "production_stage": cfg["stage"],
                    "planned_quantity": planned_qty,
                    "actual_quantity": actual_qty,
                    "processing_time_min": processing_time_min,
                    "downtime_min": downtime_min,
                    "rejected_units": rejected_units,
                    "primary_downtime_cause": cause,
                    "scenario": scenario_label,
                }
            )

    return rows


def write_csv(rows: List[Dict], path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = [
        "production_date",
        "production_stage",
        "planned_quantity",
        "actual_quantity",
        "processing_time_min",
        "downtime_min",
        "rejected_units",
        "primary_downtime_cause",
        "scenario",
    ]
    with path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)


def main() -> None:
    working_days = get_working_days(date(2026, 10, 1), 22)
    baseline_rows = simulate_records(
        STAGE_CONFIG_BASELINE, working_days, seed=202610, scenario_label="Baseline"
    )
    improved_rows = simulate_records(
        STAGE_CONFIG_IMPROVED,
        working_days,
        seed=202611,
        scenario_label="Simulated_Improved",
    )

    root = Path(__file__).resolve().parent.parent
    for base_dir in [root / "data", root / "public" / "data"]:
        write_csv(baseline_rows, base_dir / "production_logs_baseline.csv")
        write_csv(improved_rows, base_dir / "production_logs_simulated_improved.csv")

    print(
        f"Generated {len(baseline_rows)} baseline rows and "
        f"{len(improved_rows)} simulated improved rows."
    )


if __name__ == "__main__":
    main()
