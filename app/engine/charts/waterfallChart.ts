import { DEFAULT_COLORS, DEFAULT_NAME_TEXT_STYLE, DEFAULT_TEXT_STYLE } from "../default/echart-options.defaults";
import { CHART_FONT, CHART_INK, chartTooltip, escapeHtml } from "./chartStyle";
import type { AggregatedRow } from "../types/aggregation.types";
import type { EChartsOptions, ResolvedChartConfig } from "../types/chart-config.types";
import type { Series } from "../types/echart-options.types";
import { numberFormatters, type NumberFormatter } from "../utils/format";

/**
 * 증감은 극성(+/−)이라 두 색으로 구분합니다. 초록·빨강은 상태(좋음·나쁨) 색으로 남겨 두고,
 * 색각 이상에서도 구분되는 파랑·주황 쌍을 쓰며, 합계(시작·끝)는 브랜드 바이올렛.
 */
export const WATERFALL_COLORS = {
  increase: DEFAULT_COLORS[2],  // blue
  decrease: DEFAULT_COLORS[1],  // orange
  total: DEFAULT_COLORS[0],     // violet
};
const KIND_LABEL = { increase: '증가', decrease: '감소', total: '합계' } as const;
const TOTAL_NAME = '합계';
/** 막대 위에 증감 값을 적는 최대 막대 수 */
const MAX_LABELED = 16;

export type WaterfallKind = keyof typeof KIND_LABEL;

/** 막대 하나: 아래·위 끝(누적 값 기준), 증감, 종류 */
export interface WaterfallStep {
  name: string;
  low: number;
  high: number;
  delta: number;
  /** 이 막대까지의 누적 값 */
  running: number;
  kind: WaterfallKind;
}

/**
 * 항목별 증감 → 워터폴 막대.
 * - firstAsTotal: 첫 항목을 시작값(0에서 시작하는 합계 막대)으로. 예) 전월 매출 → 요인들 → 이번 달 매출
 * - showTotal: 끝에 최종 누적 값을 합계 막대로 추가
 * 누적 값이 0 아래로 내려가도 막대는 [low, high] 구간 그대로 그립니다.
 */
export function toWaterfallSteps(
  items: { name: string; value: number }[],
  { firstAsTotal = false, showTotal = true }: { firstAsTotal?: boolean; showTotal?: boolean } = {},
): WaterfallStep[] {
  const steps: WaterfallStep[] = [];
  let running = 0;
  items.forEach(({ name, value }, i) => {
    if (i === 0 && firstAsTotal) {
      running = value;
      steps.push({ name, low: Math.min(0, value), high: Math.max(0, value), delta: value, running, kind: 'total' });
      return;
    }
    const start = running;
    running += value;
    steps.push({
      name,
      low: Math.min(start, running),
      high: Math.max(start, running),
      delta: value,
      running,
      kind: value >= 0 ? 'increase' : 'decrease',
    });
  });
  if (showTotal && items.length > 0) {
    steps.push({ name: TOTAL_NAME, low: Math.min(0, running), high: Math.max(0, running), delta: running, running, kind: 'total' });
  }
  return steps;
}

const signed = (v: number, short: NumberFormatter) => (v > 0 ? `+${short(v)}` : v < 0 ? `−${short(-v)}` : '0');

/**
 * 워터폴: 시작값에서 증가·감소 요인을 차례로 더해 최종값에 이르는 과정을 보여줍니다.
 * 막대는 custom 시리즈로 [low, high] 구간을 직접 그리고(누적이 음수가 되어도 정확), 막대 사이를 점선으로 잇습니다.
 */
