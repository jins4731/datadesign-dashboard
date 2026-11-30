import { Actions, Model, type IJsonModel } from "flexlayout-react";
import { useState } from "react";
import { type ChartSettings, type ChartType } from "~/engine/types/chart-config.types";
import { EMPTY_MAPPING, sheetSourceKey, type DataMapping } from "~/engine/types/binding.types";
import { createChartSettings, createDefaultBind } from "~/engine/resolve";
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
 * 대시보드 상태: flexlayout Model + 아이템 설정(슬롯) + 매핑(역할 ↔ 실제 시트/컬럼).
 * 세 가지는 서로 동기화되어야 하므로 한 훅에서 관리합니다.
 */
export function useLayoutItems(initial?: DashboardInitial) {
  const [chartConfigs, setChartConfigs] = useState<ChartConfigMap>(
    initial?.chartConfigs ?? {}
  );
  const [model, setModel] = useState<Model>(() =>
    Model.fromJson(initial?.layoutJson ?? EMPTY_MODEL)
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

    layout.children = layout.children ?? [];
    layout.children.push({
      type: "tabset",
      weight: 50,
      children: [{ type: "tab", id, name: `${type.toUpperCase()} Chart ${next}`, component: type }],
    });

    const source = ensureSheetSource(table);
    setModel(Model.fromJson({ ...json, layout }));
    setChartConfigs((prev) => ({ ...prev, [id]: createChartSettings(type, source, createDefaultBind(type, table)) }));
  };

  const removeItem = (id: string) => {
    const newModel = Model.fromJson(model.toJson());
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
    getItemConfig,
  };
}
