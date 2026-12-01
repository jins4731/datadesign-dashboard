import type { EChartType, EChartsOptions, ResolvedChartConfig } from "./types/chart-config.types";
import { aggregateRows } from "./utils/aggregateRows";
import { buildEChartsOptions } from "./charts/buildEChartsOptions";

/** 원본 행 + 실제 컬럼으로 해석된 설정(resolveItem 결과) → ECharts 옵션 */
export function runEngine(rawData: any[], type: EChartType, config: ResolvedChartConfig): EChartsOptions {
  const { dataMapping } = config;
  // 묶기·집계, 날짜 차원은 시간 순 정렬 후 "2025년 1분기" 같은 표시용 라벨로 변환
  const aggregated = aggregateRows(rawData, dataMapping.dimensions, dataMapping.measures, {
    // 달력: 실제 날짜가 필요 / 히트맵: 두 축을 각각 시간 순으로 정렬한 뒤 직접 라벨로 바꿈
    formatLabels: type !== 'calendar' && type !== 'heatmap',
  });
  return buildEChartsOptions(type, aggregated, config);
}
