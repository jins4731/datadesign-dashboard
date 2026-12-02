import { DEFAULT_TEXT_STYLE } from "../default/echart-options.defaults";
import { CHART_FONT, CHART_INK, chartTooltip, EMPTY_CELL, escapeHtml, sequentialColors } from "./chartStyle";
import type { AggregatedRow } from "../types/aggregation.types";
import type { EChartsOptions, ResolvedChartConfig } from "../types/chart-config.types";
import type { Series } from "../types/echart-options.types";
import { numberFormatters } from "../utils/format";
import { SIDO_NAMES } from "../utils/regionName";

/** echarts.registerMap 에 쓰는 이름 (ChartItem 이 처음 그릴 때 등록) */
export const KOREA_MAP = 'korea-sido-2026';

/** 지도 데이터 출처 표시 (CC BY 4.0·공공누리 제1유형 출처표시 의무) */
export const KOREA_MAP_ATTRIBUTION = '지도: 통계청 SGIS(공공누리 제1유형) · vuski/admdongkor(CC BY 4.0), 2026.10 기준';

const SIDO_SET = new Set<string>(SIDO_NAMES);
const MAX_LISTED = 3;

/**
 * 대한민국 시도별 지도: 값 크기에 따라 바이올렛 순차 팔레트로 칠합니다. 데이터가 없는 시도는 회색.
 * 지역 이름은 runEngine 이 집계 전에 정식 이름으로 맞춰 둡니다(normalizeSido). 맞추지 못한 이름은 위쪽에 안내합니다.
 */
export function buildMapChart(aggregated: AggregatedRow[], config: ResolvedChartConfig): EChartsOptions {
  const { dataMapping, options } = config;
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
  const matched: { name: string; value: number }[] = [];
  const unmatched: string[] = [];
  for (const row of aggregated) {
    const name = String(row[nameKey] ?? '').trim();
    const value = Number(row[valueKey]);
    if (!name || !Number.isFinite(value)) continue;
    if (SIDO_SET.has(name)) matched.push({ name, value });
    else unmatched.push(name);
  }

  const fmt = numberFormatters(config.style?.number);
  const values = matched.map((d) => d.value);
  const min = Math.min(0, ...values);
  const max = Math.max(...values, 1);

  const series: Series[] = [{
    type: 'map',
    name: valueKey,
    map: KOREA_MAP,
    roam: false,
    selectedMode: false,
    // 범례용 점(시도마다 찍히는 작은 원)은 끔
    showLegendSymbol: false,
    // 위도 36° 부근이라 가로를 cos(36°) ≈ 0.82 만큼 줄여야 모양이 맞음
    aspectScale: 0.82,
    left: 8,
    right: 8,
    top: unmatched.length > 0 ? 28 : 8,
    bottom: 56,
    data: matched,
    label: { show: false },
    itemStyle: { areaColor: EMPTY_CELL, borderColor: CHART_INK.surface, borderWidth: 1 },
    emphasis: {
      label: { show: true, color: CHART_INK.label, fontSize: 12, fontWeight: 'bold' },
      // 기본 강조색(노랑) 대신 원래 색을 유지하고 테두리만 진하게
      itemStyle: { areaColor: 'inherit', borderColor: CHART_INK.label, borderWidth: 1.5 },
    },
  }];

  const graphic: Record<string, unknown>[] = [{
    type: 'text',
    right: 4,
    bottom: 2,
    silent: true,
    style: { text: KOREA_MAP_ATTRIBUTION, fill: '#a1a1aa', fontSize: 10, fontFamily: CHART_FONT },
  }];
  if (unmatched.length > 0) {
    const listed = unmatched.slice(0, MAX_LISTED).join(', ') + (unmatched.length > MAX_LISTED ? ' 등' : '');
    graphic.push({
      type: 'text',
      left: 4,
      top: 4,
      silent: true,
      style: {
        text: `지도에서 찾지 못한 지역 ${unmatched.length}개: ${listed}`,
        fill: CHART_INK.axisLabel,
        fontSize: 11,
        fontFamily: CHART_FONT,
      },
    });
  }

  return {
    textStyle: { fontFamily: CHART_FONT },
    animationDuration: 400,
    title,
    series,
    graphic,
    visualMap: {
      type: 'continuous',
      min,
      max,
      calculable: false,
      orient: 'horizontal',
      left: 'center',
      bottom: 20,
      itemWidth: 10,
      itemHeight: 120,
      text: [fmt.short(max), fmt.short(min)],
      textGap: 6,
      // 범례에 마우스를 올렸을 때 표시되는 값
      formatter: (v: number) => fmt.detail(v),
      textStyle: { color: CHART_INK.axisLabel, fontSize: 11 },
      inRange: { color: sequentialColors(config.style?.colors?.scheme, config.style?.colors?.schemeColor) },
    },
    tooltip: chartTooltip({
      trigger: 'item',
      formatter: (p: { name: string; value: number; marker: string }) =>
        Number.isFinite(p.value)
          ? `${escapeHtml(p.name)}<br/>${p.marker}${fmt.detail(p.value)}`
          : `${escapeHtml(p.name)}<br/>데이터 없음`,
    }),
    legend: { show: false },
  };
}

export function createMapChartOptions(): EChartsOptions {
  return {
    title: { text: '지역별 지도', textStyle: { ...DEFAULT_TEXT_STYLE }, triggerEvent: true },
    series: [],
    legend: { show: false },
    tooltip: { trigger: 'item' },
  };
}
