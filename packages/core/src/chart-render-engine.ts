import {
  bucketPointsForBarChart,
  buildBarBucketGrid,
} from "./bar-chart-buckets.js";
import { buildSplinePath, buildStepPath } from "./chart-paths.js";
import {
  cumulativePoints,
  fiveNumberSummary,
  histogramBins,
} from "./chart-stats.js";
import {
  MARKER_HIT_R,
  wrapGmaMarker,
} from "./chart-markers.js";
import type { ChartType } from "./chart-types.js";
import type { DataPoint } from "./lttb.js";
import type { ChartTypography } from "./chart-layout.js";
import { chartScaleY } from "./chart-layout.js";
import {
  CHART_THEMES,
  escapeXml,
  formatMarkerTooltip,
  formatNumber,
  type ChartTheme,
} from "./svg-chart.js";

export type PlotScales = {
  scaleX: (ts: number) => number;
  scaleY: (v: number) => number;
  baseY: number;
  innerW: number;
  innerH: number;
  xMin: number;
  xMax: number;
  spanSec: number;
  W?: number;
  H?: number;
  typography?: ChartTypography;
};

export type SeriesColor = {
  color: string;
  points: DataPoint[];
  label?: string;
};

const MAX_HBAR_ROWS = 30;
const MAX_LOLLIPOP = 60;
const MAX_WATERFALL = 40;

function toXY(
  points: DataPoint[],
  scaleX: (ts: number) => number,
  scaleY: (v: number) => number,
): { x: number; y: number }[] {
  return points.map((p) => ({
    x: scaleX(p.ts),
    y: scaleY(p.value),
  }));
}

/** Center of bar slot `slotIndex` in `[0, slotCount)` using equal bands in the plot. */
export function barSlotCenterX(
  scales: PlotScales,
  slotIndex: number,
  slotCount: number,
): number {
  const plotLeft = scales.scaleX(scales.xMin);
  const slotW = scales.innerW / Math.max(1, slotCount);
  return plotLeft + (slotIndex + 0.5) * slotW;
}

function limitPoints(points: DataPoint[], max: number): DataPoint[] {
  if (points.length <= max) return [...points].sort((a, b) => a.ts - b.ts);
  return bucketPointsForBarChart(points).slice(0, max);
}

