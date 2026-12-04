import type { TableData, TableNode } from "~/root";
import { DEFAULT_COLORS, DEFAULT_TEXT_STYLE } from "./default/echart-options.defaults";
import { acceptsType, ITEM_SPECS } from "./items/specs";
import type { DimensionField, MeasureField } from "./types/aggregation.types";
import {
  columnRef,
  DEFAULT_DATE_GRAIN,
  isRoleRef,
  type DataMapping,
  type FieldRef,
  type ItemBind,
  type SourceBinding,
} from "./types/binding.types";
import {
  isEChartType,
  type ChartSettings,
  type ChartType,
  type EChartsOptions,
  type ResolvedChartConfig,
  type WidgetType,
} from "./types/chart-config.types";
import { createAxisChartOptions } from "./charts/axisChart";
import {
  appliedFilters,
  describeFilter,
  filterRows,
  FILTER_COLUMN_TYPE,
  missingValues,
  type ItemFilter,
} from "./utils/filter";

/** 필터 때문에 남은 행이 없을 때, 원인이 된 조건 하나 */
export interface EmptyCause {
  /** 항목 필터면 "item", 대시보드 필터(차트 클릭 포함)면 "dashboard" */
  scope: "item" | "dashboard";
  filterId: string;
  /** 차트 클릭으로 만든 조건이면 그 항목 id */
  origin?: string;
  /** "지역 = 서울" */
  text: string;
  /** 이 시트에 없는 값 (표기가 다를 수 있음) */
  missing: string[];
}
import { createPieChartOptions } from "./charts/pieChart";
import { createFunnelChartOptions } from "./charts/funnelChart";
import { createCalendarChartOptions } from "./charts/calendarChart";
import { createHeatmapChartOptions } from "./charts/heatmapChart";
import { createTreemapChartOptions } from "./charts/treemapChart";
import { createMapChartOptions } from "./charts/mapChart";
import { createWaterfallChartOptions } from "./charts/waterfallChart";

export type ResolveResult =
  | {
      ok: true;
      table: TableNode;
      /** 필터(항목 + 대시보드)를 적용한 행 */
      data: any[];
      config: ResolvedChartConfig;
      /** 실제로 행을 거르는 조건이 있는지 (KPI 의 "필터 적용" 표시) */
      filtered: boolean;
      /** 그중 대시보드 필터 수 */
      dashboardFilters: number;
      /** 필터 전 시트의 행 수 */
      sourceRows: number;
      /**
       * 필터 때문에 남은 행이 0일 때만: 원인 조건들. 그 조건 하나만으로도 0행이 되는 조건을 먼저,
       * 없으면(여러 조건이 겹쳐서 0행) 적용된 조건 전부
       */
      emptyCauses?: EmptyCause[];
    }
  | { ok: false; reason: 'no-table' | 'missing-slot'; missingSlots: string[] };

/** 참조를 실제 컬럼명으로. 역할이면 소스의 매핑을, 컬럼이면 그대로 사용 */
export function resolveColumn(ref: FieldRef, source: SourceBinding | undefined): string | null {
  if (isRoleRef(ref)) return source?.columns[ref.role] ?? null;
  return ref.column;
}

/**
 * 아이템 설정(슬롯) + 매핑 + 업로드 데이터 → 엔진 입력.
 * 화면에 그릴 때마다 호출되므로 매핑만 바꾸면 모든 아이템이 새 컬럼/시트로 다시 그려집니다.
 */
