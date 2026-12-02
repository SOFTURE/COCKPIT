// The Monitoring tab's chart (MON-1): ERROR and WARN log records per hour, two lines in the danger and warning tones,
// composed from @softure-ai/charts' primitives so the time axis can label hours (its LineChart labels calendar days
// only). The cursor reads out each hour; the data is also a visually hidden table.
import {
  Baseline,
  ChartCursor,
  ChartDataTable,
  ChartPlot,
  GridLines,
  Legend,
  LegendItem,
  LegendSwatch,
  linearScale,
  numberAxisTicks,
  peakOf,
  PLOT_HEIGHT,
  PLOT_WIDTH,
  SeriesLine,
  TimeAxis,
  toPercent,
  ValueAxis,
  valueAxisTicks,
  valueTicks,
  type ChartTone,
  type CursorPoint,
} from "@softure-ai/charts";
import type { AppMessages } from "../../messages/index.ts";
import { createHourRangeFormatter, createHourTickFormatter, pickHourTicks } from "./hour-ticks.ts";
import type { LogSeriesPoint, MonitoringWindow } from "./log-series.ts";

const LEVELS = ["error", "warn"] as const;

const TONES: Readonly<Record<(typeof LEVELS)[number], ChartTone>> = { error: "danger", warn: "warning" };

/** Room above the highest value, in viewBox units, so the peak's stroke is not cut. */
const TOP_GAP = 16;

export interface LogSeriesChartProps {
  readonly title: string;
  readonly points: readonly LogSeriesPoint[];
  readonly window: MonitoringWindow;
  readonly copy: AppMessages["monitoring"];
  readonly locale: string;
  readonly timeZone: string;
}

export function LogSeriesChart({ title, points, window, copy, locale, timeZone }: LogSeriesChartProps) {
  const times = points.map((point) => point.at);
  const start = times[0] ?? 0;
  const end = times.at(-1) ?? start;
  const xScale = linearScale({ domain: [start, end], range: [0, PLOT_WIDTH] });
  const series = LEVELS.map((level) => ({ level, label: copy.series[level], tone: TONES[level], points: points.map((point) => ({ x: point.at, y: point[level] })) }));
  const peak = peakOf(series.map((entry) => entry.points), { floor: 1 });
  const yScale = linearScale({ domain: [0, peak], range: [PLOT_HEIGHT, TOP_GAP] });
  const values = valueTicks(peak, 4, { minStep: 1 });
  const numbers = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const formatValue = (value: number) => numbers.format(value);
  const formatHour = createHourRangeFormatter(locale, timeZone);
  const timeTicks = numberAxisTicks({
    ticks: pickHourTicks(times, window, timeZone),
    scale: xScale,
    format: createHourTickFormatter(window, locale, timeZone),
    narrow: "alternate",
  });
  const cursorPoints: CursorPoint[] = points.map((point) => ({
    key: point.at,
    xPercent: toPercent(xScale(point.at), PLOT_WIDTH),
    heading: formatHour(point.at),
    values: series.map((entry) => ({
      key: entry.level,
      tone: entry.tone,
      yPercent: toPercent(PLOT_HEIGHT - yScale(point[entry.level]), PLOT_HEIGHT),
      label: entry.label,
      value: formatValue(point[entry.level]),
    })),
  }));
  return (
    <figure className="sft-chart" data-monitoring-chart={window}>
      <figcaption className="sft-chart-title">{title}</figcaption>
      <ChartCursor title={title} points={cursorPoints} locale={locale} messages={{ cursor: { label: copy.chart.cursorLabel } }}>
        <ValueAxis ticks={valueAxisTicks({ ticks: values, scale: yScale, format: formatValue })} />
        <ChartPlot>
          <GridLines ys={values.map((value) => yScale(value))} />
          <Baseline y={yScale(0)} />
          {series.map((entry) => (
            <SeriesLine
              key={entry.level}
              tone={entry.tone}
              data-series={entry.level}
              points={entry.points.map((point) => ({ x: xScale(point.x), y: yScale(point.y) }))}
            />
          ))}
        </ChartPlot>
        <TimeAxis ticks={timeTicks} />
      </ChartCursor>
      <Legend>
        {series.map((entry) => (
          <LegendItem key={entry.level} swatch={<LegendSwatch tone={entry.tone} shape="line" />}>
            {entry.label}
          </LegendItem>
        ))}
      </Legend>
      <ChartDataTable
        caption={title}
        columns={[copy.chart.tableHour, ...series.map((entry) => entry.label)]}
        rows={points.map((point) => [formatHour(point.at), ...series.map((entry) => formatValue(point[entry.level]))])}
      />
    </figure>
  );
}