export function renderCartesianSeries(
  type: ChartType,
  points: DataPoint[],
  stroke: string,
  fill: string,
  scales: PlotScales,
): string {
  const sorted = [...points].sort((a, b) => a.ts - b.ts);
  const { scaleX, scaleY, baseY } = scales;
  const xy = toXY(sorted, scaleX, scaleY);
  const coords = xy.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`);

  switch (type) {
    case "bar":
    case "grouped_bar": {
      const barPoints = bucketPointsForBarChart(sorted);
      const barW = Math.max(2, scales.innerW / Math.max(1, barPoints.length) - 1);
      return barPoints
        .map((p, i) => {
          const x = barSlotCenterX(scales, i, barPoints.length) - barW / 2;
          const y = scaleY(p.value);
          const h = baseY - y;
          const tip = formatMarkerTooltip(p.ts, p.value, scales.spanSec);
          const shape = `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${barW.toFixed(2)}" height="${h.toFixed(2)}" fill="${stroke}" opacity="0.85"/>`;
          return wrapGmaMarker(tip, shape);
        })
        .join("\n  ");
    }
    case "area":
    case "stacked_area": {
      if (sorted.length === 0) return "";
      const areaPath = `M ${coords[0]} L ${coords.slice(1).join(" L ")} L ${scaleX(sorted[sorted.length - 1]!.ts).toFixed(2)},${baseY.toFixed(2)} L ${scaleX(sorted[0]!.ts).toFixed(2)},${baseY.toFixed(2)} Z`;
      return `<path d="${areaPath}" fill="${fill}" stroke="none"/>
  <polyline fill="none" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" points="${coords.join(" ")}"/>`;
    }
    case "step": {
      const d = buildStepPath(xy);
      return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>`;
    }
    case "spline": {
      const d = buildSplinePath(xy);
      return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>`;
    }
    case "sparkline": {
      const d = buildSplinePath(xy);
      const last = sorted[sorted.length - 1]!;
      return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round"/>
  <circle cx="${scaleX(last.ts).toFixed(2)}" cy="${scaleY(last.value).toFixed(2)}" r="3" fill="${stroke}"/>`;
    }
    case "scatter": {
      return sorted
        .map((p) => {
          const cx = scaleX(p.ts).toFixed(2);
          const cy = scaleY(p.value).toFixed(2);
          const tip = formatMarkerTooltip(p.ts, p.value, scales.spanSec);
          const shape = `<circle class="gma-marker-hit" cx="${cx}" cy="${cy}" r="${MARKER_HIT_R}" fill="transparent" stroke="none"/>
  <circle cx="${cx}" cy="${cy}" r="3.5" fill="${stroke}" opacity="0.9" pointer-events="none"/>`;
          return wrapGmaMarker(tip, shape);
        })
        .join("\n  ");
    }
    case "cumulative": {
      const cum = cumulativePoints(sorted);
      const cxy = toXY(cum, scaleX, scaleY);
      const ccoords = cxy.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`);
      const areaPath = `M ${ccoords[0]} L ${ccoords.slice(1).join(" L ")} L ${scaleX(cum[cum.length - 1]!.ts).toFixed(2)},${baseY.toFixed(2)} L ${scaleX(cum[0]!.ts).toFixed(2)},${baseY.toFixed(2)} Z`;
      return `<path d="${areaPath}" fill="${fill}" stroke="none" opacity="0.5"/>
  <polyline fill="none" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" points="${ccoords.join(" ")}"/>`;
    }
    case "lollipop": {
      const pts = limitPoints(sorted, MAX_LOLLIPOP);
      return pts
        .map((p) => {
          const x = scaleX(p.ts);
          const y = scaleY(p.value);
          const tip = formatMarkerTooltip(p.ts, p.value, scales.spanSec);
          const shape = `<line x1="${x.toFixed(2)}" y1="${baseY.toFixed(2)}" x2="${x.toFixed(2)}" y2="${y.toFixed(2)}" stroke="${stroke}" stroke-width="1.5" opacity="0.7"/>
  <circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="4" fill="${stroke}"/>`;
          return wrapGmaMarker(tip, shape);
        })
        .join("\n  ");
    }
    case "horizontal_bar": {
      const pts = limitPoints(sorted, MAX_HBAR_ROWS);
      const rowH = Math.max(6, scales.innerH / Math.max(1, pts.length));
      const minV = Math.min(0, ...pts.map((p) => p.value));
      const maxV = Math.max(...pts.map((p) => p.value), minV + 1);
      const x0 = scaleX(scales.xMin);
      const scaleVal = (v: number) =>
        x0 + ((v - minV) / (maxV - minV || 1)) * scales.innerW * 0.88;
      return pts
        .map((p, i) => {
          const y = scales.baseY - scales.innerH + i * rowH + 2;
          const w = Math.max(2, scaleVal(p.value) - x0);
          const tip = formatMarkerTooltip(p.ts, p.value, scales.spanSec);
          const bar = `<rect x="${x0.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${(rowH - 3).toFixed(2)}" fill="${stroke}" opacity="0.85"/>`;
          const hbarFont =
        scales.typography?.horizontalBarValue ??
        Math.max(7, 9 * chartScaleY(scales.H ?? 320));
      const label = `<text x="${(x0 + w + 4).toFixed(2)}" y="${(y + rowH / 2).toFixed(2)}" fill="${stroke}" font-size="${hbarFont}" font-family="ui-monospace,monospace" dominant-baseline="middle" pointer-events="none">${formatNumber(p.value)}</text>`;
          return `${wrapGmaMarker(tip, bar)}\n  ${label}`;
        })
        .join("\n  ");
    }
    case "waterfall": {
      const pts = limitPoints(sorted, MAX_WATERFALL);
      const slotW = scales.innerW / Math.max(1, pts.length);
      const barW = Math.max(2, slotW * 0.7);
      let running = pts[0]?.value ?? 0;
      let svg = "";
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i]!;
        const delta = i === 0 ? p.value : p.value - (pts[i - 1]?.value ?? 0);
        const yTop = scaleY(running + Math.max(0, delta));
        const yBot = scaleY(running + Math.min(0, delta));
        const h = Math.abs(yBot - yTop) || 2;
        const x = barSlotCenterX(scales, i, pts.length) - barW / 2;
        const y = Math.min(yTop, yBot);
        const fill = delta >= 0 ? "#22c55e" : "#f87171";
        const tip = `${formatMarkerTooltip(p.ts, delta, scales.spanSec)} (Δ)`;
        const shape = `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${barW.toFixed(2)}" height="${h.toFixed(2)}" fill="${fill}" opacity="0.85"/>`;
        svg += `${wrapGmaMarker(tip, shape)}\n  `;
        running += delta;
      }
      return svg;
    }
    case "line":
    default:
      return `<polyline fill="none" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" points="${coords.join(" ")}"/>`;
  }
}