export function resolveItem(
  settings: ChartSettings,
  mapping: DataMapping,
  dataTables: TableData[],
  /** 대시보드 전체 필터: 컬럼 이름으로 걸며, 이 시트에 같은 이름·종류의 컬럼이 있을 때만 적용 */
  dashboardFilters?: ItemFilter[],
  /** 이 항목의 id — 이 항목에서 클릭해 만든 연동 필터는 자기 자신에는 적용하지 않음 */
  itemId?: string,
): ResolveResult {
  const source = mapping.sources[settings.source];
  const dataTable = source?.tableId
    ? dataTables.find((dt) => dt.table.id === source.tableId)
    : undefined;
  if (!dataTable) return { ok: false, reason: 'no-table', missingSlots: [] };

  const { table } = dataTable;
  const columnTypes = new Map(table.children.map((c) => [c.label, c.type]));
  const dimensions: DimensionField[] = [];
  const measures: MeasureField[] = [];
  const missingSlots: string[] = [];
  const usedKeys = new Set<string>();

  for (const slot of ITEM_SPECS[settings.type].slots) {
    const values = (settings.bind[slot.key] ?? [])
      .map((value) => ({ value, column: resolveColumn(value.ref, source) }))
      .filter((v): v is { value: typeof v.value; column: string } => {
        const type = v.column ? columnTypes.get(v.column) : undefined;
        return type !== undefined && acceptsType(slot.kind, type);
      });

    if (values.length === 0) {
      if (slot.required) missingSlots.push(slot.label);
      continue;
    }

    for (const { value, column } of slot.multiple ? values : values.slice(0, 1)) {
      if (slot.kind === 'dimension' || slot.kind === 'date') {
        usedKeys.add(column);
        // 같은 매핑이라도 연결된 컬럼이 날짜일 때만 단위로 묶음 (텍스트 "2025-01" 같은 컬럼은 그대로)
        const grain = columnTypes.get(column) === 'date' ? slot.grain ?? value.grain ?? DEFAULT_DATE_GRAIN : undefined;
        dimensions.push({
          field: column,
          label: column,
          parentId: table.id,
          sort: value.sort ?? 'asc',
          isSelected: true,
          grain,
          ...(slot.series ? { isSeries: true } : {}),
        });
      } else {
        const agg = value.agg ?? 'sum';
        // 같은 컬럼을 다른 집계로 두 번 쓰면 집계 결과 키가 겹치므로 라벨을 구분
        const label = usedKeys.has(column) ? `${column} (${agg})` : column;
        usedKeys.add(label);
        measures.push({
          field: column,
          label,
          agg,
          parentId: table.id,
          digits: value.digits ?? 2,
          color: value.color ?? DEFAULT_COLORS[measures.length % DEFAULT_COLORS.length],
          isSelected: true,
        });
      }
    }
  }

  if (missingSlots.length > 0) return { ok: false, reason: 'missing-slot', missingSlots };

  // 필터: 모든 차트·위젯이 같은 걸러진 행을 씀 (항목 조건 AND 대시보드 조건)
  // 시트에 없는 컬럼(이름이 바뀐 엑셀 등)을 가리키는 조건은 무시 — 차트가 통째로 비지 않도록
  const itemApplied = appliedFilters(settings.filters, (ref) => {
    const column = resolveColumn(ref, source);
    return column && columnTypes.has(column) ? column : null;
  });
  // 대시보드 필터는 컬럼 이름으로 걸므로, 이 시트에 같은 이름·같은 종류의 컬럼이 있을 때만 적용
  const dashboardApplied = appliedFilters(dashboardFilters, (ref, f) =>
    (!itemId || f.origin !== itemId) && !isRoleRef(ref) && columnTypes.get(ref.column) === FILTER_COLUMN_TYPE[f.kind]
      ? ref.column
      : null,
  );
  const applied = [...itemApplied, ...dashboardApplied];
  const data = filterRows(dataTable.data, applied);

  // 0행 경고: 원래 행이 있는데 필터로 모두 빠졌으면 어떤 조건 때문인지
  let emptyCauses: EmptyCause[] | undefined;
  if (data.length === 0 && dataTable.data.length > 0 && applied.length > 0) {
    const toCause = (a: (typeof applied)[number], scope: EmptyCause["scope"]): EmptyCause => ({
      scope,
      filterId: a.f.id,
      origin: a.f.origin,
      text: describeFilter(a.f, a.column),
      missing: missingValues(a.f, a.column, dataTable.data),
    });
    const all = [
      ...itemApplied.map((a) => ({ a, scope: "item" as const })),
      ...dashboardApplied.map((a) => ({ a, scope: "dashboard" as const })),
    ];
    const alone = all.filter(({ a }) => filterRows(dataTable.data, [a]).length === 0);
    emptyCauses = (alone.length > 0 ? alone : all).map(({ a, scope }) => toCause(a, scope));
  }

  return {
    ok: true,
    table,
    data,
    filtered: applied.length > 0,
    dashboardFilters: dashboardApplied.length,
    sourceRows: dataTable.data.length,
    emptyCauses,
    config: { dataMapping: { dimensions, measures }, options: settings.options, display: settings.display, style: settings.style, resultFilter: settings.resultFilter },
  };
}

