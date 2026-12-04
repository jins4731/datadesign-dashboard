import type { IJsonModel } from "flexlayout-react";
import { createDefaultBind, createDefaultOptions } from "~/engine/resolve";
import {
  DEFAULT_NAME_TEXT_STYLE,
  DEFAULT_TEXT_STYLE,
  LEGACY_DARK_TEXT_COLORS,
} from "~/engine/default/echart-options.defaults";
import { ITEM_SPECS } from "~/engine/items/specs";
import type { DimensionField, MeasureField } from "~/engine/types/aggregation.types";
import { columnRef, sheetSourceKey, type DataMapping, type ItemBind } from "~/engine/types/binding.types";
import type { ChartType, EChartsOptions } from "~/engine/types/chart-config.types";
import type { TableData } from "~/root";
import type { ItemFilter } from "~/engine/utils/filter";
import type { ChartConfigMap, DashboardInitial } from "../hook/useLayoutItems";

/**
 * dashboards.charts_json 저장 형태 (v3): 데이터는 datasets 테이블에 따로 있고 여기엔 id 만.
 * mapping.sources[*].tableId 가 곧 데이터 id
 */
export interface SavedChartsJsonV3 {
  version: 3;
  chartConfigs: ChartConfigMap;
  mapping: DataMapping;
  /** 이 대시보드가 쓰는 데이터 id (데이터 삭제 시 "사용 중" 확인에도 씀) */
  datasetIds: string[];
  templateId?: string;
  dashboardFilters?: ItemFilter[];
}

/** 예전 저장 형태 (v2: 슬롯 + 매핑 + 데이터를 통째로 포함) */
export interface SavedChartsJson {
  version: 2;
  chartConfigs: ChartConfigMap;
  mapping: DataMapping;
  dataTables: TableData[];
  templateId?: string;
  /** 대시보드 전체 필터 (없으면 필터 없음) */
  dashboardFilters?: ItemFilter[];
}

/** v1: 아이템마다 실제 컬럼 목록(dataMapping)을 갖던 형태 */
interface LegacyChartConfig {
  type: ChartType;
  tableId?: string;
  dataMapping?: { dimensions?: DimensionField[]; measures?: MeasureField[] };
  options?: EChartsOptions;
}

interface LegacyChartsJson {
  chartConfigs?: Record<string, LegacyChartConfig>;
  dataTables?: TableData[];
  template?: { templateId?: string };
}

/** v1 아이템 설정 → 실제 컬럼을 직접 참조하는 슬롯 */
function legacyToBind(config: LegacyChartConfig, tableData: TableData | undefined): ItemBind {
  const dims = (config.dataMapping?.dimensions ?? []).filter((d) => d.isSelected);
  const meas = (config.dataMapping?.measures ?? []).filter((m) => m.isSelected);
  if (dims.length === 0 && meas.length === 0) return createDefaultBind(config.type, tableData?.table);

  const bind: ItemBind = {};
  for (const slot of ITEM_SPECS[config.type].slots) {
    if (slot.kind === 'dimension' && dims[0]) {
      bind[slot.key] = [{ ref: columnRef(dims[0].field), sort: dims[0].sort ?? 'asc' }];
    }
    if (slot.kind === 'measure' && meas.length > 0) {
      bind[slot.key] = (slot.multiple ? meas : meas.slice(0, 1)).map((m) => ({
        ref: columnRef(m.field),
        agg: m.agg,
        color: m.color,
        digits: m.digits,
      }));
    }
  }
  return bind;
}

function migrateLegacy(json: LegacyChartsJson): SavedChartsJson {
  const dataTables = json.dataTables ?? [];
  // v1 은 tableId 가 없으면 화면에서 선택된 테이블(처음 열 때는 첫 번째)을 사용했다
  const defaultTableId = dataTables[0]?.table.id;
  const mapping: DataMapping = { sources: {} };
  const chartConfigs: ChartConfigMap = {};

  for (const [id, config] of Object.entries(json.chartConfigs ?? {})) {
    const tableId = config.tableId ?? defaultTableId;
    if (!tableId) continue;
    const source = sheetSourceKey(tableId);
    mapping.sources[source] ??= { tableId, columns: {} };

    chartConfigs[id] = {
      type: config.type,
      source,
      bind: legacyToBind(config, dataTables.find((dt) => dt.table.id === tableId)),
      // 저장본에 빠진 옵션 키가 있어도 차트 빌더가 동작하도록 기본값 위에 덮어씀
      options: { ...createDefaultOptions(config.type), ...config.options },
    };
  }

  return { version: 2, chartConfigs, mapping, dataTables, templateId: json.template?.templateId };
}

