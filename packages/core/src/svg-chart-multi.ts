import type { DataPoint } from "./lttb.js";
import {
  chartPaddingFor,
  clampChartHeight,
  clampChartWidth,
  scaledAxisFont,
  scaledTitleBottomY,
  scaledTitleFont,
} from "./chart-layout.js";
import { colorFillTint, sanitizeHexColor } from "./chart-colors.js";
import {
  chartTypeSkipsValueLabels,
  chartTypeUsesCartesianPointMarkers,
  MARKER_HIT_R,
  MARKER_R,
} from "./chart-markers.js";
import { cumulativePoints } from "./chart-stats.js";
import {
  renderBulletSvg,
  renderCartesianSeries,
  renderMultiSeriesPlot,
  type PlotScales,
} from "./chart-render-engine.js";
import { normalizeMultiChartType } from "./chart-types.js";
import {
  type ChartLabelsMode,
  type ChartTheme,
  type ChartType,
  CHART_THEMES,
  escapeXml,
  formatMarkerTooltip,
  formatNumber,
  formatXAxisTick,
  layoutValueLabels,
  markerPointIndices,
  niceYAxisTicks,
  pickXAxisTicks,
  thinXTickCollisions,
  type PlacedValueLabel,
  type PlotBounds,
} from "./svg-chart.js";
import { formatSeasonAxisTick } from "./season-align.js";
import { chartYLabelText, seriesLegendText } from "./chart-text.js";

export type MultiChartXAxis = "calendar" | "season";

export type MultiChartRenderOptions = {
  xAxis?: MultiChartXAxis;
  yLabel?: string;
  /** Top-right brand label; default true. */
  wordmark?: boolean;
  width?: number;
  height?: number;
  colors?: string[];
};

const LABEL_FONT_SIZE = 9;

export type ChartSeriesRenderInput = {
  label: string;
  color: string;
  points: DataPoint[];
  /** When true, label is shown as-is (already human text). */
  customLabel?: boolean;
};

