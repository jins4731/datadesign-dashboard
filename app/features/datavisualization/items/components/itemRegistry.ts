import type { ComponentType } from "react";
import type { ChartType } from "~/engine/types/chart-config.types";
import ChartItem from "./chartItem";
import KpiItem from "./widgets/kpiItem";
import TableItem from "./widgets/tableItem";
import ProgressItem from "./widgets/progressItem";
import type { ItemProps } from "./widgets/widgetFrame";

/** 아이템 종류 → 렌더 컴포넌트 */
export const ITEM_COMPONENTS: Record<ChartType, ComponentType<ItemProps>> = {
  bar: ChartItem,
  line: ChartItem,
  scatter: ChartItem,
  pie: ChartItem,
  funnel: ChartItem,
  calendar: ChartItem,
  heatmap: ChartItem,
  treemap: ChartItem,
  map: ChartItem,
  waterfall: ChartItem,
  kpi: KpiItem,
  table: TableItem,
  progress: ProgressItem,
};
