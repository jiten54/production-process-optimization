# Production Process Optimization & Efficiency Analysis
<img width="1907" height="916" alt="Screenshot 2026-12-12 121938" src="https://github.com/user-attachments/assets/a2a8e854-5495-438c-a94f-e337fe0d627a" />
<img width="1901" height="873" alt="Screenshot 2026-12-12 122050" src="https://github.com/user-attachments/assets/f377fa2e-999b-455d-9d8a-4a67f523d6e9" />
<img width="1920" height="855" alt="Screenshot 2026-12-12 122150" src="https://github.com/user-attachments/assets/cbed6f18-d7a4-41ec-ae2f-5e62f3c79f88" />
<img width="1893" height="855" alt="Screenshot 2026-12-12 122247" src="https://github.com/user-attachments/assets/ac398007-3191-4475-a4f9-df28dcb643a2" />

**Portfolio Project — Industrial Operations & Manufacturing Analytics**

> **Simulation Notice:** All production records, downtime logs, bottleneck root causes, and post-improvement results in this repository are **synthetically simulated** for portfolio and educational demonstration. They do not represent actual factory operations or verified business outcomes.

---

## Project Overview

This project models and analyzes a 5-stage discrete manufacturing workflow (a **Precision Hydraulic Manifold Line** operating one 8-hour shift per day across 22 working days). Acting from the perspective of an industrial operations analyst, the workflow combines Python data engineering (`pandas`, `matplotlib`) with an interactive web operations dashboard to:

1. Track daily shift throughput, planned-vs-actual attainment, equipment downtime, and quality scrap across sequential production stages.
2. Calculate standardized manufacturing KPIs: **Production Achievement %**, **Production Efficiency %**, **Downtime %**, **Rejection Rate %**, and **Daily Shippable Output**.
3. Identify primary capacity and quality bottlenecks using stage-level Pareto diagnostics and serial WIP flow analysis.
4. Model practical lean manufacturing interventions (SMED quick-changeover, predictive tool indexing, chip evacuation maintenance, and poka-yoke gauging) in a clearly labeled **Simulated Post-Improvement Scenario**.

---

## Simulated Manufacturing Workflow

| Stage | Operation | Equipment / Cell | Planned Qty / Shift | Role in Line |
| :--- | :--- | :--- | :---: | :--- |
| **Stage 1** | Material Cutting | Band Saw & Bar Feeder | 240 | Raw bar stock blanking |
| **Stage 2** | CNC Machining | 4-Axis Machining Center | 240 | Rough & finish milling (**Primary Capacity Bottleneck**) |
| **Stage 3** | Heat Treatment | Controlled Batch Furnace | 220 | Stress relief & deburring (starved by Stage 2) |
| **Stage 4** | Grinding & Assembly | ID/OD Grinder & Seal Press | 220 | Precision bore sizing & sub-assembly (**Quality Bottleneck**) |
| **Stage 5** | Final Inspection | CMM Audit & Leak Test Rig | 210 | Final verification & shippable pack-out |

---

## KPI Methodology & Formulas

Each shift spans **480 scheduled minutes** (8 hours), with a **30-minute standard allowance** (450 net target minutes per shift):

- **Production Achievement (%)** $= \frac{\text{Actual Production Quantity}}{\text{Planned Production Quantity}} \times 100$
- **Standard Cycle Time (min/unit)** $= \frac{450}{\text{Planned Production Quantity}}$
- **Production Efficiency (%)** $= \frac{\text{Actual Quantity} \times \text{Standard Cycle Time}}{\text{Processing Time (min)}} \times 100$
- **Downtime (%)** $= \frac{\text{Downtime (min)}}{\text{Processing Time (min)} + \text{Downtime (min)}} \times 100$
- **Rejection Rate (%)** $= \frac{\text{Rejected Units}}{\text{Actual Production Quantity}} \times 100$
- **Daily Output (Good Units/Day)** $= \text{Actual Quantity} - \text{Rejected Units}$ (Line-wide daily shippable output is measured at Stage 5 Final Inspection)

---

## Key Findings (Simulated Dataset — 22 Working Days)

### Baseline Performance & Bottlenecks
- **Stage 2 (CNC Machining)** is the **primary capacity bottleneck**, averaging **76.3% achievement** and **20.3% downtime (97.3 min/shift)** driven by chip conveyor jams (755 min), manual chuck re-zeroing (705 min), and unplanned tool breakage (680 min). This starves downstream Stages 3–5.
- **Stage 4 (Grinding & Assembly)** is the **primary quality and changeover bottleneck**, posting a **6.09% rejection rate** (243 rejected units) and **12.3% downtime (59.2 min/shift)** due to manual fixture changeovers and bore chatter.
- **Baseline End-of-Line Daily Output:** **172.5 good finished units/day** (3,796 good units vs. 4,620 planned over 22 shifts).

### Simulated Improvement Scenario (Before vs. After)
*All post-improvement numbers below are simulated projections based on hypothetical Kaizen interventions:*

| Metric | Baseline (Simulated) | Post-Improvement (Simulated) | Simulated Change |
| :--- | :---: | :---: | :---: |
| **Line Daily Shippable Output** | 172.5 units/day | 212.8 units/day | **+23.3% (Simulated)** |
| **Stage 2 Achievement %** | 76.3% | 95.4% | **+19.1 pts (Simulated)** |
| **Stage 2 Downtime %** | 20.3% (97.3 min/d) | 7.6% (36.6 min/d) | **-12.7 pts (Simulated)** |
| **Stage 4 Rejection Rate %** | 6.09% | 2.16% | **-3.93 pts (Simulated)** |
| **Stage 4 Downtime %** | 12.3% (59.2 min/d) | 5.1% (24.7 min/d) | **-7.2 pts (Simulated)** |
| **Overall Line Rejection Rate** | 2.98% | 1.55% | **-1.43 pts (Simulated)** |

---

## Repository Structure

```text
├── data/
│   ├── production_logs_baseline.csv            # 110 simulated baseline shift records
│   └── production_logs_simulated_improved.csv  # 110 simulated improved shift records
├── python/
│   ├── generate_dataset.py                     # Deterministic CSV shift log generator
│   ├── production_analysis.py                  # Pandas KPI & bottleneck diagnostics
│   ├── create_dashboard.py                     # Matplotlib 4-panel dashboard generator
│   └── requirements.txt                        # Python dependencies
├── PROJECT_REPORT.md                           # Full industrial operations analysis report
├── README.md                                   # Project documentation
└── src/                                        # Interactive React + Vite analytics dashboard
```

---

## Installation & Running Locally

### 1. Python Analysis & Matplotlib Dashboards
```bash
cd python
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# Regenerate simulated datasets
python generate_dataset.py

# Print KPI summary, bottleneck index & before/after comparison
python production_analysis.py

# Export Matplotlib dashboard PNGs to reports/figures/
python create_dashboard.py
```

### 2. Interactive Web Dashboard
```bash
npm install
npm run dev
```
Open `http://localhost:3000` to explore the interactive shift analytics, bottleneck Pareto views, simulated scenario comparisons, and downloadable deliverables.
