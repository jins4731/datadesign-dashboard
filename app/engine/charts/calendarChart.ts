import { DEFAULT_TEXT_STYLE } from "../default/echart-options.defaults";
import { CHART_FONT, CHART_INK, chartTooltip, EMPTY_CELL, sequentialColors } from "./chartStyle";
import type { AggregatedRow } from "../types/aggregation.types";
import type { EChartsOptions, ResolvedChartConfig } from "../types/chart-config.types";
import type { Series } from "../types/echart-options.types";
import { formatBucket } from "../utils/dateGrain";
import { numberFormatters } from "../utils/format";

const DAY_MS = 86_400_000;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const MONTHS = Array.from({ length: 12 }, (_, i) => `${i + 1}월`);

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const toMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

/**
 * 표시할 기간: 데이터의 마지막 날짜 기준 최근 1년. 데이터가 1년보다 짧으면 첫 날짜 ~ 마지막 날짜.
 * days: 오름차순 ISO 날짜(YYYY-MM-DD)
 */
export function calendarRange(days: string[]): [string, string] | null {
  if (days.length === 0) return null;
  const first = toMs(days[0]);
  const last = toMs(days[days.length - 1]);
  return [isoDay(Math.max(first, last - 364 * DAY_MS)), isoDay(last)];
}

/**
 * 달력 히트맵: 하루 = 한 칸, 값이 클수록 진한 바이올렛.
 * 날짜 차원은 일 단위로 고정(ITEM_SPECS.calendar)되고, runEngine 이 한국어 라벨로 바꾸지 않아 키가 2025-01-15 형식입니다.
 */
export function buildCalendarChart(aggregated: AggregatedRow[], config: ResolvedChartConfig): EChartsOptions {
  const { dataMapping, options } = config;
  const dimension = dataMapping.dimensions.find((d) => d.isSelected);
  const measure = dataMapping.measures.find((m) => m.isSelected);

  const title = {
    text: options?.title.text ?? '',
    show: false,
    textStyle: { ...DEFAULT_TEXT_STYLE, ...options?.title.textStyle },
    triggerEvent: true,
  };

  const dateKey = dimension ? dimension.label ?? dimension.field : '';
  const valueKey = measure ? measure.label ?? measure.field : '';
  const points = aggregated
    .map((row) => [String(row[dateKey] ?? ''), Number(row[valueKey])] as [string, number])
    .filter(([day, value]) => /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(value))
    .sort((a, b) => a[0].localeCompare(b[0]));

  const range = calendarRange(points.map(([day]) => day));
  if (!dimension || !measure || !range) {
    return { title, legend: { show: false }, series: [] };
  }

  const fmt = numberFormatters(config.style?.number);
  const inRange = points.filter(([day]) => day >= range[0] && day <= range[1]);
  const values = inRange.map(([, v]) => v);
  const min = Math.min(0, ...values);
  const max = Math.max(...values, 1);

  const series: Series[] = [{
    type: 'heatmap',
    name: valueKey,
    coordinateSystem: 'calendar',
    data: inRange,
    itemStyle: { borderColor: CHART_INK.surface, borderWidth: 2, borderRadius: 2 },
    emphasis: { itemStyle: { borderColor: CHART_INK.label, borderWidth: 1 } },
  }];

  return {
    textStyle: { fontFamily: CHART_FONT },
    animationDuration: 400,
    title,
    series,
    calendar: {
      range,
      orient: 'horizontal',
      left: 36,
      right: 12,
      top: 28,
      bottom: 44,
      cellSize: ['auto', 'auto'],
      // 빈 날 칸 + 칸 사이 흰 간격
      itemStyle: { color: EMPTY_CELL, borderColor: CHART_INK.surface, borderWidth: 2 },
      splitLine: { show: false },
      dayLabel: { firstDay: 1, nameMap: WEEKDAYS, color: CHART_INK.axisLabel, fontSize: 11, margin: 6 },
      monthLabel: { nameMap: MONTHS, color: CHART_INK.axisLabel, fontSize: 11, margin: 6 },
      yearLabel: { show: false },
    },
    visualMap: {
      type: 'continuous',
      min,
      max,
      calculable: false,
      orient: 'horizontal',
      left: 'center',
      bottom: 4,
      itemWidth: 10,
      itemHeight: 120,
      text: [fmt.short(max), fmt.short(min)],
      formatter: (v: number) => fmt.detail(v),
      textGap: 6,
      textStyle: { color: CHART_INK.axisLabel, fontSize: 11 },
      inRange: { color: sequentialColors(config.style?.colors?.scheme, config.style?.colors?.schemeColor) },
    },
    tooltip: chartTooltip({
      trigger: 'item',
      formatter: (p: { value: [string, number]; marker: string }) => {
        const [day, value] = p.value;
        const weekday = WEEKDAYS[new Date(toMs(day)).getUTCDay()];
        return `${formatBucket(day, 'day')} (${weekday})<br/>${p.marker}${fmt.detail(value)}`;
      },
    }),
    legend: { show: false },
  };
}

/** 달력 여백: 왼쪽 요일 라벨, 위 월 라벨, 아래 색 범례 */
const PAD = { left: 36, right: 12, top: 28, legend: 40 };
const MAX_CELL = 36;

/** 기간이 차지하는 주(열) 수. 월요일 시작 기준 */
export function calendarWeeks([start, end]: [string, string]): number {
  const startDay = (new Date(toMs(start)).getUTCDay() + 6) % 7;   // 월=0 … 일=6
  const days = Math.round((toMs(end) - toMs(start)) / DAY_MS) + 1;
  return Math.ceil((startDay + days) / 7);
}

/**
 * 패널 크기에 맞춰 칸을 정사각형으로 (ECharts 의 cellSize 'auto' 는 가로·세로를 따로 늘려 칸이 길쭉해짐).
 * 칸 크기 = 가로·세로 중 빠듯한 쪽에 맞추고, 달력은 가운데 정렬, 색 범례는 달력 바로 아래.
 */
export function fitCalendar(option: EChartsOptions, size: { width: number; height: number }): EChartsOptions {
  const calendar = option.calendar as { range?: [string, string]; [key: string]: unknown } | undefined;
  if (!calendar?.range || size.width <= 0 || size.height <= 0) return option;

  const weeks = calendarWeeks(calendar.range);
  const availW = size.width - PAD.left - PAD.right;
  const availH = size.height - PAD.top - PAD.legend;
  const cell = Math.max(4, Math.min(MAX_CELL, Math.floor(Math.min(availW / weeks, availH / 7))));
  const gridW = cell * weeks;
  const gridH = cell * 7;
  const left = PAD.left + Math.max(0, (availW - gridW) / 2);
  const top = PAD.top + Math.max(0, (availH - gridH) / 2);

  // 'auto' 크기용 right·bottom 을 빼야 cellSize 가 그대로 적용됨
  const { right: _r, bottom: _b, ...fixedCalendar } = calendar;
  const { bottom: _vb, ...visualMap } = option.visualMap as Record<string, unknown>;
  return {
    ...option,
    calendar: { ...fixedCalendar, cellSize: [cell, cell], left, top },
    visualMap: { ...visualMap, top: top + gridH + 12 },
  };
}

export function createCalendarChartOptions(): EChartsOptions {
  return {
    title: { text: '달력 히트맵', textStyle: { ...DEFAULT_TEXT_STYLE }, triggerEvent: true },
    series: [],
    legend: { show: false },
    tooltip: { trigger: 'item' },
  };
}
