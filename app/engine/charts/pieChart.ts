import { DEFAULT_COLORS, DEFAULT_TEXT_STYLE } from "../default/echart-options.defaults";
import { CHART_FONT, CHART_INK, chartTooltip } from "./chartStyle";
import type { AggregatedRow } from "../types/aggregation.types";
import type { EChartsOptions, ResolvedChartConfig } from "../types/chart-config.types";
import type { PieSeries } from "../types/echart-options.types";
import { numberFormatters } from "../utils/format";

/**
 * 파이 → 도넛. 조각 사이 2px 흰 간격, 조각마다 이름과 비율을 직접 표시하고(색만으로 구분하지 않도록),
 * 범례는 아래쪽에 둡니다. 제목은 패널 머리글에 표시하므로 숨깁니다.
 */
export function buildPieChart(
  aggregated: AggregatedRow[],
  config: ResolvedChartConfig
): EChartsOptions {
  const { dataMapping, options } = config;
  const colorOverrides = config.style?.colors?.byCategory ?? {};
  const dimension = dataMapping.dimensions.find(d => d.isSelected);
  const measure = dataMapping.measures.find(m => m.isSelected);

  const title = {
    text: options?.title.text ?? '',
    show: false,
    textStyle: { ...DEFAULT_TEXT_STYLE, ...options?.title.textStyle },
    triggerEvent: true
  };

  if (!dimension || !measure) {
    return { title, legend: { show: false }, series: [] };
  }

  const fmt = numberFormatters(config.style?.number);
  // 범례: 자동·아래(기본) / 위 / 숨김. 위에 두면 도넛을 조금 아래로
  const legendMode = config.style?.legend ?? 'auto';
  const legendTop = legendMode === 'top';

  const series: PieSeries[] = [{
    type: 'pie',
    // 도넛(기본) 또는 파이
    radius: config.display?.donut === false ? ['0%', '66%'] : ['42%', '66%'],
    center: ['50%', legendTop ? '54%' : legendMode === 'none' ? '50%' : '46%'],
    avoidLabelOverlap: true,
    itemStyle: { borderColor: CHART_INK.surface, borderWidth: 2, borderRadius: 4 },
    label: {
      show: config.display?.pieLabel !== 'none',
      // 이름 + 비율(기본, 소수 첫째 자리: 29.05% → 29.1%) 또는 이름 + 값
      formatter: (p: { name: string; percent?: number; value?: number }) =>
        config.display?.pieLabel === 'value'
          ? `${p.name}\n${fmt.short(Number(p.value ?? 0))}`
          : `${p.name}\n${(p.percent ?? 0).toFixed(1)}%`,
      color: CHART_INK.label,
      fontSize: 12,
      lineHeight: 16,
    },
    labelLine: { length: 8, length2: 10, lineStyle: { color: '#d4d4d8' } },
    emphasis: { scaleSize: 4, label: { fontWeight: 'bold' } },
    data: aggregated.map((row, i) => {
      // aggregate() 는 label ?? field 를 키로 행을 만든다
      const name = String(row[dimension.label ?? dimension.field] ?? '');
      return {
        name,
        value: row[measure.label ?? measure.field] as number,
        itemStyle: { color: colorOverrides[name] ?? DEFAULT_COLORS[i % DEFAULT_COLORS.length] },
      };
    })
  }];

  return {
    textStyle: { fontFamily: CHART_FONT },
    animationDuration: 400,
    title,
    series,
    tooltip: chartTooltip({ trigger: 'item', valueFormatter: (v: unknown) => (typeof v === 'number' ? fmt.detail(v) : String(v ?? '')), }),
    legend: {
      show: legendMode !== 'none',
      type: 'scroll',
      ...(legendTop ? { top: 0 } : { bottom: 0 }),
      icon: 'circle',
      itemWidth: 8,
      itemHeight: 8,
      itemGap: 14,
      textStyle: { color: CHART_INK.legend, fontSize: 12 },
    },
  };
}

export function createPieChartOptions(): EChartsOptions {
  return {
    title: {
      text: 'Pie Chart',
      textStyle: { ...DEFAULT_TEXT_STYLE },
      triggerEvent: true
    },
    series: [],
    legend: { show: true },
    tooltip: { trigger: 'item' }
  };
}
