import { Actions, Model, type IJsonModel } from "flexlayout-react";
import { useState } from "react";
import { type ChartSettings, type ChartType } from "~/engine/types/chart-config.types";
import { EMPTY_MAPPING, sheetSourceKey, type DataMapping } from "~/engine/types/binding.types";
import { createChartSettings, createDefaultBind } from "~/engine/resolve";
import { ITEM_SPECS } from "~/engine/items/specs";
import type { TableNode } from "~/root";
import { getNextIndexFromLayout } from "../utils/layoutJson";

export type ChartConfigMap = Record<string, ChartSettings>;

export interface DashboardInitial {
  layoutJson: IJsonModel;
  chartConfigs: ChartConfigMap;
  mapping: DataMapping;
}

const EMPTY_MODEL: IJsonModel = {
  global: {},
  borders: [],
  layout: { type: "row", children: [] }
};

/**
 * 대시보드 패널 공통 설정: 패널 사이 간격, 최소 크기(너무 작게 줄여 차트가 깨지지 않도록), 머리글 더블클릭 이름 변경.
 * 저장된 레이아웃·템플릿 레이아웃 모두 불러올 때 덮어씀
 */
const withDashboardGlobals = (json: IJsonModel): IJsonModel => ({
  ...json,
  global: {
    ...json.global,
    splitterSize: 12,
    tabSetMinWidth: 220,
    tabSetMinHeight: 150,
    tabEnableRename: true,
  },
});

/**
 * 대시보드 상태: flexlayout Model + 아이템 설정(슬롯) + 매핑(역할 ↔ 실제 시트/컬럼).
 * 세 가지는 서로 동기화되어야 하므로 한 훅에서 관리합니다.
 */
export function useLayoutItems(initial?: DashboardInitial) {
  const [chartConfigs, setChartConfigs] = useState<ChartConfigMap>(
    initial?.chartConfigs ?? {}
  );
  const [model, setModel] = useState<Model>(() =>
    Model.fromJson(withDashboardGlobals(initial?.layoutJson ?? EMPTY_MODEL))
  );
  const [mapping, setMapping] = useState<DataMapping>(initial?.mapping ?? EMPTY_MAPPING);

  /** 시트를 직접 참조하는 소스 key. 같은 시트를 쓰는 소스가 이미 있으면 재사용 */
  const ensureSheetSource = (table: TableNode): string => {
    const existing = Object.entries(mapping.sources).find(([, s]) => s.tableId === table.id)?.[0];
    if (existing) return existing;

    const key = sheetSourceKey(table.id);
    setMapping((prev) => ({
      ...prev,
      sources: { ...prev.sources, [key]: { tableId: table.id, columns: {} } },
    }));
    return key;
  };

  const addItem = (type: ChartType, table: TableNode | undefined) => {
    if (!table) return;
    const json = model.toJson();
    const layout = json.layout as any;
    const next = getNextIndexFromLayout(layout, type);
    const id = `item-${type}-${next}`;

    // 패널 머리글과 아이템 제목을 같은 이름으로 (예: "막대 차트 1")
    const name = `${ITEM_SPECS[type].label} ${next}`;
    layout.children = layout.children ?? [];
    layout.children.push({
      type: "tabset",
      weight: 50,
      children: [{ type: "tab", id, name, component: type }],
    });

    const source = ensureSheetSource(table);
    const settings = createChartSettings(type, source, createDefaultBind(type, table));
    if (settings.options) settings.options.title = { ...settings.options.title, text: name };
    setModel(Model.fromJson(withDashboardGlobals({ ...json, layout })));
    setChartConfigs((prev) => ({ ...prev, [id]: settings }));
  };

  const removeItem = (id: string) => {
    const newModel = Model.fromJson(withDashboardGlobals(model.toJson()));
    newModel.doAction(Actions.deleteTab(id));
    setModel(newModel);
    setChartConfigs((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const updateItemConfig = <T = any>(id: string, key: string, value: T) => {
    setChartConfigs((prev) => ({
      ...prev,
      [id]: { ...prev[id], [key]: value }
    }));
  };

  const updateItemConfigBatch = (id: string, nextConfig: Partial<ChartSettings>) => {
    setChartConfigs((prev) => ({
      ...prev,
      [id]: { ...prev[id], ...nextConfig }
    }));
  };

  /** 아이템 설정 통째로 바꾸기 (설정 패널 "취소" 때 연 시점 상태로 되돌림 — 병합하면 새로 생긴 키가 남으므로) */
  const replaceItemConfig = (id: string, config: ChartSettings) => {
    setChartConfigs((prev) => (prev[id] ? { ...prev, [id]: config } : prev));
  };

  const getItemConfig = <T = any>(
    id: string,
    key?: string
  ): T | Record<string, any> | undefined => {
    const config = chartConfigs[id] as Record<string, any> | undefined;
    if (!config) return undefined;
    return key ? (config[key] as T) : config;
  };

  return {
    model,
    chartConfigs,
    mapping,
    setMapping,
    addItem,
    removeItem,
    updateItemConfig,
    updateItemConfigBatch,
    replaceItemConfig,
    getItemConfig,
  };
}