export function renderMultiSeriesPlot(
  type: ChartType,
  series: SeriesColor[],
  scales: PlotScales,
): string {
  const plotType =
    type === "bar" || type === "grouped_bar"
      ? "grouped_bar"
      : type === "stacked_bar"
        ? "stacked_bar"
        : type === "stacked_area"
          ? "stacked_area"
          : type;

  if (plotType === "grouped_bar" || plotType === "stacked_bar") {
    const grid = buildBarBucketGrid(series.map((s) => s.points));
    const nSlots = grid.indices.length;
    const nSeries = series.length;
    const groupW = scales.innerW / Math.max(1, nSlots);
    let svg = "";
    for (let slot = 0; slot < nSlots; slot++) {
      const bucketIdx = grid.indices[slot]!;
      const xCenter = barSlotCenterX(scales, slot, nSlots);
      let stackBase = scales.baseY;
      for (let si = 0; si < nSeries; si++) {
        const val = grid.values[si]![slot];
        if (val == null) continue;
        const stroke = series[si]!.color;
        if (plotType === "stacked_bar") {
          let stackVal = 0;
          for (let sj = 0; sj < si; sj++) {
            stackVal += grid.values[sj]![slot] ?? 0;
          }
          const yTop = scales.scaleY(stackVal + val);
          const yBot = scales.scaleY(stackVal);
          const h = Math.max(1, yBot - yTop);
          const barW = Math.max(1, groupW * 0.85);
          const ts = grid.tsAtIndex(bucketIdx);
          const label = series[si]?.label;
          const tipCore = formatMarkerTooltip(ts, val, scales.spanSec);
          const tip = label ? `${label}: ${tipCore}` : tipCore;
          const shape = `<rect x="${(xCenter - barW / 2).toFixed(2)}" y="${yTop.toFixed(2)}" width="${barW.toFixed(2)}" height="${h.toFixed(2)}" fill="${stroke}" opacity="0.85"/>`;
          svg += `${wrapGmaMarker(tip, shape)}\n  `;
        } else {
          const barW = Math.max(1, (groupW * 0.88) / nSeries - 0.5);
          const seriesPitch = groupW / nSeries;
          const x =
            xCenter -
            groupW / 2 +
            si * seriesPitch +
            (seriesPitch - barW) / 2;
          const y = scales.scaleY(val);
          const h = scales.baseY - y;
          const ts = grid.tsAtIndex(bucketIdx);
          const label = series[si]?.label;
          const tipCore = formatMarkerTooltip(ts, val, scales.spanSec);
          const tip = label ? `${label}: ${tipCore}` : tipCore;
          const shape = `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${barW.toFixed(2)}" height="${h.toFixed(2)}" fill="${stroke}" opacity="0.85"/>`;
          svg += `${wrapGmaMarker(tip, shape)}\n  `;
        }
      }
    }
    return svg;
  }

  if (plotType === "stacked_area") {
    const grid = buildBarBucketGrid(series.map((s) => s.points));
    const nSlots = grid.indices.length;
    let svg = "";
    for (let si = 0; si < series.length; si++) {
      const stroke = series[si]!.color;
      const cumPts: DataPoint[] = [];
      for (let slot = 0; slot < nSlots; slot++) {
        let sum = 0;
        for (let j = 0; j <= si; j++) {
          sum += grid.values[j]![slot] ?? 0;
        }
        const bucketIdx = grid.indices[slot]!;
        cumPts.push({ ts: grid.tsAtIndex(bucketIdx), value: sum });
      }
      if (cumPts.length === 0) continue;
      const coords = cumPts.map(
        (p) =>
          `${scales.scaleX(p.ts).toFixed(2)},${scales.scaleY(p.value).toFixed(2)}`,
      );
      const areaPath = `M ${coords[0]} L ${coords.slice(1).join(" L ")} L ${scales.scaleX(cumPts[cumPts.length - 1]!.ts).toFixed(2)},${scales.baseY.toFixed(2)} L ${scales.scaleX(cumPts[0]!.ts).toFixed(2)},${scales.baseY.toFixed(2)} Z`;
      svg += `<path d="${areaPath}" fill="${stroke}44" stroke="none"/>
  <polyline fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round" points="${coords.join(" ")}"/>\n  `;
    }
    return svg;
  }

  if (type === "scatter") {
    return series
      .map((s) =>
        renderCartesianSeries("scatter", s.points, s.color, "", scales),
      )
      .join("\n  ");
  }

  return series
    .map((s) =>
      renderCartesianSeries(type === "spline" ? "spline" : "line", s.points, s.color, `${s.color}33`, scales),
    )
    .join("\n  ");
}

