import type { ChartType, EChartsOptions, ResolvedChartConfig } from "./types/chart-config.types";
import { groupBy } from "./utils/group-by";
import { aggregate } from "./utils/aggregate";
import { buildEChartsOptions } from "./charts/buildEChartsOptions";

/** 원본 행 + 실제 컬럼으로 해석된 설정(resolveItem 결과) → ECharts 옵션 */
export function runEngine(rawData: any[], type: ChartType, config: ResolvedChartConfig): EChartsOptions {
  const { dataMapping } = config;

  const grouped = groupBy(rawData, dataMapping.dimensions);
  const aggregated = aggregate(grouped, dataMapping.dimensions, dataMapping.measures);

  return buildEChartsOptions(type, aggregated, config);
}
