import type { AggregatedRow } from "../types/aggregation.types";
import type { EChartType, EChartsOptions, ResolvedChartConfig } from "../types/chart-config.types";
import { buildAxisChart } from "./axisChart";
import { buildPieChart } from "./pieChart";
import { buildFunnelChart } from "./funnelChart";
import { buildCalendarChart } from "./calendarChart";
import { buildHeatmapChart } from "./heatmapChart";
import { buildTreemapChart } from "./treemapChart";
import { buildMapChart } from "./mapChart";
import { buildWaterfallChart } from "./waterfallChart";

export function buildEChartsOptions(
  type: EChartType,
  aggregated: AggregatedRow[],
  config: ResolvedChartConfig
): EChartsOptions {
  if (type === 'pie') {
    return buildPieChart(aggregated, config);
  }
  if (type === 'funnel') return buildFunnelChart(aggregated, config);
  if (type === 'calendar') return buildCalendarChart(aggregated, config);
  if (type === 'heatmap') return buildHeatmapChart(aggregated, config);
  if (type === 'treemap') return buildTreemapChart(aggregated, config);
  if (type === 'map') return buildMapChart(aggregated, config);
  if (type === 'waterfall') return buildWaterfallChart(aggregated, config);
  return buildAxisChart(type, aggregated, config);
}
