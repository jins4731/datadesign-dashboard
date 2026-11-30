import type { IJsonModel } from "flexlayout-react";
import { createChartSettings } from "~/engine/runEngine";
import { DEFAULT_COLORS } from "~/engine/default/echart-options.defaults";
import type { DimensionField, MeasureField } from "~/engine/types/aggregation.types";
import type { ChartSettings } from "~/engine/types/chart-config.types";
import type { TableData, TableNode } from "~/root";
import type { DashboardTemplate, LayoutSpec, TemplateItem, TemplateMapping } from "../types";

export interface InstantiatedTemplate {
  layoutJson: IJsonModel;
  chartConfigs: Record<string, ChartSettings>;
  /** 매핑되지 않은(선택) 역할을 써서 만들지 못한 아이템 */
  skippedItems: TemplateItem[];
}

/** 아이템이 참조하는 역할을 실제 컬럼 label 로 변환. 하나라도 비어 있으면 null */
function resolveItemColumns(item: TemplateItem, mapping: TemplateMapping) {
  const source = mapping[item.source];
  if (!source?.tableId) return null;

  const dims = item.dimensions.map((key) => source.fields[key] ?? null);
  const meas = item.measures.map((m) => source.fields[m.field] ?? null);
  if (dims.some((c) => !c) || meas.some((c) => !c)) return null;

  return { tableId: source.tableId, dims: dims as string[], meas: meas as string[] };
}

/** 아이템이 만들어질 수 있는지 (매핑 화면 미리보기용) */
export function isItemResolvable(item: TemplateItem, mapping: TemplateMapping) {
  return resolveItemColumns(item, mapping) !== null;
}

/**
 * dataMapping 은 매핑된 컬럼을 선택 상태로 앞에 두고, 나머지 컬럼도 미선택으로 포함합니다.
 * (차트 옵션 다이얼로그에서 다른 컬럼으로 바꿀 수 있도록 binding() 자동 채움과 같은 형태를 유지)
 */
function buildChartSettings(
  item: TemplateItem,
  table: TableNode,
  dims: string[],
  meas: string[],
): ChartSettings {
  const settings = createChartSettings(item.type);

  const dimensions: DimensionField[] = [
    ...dims.map((col) => ({ field: col, label: col, parentId: table.id, sort: 'asc' as const, isSelected: true })),
    ...table.children
      .filter((c) => c.type === 'string' && !dims.includes(c.label))
      .map((c) => ({ field: c.label, label: c.label, parentId: table.id, sort: 'asc' as const, isSelected: false })),
  ];

  // 같은 컬럼을 집계 방식만 바꿔 두 번 쓰면 aggregate 결과 키가 겹치므로, 첫 번째만 사용
  const measureEntries = item.measures
    .map((m, i) => ({ col: meas[i], agg: m.agg }))
    .filter((m, i, arr) => arr.findIndex((x) => x.col === m.col) === i);

  const measures: MeasureField[] = [
    ...measureEntries.map(({ col, agg }) => ({ field: col, label: col, agg, isSelected: true })),
    ...table.children
      .filter((c) => c.type === 'number' && !meas.includes(c.label))
      .map((c) => ({ field: c.label, label: c.label, agg: 'sum' as const, isSelected: false })),
  ].map((m, i) => ({
    ...m,
    parentId: table.id,
    digits: 2,
    color: DEFAULT_COLORS[i % DEFAULT_COLORS.length],
  }));

  const options = settings.options;
  if (options) {
    options.title = { ...options.title, text: item.title };
    if (options.xAxis) options.xAxis = { ...options.xAxis, name: dims[0] };
    if (options.yAxis) options.yAxis = { ...options.yAxis, name: meas.join(', ') };
  }

  return { ...settings, tableId: table.id, dataMapping: { dimensions, measures }, options };
}

/** 레이아웃 스펙을 flexlayout JSON 노드로 변환. 만들어지지 않은 아이템과 빈 그룹은 제거 */
function buildLayoutNode(
  spec: LayoutSpec,
  itemsById: Map<string, TemplateItem>,
  created: Set<string>,
): any | null {
  if (typeof spec === 'string') {
    const item = itemsById.get(spec);
    if (!item || !created.has(spec)) return null;
    return {
      type: 'tabset',
      weight: 50,
      children: [{ type: 'tab', id: item.id, name: item.title, component: item.type }],
    };
  }

  const children = spec.children
    .map((child) => buildLayoutNode(child, itemsById, created))
    .filter(Boolean);
  if (children.length === 0) return null;

  return { type: 'row', weight: spec.weight ?? 50, children };
}

export function instantiateTemplate(
  template: DashboardTemplate,
  mapping: TemplateMapping,
  dataTables: TableData[],
): InstantiatedTemplate {
  const chartConfigs: Record<string, ChartSettings> = {};
  const skippedItems: TemplateItem[] = [];

  for (const item of template.items) {
    const resolved = resolveItemColumns(item, mapping);
    const table = resolved && dataTables.find((dt) => dt.table.id === resolved.tableId)?.table;
    if (!resolved || !table) {
      skippedItems.push(item);
      continue;
    }
    chartConfigs[item.id] = buildChartSettings(item, table, resolved.dims, resolved.meas);
  }

  const itemsById = new Map(template.items.map((i) => [i.id, i]));
  const created = new Set(Object.keys(chartConfigs));
  const children = template.layout
    .map((spec) => buildLayoutNode(spec, itemsById, created))
    .filter(Boolean);

  return {
    layoutJson: { global: {}, borders: [], layout: { type: 'row', weight: 100, children } },
    chartConfigs,
    skippedItems,
  };
}