export function renderHistogramSvg(
  points: DataPoint[],
  stroke: string,
  padL: number,
  baseY: number,
  innerW: number,
  innerH: number,
  axisFont = 8,
  H = 320,
): string {
  const bins = histogramBins(points);
  if (bins.length === 0) return "";
  const maxCount = Math.max(...bins.map((b) => b.count), 1);
  const barW = innerW / bins.length - 2;
  return bins
    .map((b, i) => {
      const x = padL + i * (innerW / bins.length) + 1;
      const h = (b.count / maxCount) * innerH;
      const y = baseY - h;
      const tip = `${formatNumber(b.lo)}–${formatNumber(b.hi)} · count ${b.count}`;
      const bar = `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${Math.max(2, barW).toFixed(2)}" height="${h.toFixed(2)}" fill="${stroke}" opacity="0.85"/>`;
      const axisY = baseY + 14 * chartScaleY(H);
      const axis = `<text x="${(x + barW / 2).toFixed(2)}" y="${axisY.toFixed(2)}" text-anchor="middle" fill="#888" font-size="${axisFont}" font-family="ui-monospace,monospace" pointer-events="none">${formatNumber(b.lo)}</text>`;
      return `${wrapGmaMarker(tip, bar)}\n  ${axis}`;
    })
    .join("\n  ");
}

