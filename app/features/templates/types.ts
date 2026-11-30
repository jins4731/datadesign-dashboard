import type { DataMapping, ItemBind } from "~/engine/types/binding.types";
import type { ChartType } from "~/engine/types/chart-config.types";

/**
 * 샘플 데이터 생성 규칙 (갤러리 미리보기 · 샘플 엑셀용)
 * - values:    목록에서 무작위 선택. sequential 이면 행 순서대로 고르게 배분
 * - range:     범위 안의 무작위 숫자
 * - dateRange: 기간 안의 날짜를 행 순서대로 고르게 배분 ("YYYY-MM-DD"). 샘플 컬럼 타입은 date
 */
export type RoleSample =
  | { values: string[]; sequential?: boolean }
  | { range: [number, number]; integer?: boolean }
  | { dateRange: [string, string] };

/** 역할: 템플릿 속 빈칸 (예: 「매출액」). 사용자가 실제 컬럼에 연결합니다. */
export interface TemplateRole {
  key: string;
  label: string;
  /** 연결 가능한 컬럼 타입 (ColumnNode.type) */
  type: 'number' | 'string';
  required: boolean;
  description?: string;
  /** 자동 매핑 시 컬럼명에서 찾을 키워드 */
  hints?: string[];
  /** 샘플 데이터 생성 규칙. 샘플 시트의 컬럼명은 label 을 사용 */
  sample: RoleSample;
}

/** 템플릿이 요구하는 데이터 시트 하나. 한 아이템이 쓰는 역할들은 같은 시트 안에 있어야 합니다. */
export interface TemplateSource {
  key: string;
  label: string;
  description?: string;
  /** 자동 매핑 시 시트명에서 찾을 키워드 */
  hints?: string[];
  roles: TemplateRole[];
}

/** 템플릿 안의 아이템: 아이템 종류의 슬롯에 역할을 연결 (bind) */
export interface TemplateItem {
  /** flexlayout 탭 id. 대시보드에서 아이템 추가 시 번호가 이어지도록 `item-<type>-<n>` 형식 사용 */
  id: string;
  type: ChartType;
  title: string;
  source: string;
  /** 슬롯 key(ITEM_SPECS) → 역할 참조 */
  bind: ItemBind;
  /** 직접 입력 값의 기본값 (ITEM_SPECS[type].params, 예: 목표값). 대시보드에서 수정 가능 */
  params?: Record<string, number>;
}

/**
 * 레이아웃 스펙. 문자열은 아이템 id(탭셋 하나), 그룹은 하위 노드를 나란히 배치합니다.
 * 루트 그룹은 가로 배치이고, 중첩될 때마다 세로 ↔ 가로가 번갈아 바뀝니다 (flexlayout row 규칙).
 */
export type LayoutSpec = string | { children: LayoutSpec[]; weight?: number };

export interface DashboardTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  sources: TemplateSource[];
  items: TemplateItem[];
  layout: LayoutSpec[];
}

/** 아이템 id → 직접 입력 값(예: { target: 5000000 }). 템플릿 기본값을 덮어씀 */
export type TemplateParamValues = Record<string, Record<string, number | null>>;

/** 템플릿 적용 정보. 매핑 화면 → /visualization 으로 전달됩니다. */
export interface TemplateSelection {
  templateId: string;
  mapping: DataMapping;
  /** 매핑 화면에서 입력한 목표값 등 */
  params?: TemplateParamValues;
}
