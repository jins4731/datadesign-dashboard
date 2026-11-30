import type { DimensionField, FilterRule, MeasureField } from "./aggregation.types";
import type { ItemBind } from "./binding.types";
import type { Dataset, Legend, PieSeries, Series, Title, Tooltip, Xaxis, Yaxis } from "./echart-options.types";

export type ChartType = 'bar' | 'line' | 'scatter' | 'pie';

/** ECharts 라이브러리에 직접 전달되는 옵션 객체 */
export interface EChartsOptions {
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
  filters?: FilterRule[];
  options?: EChartsOptions;
}

/** 엔진(차트 빌더)에 들어가는 형태: 슬롯을 실제 컬럼으로 바꾼 결과 */
export interface ResolvedChartConfig {
  dataMapping: {
    dimensions: DimensionField[];
    measures: MeasureField[];
  };
  options?: EChartsOptions;
}