export function renderBoxplotSvg(
  points: DataPoint[],
  scaleX: (ts: number) => number,
  scaleY: (v: number) => number,
  stroke: string,
  baseY: number,
  spanSec: number,
): string {
  const sorted = [...points].sort((a, b) => a.ts - b.ts);
  const chunk = Math.max(1, Math.ceil(sorted.length / Math.min(8, sorted.length)));
  let svg = "";
  for (let i = 0; i < sorted.length; i += chunk) {
    const slice = sorted.slice(i, i + chunk);
    const { min, q1, median, q3, max, outliers } = fiveNumberSummary(
      slice.map((p) => p.value),
    );
    const center = slice[Math.floor(slice.length / 2)]!;
    const x = scaleX(center.ts);
    const w = 14;
    const yMed = scaleY(median);
    const yQ1 = scaleY(q1);
    const yQ3 = scaleY(q3);
    const date = formatMarkerTooltip(center.ts, median, spanSec).split(" · ")[0];
    const tip = `${date} · min ${formatNumber(min)} Q1 ${formatNumber(q1)} med ${formatNumber(median)} Q3 ${formatNumber(q3)} max ${formatNumber(max)}`;
    const shape = `<line x1="${x.toFixed(2)}" y1="${scaleY(min).toFixed(2)}" x2="${x.toFixed(2)}" y2="${scaleY(max).toFixed(2)}" stroke="${stroke}" stroke-width="1"/>
  <rect x="${(x - w / 2).toFixed(2)}" y="${yQ3.toFixed(2)}" width="${w}" height="${Math.max(2, yQ1 - yQ3).toFixed(2)}" fill="${stroke}33" stroke="${stroke}"/>
  <line x1="${(x - w / 2).toFixed(2)}" y1="${yMed.toFixed(2)}" x2="${(x + w / 2).toFixed(2)}" y2="${yMed.toFixed(2)}" stroke="${stroke}" stroke-width="2"/>
  ${outliers.map((o) => `<circle cx="${x.toFixed(2)}" cy="${scaleY(o).toFixed(2)}" r="2" fill="${stroke}"/>`).join("\n  ")}`;
    svg += `${wrapGmaMarker(tip, shape)}\n  `;
  }
  return svg;
}

export function renderCalendarHeatmap(
  points: DataPoint[],
  theme: ChartTheme,
  pad: { l: number; t: number },
  innerW: number,
  innerH: number,
  spanSec: number,
): string {
  const t = CHART_THEMES[theme];
  const sorted = [...points].sort((a, b) => a.ts - b.ts);
  if (sorted.length === 0) return "";
  const byDay = new Map<string, { ts: number; value: number }>();
  let maxV = 0;
  for (const p of sorted) {
    const d = new Date(p.ts * 1000);
    const key = `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}`;
    const prev = byDay.get(key);
    const value = (prev?.value ?? 0) + p.value;
    byDay.set(key, { ts: prev?.ts ?? p.ts, value });
    maxV = Math.max(maxV, value);
  }
  const entries = [...byDay.values()].slice(-7 * 24);
  const cell = Math.min(innerW / 24, innerH / 7, 18);
  let svg = "";
  entries.forEach((cellData, i) => {
    const col = i % 24;
    const row = Math.floor(i / 24) % 7;
    const x = pad.l + col * (cell + 2);
    const y = pad.t + row * (cell + 2);
    const op = 0.15 + (0.85 * cellData.value) / (maxV || 1);
    const tip = formatMarkerTooltip(cellData.ts, cellData.value, spanSec);
    const shape = `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${cell}" height="${cell}" rx="2" fill="${t.stroke}" opacity="${op.toFixed(2)}"/>`;
    svg += `${wrapGmaMarker(tip, shape)}\n  `;
  });
  return svg;
}

export function renderKpiSvg(
  title: string,
  points: DataPoint[],
  theme: ChartTheme,
  W: number,
  H: number,
  spark: string,
  typo?: ChartTypography,
): string {
  const t = CHART_THEMES[theme];
  const sorted = [...points].sort((a, b) => a.ts - b.ts);
  const latest = sorted[sorted.length - 1]?.value ?? 0;
  const first = sorted[0]?.value ?? latest;
  const delta = latest - first;
  const pct = first !== 0 ? (delta / Math.abs(first)) * 100 : 0;
  const sign = delta >= 0 ? "+" : "";
  const kpiValue = typo?.kpiValue ?? Math.max(28, H / 5);
  const kpiDelta = typo?.kpiDelta ?? 14;
  const kpiTitle = typo?.kpiTitle ?? 12;
  const kpiTitleY = 24 * chartScaleY(H);
  return `<text x="${W / 2}" y="${H * 0.38}" text-anchor="middle" fill="${theme === "dark" ? "#f4f4f7" : "#1a1a1a"}" font-size="${kpiValue}" font-weight="700" font-family="system-ui,sans-serif">${formatNumber(latest)}</text>
  <text x="${W / 2}" y="${H * 0.55}" text-anchor="middle" fill="${t.text}" font-size="${kpiDelta}" font-family="system-ui,sans-serif">${sign}${formatNumber(delta)} (${sign}${pct.toFixed(1)}%)</text>
  ${spark}
  <text x="${W / 2}" y="${kpiTitleY}" text-anchor="middle" fill="${t.text}" font-size="${kpiTitle}" font-family="system-ui,sans-serif">${escapeXml(title)}</text>`;
}