export function renderSvgMultiSeriesChart(
  title: string,
  series: ChartSeriesRenderInput[],
  type: ChartType,
  theme: ChartTheme,
  labelsMode: ChartLabelsMode = "last",
  options: MultiChartRenderOptions = {},
): string {
  const xAxis = options.xAxis ?? "calendar";
  const showWordmark = options.wordmark ?? true;
  const W = clampChartWidth(options.width);
  const H = clampChartHeight(options.height);
  const plotType = normalizeMultiChartType(type, series.filter((s) => s.points.length > 0).length);
  const padBase = chartPaddingFor(W, H, plotType);
  const pad = { ...padBase, b: Math.max(padBase.b, 72 * (H / 320)) };
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const t = CHART_THEMES[theme];
  const titleFill = theme === "dark" ? "#f4f4f7" : "#1a1a1a";
  const titleBottom = scaledTitleBottomY(H);
  const titleFont = scaledTitleFont(H);
  const axisFont = scaledAxisFont(H);

  let nonEmpty = series.filter((s) => s.points.length > 0);
  nonEmpty = nonEmpty.map((s, i) => ({
    ...s,
    color: sanitizeHexColor(options.colors?.[i]) ?? s.color,
  }));
  if (nonEmpty.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="100%" height="100%" fill="${t.bg}"/>
  <text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="${t.text}" font-family="system-ui,sans-serif" font-size="14">No data for ${escapeXml(title)}</text>
</svg>`;
  }

  const allTs = nonEmpty.flatMap((s) => s.points.map((p) => p.ts));
  const allVals = nonEmpty.flatMap((s) => s.points.map((p) => p.value));
  const xMin = Math.min(...allTs);
  const xMax = Math.max(...allTs);
  const spanSec = xMax - xMin;
  const yMin = Math.min(...allVals);
  const yMax = Math.max(...allVals);
  const { y0, y1, ticks: yTicks } = niceYAxisTicks(yMin, yMax, 5);

  const scaleX = (ts: number) =>
    pad.l + ((ts - xMin) / (xMax - xMin || 1)) * innerW;
  const scaleY = (v: number) =>
    pad.t + innerH - ((v - y0) / (y1 - y0 || 1)) * innerH;
  const baseY = pad.t + innerH;

  const yLabelEl = chartYLabelText(options.yLabel);
  const yLabelSvg = yLabelEl
    ? `<text x="${pad.l - 44}" y="${pad.t + innerH / 2}" text-anchor="middle" fill="${t.text}" font-size="10" font-family="system-ui,sans-serif" transform="rotate(-90 ${pad.l - 44} ${pad.t + innerH / 2})">${yLabelEl}</text>`
    : "";

  const yGrid = yTicks
    .map((v) => {
      const y = scaleY(v);
      return `<line x1="${pad.l}" y1="${y.toFixed(2)}" x2="${W - pad.r}" y2="${y.toFixed(2)}" stroke="${t.grid}"/>
  <text x="${pad.l - 6}" y="${(y + 4).toFixed(2)}" text-anchor="end" fill="${t.text}" font-size="10" font-family="ui-monospace,monospace">${formatNumber(v)}</text>`;
    })
    .join("\n  ");

  let xTicks = pickXAxisTicks(xMin, xMax, innerW);
  xTicks = thinXTickCollisions(xTicks, innerW, xMin, xMax);
  const xAxisY = baseY.toFixed(2);
  const xBaseline = `<line x1="${pad.l}" y1="${xAxisY}" x2="${W - pad.r}" y2="${xAxisY}" stroke="${t.grid}"/>`;
  const xTickEls = xTicks
    .map((tickTs, i) => {
      const x = scaleX(tickTs);
      const anchor =
        i === 0 ? "start" : i === xTicks.length - 1 ? "end" : "middle";
      const label =
        xAxis === "season"
          ? formatSeasonAxisTick(tickTs)
          : formatXAxisTick(tickTs, spanSec);
      return `<line x1="${x.toFixed(2)}" y1="${xAxisY}" x2="${x.toFixed(2)}" y2="${(baseY + 5).toFixed(2)}" stroke="${t.text}" opacity="0.45"/>
  <text x="${x.toFixed(2)}" y="${(baseY + 18).toFixed(2)}" text-anchor="${anchor}" fill="${t.text}" font-size="10" font-family="ui-monospace,monospace">${escapeXml(label)}</text>`;
    })
    .join("\n  ");

  const plot: PlotBounds = {
    left: pad.l,
    right: W - pad.r,
    top: titleBottom,
    bottom: baseY - 4,
  };

  const plotScales: PlotScales = {
    scaleX,
    scaleY,
    baseY,
    innerW,
    innerH,
    xMin,
    xMax,
    spanSec,
  };

  let seriesSvg = "";
  const allMarkers: string[] = [];
  const allValueLabels: PlacedValueLabel[] = [];

  if (plotType === "bullet") {
    seriesSvg = renderBulletSvg(
      nonEmpty[0]!.points,
      theme,
      pad.l,
      baseY,
      innerW,
      nonEmpty[1]?.points,
    );
  } else if (nonEmpty.length > 1) {
    seriesSvg = renderMultiSeriesPlot(
      plotType,
      nonEmpty.map((s) => ({
        color: s.color,
        points: s.points,
        label: s.label,
      })),
      plotScales,
    );
  }

  for (const s of nonEmpty) {
    const points = s.points;
    const stroke = s.color;
    const coords = points.map(
      (p) => `${scaleX(p.ts).toFixed(2)},${scaleY(p.value).toFixed(2)}`,
    );

    if (nonEmpty.length > 1 || plotType === "bullet") {
      // series layer drawn above (or bullet)
    } else if (plotType === "area") {
      const areaPath = `M ${coords[0]} L ${coords.slice(1).join(" L ")} L ${scaleX(points[points.length - 1]!.ts).toFixed(2)},${baseY.toFixed(2)} L ${scaleX(points[0]!.ts).toFixed(2)},${baseY.toFixed(2)} Z`;
      seriesSvg += `<path d="${areaPath}" fill="${stroke}33" stroke="none"/>
  <polyline fill="none" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" points="${coords.join(" ")}"/>`;
    } else if (nonEmpty.length === 1) {
      seriesSvg += renderCartesianSeries(
        plotType,
        points,
        stroke,
        `${stroke}33`,
        plotScales,
      );
    } else {
      seriesSvg += `<polyline fill="none" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" points="${coords.join(" ")}"/>`;
    }

    if (chartTypeUsesCartesianPointMarkers(plotType)) {
      const markerPoints =
        plotType === "cumulative" ? cumulativePoints(points) : points;
      const markerIdx = markerPointIndices(markerPoints.length);
      allMarkers.push(
        ...markerIdx.map((i) => {
          const p = markerPoints[i]!;
          const cx = scaleX(p.ts).toFixed(2);
          const cy = scaleY(p.value).toFixed(2);
          const tip =
            xAxis === "season"
              ? `${s.label}: ${formatSeasonAxisTick(p.ts)} · ${formatNumber(p.value)}`
              : `${s.label}: ${formatMarkerTooltip(p.ts, p.value, spanSec)}`;
          const tipXml = escapeXml(tip);
          return `<g class="gma-marker" role="graphics-symbol" aria-label="${escapeXml(tip)}">
  <circle class="gma-marker-hit" cx="${cx}" cy="${cy}" r="${MARKER_HIT_R}" fill="transparent" stroke="none"><title>${tipXml}</title></circle>
  <circle cx="${cx}" cy="${cy}" r="${MARKER_R}" fill="${stroke}" stroke="${t.bg}" stroke-width="1.5" pointer-events="none"><title>${tipXml}</title></circle>
</g>`;
        }),
      );

      if (nonEmpty.length === 1 && !chartTypeSkipsValueLabels(plotType)) {
        allValueLabels.push(
          ...layoutValueLabels(
            points,
            labelsMode,
            scaleX,
            scaleY,
            markerIdx,
            plot,
          ),
        );
      }
    }
  }

  const valueLabels =
    nonEmpty.length === 1
      ? allValueLabels
          .map(
            (lbl) =>
              `<text x="${lbl.x.toFixed(2)}" y="${lbl.y.toFixed(2)}" text-anchor="${lbl.anchor}" fill="${titleFill}" font-size="${LABEL_FONT_SIZE}" font-family="ui-monospace,monospace" opacity="0.88">${lbl.text}</text>`,
          )
          .join("\n  ")
      : "";

  const legendY = H - 22;
  const legend = nonEmpty
    .map((s, i) => {
      const x = pad.l + i * 128;
      return `<line x1="${x}" y1="${legendY}" x2="${x + 20}" y2="${legendY}" stroke="${s.color}" stroke-width="3"/>
  <text x="${x + 26}" y="${legendY + 4}" fill="${t.text}" font-size="10" font-family="system-ui,sans-serif">${seriesLegendText(s.label, !s.customLabel)}</text>`;
    })
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="100%" height="100%" fill="${t.bg}" rx="8"/>
  <text x="${pad.l}" y="${(22 * H) / 320}" fill="${titleFill}" font-family="system-ui,sans-serif" font-size="${titleFont}" font-weight="600">${escapeXml(title)}</text>
  ${yLabelSvg}
  ${showWordmark ? `<text x="${W - pad.r}" y="22" text-anchor="end" fill="${t.text}" font-size="11" font-family="system-ui,sans-serif">graphmyanything</text>` : ""}
  ${yGrid}
  ${xBaseline}
  ${xTickEls}
  ${seriesSvg}
  ${allMarkers.join("\n  ")}
  ${valueLabels}
  <g role="list" aria-label="Chart legend">${legend}</g>
</svg>`;
}