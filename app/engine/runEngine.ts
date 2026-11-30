import type { EChartType, EChartsOptions, ResolvedChartConfig } from "./types/chart-config.types";
import { groupBy } from "./utils/group-by";
import { aggregate } from "./utils/aggregate";
import { buildEChartsOptions } from "./charts/buildEChartsOptions";

/** 원본 행 + 실제 컬럼으로 해석된 설정(resolveItem 결과) → ECharts 옵션 */
export function runEngine(rawData: any[], type: EChartType, config: ResolvedChartConfig): EChartsOptions {
  const { dataMapping } = config;
  const dimensions = dataMapping.dimensions.filter((d) => d.isSelected);

  const grouped = groupBy(rawData, dimensions);
  const aggregated = aggregate(grouped, dimensions, dataMapping.measures);

  // 날짜 차원은 시간 순으로 정렬 (구간 라벨은 문자열 정렬 = 시간 순서)
  const dateDim = dimensions.find((d) => d.grain);
  if (dateDim) {
    const key = dateDim.label ?? dateDim.field;
    aggregated.sort((a, b) => String(a[key]).localeCompare(String(b[key])));
  }

  return buildEChartsOptions(type, aggregated, config);
}
