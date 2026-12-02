import type { AggregatedRow } from "../types/aggregation.types";
import type { ChartType, ResolvedChartConfig } from "../types/chart-config.types";

/**
 * 합계로 거르기: 원본 행이 아니라 "차트에 그려지는 값"(X축 항목·분류별 집계값)으로 항목을 고름.
 * 예) 카테고리별 매출 합계가 50만 이상인 카테고리만. 구분(시리즈)이 있으면 그 항목의 구분 값 합계(누적 높이) 기준
 */
export interface ResultFilter {
  /** 기준이 되는 값(측정값) 순서. 값이 여러 개일 때만 의미 있음 (기본 0 = 첫 번째) */
  valueIndex?: number;
  min?: number | null;
  max?: number | null;
}

/** 합계로 거르기를 쓸 수 있는 차트 (X축·분류가 있는 것) */
export const RESULT_FILTER_TYPES = new Set<ChartType>(["bar", "line", "scatter", "pie", "funnel", "treemap"]);

export const isActiveResultFilter = (f: ResultFilter | undefined): f is ResultFilter =>
  Boolean(f) && (typeof f!.min === "number" || typeof f!.max === "number");

/** 항목 key → 기준 값(구분이 있으면 합). 기준을 정할 수 없으면 null */
function groupTotals(rows: AggregatedRow[], config: ResolvedChartConfig, valueIndex = 0) {
  const dims = config.dataMapping.dimensions.filter((d) => d.isSelected);
  const group = dims.find((d) => !d.isSeries);
  const measures = config.dataMapping.measures.filter((m) => m.isSelected);
  const measure = measures[valueIndex] ?? measures[0];
  if (!group || !measure) return null;

  const groupKey = group.label ?? group.field;
  const valueKey = measure.label ?? measure.field;
  const totals = new Map<string, number>();
  for (const row of rows) {
    const key = String(row[groupKey] ?? "");
    totals.set(key, (totals.get(key) ?? 0) + (Number(row[valueKey]) || 0));
  }
  return { groupKey, totals };
}

const inRange = (v: number, f: ResultFilter) =>
  (typeof f.min !== "number" || v >= f.min) && (typeof f.max !== "number" || v <= f.max);

/** 집계된 행에서 기준 값이 범위 밖인 항목(X축 값·분류)의 행을 뺌 */
export function applyResultFilter(rows: AggregatedRow[], config: ResolvedChartConfig): AggregatedRow[] {
  const f = config.resultFilter;
  if (!isActiveResultFilter(f)) return rows;
  const g = groupTotals(rows, config, f.valueIndex);
  if (!g) return rows;
  const keep = new Set([...g.totals].filter(([, v]) => inRange(v, f)).map(([k]) => k));
  return rows.filter((row) => keep.has(String(row[g.groupKey] ?? "")));
}

/** 설정 화면 안내용: 전체 항목 수와 남는 항목 수 */
export function resultFilterCounts(rows: AggregatedRow[], config: ResolvedChartConfig, f: ResultFilter | undefined) {
  const g = groupTotals(rows, config, f?.valueIndex);
  if (!g) return null;
  const total = g.totals.size;
  const kept = isActiveResultFilter(f) ? [...g.totals.values()].filter((v) => inRange(v, f)).length : total;
  return { total, kept };
}
