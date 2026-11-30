/**
 * ECharts 가 아닌 아이템(KPI · 표 · 목표 진행)의 계산. resolveItem 결과를 받는 순수 함수입니다.
 * 집계는 차트와 같은 groupBy → aggregate 를 사용하므로 같은 데이터면 차트와 숫자가 일치합니다.
 */
import type { DateGrain, DimensionField, MeasureField } from "./types/aggregation.types";
import type { ResolvedChartConfig } from "./types/chart-config.types";
import { groupBy } from "./utils/group-by";
import { aggregate } from "./utils/aggregate";

const keyOf = (f: { label?: string; field: string }) => f.label ?? f.field;

const AGG_DESCRIPTIONS: Record<MeasureField['agg'], string> = {
  sum: '합계',
  avg: '평균',
  min: '최소',
  max: '최대',
  count: '건수',
  distinctCount: '고유 개수',
};

/** "매출액 합계", "건수" 처럼 값이 무엇인지 설명 (건수는 어느 컬럼을 세든 행 수이므로 컬럼명 생략) */
const describeMeasure = (m: MeasureField) => (m.agg === 'count' ? '건수' : `${m.field} ${AGG_DESCRIPTIONS[m.agg]}`);

/** 차원 없이 전체를 하나로 집계 */
function aggregateTotal(data: any[], measures: MeasureField[]) {
  const [row] = aggregate(groupBy(data, []), [], measures);
  return row ?? {};
}

/** 차원별 집계 (날짜 차원은 시간 순 정렬) */
function aggregateBy(data: any[], dimensions: DimensionField[], measures: MeasureField[]) {
  const rows = aggregate(groupBy(data, dimensions), dimensions, measures);
  const dateDim = dimensions.find((d) => d.grain);
  if (dateDim) rows.sort((a, b) => String(a[keyOf(dateDim)]).localeCompare(String(b[keyOf(dateDim)])));
  return rows;
}

// ─── KPI ────────────────────────────────────────────────────────
export interface KpiResult {
  label: string;
  /** 전체 기간 집계값 */
  value: number | null;
  /** 날짜가 연결된 경우: 기간별 값과 직전 기간 대비 증감 */
  trend?: {
    grain: DateGrain;
    points: { period: string; value: number }[];
    last?: { period: string; value: number };
    /** (최근 - 직전) / |직전|. 직전 값이 0 이거나 기간이 1개뿐이면 null */
    change: number | null;
  };
}

export function computeKpi(data: any[], config: ResolvedChartConfig): KpiResult {
  const measure = config.dataMapping.measures[0];
  const dateDim = config.dataMapping.dimensions.find((d) => d.grain);
  const key = keyOf(measure);
  const total = aggregateTotal(data, [measure])[key];

  const result: KpiResult = { label: describeMeasure(measure), value: typeof total === 'number' ? total : null };
  if (!dateDim?.grain) return result;

  const points = aggregateBy(data, [dateDim], [measure]).map((r) => ({
    period: String(r[keyOf(dateDim)]),
    value: Number(r[key] ?? 0),
  }));
  const last = points.at(-1);
  const prev = points.at(-2);
  const change = last && prev && prev.value !== 0 ? (last.value - prev.value) / Math.abs(prev.value) : null;

  result.trend = { grain: dateDim.grain, points, last, change };
  return result;
}

// ─── 표 ─────────────────────────────────────────────────────────
export interface TableResult {
  columns: { key: string; label: string; numeric: boolean }[];
  rows: Record<string, string | number>[];
  /** 전체 합계 행 (값 컬럼만, 집계 방식은 각 값의 설정을 따름) */
  total: Record<string, number>;
}

export function computeTable(data: any[], config: ResolvedChartConfig): TableResult {
  const { dimensions, measures } = config.dataMapping;
  const rows = aggregateBy(data, dimensions, measures);

  // 날짜로 묶지 않았다면 첫 번째 값 기준 내림차순 (큰 항목이 위로)
  if (!dimensions.some((d) => d.grain) && measures[0]) {
    const k = keyOf(measures[0]);
    rows.sort((a, b) => Number(b[k] ?? 0) - Number(a[k] ?? 0));
  }

  return {
    columns: [
      ...dimensions.map((d) => ({ key: keyOf(d), label: d.label, numeric: false })),
      ...measures.map((m) => ({ key: keyOf(m), label: keyOf(m), numeric: true })),
    ],
    rows: rows as Record<string, string | number>[],
    total: aggregateTotal(data, measures) as Record<string, number>,
  };
}

// ─── 목표 진행 ──────────────────────────────────────────────────
export interface ProgressResult {
  label: string;
  actual: number | null;
  target: number | null;
  /** 실적 / 목표. 목표가 없거나 0 이면 null */
  ratio: number | null;
}

export function computeProgress(data: any[], config: ResolvedChartConfig, target: number | null | undefined): ProgressResult {
  const measure = config.dataMapping.measures[0];
  const value = aggregateTotal(data, [measure])[keyOf(measure)];
  const actual = typeof value === 'number' ? value : null;
  const t = typeof target === 'number' && Number.isFinite(target) ? target : null;
  return {
    label: describeMeasure(measure),
    actual,
    target: t,
    ratio: actual !== null && t ? actual / t : null,
  };
}
