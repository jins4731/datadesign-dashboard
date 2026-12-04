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
  /**
   * 차트에서 클릭해 만든 대시보드 필터(차트끼리 연동)면 그 항목 id.
   * 만든 차트 자신에는 적용하지 않고(선택한 값만 강조), 저장하지 않는 임시 상태
   */
  origin?: string;
  /** 차트에서 클릭한 값의 표시 이름 (예: "2025년 1월") — 강조 표시·안내용 */
  label?: string;
}

const fmtNum = (n: number) => n.toLocaleString("ko-KR");

/** 조건 한 줄 설명 (예: "지역 = 서울, 부산", "매출액 10,000 ~", "날짜 2025-01-01 ~ 2025-03-31") */
export function describeFilter(f: ItemFilter, column: string): string {
  if (f.label) return `${column} = ${f.label}`;
  if (f.kind === "values") {
    const values = (f.values ?? []).map((v) => (v === EMPTY_VALUE ? "(빈 값)" : v));
    const shown = values.length > 3 ? `${values.slice(0, 3).join(", ")} 외 ${values.length - 3}개` : values.join(", ");
    return `${column} ${f.exclude ? "≠" : "="} ${shown}`;
  }
  if (f.kind === "range") {
    return `${column} ${typeof f.min === "number" ? fmtNum(f.min) : ""} ~ ${typeof f.max === "number" ? fmtNum(f.max) : ""}`.trim();
  }
  return `${column} ${f.from ?? ""} ~ ${f.to ?? ""}`.trim();
}

/** "포함" 값 조건에서 이 행들에 하나도 없는 값 (시트마다 표기가 다를 때 — "서울" vs "서울특별시") */
export function missingValues(f: ItemFilter, column: string, rows: Record<string, unknown>[]): string[] {
  if (f.kind !== "values" || f.exclude) return [];
  const present = new Set(rows.map((row) => {
    const v = row[column];
    return v === null || v === undefined ? EMPTY_VALUE : String(v);
  }));
  return (f.values ?? []).filter((v) => !present.has(v));
}

const TYPE_NAME: Record<string, string> = { string: "텍스트", number: "숫자", date: "날짜" };

/**
 * 대시보드 필터가 이 시트에 걸리지 않는 이유 (걸리면 null).
 * 대시보드 필터는 컬럼 이름 + 종류로 걸리므로, 이 시트에 같은 이름의 컬럼이 없거나 종류가 다르면 적용되지 않음
 */
export function dashboardFilterMiss(f: ItemFilter, columnTypes: Map<string, string>): string | null {
  if (!("column" in f.ref)) return null;
  const column = f.ref.column;
  const type = columnTypes.get(column);
  if (type === undefined) return `'${column}' 컬럼이 없음`;
  if (type !== FILTER_COLUMN_TYPE[f.kind]) {
    return `'${column}' 컬럼이 ${TYPE_NAME[type] ?? type}라서 ${TYPE_NAME[FILTER_COLUMN_TYPE[f.kind]]} 조건이 맞지 않음`;
  }
  return null;
}

/** 저장할 대시보드 필터 (차트 클릭으로 만든 연동 필터는 임시 상태라 제외) */
export const savedFilters = (filters: ItemFilter[]) => filters.filter((f) => !f.origin);

/** 저장할 부분이 같은지 (연동 필터만 바뀐 것은 "저장되지 않은 변경"이 아님) */
export function sameSavedFilters(a: ItemFilter[], b: ItemFilter[]) {
  const sa = savedFilters(a);
  const sb = savedFilters(b);
  return sa.length === sb.length && sa.every((f, i) => f === sb[i]);
}

/** 빈 값(null·빈 문자열)을 값 목록에서 가리키는 key */
export const EMPTY_VALUE = "";

/** 조건이 실제로 무언가를 거르는지 (빈 조건은 무시) */
export function isActiveFilter(f: ItemFilter): boolean {
  if (f.kind === "values") return (f.values?.length ?? 0) > 0;
  if (f.kind === "range") return typeof f.min === "number" || typeof f.max === "number";
  return Boolean(f.from || f.to);
}

/** 조건 종류마다 받을 수 있는 컬럼 타입 (대시보드 필터가 다른 시트의 같은 이름 컬럼에 걸릴 때 확인) */
export const FILTER_COLUMN_TYPE: Record<ItemFilter["kind"], string> = { values: "string", range: "number", dateRange: "date" };

export type AppliedFilter = { f: ItemFilter; column: string };

/** 실제로 적용될 조건만 (빈 조건·컬럼을 찾을 수 없는 조건 제외) */
export function appliedFilters(
  filters: ItemFilter[] | undefined,
  columnOf: (ref: FieldRef, filter: ItemFilter) => string | null,
): AppliedFilter[] {
  return (filters ?? [])
    .filter(isActiveFilter)
    .map((f) => ({ f, column: columnOf(f.ref, f) }))
    .filter((x): x is AppliedFilter => Boolean(x.column));
}

/**
 * 행 걸러내기. 모든 조건을 만족하는 행만 남김 (AND).
 * columnOf 로 참조를 실제 컬럼명으로 바꾸며, 컬럼을 찾을 수 없는 조건은 무시.
 */
export function applyItemFilters<T extends Record<string, unknown>>(
  rows: T[],
  filters: ItemFilter[] | undefined,
  columnOf: (ref: FieldRef, filter: ItemFilter) => string | null,
): T[] {
  return filterRows(rows, appliedFilters(filters, columnOf));
}

/** 이미 해석된 조건들로 행 걸러내기 */
export function filterRows<T extends Record<string, unknown>>(rows: T[], active: AppliedFilter[]): T[] {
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
