import type { DimensionField, MeasureField } from "./aggregation.types";
import type { ItemFilter } from "../utils/filter";
import type { ResultFilter } from "../utils/resultFilter";
import type { ItemBind } from "./binding.types";
import type { SequentialScheme } from "../charts/chartStyle";
import type { NumberFormat } from "../utils/format";
import type { Dataset, Legend, PieSeries, Series, Title, Tooltip, Xaxis, Yaxis } from "./echart-options.types";

/** ECharts 로 그리는 차트 */
export type EChartType = 'bar' | 'line' | 'scatter' | 'pie' | 'funnel' | 'calendar' | 'heatmap' | 'treemap' | 'map' | 'waterfall';
/** ECharts 가 아닌 React 로 직접 그리는 아이템 */
export type WidgetType = 'kpi' | 'table' | 'progress';
/** 대시보드 아이템 종류 */
export type ChartType = EChartType | WidgetType;

export const ECHART_TYPES: EChartType[] = ['bar', 'line', 'scatter', 'pie', 'funnel', 'calendar', 'heatmap', 'treemap', 'map', 'waterfall'];
export const isEChartType = (type: ChartType): type is EChartType => (ECHART_TYPES as string[]).includes(type);

/** ECharts 라이브러리에 직접 전달되는 옵션 객체 */
export interface EChartsOptions {
  /** grid, animation 등 나머지 ECharts 옵션 */
  [key: string]: unknown;
  dataset?: Dataset[];
  title: Title;
  tooltip?: Tooltip;
  legend: Legend;
  xAxis?: Xaxis;
  yAxis?: Yaxis;
  series: Series[] | PieSeries[];
  subtitle?: string;
  colorPalette?: string[];
  viewControl?: Record<string, any>;
  grid3D?: Record<string, any>;
}

/**
 * 대시보드에 저장되는 아이템 설정.
 * 실제 컬럼이 아니라 슬롯(bind)과 데이터 소스 key 만 가지며, 그릴 때 DataMapping 으로 실제 컬럼을 찾습니다.
 */
export interface ChartSettings {
  type: ChartType;
  /** DataMapping.sources 의 key */
  source: string;
  /** 슬롯 key → 값 (ITEM_SPECS[type].slots 기준) */
  bind: ItemBind;
  /** 엑셀 컬럼이 아니라 사용자가 직접 입력하는 값 (ITEM_SPECS[type].params 기준, 예: 목표값) */
  params?: Record<string, number | null>;
  /** 필터 조건 (모두 만족하는 행만 사용). resolveItem 이 적용 */
  filters?: ItemFilter[];
  /** 합계로 거르기: 집계된 항목 값 범위 (runEngine 이 집계 후 적용) */
  resultFilter?: ResultFilter;
  /** 제목 등 표현 옵션. ECharts 가 아닌 아이템은 title 만 사용 */
  options?: EChartsOptions;
  /** 막대·라인 표시 방식 (누적, 가로) */
  display?: ChartDisplay;
  /** 모양 (색 등). 값별 색은 하위 호환을 위해 bind 의 SlotValue.color 에 둠 */
  style?: ItemStyle;
}

/** 차트가 칠하는 대상별 색 지정 (engine/style/colors.ts 의 getColorTarget 참고) */
export interface ItemColors {
  /** 항목별 색: 파이 조각·구분 값·트리맵 상위 분류 이름 → 색 */
  byCategory?: Record<string, string>;
  /** 단색: 퍼널·트리맵(하위 분류 없음)·KPI·목표 진행 */
  single?: string;
  /** 색 계열: 히트맵·달력·지도 */
  scheme?: SequentialScheme;
  /** scheme 이 'custom' 일 때 계열을 만드는 기준 색 */
  schemeColor?: string;
  /** 워터폴 */
  waterfall?: { increase?: string; decrease?: string; total?: string };
}

export interface ItemStyle {
  colors?: ItemColors;
  /** 범례 위치 (auto = 차트별 기본: 축 차트는 시리즈 2개 이상일 때 위, 파이는 아래) */
  legend?: 'auto' | 'top' | 'bottom' | 'none';
  /** 막대·점 위에 값 표시 (막대·라인) */
  valueLabels?: boolean;
  /** 숫자 형식 (축·툴팁·라벨·위젯 공통) */
  number?: NumberFormat;
  /** Y(값)축 범위. null·없음 = 자동 */
  yAxis?: { min?: number | null; max?: number | null };
}

export interface ChartDisplay {
  /** 시리즈를 위로 쌓기 (막대: 누적 막대, 라인: 누적 영역) */
  stacked?: boolean;
  /** 막대를 가로로 (순위·긴 이름에 적합). 막대 차트만 */
  horizontal?: boolean;
  /** 워터폴: 끝에 합계 막대 (기본 true) */
  showTotal?: boolean;
  /** 워터폴: 첫 항목을 시작값(합계 막대)으로 */
  firstAsTotal?: boolean;
  /** 막대: 값 기준 정렬 (none = 데이터 순서). X축이 날짜면 적용하지 않음 */
  sort?: 'none' | 'desc' | 'asc';
  /** 막대: 상위 N개만 (나머지는 합계·건수면 "기타"로 묶고, 그 외 집계는 제외) */
  topN?: number | null;
  /** 라인: 부드러운 곡선 */
  smooth?: boolean;
  /** 라인: 점 표시 (auto = 점이 24개 이하일 때만) */
  points?: 'auto' | 'show' | 'hide';
  /** 라인: 면 채움 (auto = 시리즈 하나·누적일 때만) */
  area?: 'auto' | 'show' | 'hide';
  /** 파이: 도넛 모양 (기본 true) */
  donut?: boolean;
  /** 파이: 조각 라벨 */
  pieLabel?: 'percent' | 'value' | 'none';
}

/** 엔진(차트 빌더)에 들어가는 형태: 슬롯을 실제 컬럼으로 바꾼 결과 */
export interface ResolvedChartConfig {
  dataMapping: {
    dimensions: DimensionField[];
    measures: MeasureField[];
  };
  options?: EChartsOptions;
  display?: ChartDisplay;
  style?: ItemStyle;
  resultFilter?: ResultFilter;
}