const isLegacyDarkColor = (color: unknown) =>
  typeof color === 'string' && LEGACY_DARK_TEXT_COLORS.includes(color.toLowerCase());

/**
 * 다크 테마 시절 저장된 기본 글자색(#eeeeee)을 현재 기본값으로 교체.
 * 사용자가 직접 고른 다른 색은 그대로 둡니다.
 */
export function migrateDarkTextColors(options: EChartsOptions | undefined): EChartsOptions | undefined {
  if (!options) return options;
  const next = { ...options };
  if (next.title?.textStyle && isLegacyDarkColor(next.title.textStyle.color)) {
    next.title = { ...next.title, textStyle: { ...next.title.textStyle, color: DEFAULT_TEXT_STYLE.color } };
  }
  for (const axisKey of ['xAxis', 'yAxis'] as const) {
    const axis = next[axisKey];
    if (axis?.nameTextStyle && isLegacyDarkColor(axis.nameTextStyle.color)) {
      next[axisKey] = { ...axis, nameTextStyle: { ...axis.nameTextStyle, color: DEFAULT_NAME_TEXT_STYLE.color } } as never;
    }
  }
  // 예전 기본 Y축 이름("측정값")은 의미 없는 자리표시자라 비움 (지금은 Y축 이름을 차트 위쪽에 표시)
  if (next.yAxis?.name === '측정값') next.yAxis = { ...next.yAxis, name: '' };
  return next;
}

/** 다크 테마 시절 글자색 등 예전 옵션 정리 */
function migrateConfigs(configs: ChartConfigMap): ChartConfigMap {
  return Object.fromEntries(
    Object.entries(configs).map(([id, settings]) => [id, { ...settings, options: migrateDarkTextColors(settings.options) }]),
  );
}

/**
 * 예전 저장본(v1·v2)에 들어 있던 데이터 → 임시 데이터. id 를 시트 이름 대신 대시보드별로 겹치지 않게 바꿈
 * (샘플 데이터 "주문 데이터" 등과 겹치지 않도록). 다음 저장 때 내 데이터로 저장되며 v3 로 바뀜
 */
function toLegacyTables(dashboardId: string, saved: SavedChartsJson) {
  const idMap = new Map(saved.dataTables.map((dt) => [dt.table.id, `legacy:${dashboardId}:${dt.table.id}`]));
  const tables: TableData[] = saved.dataTables.map((dt) => {
    const id = idMap.get(dt.table.id)!;
    return {
      data: dt.data,
      table: {
        id,
        label: dt.table.label,
        children: dt.table.children.map((c) => ({ ...c, id: `${id}_${c.label}`, parentId: id })),
      },
    };
  });
  const mapping: DataMapping = {
    ...saved.mapping,
    sources: Object.fromEntries(
      Object.entries(saved.mapping.sources).map(([key, src]) => [key, { ...src, tableId: (src.tableId && idMap.get(src.tableId)) || src.tableId }]),
    ),
  };
  return { tables, mapping };
}

/**
 * DB 에서 읽은 대시보드 → 화면 초기 상태 (다크 테마 글자색 교체 포함).
 * v3: 데이터는 datasetIds 로 따로 불러옴 / v1·v2: 들어 있던 데이터를 임시 데이터(legacyTables)로
 */
export function loadSavedDashboard(dashboardId: string, layoutJson: unknown, chartsJson: unknown) {
  const raw = chartsJson as SavedChartsJsonV3 | SavedChartsJson | LegacyChartsJson;
  if ('version' in raw && raw.version === 3) {
    const initial: DashboardInitial = {
      layoutJson: layoutJson as IJsonModel,
      chartConfigs: migrateConfigs(raw.chartConfigs),
      mapping: raw.mapping,
      dashboardFilters: raw.dashboardFilters ?? [],
    };
    return { initial, datasetIds: raw.datasetIds ?? [], legacyTables: [] as TableData[], templateId: raw.templateId };
  }

  const v2 = 'version' in raw && raw.version === 2 ? raw : migrateLegacy(raw as LegacyChartsJson);
  const { tables, mapping } = toLegacyTables(dashboardId, v2);
  const initial: DashboardInitial = {
    layoutJson: layoutJson as IJsonModel,
    chartConfigs: migrateConfigs(v2.chartConfigs),
    mapping,
    dashboardFilters: v2.dashboardFilters ?? [],
  };
  return { initial, datasetIds: [] as string[], legacyTables: tables, templateId: v2.templateId };
}
