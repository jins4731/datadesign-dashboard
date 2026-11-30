import type { AggregatedRow } from "../types/aggregation.types";
import type { EChartType, EChartsOptions, ResolvedChartConfig } from "../types/chart-config.types";
import { buildAxisChart } from "./axisChart";
import { buildPieChart } from "./pieChart";

export function buildEChartsOptions(
  type: EChartType,
  aggregated: AggregatedRow[],
  config: ResolvedChartConfig
): EChartsOptions {
  if (type === 'pie') {
    return buildPieChart(aggregated, config);
  }
  return buildAxisChart(type, aggregated, config);
}