/** 템플릿 없이 아이템을 추가할 때의 기본 슬롯: 첫 텍스트 컬럼 → 차원, 첫 숫자 컬럼 → 값 */
export function createDefaultBind(type: ChartType, table: TableNode | undefined): ItemBind {
  const bind: ItemBind = {};
  if (!table) return bind;

  const firstText = table.children.find((c) => c.type === 'string') ?? table.children[0];
  const firstNumber = table.children.find((c) => c.type === 'number');
  const firstDate = table.children.find((c) => c.type === 'date');

  // 필수 차원 칸이 여럿이면(히트맵 가로·세로) 텍스트 → 날짜 → 나머지 순으로 서로 다른 컬럼을 고름
  const dimensionCandidates = [
    ...table.children.filter((c) => c.type === 'string'),
    ...table.children.filter((c) => c.type === 'date'),
  ];
  const usedDims = new Set<string>();

  for (const slot of ITEM_SPECS[type].slots) {
    // 선택 칸("구분" 등)은 비워 둠 — 같은 컬럼이 X축과 구분에 동시에 들어가지 않도록
    if (slot.kind === 'dimension' && slot.required && firstText) {
      const column = dimensionCandidates.find((c) => !usedDims.has(c.label)) ?? firstText;
      usedDims.add(column.label);
      bind[slot.key] = [
        column.type === 'date'
          ? { ref: columnRef(column.label), grain: DEFAULT_DATE_GRAIN }
          : { ref: columnRef(column.label), sort: 'asc' },
      ];
    }
    if (slot.kind === 'date' && firstDate) {
      bind[slot.key] = [{ ref: columnRef(firstDate.label), grain: slot.grain ?? DEFAULT_DATE_GRAIN }];
    }
    if (slot.kind === 'measure' && firstNumber) {
      bind[slot.key] = [{ ref: columnRef(firstNumber.label), agg: 'sum', digits: 2, color: DEFAULT_COLORS[0] }];
    }
  }
  return bind;
}

const WIDGET_DEFAULT_TITLES: Record<WidgetType, string> = { kpi: 'KPI', table: '요약 표', progress: '목표 달성률' };

export function createDefaultOptions(type: ChartType): EChartsOptions {
  if (type === 'pie') return createPieChartOptions();
  if (type === 'funnel') return createFunnelChartOptions();
  if (type === 'calendar') return createCalendarChartOptions();
  if (type === 'heatmap') return createHeatmapChartOptions();
  if (type === 'treemap') return createTreemapChartOptions();
  if (type === 'map') return createMapChartOptions();
  if (type === 'waterfall') return createWaterfallChartOptions();
  if (isEChartType(type)) return createAxisChartOptions(type);
  // ECharts 가 아닌 아이템은 제목만 사용
  return {
    title: { text: WIDGET_DEFAULT_TITLES[type], textStyle: { ...DEFAULT_TEXT_STYLE }, triggerEvent: false },
    legend: { show: false },
    series: [],
  };
}

export function createChartSettings(type: ChartType, source: string, bind: ItemBind = {}): ChartSettings {
  const params = ITEM_SPECS[type].params;
  return {
    type,
    source,
    bind,
    options: createDefaultOptions(type),
    ...(params ? { params: Object.fromEntries(params.map((p) => [p.key, null])) } : {}),
  };
}
