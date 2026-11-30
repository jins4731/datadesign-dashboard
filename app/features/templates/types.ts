import type { AggregationType } from "~/engine/types/aggregation.types";
import type { ChartType } from "~/engine/types/chart-config.types";

/** 템플릿이 요구하는 컬럼 역할 (예: "매출액"). 사용자가 실제 컬럼에 매핑합니다. */
export interface TemplateField {
  key: string;
  label: string;
  /** 매핑 가능한 컬럼 타입 (ColumnNode.type) */
  type: 'number' | 'string';
  required: boolean;
  description?: string;
  /** 자동 매핑 시 컬럼명에서 찾을 키워드 */
  hints?: string[];
}

/** 템플릿이 요구하는 데이터셋 (업로드한 시트 하나에 매핑) */
export interface TemplateSource {
  key: string;
  label: string;
  description?: string;
  /** 자동 매핑 시 시트명에서 찾을 키워드 */
  hints?: string[];
  fields: TemplateField[];
}

/** 템플릿 안의 차트 아이템. dimensions/measures 는 실제 컬럼이 아닌 역할 key 를 참조합니다. */
export interface TemplateItem {
  /** flexlayout 탭 id. 대시보드에서 아이템 추가 시 번호가 이어지도록 `item-<type>-<n>` 형식 사용 */
  id: string;
  type: ChartType;
  title: string;
  source: string;
  dimensions: string[];
  measures: { field: string; agg: AggregationType }[];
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

/** 소스 key → { 선택한 시트, 역할 key → 실제 컬럼 label } */
export type TemplateMapping = Record<string, {
  tableId: string | null;
  fields: Record<string, string | null>;
}>;

/** 템플릿 적용 정보. /visualization 으로 전달되고 대시보드 저장 시 chartsJson.template 에 보관됩니다. */
export interface TemplateSelection {
  templateId: string;
  mapping: TemplateMapping;
}
