import type { DateGrain } from "../types/aggregation.types";
import type { ChartType } from "../types/chart-config.types";

/**
 * 슬롯 종류
 * - dimension: 묶는 기준 (X축, 분류). 모든 타입의 컬럼 허용
 * - measure:   집계할 숫자 (막대 높이, 파이 크기). number 컬럼만 허용
 * - date:      시간 축 (KPI 추이·전기 대비). date 컬럼만 허용, 날짜 단위(grain)로 묶음
 */
export type SlotKind = 'dimension' | 'measure' | 'date';

/** 아이템 종류가 받는 입력 칸 하나 */
export interface SlotSpec {
  key: string;
  label: string;
  kind: SlotKind;
  multiple: boolean;
  required: boolean;
  /** dimension 슬롯 중 값마다 시리즈를 나누는 "구분" 칸 */
  series?: boolean;
  /** 날짜 단위 고정 (예: 달력 히트맵은 항상 일 단위). 있으면 사용자가 단위를 고를 수 없음 */
  grain?: DateGrain;
}

/** 엑셀 컬럼이 아닌, 사용자가 직접 입력하는 값 (예: 목표값) */
export interface ParamSpec {
  key: string;
  label: string;
  type: 'number';
  description?: string;
}

export interface ItemSpec {
  label: string;
  slots: SlotSpec[];
  params?: ParamSpec[];
}

const axisSlots: SlotSpec[] = [
  { key: 'x', label: 'X축', kind: 'dimension', multiple: false, required: true },
  { key: 'values', label: '값', kind: 'measure', multiple: true, required: true },
  // 예: X축=월, 값=매출, 구분=카테고리 → 카테고리별 막대·선. 구분을 쓰면 값은 첫 번째 하나만 사용
  { key: 'series', label: '구분 (선택)', kind: 'dimension', multiple: false, required: false, series: true },
];

/**
 * 아이템 종류별 입력 칸 정의.
 * 새 아이템을 추가할 때 여기에 슬롯을 선언하면 매핑·편집 UI 가 슬롯 정의를 보고 동작합니다.
 */
export const ITEM_SPECS: Record<ChartType, ItemSpec> = {
  bar:     { label: '막대 차트', slots: axisSlots },
  line:    { label: '라인 차트', slots: axisSlots },
  scatter: { label: '산점도',   slots: axisSlots },
  pie: {
    label: '파이 차트',
    slots: [
      { key: 'category', label: '분류', kind: 'dimension', multiple: false, required: true },
      { key: 'value', label: '값', kind: 'measure', multiple: false, required: true },
    ],
  },
  funnel: {
    label: '퍼널',
    slots: [
      { key: 'stage', label: '단계', kind: 'dimension', multiple: false, required: true },
      { key: 'value', label: '값', kind: 'measure', multiple: false, required: true },
    ],
  },
  calendar: {
    label: '달력 히트맵',
    slots: [
      { key: 'date', label: '날짜', kind: 'date', multiple: false, required: true, grain: 'day' },
      { key: 'value', label: '값', kind: 'measure', multiple: false, required: true },
    ],
  },
  heatmap: {
    label: '히트맵',
    slots: [
      { key: 'x', label: '가로 기준', kind: 'dimension', multiple: false, required: true },
      { key: 'y', label: '세로 기준', kind: 'dimension', multiple: false, required: true },
      { key: 'value', label: '값', kind: 'measure', multiple: false, required: true },
    ],
  },
  treemap: {
    label: '트리맵',
    slots: [
      { key: 'group', label: '상위 분류', kind: 'dimension', multiple: false, required: true },
      { key: 'sub', label: '하위 분류 (선택)', kind: 'dimension', multiple: false, required: false },
      { key: 'value', label: '값', kind: 'measure', multiple: false, required: true },
    ],
  },
  map: {
    label: '지도 (시도)',
    slots: [
      // "서울", "서울특별시", "서울특별시 강남구" 등을 2026년 기준 정식 시도 이름으로 맞춤 (utils/regionName.ts)
      { key: 'region', label: '지역 (시도)', kind: 'dimension', multiple: false, required: true },
      { key: 'value', label: '값', kind: 'measure', multiple: false, required: true },
    ],
  },
  waterfall: {
    label: '워터폴',
    slots: [
      // 엑셀에 적힌 순서대로 이어 붙임 (날짜 항목이면 시간 순)
      { key: 'category', label: '항목', kind: 'dimension', multiple: false, required: true },
      { key: 'value', label: '증감 값', kind: 'measure', multiple: false, required: true },
    ],
  },
  kpi: {
    label: 'KPI 카드',
    slots: [
      { key: 'value', label: '값', kind: 'measure', multiple: false, required: true },
      // 연결하면 기간별 추이(스파크라인)와 직전 기간 대비 증감을 함께 표시
      { key: 'date', label: '기준 날짜', kind: 'date', multiple: false, required: false },
    ],
  },
  table: {
    label: '표',
    slots: [
      { key: 'rows', label: '행 (묶는 기준)', kind: 'dimension', multiple: true, required: true },
      { key: 'values', label: '값', kind: 'measure', multiple: true, required: true },
    ],
  },
  progress: {
    label: '목표 진행',
    slots: [
      { key: 'actual', label: '실적', kind: 'measure', multiple: false, required: true },
    ],
    params: [
      { key: 'target', label: '목표값', type: 'number', description: '실적과 같은 단위로 입력 (예: 매출 목표 5,000,000)' },
    ],
  },
};

/** 슬롯 종류에 넣을 수 있는 컬럼 타입인지 */
export function acceptsType(kind: SlotKind, columnType: string) {
  if (kind === 'measure') return columnType === 'number';
  if (kind === 'date') return columnType === 'date';
  return true;
}
