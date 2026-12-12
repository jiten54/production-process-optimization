import { useEffect, useRef } from 'react';
import { Download } from 'lucide-react';
import type {
  CauseParetoItem,
  DailyLinePoint,
  StageSummary,
} from '../types/production';

interface MatplotlibPreviewProps {
  variant: 'baseline' | 'comparison';
  baselineStages: StageSummary[];
  improvedStages: StageSummary[];
  baselineDaily: DailyLinePoint[];
  improvedDaily: DailyLinePoint[];
  causes: CauseParetoItem[];
}

export function MatplotlibCanvasPreview({
  variant,
  baselineStages,
  improvedStages,
  baselineDaily,
  improvedDaily,
  causes,
}: MatplotlibPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || baselineStages.length === 0) return;

    const W = 1500;
    const H = 920;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, W, H);

    // Figure Suptitle & Subtitle
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      variant === 'baseline'
        ? 'Manufacturing Production Performance & Bottleneck Dashboard (Simulated Baseline)'
        : 'Before vs. After Process Optimization Comparison (Simulated Scenario)',
      W / 2,
      46
    );

    ctx.fillStyle = variant === 'baseline' ? '#475569' : '#B45309';
    ctx.font =
      variant === 'baseline'
        ? '14px "DM Sans", sans-serif'
        : 'bold 14px "DM Sans", sans-serif';
    ctx.fillText(
      variant === 'baseline'
        ? '22 Working Days (Oct 2026)  |  5-Stage Precision Manifold Line  |  Note: Simulated Operational Dataset'
        : 'SIMULATED RESULTS ONLY — Hypothetical Impact of SMED Quick-Changeover, Predictive Tool Indexing & Poka-Yoke Gauging',
      W / 2,
      74
    );

    const panels = [
      { x: 64, y: 112, w: 660, h: 350 },
      { x: 786, y: 112, w: 660, h: 350 },
      { x: 64, y: 520, w: 660, h: 350 },
      { x: 786, y: 520, w: 660, h: 350 },
    ];

    const drawAxesBox = (
      px: number,
      py: number,
      pw: number,
      ph: number,
      title: string
    ) => {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(px, py, pw, ph);

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 15px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(title, px + pw / 2, py - 10);
    };

    const drawGridY = (
      px: number,
      py: number,
      pw: number,
      ph: number,
      ticks: number[],
      maxVal: number,
      suffix = ''
    ) => {
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      for (const t of ticks) {
        const yy = py + ph - (t / maxVal) * ph;
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(px, yy);
        ctx.lineTo(px + pw, yy);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#64748B';
        ctx.fillText(`${t}${suffix}`, px - 8, yy + 4);
      }
    };

    const shortLabels = baselineStages.map((s) => s.short_name);

    if (variant === 'baseline') {
      // Panel 1: Planned vs Actual
      const p1 = panels[0];
      drawAxesBox(
        p1.x,
        p1.y,
        p1.w,
        p1.h,
        '1. Planned vs. Actual Volume & Achievement %'
      );
      const plot1 = { x: p1.x + 56, y: p1.y + 24, w: p1.w - 76, h: p1.h - 76 };
      drawGridY(plot1.x, plot1.y, plot1.w, plot1.h, [0, 1500, 3000, 4500, 6000], 6000);

      baselineStages.forEach((st, i) => {
        const gw = plot1.w / baselineStages.length;
        const cx = plot1.x + gw * i + gw / 2;
        const bw = 26;
        const ph = (st.planned_total / 6000) * plot1.h;
        const ah = (st.actual_total / 6000) * plot1.h;

        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(cx - bw - 2, plot1.y + plot1.h - ph, bw, ph);

        ctx.fillStyle = st.achievement_pct < 80 ? '#DC2626' : '#1D4ED8';
        ctx.fillRect(cx + 2, plot1.y + plot1.h - ah, bw, ah);

        ctx.fillStyle = '#0F172A';
        ctx.font = 'bold 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          `${st.achievement_pct.toFixed(1)}%`,
          cx + 2 + bw / 2,
          plot1.y + plot1.h - ah - 6
        );

        ctx.fillStyle = '#334155';
        ctx.font = '11px "DM Sans", sans-serif';
        ctx.fillText(shortLabels[i], cx, plot1.y + plot1.h + 20);
      });

      // Panel 2: Downtime % vs Rejection %
      const p2 = panels[1];
      drawAxesBox(
        p2.x,
        p2.y,
        p2.w,
        p2.h,
        '2. Downtime % vs. Rejection Rate % by Stage'
      );
      const plot2 = { x: p2.x + 52, y: p2.y + 24, w: p2.w - 72, h: p2.h - 76 };
      drawGridY(plot2.x, plot2.y, plot2.w, plot2.h, [0, 6, 12, 18, 24], 24, '%');

      baselineStages.forEach((st, i) => {
        const gw = plot2.w / baselineStages.length;
        const cx = plot2.x + gw * i + gw / 2;
        const bw = 24;
        const dh = (st.downtime_pct / 24) * plot2.h;
        const rh = (st.rejection_rate_pct / 24) * plot2.h;

        ctx.fillStyle = '#D97706';
        ctx.fillRect(cx - bw - 2, plot2.y + plot2.h - dh, bw, dh);
        ctx.fillStyle = '#92400E';
        ctx.font = 'bold 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${st.downtime_pct.toFixed(1)}%`, cx - bw / 2 - 2, plot2.y + plot2.h - dh - 5);

        ctx.fillStyle = '#DC2626';
        ctx.fillRect(cx + 2, plot2.y + plot2.h - rh, bw, rh);
        ctx.fillStyle = '#991B1B';
        ctx.fillText(`${st.rejection_rate_pct.toFixed(1)}%`, cx + 2 + bw / 2, plot2.y + plot2.h - rh - 5);

        ctx.fillStyle = '#334155';
        ctx.font = '11px "DM Sans", sans-serif';
        ctx.fillText(shortLabels[i], cx, plot2.y + plot2.h + 20);
      });

      // Panel 3: Daily Shippable Output Trend
      const p3 = panels[2];
      drawAxesBox(
        p3.x,
        p3.y,
        p3.w,
        p3.h,
        '3. Daily Shippable Output Trend (Stage 5 Good Units)'
      );
      const plot3 = { x: p3.x + 52, y: p3.y + 24, w: p3.w - 72, h: p3.h - 68 };
      const minY = 140;
      const maxY = 230;
      const toY3 = (v: number) =>
        plot3.y + plot3.h - ((v - minY) / (maxY - minY)) * plot3.h;

      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      for (const t of [140, 160, 180, 200, 220]) {
        const yy = toY3(t);
        ctx.strokeStyle = '#E2E8F0';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(plot3.x, yy);
        ctx.lineTo(plot3.x + plot3.w, yy);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#64748B';
        ctx.fillText(String(t), plot3.x - 8, yy + 4);
      }

      // Planned line
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(plot3.x, toY3(210));
      ctx.lineTo(plot3.x + plot3.w, toY3(210));
      ctx.stroke();
      ctx.setLineDash([]);

      // Line points
      ctx.strokeStyle = '#1D4ED8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      baselineDaily.forEach((pt, idx) => {
        const xx =
          plot3.x +
          (baselineDaily.length > 1
            ? (idx / (baselineDaily.length - 1)) * plot3.w
            : plot3.w / 2);
        const yy = toY3(pt.good_output);
        if (idx === 0) ctx.moveTo(xx, yy);
        else ctx.lineTo(xx, yy);
      });
      ctx.stroke();

      baselineDaily.forEach((pt, idx) => {
        const xx =
          plot3.x +
          (baselineDaily.length > 1
            ? (idx / (baselineDaily.length - 1)) * plot3.w
            : plot3.w / 2);
        const yy = toY3(pt.good_output);
        ctx.fillStyle = '#1D4ED8';
        ctx.beginPath();
        ctx.arc(xx, yy, 3.8, 0, Math.PI * 2);
        ctx.fill();

        if (idx % 4 === 0) {
          ctx.fillStyle = '#475569';
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(pt.production_date.slice(5), xx, plot3.y + plot3.h + 20);
        }
      });

      // Panel 4: Pareto Top Downtime Causes
      const p4 = panels[3];
      drawAxesBox(
        p4.x,
        p4.y,
        p4.w,
        p4.h,
        '4. Leading Downtime Root Causes (Total Minutes)'
      );
      const topCauses = causes.slice(0, 6);
      const maxMin = Math.max(...topCauses.map((c) => c.total_downtime_min), 1);
      const plot4 = { x: p4.x + 225, y: p4.y + 24, w: p4.w - 295, h: p4.h - 54 };

      topCauses.forEach((c, idx) => {
        const rowH = plot4.h / topCauses.length;
        const barH = 24;
        const yy = plot4.y + rowH * idx + (rowH - barH) / 2;
        const bw = (c.total_downtime_min / maxMin) * plot4.w;
        const isCrit =
          c.production_stage.includes('Stage 2') ||
          c.production_stage.includes('Stage 4');

        ctx.fillStyle = isCrit ? '#DC2626' : '#64748B';
        ctx.fillRect(plot4.x, yy, bw, barH);

        ctx.fillStyle = '#1E293B';
        ctx.font = '11px "DM Sans", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(c.primary_downtime_cause, plot4.x - 10, yy + 10);
        ctx.fillStyle = '#64748B';
        ctx.font = '10px "DM Sans", sans-serif';
        ctx.fillText(`(${c.short_stage})`, plot4.x - 10, yy + 22);

        ctx.fillStyle = '#0F172A';
        ctx.font = 'bold 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`${c.total_downtime_min} min`, plot4.x + bw + 8, yy + 16);
      });
    } else {
      // Comparison Dashboard
      const p1 = panels[0];
      drawAxesBox(
        p1.x,
        p1.y,
        p1.w,
        p1.h,
        '1. Avg Daily Good Output per Stage (Simulated)'
      );
      const plot1 = { x: p1.x + 52, y: p1.y + 24, w: p1.w - 72, h: p1.h - 76 };
      drawGridY(plot1.x, plot1.y, plot1.w, plot1.h, [0, 65, 130, 195, 260], 260);

      baselineStages.forEach((bSt, i) => {
        const iSt = improvedStages[i];
        if (!iSt) return;
        const gw = plot1.w / baselineStages.length;
        const cx = plot1.x + gw * i + gw / 2;
        const bw = 26;
        const bh = (bSt.avg_daily_output / 260) * plot1.h;
        const ih = (iSt.avg_daily_output / 260) * plot1.h;
        const gain =
          ((iSt.avg_daily_output - bSt.avg_daily_output) /
            bSt.avg_daily_output) *
          100;

        ctx.fillStyle = '#64748B';
        ctx.fillRect(cx - bw - 2, plot1.y + plot1.h - bh, bw, bh);

        ctx.fillStyle = '#0F766E';
        ctx.fillRect(cx + 2, plot1.y + plot1.h - ih, bw, ih);

        ctx.fillStyle = '#0F766E';
        ctx.font = 'bold 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`+${gain.toFixed(1)}%`, cx + 2 + bw / 2, plot1.y + plot1.h - ih - 6);

        ctx.fillStyle = '#334155';
        ctx.font = '11px "DM Sans", sans-serif';
        ctx.fillText(shortLabels[i], cx, plot1.y + plot1.h + 20);
      });

      // Panel 2: Downtime % Reduction
      const p2 = panels[1];
      drawAxesBox(
        p2.x,
        p2.y,
        p2.w,
        p2.h,
        '2. Shift Downtime % Reduction (Simulated)'
      );
      const plot2 = { x: p2.x + 52, y: p2.y + 24, w: p2.w - 72, h: p2.h - 76 };
      drawGridY(plot2.x, plot2.y, plot2.w, plot2.h, [0, 6, 12, 18, 24], 24, '%');

      baselineStages.forEach((bSt, i) => {
        const iSt = improvedStages[i];
        if (!iSt) return;
        const gw = plot2.w / baselineStages.length;
        const cx = plot2.x + gw * i + gw / 2;
        const bw = 26;
        const bh = (bSt.downtime_pct / 24) * plot2.h;
        const ih = (iSt.downtime_pct / 24) * plot2.h;

        ctx.fillStyle = '#D97706';
        ctx.fillRect(cx - bw - 2, plot2.y + plot2.h - bh, bw, bh);
        ctx.fillStyle = '#1D4ED8';
        ctx.fillRect(cx + 2, plot2.y + plot2.h - ih, bw, ih);

        ctx.fillStyle = '#334155';
        ctx.font = '11px "DM Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(shortLabels[i], cx, plot2.y + plot2.h + 20);
      });

      // Panel 3: Rejection Rate Reduction
      const p3 = panels[2];
      drawAxesBox(
        p3.x,
        p3.y,
        p3.w,
        p3.h,
        '3. Stage Rejection Rate % Reduction (Simulated)'
      );
      const plot3 = { x: p3.x + 52, y: p3.y + 24, w: p3.w - 72, h: p3.h - 76 };
      drawGridY(plot3.x, plot3.y, plot3.w, plot3.h, [0, 2, 4, 6, 8], 8, '%');

      baselineStages.forEach((bSt, i) => {
        const iSt = improvedStages[i];
        if (!iSt) return;
        const gw = plot3.w / baselineStages.length;
        const cx = plot3.x + gw * i + gw / 2;
        const bw = 26;
        const bh = (bSt.rejection_rate_pct / 8) * plot3.h;
        const ih = (iSt.rejection_rate_pct / 8) * plot3.h;

        ctx.fillStyle = '#DC2626';
        ctx.fillRect(cx - bw - 2, plot3.y + plot3.h - bh, bw, bh);
        ctx.fillStyle = '#16A34A';
        ctx.fillRect(cx + 2, plot3.y + plot3.h - ih, bw, ih);

        ctx.fillStyle = '#334155';
        ctx.font = '11px "DM Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(shortLabels[i], cx, plot3.y + plot3.h + 20);
      });

      // Panel 4: End-of-Line Output Comparison
      const p4 = panels[3];
      drawAxesBox(
        p4.x,
        p4.y,
        p4.w,
        p4.h,
        '4. Daily Shippable Line Output: Baseline vs. Simulated'
      );
      const plot4 = { x: p4.x + 52, y: p4.y + 24, w: p4.w - 72, h: p4.h - 68 };
      const minY = 150;
      const maxY = 235;
      const toY4 = (v: number) =>
        plot4.y + plot4.h - ((v - minY) / (maxY - minY)) * plot4.h;

      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      for (const t of [150, 170, 190, 210, 230]) {
        const yy = toY4(t);
        ctx.strokeStyle = '#E2E8F0';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(plot4.x, yy);
        ctx.lineTo(plot4.x + plot4.w, yy);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#64748B';
        ctx.fillText(String(t), plot4.x - 8, yy + 4);
      }

      const drawLine = (pts: DailyLinePoint[], color: string) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        pts.forEach((pt, idx) => {
          const xx =
            plot4.x +
            (pts.length > 1 ? (idx / (pts.length - 1)) * plot4.w : plot4.w / 2);
          const yy = toY4(pt.good_output);
          if (idx === 0) ctx.moveTo(xx, yy);
          else ctx.lineTo(xx, yy);
        });
        ctx.stroke();

        pts.forEach((pt, idx) => {
          const xx =
            plot4.x +
            (pts.length > 1 ? (idx / (pts.length - 1)) * plot4.w : plot4.w / 2);
          const yy = toY4(pt.good_output);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(xx, yy, 3.6, 0, Math.PI * 2);
          ctx.fill();
        });
      };

      drawLine(baselineDaily, '#64748B');
      drawLine(improvedDaily, '#0F766E');

      baselineDaily.forEach((pt, idx) => {
        if (idx % 4 === 0) {
          const xx =
            plot4.x +
            (baselineDaily.length > 1
              ? (idx / (baselineDaily.length - 1)) * plot4.w
              : plot4.w / 2);
          ctx.fillStyle = '#475569';
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(pt.production_date.slice(5), xx, plot4.y + plot4.h + 20);
        }
      });
    }
  }, [variant, baselineStages, improvedStages, baselineDaily, improvedDaily, causes]);

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download =
      variant === 'baseline'
        ? 'baseline_dashboard.png'
        : 'before_after_comparison.png';
    a.click();
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            {variant === 'baseline'
              ? 'Figure 1: Baseline Production & Bottleneck Dashboard'
              : 'Figure 2: Before vs. After Comparison (Simulated)'}
          </h3>
          <p className="text-xs text-slate-500">
            1500 × 920 px · Generated from simulated CSV dataset · Matches{' '}
            <code className="font-mono">python/create_dashboard.py</code>
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadPng}
          className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          Download PNG Screenshot
        </button>
      </div>
      <div className="p-3 bg-slate-100/60">
        <canvas
          ref={canvasRef}
          className="w-full h-auto rounded border border-slate-200 bg-white"
        />
      </div>
    </div>
  );
}