export function renderGaugeSvg(
  points: DataPoint[],
  theme: ChartTheme,
  W: number,
  H: number,
  typo?: ChartTypography,
  target?: number,
): string {
  const t = CHART_THEMES[theme];
  const vals = points.map((p) => p.value);
  const latest = vals[vals.length - 1] ?? 0;
  const min = Math.min(...vals, 0);
  const max = Math.max(target ?? Math.max(...vals), min + 1);
  const cx = W / 2;
  const cy = H * 0.72;
  const r = Math.min(W, H) * 0.32;
  const ang = Math.PI * (0.15 + (0.7 * (latest - min)) / (max - min || 1));
  const nx = cx + r * Math.cos(Math.PI - ang);
  const ny = cy - r * Math.sin(Math.PI - ang);
  return `<path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="${t.grid}" stroke-width="10" stroke-linecap="round"/>
  <line x1="${cx}" y1="${cy}" x2="${nx.toFixed(2)}" y2="${ny.toFixed(2)}" stroke="${t.stroke}" stroke-width="4" stroke-linecap="round"/>
  <text x="${cx}" y="${(cy - r - 12 * chartScaleY(H)).toFixed(2)}" text-anchor="middle" fill="${theme === "dark" ? "#f4f4f7" : "#1a1a1a"}" font-size="${typo?.gaugeValue ?? 22}" font-weight="600" font-family="ui-monospace,monospace">${formatNumber(latest)}</text>`;
}

export function renderBulletSvg(
  points: DataPoint[],
  theme: ChartTheme,
  padL: number,
  baseY: number,
  innerW: number,
  targetSeries?: DataPoint[],
): string {
  const t = CHART_THEMES[theme];
  const sorted = [...points].sort((a, b) => a.ts - b.ts);
  const latest = sorted[sorted.length - 1]?.value ?? 0;
  const vals = sorted.map((p) => p.value);
  const min = Math.min(...vals, 0);
  const max = Math.max(...vals, latest, 1);
  const target =
    targetSeries?.length ?
      [...targetSeries].sort((a, b) => a.ts - b.ts).at(-1)?.value
    : (min + max) / 2;
  const y = baseY - 40;
  const barH = 18;
  const x0 = padL;
  const scale = (v: number) => x0 + ((v - min) / (max - min || 1)) * innerW;
  return `<rect x="${x0}" y="${y - barH}" width="${innerW}" height="${barH}" fill="${t.grid}" rx="4"/>
  <rect x="${x0}" y="${y - barH * 0.75}" width="${(innerW * 0.4).toFixed(2)}" height="${barH * 0.5}" fill="${t.stroke}22"/>
  <rect x="${x0}" y="${y - barH * 0.75}" width="${(innerW * 0.7).toFixed(2)}" height="${barH * 0.5}" fill="${t.stroke}33"/>
  <rect x="${x0}" y="${y - barH / 2}" width="${Math.max(4, scale(latest) - x0).toFixed(2)}" height="${barH * 0.6}" fill="${t.stroke}" rx="2"/>
  <line x1="${scale(target ?? max * 0.6).toFixed(2)}" y1="${y - barH - 6}" x2="${scale(target ?? max * 0.6).toFixed(2)}" y2="${y + 8}" stroke="#f59e0b" stroke-width="2"/>`;
}

export function chartTypeUsesMinimalAxes(type: ChartType): boolean {
  return type === "sparkline" || type === "kpi" || type === "gauge";
}

export function chartTypeSkipsCartesian(type: ChartType): boolean {
  return (
    type === "histogram" ||
    type === "calendar_heatmap" ||
    type === "kpi" ||
    type === "gauge" ||
    type === "bullet"
  );
}