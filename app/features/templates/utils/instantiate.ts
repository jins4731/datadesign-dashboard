import { createDefaultOptions, resolveItem } from "~/engine/resolve";
import { ITEM_SPECS } from "~/engine/items/specs";
import { isRoleRef, type DataMapping } from "~/engine/types/binding.types";
import type { ChartSettings } from "~/engine/types/chart-config.types";
import type { TableData } from "~/root";
import type { ChartConfigMap, DashboardInitial } from "~/features/datavisualization/items/hook/useLayoutItems";
import type { DashboardTemplate, LayoutSpec, TemplateItem, TemplateParamValues } from "../types";

/** 슬롯 값들이 가리키는 역할의 라벨 (축 이름 등 표시용) */
function roleLabels(template: DashboardTemplate, item: TemplateItem, slotKey: string) {
  const roles = template.sources.find((s) => s.key === item.source)?.roles ?? [];
  return (item.bind[slotKey] ?? [])
    .map((v) => (isRoleRef(v.ref) ? roles.find((r) => r.key === (v.ref as { role: string }).role)?.label : v.ref.column))
    .filter(Boolean)
    .join(', ');
}

/**
 * 템플릿 아이템 → 대시보드 아이템 설정.
 * 슬롯은 역할 참조 그대로 복사하므로(실제 컬럼으로 바꾸지 않음) 매핑만 바꾸면 다른 데이터로 다시 그려집니다.
 */
export function templateItemSettings(
  template: DashboardTemplate,
  item: TemplateItem,
  paramValues?: TemplateParamValues,
): ChartSettings {
  const options = createDefaultOptions(item.type);
  options.title = { ...options.title, text: item.title };
  if (options.xAxis) options.xAxis = { ...options.xAxis, name: roleLabels(template, item, 'x') };
  if (options.yAxis) options.yAxis = { ...options.yAxis, name: roleLabels(template, item, 'values') };

  return {
    type: item.type,
    source: item.source,
    bind: structuredClone(item.bind),
    options,
    ...(ITEM_SPECS[item.type].params ? { params: templateItemParams(item, paramValues) } : {}),
  };
}

/** 직접 입력 값: 사용자가 입력한 값 > 템플릿 기본값 > null. 입력칸을 비우면(null) 기본값으로 돌아가지 않고 비어 있음 */
export function templateItemParams(item: TemplateItem, paramValues?: TemplateParamValues) {
  const specs = ITEM_SPECS[item.type].params ?? [];
  const entered = paramValues?.[item.id];
  return Object.fromEntries(
    specs.map((p) => [p.key, entered && p.key in entered ? entered[p.key] : item.params?.[p.key] ?? null]),
  ) as Record<string, number | null>;
}

/** 현재 매핑으로 아이템을 그릴 수 있는지 (선택 역할이 비어 있으면 false) */
export function isItemResolvable(
  template: DashboardTemplate,
  item: TemplateItem,
  mapping: DataMapping,
  dataTables: TableData[],
) {
  return resolveItem(templateItemSettings(template, item), mapping, dataTables).ok;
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
  mapping: DataMapping,
  dataTables: TableData[],
  paramValues?: TemplateParamValues,
): { initial: DashboardInitial; skippedItems: TemplateItem[] } {
  const chartConfigs: ChartConfigMap = {};
  const skippedItems: TemplateItem[] = [];

  for (const item of template.items) {
    const settings = templateItemSettings(template, item, paramValues);
    if (resolveItem(settings, mapping, dataTables).ok) chartConfigs[item.id] = settings;
    else skippedItems.push(item);
  }

  const itemsById = new Map(template.items.map((i) => [i.id, i]));
  const created = new Set(Object.keys(chartConfigs));
  const children = template.layout
    .map((spec) => buildLayoutNode(spec, itemsById, created))
    .filter(Boolean);

  return {
    initial: {
      layoutJson: { global: {}, borders: [], layout: { type: 'row', weight: 100, children } },
      chartConfigs,
      mapping: structuredClone(mapping),
    },
    skippedItems,
  };
}
