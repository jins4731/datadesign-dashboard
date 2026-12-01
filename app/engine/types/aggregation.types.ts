export const aggregations: AggregationType[] = ['sum', 'avg', 'min', 'max', 'count', 'distinctCount'];

export type AggregationType = 'sum' | 'avg' | 'min' | 'max' | 'count' | 'distinctCount';
export type SortType = 'asc' | 'desc' | null;

/** 날짜 컬럼을 묶는 단위 */
export type DateGrain = 'day' | 'week' | 'month' | 'quarter' | 'year';
export const DATE_GRAINS: DateGrain[] = ['day', 'week', 'month', 'quarter', 'year'];

export interface DimensionField {
  field: string;
  label: string;
  parentId?: string;
  sort?: SortType;
  isSelected: boolean;
  /** 날짜 컬럼일 때 묶는 단위. 있으면 값을 단위별 구간(예: 2025-01)으로 바꿔 묶고 시간 순으로 정렬 */
  grain?: DateGrain;
  /** "구분" 슬롯에서 온 차원: 이 값마다 별도 시리즈(막대·선)로 나눔 */
  isSeries?: boolean;
}

export interface MeasureField {
  field: string;
  agg: AggregationType;
  label?: string;
  digits?: number;
  parentId?: string;
  isSelected: boolean;
  color?: string;
}

export interface FilterRule {
  field: string;
  operator: FilterOperator;
  value: any;
}

export type FilterOperator =
  | '='
  | '!='
  | '>'
  | '<'
  | '>='
  | '<='
  | 'in'
  | 'not-in'
  | 'between';

export type GroupedData = Record<string, any[]>;
export type AggregatedRow = Record<string, number | string>;
