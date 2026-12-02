import { DEFAULT_COLORS, DEFAULT_TEXT_STYLE } from "../default/echart-options.defaults";
import { CHART_FONT, CHART_INK, chartTooltip, escapeHtml, withAlpha } from "./chartStyle";
import type { AggregatedRow } from "../types/aggregation.types";
import type { EChartsOptions, ResolvedChartConfig } from "../types/chart-config.types";
import type { Series } from "../types/echart-options.types";
import { numberFormatters } from "../utils/format";

/** 퍼널 한 단계: 값과 첫 단계·직전 단계 대비 비율(%) */
export interface FunnelStage {
  name: string;
  value: number;
  /** 첫 단계 대비 % (첫 단계 = 100) */
  ofFirst: number | null;
  /** 직전 단계 대비 % (전환율). 첫 단계는 null */
  ofPrev: number | null;
}

const pct = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : null);
const formatPct = (v: number | null) => (v === null ? '-' : `${v.toFixed(1)}%`);

/**
 * 집계 행 → 퍼널 단계 목록.
 * 단계 이름의 글자 순서는 의미가 없으므로 값 큰 순으로 둡니다 (전환 퍼널은 보통 단계가 갈수록 줄어듦).
 */
export function toFunnelStages(rows: AggregatedRow[], nameKey: string, valueKey: string): FunnelStage[] {
  const sorted = rows
    .map((row) => ({ name: String(row[nameKey] ?? ''), value: Number(row[valueKey] ?? 0) }))
    .filter((s) => Number.isFinite(s.value))
    .sort((a, b) => b.value - a.value);
  const first = sorted[0]?.value ?? 0;
  return sorted.map((s, i) => ({
    ...s,
    ofFirst: pct(s.value, first),
    ofPrev: i === 0 ? null : pct(s.value, sorted[i - 1].value),
  }));
}

/**
 * 퍼널: 단계가 범주가 아니라 하나의 흐름이므로 범주색 대신 브랜드 바이올렛 한 색을 위→아래로 진→옅게 씁니다.
 * 라벨은 오른쪽에 "단계 · 값 · 첫 단계 대비 %"를 직접 표시하고(범례 없음), 툴팁에 직전 단계 대비 전환율을 보여줍니다.
 */
export function buildFunnelChart(aggregated: AggregatedRow[], config: ResolvedChartConfig): EChartsOptions {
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

  const fmt = numberFormatters(config.style?.number);
  const stages = toFunnelStages(aggregated, dimension.label ?? dimension.field, measure.label ?? measure.field);
  const byName = new Map(stages.map((s) => [s.name, s]));
  const base = config.style?.colors?.single ?? DEFAULT_COLORS[0];
  const last = Math.max(stages.length - 1, 1);

  const series: Series[] = [{
    type: 'funnel',
    name: measure.label ?? measure.field,
    sort: 'none',            // 이미 값 큰 순으로 정렬함
    left: '4%',
    top: 12,
    bottom: 12,
    width: '56%',
    minSize: '18%',
    maxSize: '100%',
    gap: 2,
    itemStyle: { borderColor: CHART_INK.surface, borderWidth: 0 },
    label: {
      show: true,
      position: 'right',
      color: CHART_INK.label,
      fontSize: 12,
      lineHeight: 16,
      formatter: (p: { name: string }) => {
        const s = byName.get(p.name);
        if (!s) return p.name;
        return `{name|${s.name}}\n${fmt.detail(s.value)}  {pct|${formatPct(s.ofFirst)}}`;
      },
      rich: {
        name: { fontWeight: 'bold', color: CHART_INK.label, fontSize: 12 },
        pct: { color: CHART_INK.axisLabel, fontSize: 11 },
      },
    },
    labelLine: { length: 12, lineStyle: { color: '#d4d4d8' } },
    emphasis: { label: { fontWeight: 'bold' } },
    data: stages.map((s, i) => ({
      name: s.name,
      value: s.value,
      // 첫 단계가 가장 진하고 아래로 갈수록 옅게 (1 → 0.4)
      itemStyle: { color: withAlpha(base, 1 - (0.6 * i) / last) },
    })),
  }];

  return {
    textStyle: { fontFamily: CHART_FONT },
    animationDuration: 400,
    title,
    series,
    tooltip: chartTooltip({
      trigger: 'item',
      formatter: (p: { name: string; marker: string }) => {
        const s = byName.get(p.name);
        if (!s) return p.name;
        const lines = [
          `${p.marker}<b>${escapeHtml(s.name)}</b>  ${fmt.detail(s.value)}`,
          `첫 단계 대비 ${formatPct(s.ofFirst)}`,
        ];
        if (s.ofPrev !== null) lines.push(`직전 단계 대비 ${formatPct(s.ofPrev)}`);
        return lines.join('<br/>');
      },
    }),
    legend: { show: false },
  };
}

export function createFunnelChartOptions(): EChartsOptions {
  return {
    title: { text: '퍼널', textStyle: { ...DEFAULT_TEXT_STYLE }, triggerEvent: true },
    series: [],
    legend: { show: false },
    tooltip: { trigger: 'item' },
  };
}
