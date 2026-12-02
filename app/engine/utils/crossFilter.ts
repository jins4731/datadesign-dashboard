import type { DateGrain } from "../types/aggregation.types";
import { columnRef } from "../types/binding.types";
import type { ChartType, ResolvedChartConfig } from "../types/chart-config.types";
import { bucketDate, formatBucket } from "./dateGrain";
import type { ItemFilter } from "./filter";
import { normalizeSido } from "./regionName";

/** 클릭으로 다른 차트를 거를 수 있는 차트 (값 하나를 고를 수 있는 분류 축이 있는 것) */
export const CROSS_FILTER_TYPES = new Set<ChartType>(["bar", "line", "scatter", "pie", "funnel", "treemap", "map", "waterfall", "calendar"]);

/** ECharts 클릭 이벤트에서 필요한 부분 */
export interface ChartClick {
  /** 클릭한 항목 이름 (X축 값·조각 이름·지역 이름) */
  name?: string;
  /** 트리맵: 루트부터 클릭한 칸까지의 이름 */
  treePath?: string[];
  /** 달력: [날짜, 값] */
  value?: unknown;
}

const pad = (n: number) => String(n).padStart(2, "0");
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const DAY_MS = 86_400_000;

/** 단위 구간(bucketDate 형식) → 그 구간의 첫날·마지막 날 (YYYY-MM-DD) */
export function bucketRange(bucket: string, grain: DateGrain): { from: string; to: string } | null {
  let m: RegExpMatchArray | null;
  switch (grain) {
    case "day":
      return /^\d{4}-\d{2}-\d{2}$/.test(bucket) ? { from: bucket, to: bucket } : null;
    case "week": {
      m = bucket.match(/^(\d{4})-W(\d{2})$/);
      if (!m) return null;
      // ISO 1주차 = 1월 4일이 속한 주. 그 주의 월요일부터 7일씩
      const jan4 = Date.UTC(Number(m[1]), 0, 4);
      const monday = jan4 - (((new Date(jan4).getUTCDay() || 7) - 1) * DAY_MS);
      const start = monday + (Number(m[2]) - 1) * 7 * DAY_MS;
      return { from: isoDay(start), to: isoDay(start + 6 * DAY_MS) };
    }
    case "month": {
      m = bucket.match(/^(\d{4})-(\d{2})$/);
      if (!m) return null;
      const last = new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate();
      return { from: `${bucket}-01`, to: `${bucket}-${pad(last)}` };
    }
    case "quarter": {
      m = bucket.match(/^(\d{4})-Q([1-4])$/);
      if (!m) return null;
      const endMonth = Number(m[2]) * 3;
      const last = new Date(Date.UTC(Number(m[1]), endMonth, 0)).getUTCDate();
      return { from: `${m[1]}-${pad(endMonth - 2)}-01`, to: `${m[1]}-${pad(endMonth)}-${pad(last)}` };
    }
    case "year":
      return /^\d{4}$/.test(bucket) ? { from: `${bucket}-01-01`, to: `${bucket}-12-31` } : null;
  }
}

/**
 * 차트 클릭 → 대시보드 필터 (차트끼리 연동). 걸 수 없으면 null.
 * - 분류 축(구분이 아닌 첫 번째 차원)의 클릭한 값으로 거름. 텍스트는 값, 날짜는 그 구간(월이면 1일~말일)
 * - 지도는 클릭한 시도로 정규화되는 원래 값들("서울"·"서울시" …)
 * - 숫자 컬럼을 분류로 쓴 차트는 연동하지 않음 (값 고르기 조건은 텍스트 컬럼만)
 */
export function crossFilterFor(
  type: ChartType,
  click: ChartClick,
  resolved: { data: Record<string, unknown>[]; config: ResolvedChartConfig; table: { children: { label: string; type: string }[] } },
  itemId: string,
): ItemFilter | null {
  if (!CROSS_FILTER_TYPES.has(type)) return null;
  const dim = resolved.config.dataMapping.dimensions.find((d) => d.isSelected && !d.isSeries);
  if (!dim) return null;
  const column = dim.field;
  const columnType = resolved.table.children.find((c) => c.label === column)?.type;
  const base = { id: `cross:${itemId}`, ref: columnRef(column), origin: itemId };

  // 달력: 클릭한 날 하루
  if (type === "calendar") {
    const day = Array.isArray(click.value) ? String(click.value[0] ?? "") : "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
    return { ...base, kind: "dateRange", from: day, to: day, label: formatBucket(day, "day") };
  }

  // 트리맵: 하위 칸을 눌러도 상위 분류(첫 번째 차원)로 거름. treePath[0] 은 보이지 않는 루트
  const name = type === "treemap" ? click.treePath?.[1] : click.name;
  if (name === undefined || name === null || name === "") return null;

  if (columnType === "date") {
    const grain = dim.grain ?? "month";
    // 표시 라벨("2025년 1월")에 해당하는 구간을 데이터에서 찾음
    const bucket = resolved.data
      .map((row) => bucketDate(row[column], grain))
      .find((b): b is string => b !== null && formatBucket(b, grain) === name);
    const range = bucket ? bucketRange(bucket, grain) : null;
    return range ? { ...base, kind: "dateRange", from: range.from, to: range.to, label: name } : null;
  }

  if (columnType !== "string") return null;

  if (type === "map") {
    const raw = new Set<string>();
    for (const row of resolved.data) {
      const v = row[column];
      if (v !== null && v !== undefined && normalizeSido(v) === name) raw.add(String(v));
    }
    return raw.size > 0 ? { ...base, kind: "values", values: [...raw], label: name } : null;
  }

  return { ...base, kind: "values", values: [name], label: name };
}
