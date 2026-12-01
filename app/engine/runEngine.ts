import type { EChartType, EChartsOptions, ResolvedChartConfig } from "./types/chart-config.types";
import { aggregateRows } from "./utils/aggregateRows";
import { buildEChartsOptions } from "./charts/buildEChartsOptions";

/** 원본 행 + 실제 컬럼으로 해석된 설정(resolveItem 결과) → ECharts 옵션 */
export function runEngine(rawData: any[], type: EChartType, config: ResolvedChartConfig): EChartsOptions {
  const { dataMapping } = config;
  // 묶기·집계, 날짜 차원은 시간 순 정렬 후 "2025년 1분기" 같은 표시용 라벨로 변환
  const aggregated = aggregateRows(rawData, dataMapping.dimensions, dataMapping.measures, {
    formatLabels: type !== 'calendar',
  });
  return buildEChartsOptions(type, aggregated, config);
}
