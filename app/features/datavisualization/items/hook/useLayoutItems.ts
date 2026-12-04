import { Actions, Model, type IJsonModel } from "flexlayout-react";
import { useEffect, useState } from "react";
import { type ChartSettings, type ChartType } from "~/engine/types/chart-config.types";
import { EMPTY_MAPPING, sheetSourceKey, type DataMapping } from "~/engine/types/binding.types";
import { createChartSettings, createDefaultBind } from "~/engine/resolve";
import { ITEM_SPECS } from "~/engine/items/specs";
import type { TableData, TableNode } from "~/root";
import { getNextIndexFromLayout } from "../utils/layoutJson";
import { createDashboardStore, type ChartConfigMap } from "../store/dashboardStore";
import type { ItemFilter } from "~/engine/utils/filter";

export type { ChartConfigMap };

export interface DashboardInitial {
  layoutJson: IJsonModel;
  chartConfigs: ChartConfigMap;
  mapping: DataMapping;
  dashboardFilters?: ItemFilter[];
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
 * 대시보드 상태: flexlayout Model + 저장소(아이템 설정·매핑·데이터).
 * 아이템 설정·매핑은 React 상태가 아니라 저장소(dashboardStore)에 두어, 바뀐 항목만 다시 렌더되도록 함.
 * 이 훅을 쓰는 페이지는 저장소 변경으로 다시 렌더되지 않음 (필요한 부분만 useDashboard 로 구독).
 */
export function useLayoutItems(initial: DashboardInitial | undefined, dataTables: TableData[]) {
  const [store] = useState(() =>
    createDashboardStore({
      chartConfigs: initial?.chartConfigs ?? {},
      mapping: initial?.mapping ?? EMPTY_MAPPING,
      dataTables,
      dashboardFilters: initial?.dashboardFilters ?? [],
    }),
  );
  const [model, setModel] = useState<Model>(() =>
    Model.fromJson(withDashboardGlobals(initial?.layoutJson ?? EMPTY_MODEL))
  );

  // 업로드 데이터가 바뀌면 저장소에도 반영 (모든 항목이 다시 계산되는 것이 맞는 변경)
  useEffect(() => {
    store.setState((prev) => (prev.dataTables === dataTables ? prev : { ...prev, dataTables }));
  }, [store, dataTables]);

  const setChartConfigs = (updater: (prev: ChartConfigMap) => ChartConfigMap) =>
    store.setState((prev) => {
      const chartConfigs = updater(prev.chartConfigs);
      return chartConfigs === prev.chartConfigs ? prev : { ...prev, chartConfigs };
    });

  /** 시트를 직접 참조하는 소스 key. 같은 시트를 쓰는 소스가 이미 있으면 재사용 */
  const ensureSheetSource = (table: TableNode): string => {
    const { mapping } = store.getState();
    const existing = Object.entries(mapping.sources).find(([, s]) => s.tableId === table.id)?.[0];
    if (existing) return existing;

    const key = sheetSourceKey(table.id);
    store.setState((prev) => ({
      ...prev,
      mapping: { ...prev.mapping, sources: { ...prev.mapping.sources, [key]: { tableId: table.id, columns: {} } } },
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
    // 설정을 먼저 넣어야 새 레이아웃이 그려질 때 항목이 바로 보임
    setChartConfigs((prev) => ({ ...prev, [id]: settings }));
    setModel(Model.fromJson(withDashboardGlobals({ ...json, layout })));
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
    // 지운 차트에서 클릭해 만든 연동 필터도 함께 해제
    store.setState((prev) =>
      prev.dashboardFilters.some((f) => f.origin === id)
        ? { ...prev, dashboardFilters: prev.dashboardFilters.filter((f) => f.origin !== id) }
        : prev,
    );
  };

  /** 아이템 설정 일부 병합 (바꾼 항목만 새 객체 → 그 항목만 다시 그려짐) */
  const updateItemConfigBatch = (id: string, nextConfig: Partial<ChartSettings>) => {
    setChartConfigs((prev) => (prev[id] ? { ...prev, [id]: { ...prev[id], ...nextConfig } } : prev));
  };

  /** 아이템 설정 통째로 바꾸기 (설정 패널 "취소" 때 연 시점 상태로 되돌림 — 병합하면 새로 생긴 키가 남으므로) */
  const replaceItemConfig = (id: string, config: ChartSettings) => {
    // 이미 같은 객체면 그대로 (바꾼 것 없이 취소했을 때 "저장되지 않은 변경"이 생기지 않도록)
    setChartConfigs((prev) => (prev[id] && prev[id] !== config ? { ...prev, [id]: config } : prev));
  };

  /** 대시보드 전체 필터 바꾸기 (모든 항목이 다시 계산되는 것이 맞는 변경) */
  const setDashboardFilters = (dashboardFilters: ItemFilter[]) =>
    store.setState((prev) => ({ ...prev, dashboardFilters }));

  return {
    model,
    store,
    setDashboardFilters,
    addItem,
    removeItem,
    updateItemConfigBatch,
    replaceItemConfig,
  };
}
