import type { ChartType } from "../types/chart-config.types";

/**
 * 슬롯 종류
 * - dimension: 묶는 기준 (X축, 분류). 모든 타입의 컬럼 허용
 * - measure:   집계할 숫자 (막대 높이, 파이 크기). number 컬럼만 허용
 */
export type SlotKind = 'dimension' | 'measure';

/** 아이템 종류가 받는 입력 칸 하나 */
export interface SlotSpec {
  key: string;
  label: string;
  kind: SlotKind;
  multiple: boolean;
  required: boolean;
}

export interface ItemSpec {
  label: string;
  slots: SlotSpec[];
}

const axisSlots: SlotSpec[] = [
  { key: 'x', label: 'X축', kind: 'dimension', multiple: false, required: true },
  { key: 'values', label: '값', kind: 'measure', multiple: true, required: true },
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
};

/** 슬롯 종류에 넣을 수 있는 컬럼 타입인지 */
export function acceptsType(kind: SlotKind, columnType: string) {
  return kind === 'measure' ? columnType === 'number' : true;
}