export function buildWaterfallChart(aggregated: AggregatedRow[], config: ResolvedChartConfig): EChartsOptions {
  const { dataMapping, options, display } = config;
  const dimension = dataMapping.dimensions.find((d) => d.isSelected);
  const measure = dataMapping.measures.find((m) => m.isSelected);

  const title = {
    text: options?.title.text ?? '',
    show: false,
    textStyle: { ...DEFAULT_TEXT_STYLE, ...options?.title.textStyle },
    triggerEvent: true,
  };

  if (!dimension || !measure) {
    return { title, legend: { show: false }, series: [] };
  }

  const nameKey = dimension.label ?? dimension.field;
  const valueKey = measure.label ?? measure.field;
  const items = aggregated
    .map((row) => ({ name: String(row[nameKey] ?? ''), value: Number(row[valueKey]) }))
    .filter((item) => Number.isFinite(item.value));
  const steps = toWaterfallSteps(items, {
    firstAsTotal: Boolean(display?.firstAsTotal),
    showTotal: display?.showTotal !== false,
  });
  const yName = options?.yAxis?.name ?? '';
  const showLabels = steps.length <= MAX_LABELED;
  const colors = { ...WATERFALL_COLORS, ...config.style?.colors?.waterfall };
  const fmt = numberFormatters(config.style?.number);
  const legendMode = config.style?.legend ?? 'auto';
  const showLegend = legendMode === 'none' ? false : legendMode === 'auto' ? new Set(steps.map((s) => s.kind)).size > 1 : true;
  const legendBottom = legendMode === 'bottom';
  const yMin = config.style?.yAxis?.min;
  const yMax = config.style?.yAxis?.max;

  // 종류별로 시리즈를 나눠 범례·색을 구분 (같은 x 위치에 하나씩만 값이 있음)
  const kinds = (['increase', 'decrease', 'total'] as const).filter((k) => steps.some((s) => s.kind === k));
  // custom 시리즈의 encode 는 열 번호(숫자)를 쓰므로 Series 타입(컬럼명 문자열)과 달라 캐스팅
  const barSeries = kinds.map((kind) => ({
    type: 'custom',
    name: KIND_LABEL[kind],
    itemStyle: { color: colors[kind] },
    encode: { x: 0, y: [1, 2] },
    data: steps.map((s, i) => (s.kind === kind ? [i, s.low, s.high, s.delta, s.running] : null)).filter(Boolean),
    renderItem: (params: unknown, api: any) => {
      const index = api.value(0);
      const [x, yLow] = api.coord([index, api.value(1)]);
      const [, yHigh] = api.coord([index, api.value(2)]);
      const width = Math.min(api.size([1, 0])[0] * 0.6, 48);
      // 증감이 0이면 높이가 없으므로 1px 선으로
      const height = Math.max(Math.abs(yLow - yHigh), 1);
      const delta = api.value(3);
      return {
        type: 'group',
        children: [
          {
            type: 'rect',
            shape: { x: x - width / 2, y: Math.min(yLow, yHigh), width, height, r: 3 },
            style: { fill: api.visual('color') },
          },
          ...(showLabels
            ? [{
                type: 'text',
                style: {
                  text: kind === 'total' ? fmt.short(delta) : signed(delta, fmt.short),
                  x,
                  // 감소 막대는 아래쪽, 그 외는 위쪽에 값
                  y: kind === 'decrease' ? Math.max(yLow, yHigh) + 4 : Math.min(yLow, yHigh) - 4,
                  align: 'center',
                  verticalAlign: kind === 'decrease' ? 'top' : 'bottom',
                  fill: CHART_INK.label,
                  font: `600 11px ${CHART_FONT}`,
                },
                silent: true,
              }]
            : []),
        ],
      };
    },
  })) as unknown as Series[];

  // 막대 끝과 다음 막대 시작을 잇는 점선 (누적 값 높이)
  const connectors = {
    type: 'custom',
    name: '__connector',
    silent: true,
    tooltip: { show: false },
    encode: { x: 0, y: 1 },
    data: steps.slice(0, -1).map((s, i) => [i, s.running]),
    renderItem: (params: unknown, api: any) => {
      const index = api.value(0);
      const [x1, y] = api.coord([index, api.value(1)]);
      const [x2] = api.coord([index + 1, api.value(1)]);
      const half = Math.min(api.size([1, 0])[0] * 0.3, 24);
      return {
        type: 'line',
        shape: { x1: x1 + half, y1: y, x2: x2 - half, y2: y },
        style: { stroke: '#a1a1aa', lineWidth: 1, lineDash: [3, 3] },
      };
    },
  } as unknown as Series;

  return {
    textStyle: { fontFamily: CHART_FONT },
    animationDuration: 400,
    title,
    grid: {
      left: 4,
      right: 16,
      top: (yName ? 36 : 16) + (showLegend && !legendBottom ? 24 : 0),
      bottom: showLegend && legendBottom ? 28 : 4,
      containLabel: true,
    },
    xAxis: {
      id: 'xAxis-main',
      type: 'category',
      data: steps.map((s) => s.name),
      name: '',
      nameLocation: 'end',
      nameTextStyle: { ...DEFAULT_NAME_TEXT_STYLE },
      triggerEvent: false,
      axisLine: { lineStyle: { color: CHART_INK.axisLine } },
      axisTick: { show: false },
      axisLabel: { color: CHART_INK.axisLabel, fontSize: 12, margin: 10, hideOverlap: true },
    },
    yAxis: {
      id: 'yAxis-main',
      type: 'value',
      name: yName,
      nameLocation: 'end',
      nameGap: 14,
      nameTextStyle: { ...DEFAULT_NAME_TEXT_STYLE, ...options?.yAxis?.nameTextStyle, align: 'left', padding: [0, 0, 0, -2] },
      triggerEvent: true,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: CHART_INK.axisLabel, fontSize: 12, formatter: (v: number) => fmt.short(v) },
      ...(typeof yMin === 'number' ? { min: yMin } : {}),
      ...(typeof yMax === 'number' ? { max: yMax } : {}),
      splitLine: { lineStyle: { color: CHART_INK.gridLine, type: 'dashed' } },
    },
    series: [...barSeries, connectors],
    tooltip: chartTooltip({
      trigger: 'item',
      formatter: (p: { value: number[]; seriesName: string; marker: string }) => {
        const [index, , , delta, running] = p.value;
        const step = steps[index];
        if (!step) return '';
        const head = `${p.marker}<b>${escapeHtml(step.name)}</b>`;
        if (step.kind === 'total') return `${head}<br/>${fmt.detail(delta)}`;
        return `${head}<br/>${p.seriesName} ${delta >= 0 ? '+' : '−'}${fmt.detail(Math.abs(delta))}<br/>누적 ${fmt.detail(running)}`;
      },
    }),
    // 증가·감소·합계 중 2가지 이상일 때 범례 (막대 위 +/− 값과 함께 색만으로 구분하지 않음)
    legend: {
      show: showLegend,
      data: kinds.map((k) => KIND_LABEL[k]),
      ...(legendBottom ? { bottom: 0, left: 'center' } : { top: 0, right: 0 }),
      icon: 'roundRect',
      itemWidth: 10,
      itemHeight: 10,
      textStyle: { color: CHART_INK.legend, fontSize: 12 },
    },
  };
}

export function createWaterfallChartOptions(): EChartsOptions {
  return {
    title: { text: '워터폴', textStyle: { ...DEFAULT_TEXT_STYLE }, triggerEvent: true },
    xAxis: { id: 'xAxis-main', type: 'category', name: '', nameLocation: 'end', nameTextStyle: { ...DEFAULT_NAME_TEXT_STYLE }, triggerEvent: false },
    yAxis: { id: 'yAxis-main', type: 'value', name: '', nameLocation: 'end', nameTextStyle: { ...DEFAULT_NAME_TEXT_STYLE }, triggerEvent: true },
    series: [],
    legend: { show: false },
    tooltip: { trigger: 'item' },
  };
}
