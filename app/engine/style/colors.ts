import { DEFAULT_COLORS } from "../default/echart-options.defaults";
import { pivotBySeries } from "../charts/axisChart";
import { DEFAULT_CUSTOM_SCHEME_COLOR, DEFAULT_SCHEME, type SequentialScheme } from "../charts/chartStyle";
import { toTreeNodes } from "../charts/treemapChart";
import { WATERFALL_COLORS } from "../charts/waterfallChart";
import type { ResolveResult } from "../resolve";
import type { ChartSettings } from "../types/chart-config.types";
import { aggregateRows } from "../utils/aggregateRows";

/**
 * 차트가 "무엇을" 칠하는지 = 설정 창 [표시·색상] 탭의 색상 칸이 무엇을 보여줄지.
 * 기본 색은 각 차트 빌더와 같은 함수(pivotBySeries, toTreeNodes …)로 계산해 창과 차트가 어긋나지 않게 함.
 */
export type ColorTarget =
  /** 값(측정값)마다 한 색: 막대·라인·산점도 (구분 없음). 색은 bind[slotKey][index].color 에 저장 */
  | { mode: 'value'; slotKey: string; values: { index: number; label: string; color: string }[] }
  /** 항목(이름)마다 한 색: 파이·구분·트리맵(하위 분류 있음). style.colors.byCategory */
  | { mode: 'category'; categories: { name: string; color: string }[] }
  /** 한 색: 퍼널·트리맵(하위 분류 없음)·KPI·목표 진행. style.colors.single */
  | { mode: 'single'; color: string }
  /** 색 계열(옅음→진함): 히트맵·달력·지도. style.colors.scheme */
  | { mode: 'scheme'; scheme: SequentialScheme; schemeColor: string }
  /** 증가·감소·합계: 워터폴. style.colors.waterfall */
  | { mode: 'waterfall'; colors: { increase: string; decrease: string; total: string } }
  | { mode: 'none' };

/** 항목별 색 목록이 너무 길면 창이 끝없이 길어지므로 앞쪽만 */
export const MAX_COLOR_CATEGORIES = 24;

type ColorSettings = Pick<ChartSettings, 'type' | 'bind' | 'style'>;

export function getColorTarget(settings: ColorSettings, resolved: ResolveResult | undefined): ColorTarget {
  const colors = settings.style?.colors ?? {};

  switch (settings.type) {
    case 'table':
      return { mode: 'none' };
    case 'kpi':
    case 'progress':
    case 'funnel':
      return { mode: 'single', color: colors.single ?? DEFAULT_COLORS[0] };
    case 'heatmap':
    case 'calendar':
    case 'map':
      return { mode: 'scheme', scheme: colors.scheme ?? DEFAULT_SCHEME, schemeColor: colors.schemeColor ?? DEFAULT_CUSTOM_SCHEME_COLOR };
    case 'waterfall':
      return { mode: 'waterfall', colors: { ...WATERFALL_COLORS, ...colors.waterfall } };
  }

  const ok = resolved?.ok ? resolved : null;
  const dims = ok?.config.dataMapping.dimensions.filter((d) => d.isSelected) ?? [];
  const measures = ok?.config.dataMapping.measures.filter((m) => m.isSelected) ?? [];
  const keyOf = (f: { label?: string; field: string }) => f.label ?? f.field;

  if (settings.type === 'pie') {
    if (!ok || !dims[0] || !measures[0]) return { mode: 'category', categories: [] };
    const rows = aggregateRows(ok.data, dims, measures);
    const names = rows.map((r) => String(r[keyOf(dims[0])] ?? ''));
    return {
      mode: 'category',
      categories: names.map((name, i) => ({ name, color: colors.byCategory?.[name] ?? DEFAULT_COLORS[i % DEFAULT_COLORS.length] })),
    };
  }

  if (settings.type === 'treemap') {
    const [group, sub] = dims;
    if (!sub) return { mode: 'single', color: colors.single ?? DEFAULT_COLORS[0] };
    if (!ok || !group || !measures[0]) return { mode: 'category', categories: [] };
    const rows = aggregateRows(ok.data, dims, measures.slice(0, 1));
    const nodes = toTreeNodes(rows, keyOf(group), keyOf(sub), keyOf(measures[0]), colors);
    return { mode: 'category', categories: nodes.map((n) => ({ name: n.name, color: n.itemStyle?.color ?? DEFAULT_COLORS[0] })) };
  }

  // 막대·라인·산점도: 구분이 있으면 구분 값별, 없으면 값별
  const seriesDim = dims.find((d) => d.isSeries);
  const xDim = dims.find((d) => !d.isSeries);
  if (seriesDim) {
    if (!ok || !xDim || !measures[0]) return { mode: 'category', categories: [] };
    const first = measures[0];
    const rows = aggregateRows(ok.data, dims, [first]);
    const { defs } = pivotBySeries(
      rows,
      keyOf(xDim),
      keyOf(seriesDim),
      keyOf(first),
      first.agg === 'sum' || first.agg === 'count',
      colors.byCategory,
    );
    return { mode: 'category', categories: defs.map((d) => ({ name: d.name, color: d.color ?? DEFAULT_COLORS[0] })) };
  }

  const values = settings.bind.values ?? [];
  return {
    mode: 'value',
    slotKey: 'values',
    values: values.map((v, i) => ({
      index: i,
      label: measures[i] ? keyOf(measures[i]) : `값 ${i + 1}`,
      color: v.color ?? DEFAULT_COLORS[i % DEFAULT_COLORS.length],
    })),
  };
}
