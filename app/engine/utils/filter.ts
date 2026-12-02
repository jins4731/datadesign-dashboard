import type { FieldRef } from "../types/binding.types";

/**
 * 항목 필터 조건 하나. 컬럼은 참조(FieldRef)로 들고 있어 그릴 때 실제 컬럼으로 해석 (슬롯과 같은 늦은 연결)
 * - values: 텍스트 값 고르기 (exclude 면 고른 값을 뺌). 아무것도 안 고르면 조건 없음
 * - range: 숫자 범위 (min/max 중 비운 쪽은 제한 없음)
 * - dateRange: 날짜 기간 (from/to: YYYY-MM-DD, 비운 쪽은 제한 없음)
 */
export interface ItemFilter {
  /** 목록 key */
  id: string;
  ref: FieldRef;
  kind: "values" | "range" | "dateRange";
  values?: string[];
  exclude?: boolean;
  min?: number | null;
  max?: number | null;
  from?: string | null;
  to?: string | null;
}

/** 빈 값(null·빈 문자열)을 값 목록에서 가리키는 key */
export const EMPTY_VALUE = "";

/** 조건이 실제로 무언가를 거르는지 (빈 조건은 무시) */
export function isActiveFilter(f: ItemFilter): boolean {
  if (f.kind === "values") return (f.values?.length ?? 0) > 0;
  if (f.kind === "range") return typeof f.min === "number" || typeof f.max === "number";
  return Boolean(f.from || f.to);
}

/**
 * 행 걸러내기. 모든 조건을 만족하는 행만 남김 (AND).
 * columnOf 로 참조를 실제 컬럼명으로 바꾸며, 컬럼을 찾을 수 없는 조건은 무시.
 */
export function applyItemFilters<T extends Record<string, unknown>>(
  rows: T[],
  filters: ItemFilter[] | undefined,
  columnOf: (ref: FieldRef) => string | null,
): T[] {
  const active = (filters ?? [])
    .filter(isActiveFilter)
    .map((f) => ({ f, column: columnOf(f.ref) }))
    .filter((x): x is { f: ItemFilter; column: string } => Boolean(x.column));
  if (active.length === 0) return rows;

  const tests = active.map(({ f, column }) => {
    if (f.kind === "values") {
      const set = new Set(f.values);
      return (row: T) => {
        const v = row[column];
        const key = v === null || v === undefined ? EMPTY_VALUE : String(v);
        return f.exclude ? !set.has(key) : set.has(key);
      };
    }
    if (f.kind === "range") {
      return (row: T) => {
        const v = row[column];
        if (typeof v !== "number" || !Number.isFinite(v)) return false;
        if (typeof f.min === "number" && v < f.min) return false;
        if (typeof f.max === "number" && v > f.max) return false;
        return true;
      };
    }
    return (row: T) => {
      const v = row[column];
      if (typeof v !== "string" || !v) return false;
      const day = v.slice(0, 10); // 날짜는 YYYY-MM-DD 문자열 (문자열 비교 = 시간 순)
      if (f.from && day < f.from) return false;
      if (f.to && day > f.to) return false;
      return true;
    };
  });

  return rows.filter((row) => tests.every((test) => test(row)));
}
