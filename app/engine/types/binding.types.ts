import type { AggregationType, DateGrain, SortType } from "./aggregation.types";

/**
 * 슬롯에 들어가는 값이 가리키는 대상.
 * - role:   템플릿의 역할(빈칸). 그릴 때 DataMapping 을 보고 실제 컬럼으로 바뀜
 * - column: 실제 컬럼명. 템플릿 없이 직접 추가한 아이템이나 사용자가 직접 고른 경우
 */
export type FieldRef = { role: string } | { column: string };

/** 슬롯에 들어간 값 하나 (컬럼 참조 + 표현 설정) */
export interface SlotValue {
  ref: FieldRef;
  agg?: AggregationType;   // measure 슬롯에서 사용
  color?: string;
  digits?: number;
  sort?: SortType;
  /** dimension 슬롯에 날짜 컬럼이 연결됐을 때 묶는 단위 (없으면 월). 날짜가 아닌 컬럼이면 무시 */
  grain?: DateGrain;
}

export const DEFAULT_DATE_GRAIN: DateGrain = 'month';

/** 아이템의 슬롯 key → 값 목록 (단일 슬롯도 배열로 통일) */
export type ItemBind = Record<string, SlotValue[]>;

/** 데이터 소스 하나가 어떤 시트를 쓰고, 역할이 어떤 컬럼인지 */
export interface SourceBinding {
  tableId: string | null;
  /** 역할 key → 실제 컬럼명 */
  columns: Record<string, string | null>;
}

/** 대시보드의 매핑: 사용자 데이터 ↔ 역할 연결표 */
export interface DataMapping {
  sources: Record<string, SourceBinding>;
  params?: Record<string, unknown>;
}

export const EMPTY_MAPPING: DataMapping = { sources: {} };

/** 템플릿 없이 시트를 직접 쓰는 아이템용 소스 key */
export const sheetSourceKey = (tableId: string) => `sheet:${tableId}`;

export const roleRef = (role: string): FieldRef => ({ role });
export const columnRef = (column: string): FieldRef => ({ column });
export const isRoleRef = (ref: FieldRef): ref is { role: string } => 'role' in ref;
