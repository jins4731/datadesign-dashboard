import { DEFAULT_TEXT_STYLE } from "../default/echart-options.defaults";
import { CHART_FONT, CHART_INK, chartTooltip, colorAt, EMPTY_CELL, escapeHtml, prefersWhiteText, sequentialColors } from "./chartStyle";
import type { AggregatedRow, DimensionField } from "../types/aggregation.types";
import type { EChartsOptions, ResolvedChartConfig } from "../types/chart-config.types";
import type { Series } from "../types/echart-options.types";
import { formatBucket } from "../utils/dateGrain";
import { numberFormatters } from "../utils/format";

/** 칸 안에 값을 적는 최대 칸 수 (넘으면 색과 툴팁으로만) */
const MAX_LABELED_CELLS = 48;

/**
 * 축 범주 목록: 날짜 차원은 정렬용 구간 라벨(2025-01, 2025-Q1)의 글자 순 = 시간 순으로 정렬한 뒤 한국어 라벨로,
 * 그 외는 이름 순(숫자는 크기 순: 2층 < 10층).
 * runEngine 이 히트맵에서는 라벨 변환을 건너뛰므로, 두 축 모두 여기서 정렬·변환합니다.
 */
export function axisCategories(rows: AggregatedRow[], dim: DimensionField) {
  const key = dim.label ?? dim.field;
  const keys = [...new Set(rows.map((r) => String(r[key] ?? '')))];
  keys.sort((a, b) => (dim.grain ? a.localeCompare(b) : a.localeCompare(b, 'ko', { numeric: true })));
  return {
    key,
    keys,
    labels: keys.map((k) => (dim.grain ? formatBucket(k, dim.grain) : k)),
  };
}

/**
 * 히트맵: 가로 기준 × 세로 기준이 만나는 칸을 값 크기에 따라 바이올렛 순차 팔레트로 칠합니다.
 * 데이터가 없는 조합은 옅은 회색 칸, 칸이 많지 않으면 값도 칸 안에 적습니다 (진한 칸은 흰 글자).
 */
export function buildHeatmapChart(aggregated: AggregatedRow[], config: ResolvedChartConfig): EChartsOptions {
  const { dataMapping, options } = config;
  const [xDim, yDim] = dataMapping.dimensions.filter((d) => d.isSelected);
  const measure = dataMapping.measures.find((m) => m.isSelected);

  const title = {
    text: options?.title.text ?? '',
    show: false,
    textStyle: { ...DEFAULT_TEXT_STYLE, ...options?.title.textStyle },
    triggerEvent: true,
  };

  if (!xDim || !yDim || !measure) {
    return { title, legend: { show: false }, series: [] };
  }

  const x = axisCategories(aggregated, xDim);
  const y = axisCategories(aggregated, yDim);
  const valueKey = measure.label ?? measure.field;
  const xIndex = new Map(x.keys.map((k, i) => [k, i]));
  const yIndex = new Map(y.keys.map((k, i) => [k, i]));

  const cells = aggregated
    .map((row) => [xIndex.get(String(row[x.key] ?? '')), yIndex.get(String(row[y.key] ?? '')), Number(row[valueKey])] as const)
    .filter((c): c is readonly [number, number, number] => c[0] !== undefined && c[1] !== undefined && Number.isFinite(c[2]));

  const values = cells.map((c) => c[2]);
  const min = Math.min(0, ...values);
  const max = Math.max(...values, 1);
  const showLabels = x.keys.length * y.keys.length <= MAX_LABELED_CELLS;
  const fmt = numberFormatters(config.style?.number);
  const ramp = sequentialColors(config.style?.colors?.scheme, config.style?.colors?.schemeColor);

  const categoryAxis = (labels: string[]) => ({
    type: 'category',
    data: labels,
    // 축 이름은 표시하지 않고, 축 클릭으로 축 설정 창도 열지 않음 (설정은 ⚙ 버튼)
    name: '',
    nameLocation: 'end',
    nameTextStyle: {},
    triggerEvent: false,
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: CHART_INK.axisLabel, fontSize: 12, hideOverlap: true },
    splitArea: { show: false },
  }) as const;

  const series: Series[] = [
    {
      type: 'heatmap',
      name: valueKey,
      data: cells.map(([i, j, v]) => ({
        value: [i, j, v],
        // 칸의 실제 색 밝기로 글자색 결정 (밝은 색 계열을 골라도 읽히도록)
        label: { color: prefersWhiteText(colorAt(ramp, (v - min) / (max - min || 1))) ? '#ffffff' : CHART_INK.label },
      })),
      label: { show: showLabels, fontSize: 11, formatter: (p: { value: [number, number, number] }) => fmt.short(p.value[2]) },
      itemStyle: { borderColor: CHART_INK.surface, borderWidth: 2, borderRadius: 3 },
      emphasis: { itemStyle: { borderColor: CHART_INK.label, borderWidth: 1 } },
    },
  ];

  return {
    textStyle: { fontFamily: CHART_FONT },
    animationDuration: 400,
    title,
    // 값이 없는 조합은 회색 바탕이 그대로 보임 (값 칸은 흰 2px 테두리로 나뉨).
    // heatmap 시리즈는 모두 visualMap 이 있어야 해서 바탕을 별도 시리즈로 그리지 않음
    grid: { left: 4, right: 12, top: 12, bottom: 44, containLabel: true, show: true, backgroundColor: EMPTY_CELL, borderWidth: 0 },
    xAxis: { id: 'xAxis-main', ...categoryAxis(x.labels) },
    // 세로 축은 첫 항목이 맨 위에 오도록
    yAxis: { id: 'yAxis-main', ...categoryAxis(y.labels), inverse: true },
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
      inRange: { color: ramp },
    },
    series,
    tooltip: chartTooltip({
      trigger: 'item',
      formatter: (p: { value: [number, number, number]; marker: string }) => {
        const [i, j, v] = p.value;
        return `${escapeHtml(x.labels[i] ?? '')} · ${escapeHtml(y.labels[j] ?? '')}<br/>${p.marker}${fmt.detail(v)}`;
      },
    }),
    legend: { show: false },
  };
}

export function createHeatmapChartOptions(): EChartsOptions {
  return {
    title: { text: '히트맵', textStyle: { ...DEFAULT_TEXT_STYLE }, triggerEvent: true },
    series: [],
    legend: { show: false },
    tooltip: { trigger: 'item' },
  };
}
