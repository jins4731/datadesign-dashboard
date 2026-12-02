import { DEFAULT_COLORS, DEFAULT_TEXT_STYLE } from "../default/echart-options.defaults";
import { CHART_FONT, CHART_INK, chartTooltip, escapeHtml } from "./chartStyle";
import type { AggregatedRow } from "../types/aggregation.types";
import type { EChartsOptions, ResolvedChartConfig } from "../types/chart-config.types";
import type { Series } from "../types/echart-options.types";
import { numberFormatters } from "../utils/format";

/** 범주형 팔레트 색 수. 상위 분류가 이보다 많으면 합계 상위 7개 + "기타" */
const MAX_GROUPS = DEFAULT_COLORS.length;
export const OTHER_GROUP = '기타';
/** "기타" 묶음은 범주색을 쓰지 않고 회색 */
const OTHER_COLOR = '#a1a1aa';

export interface TreeNode {
  name: string;
  value: number;
  children?: TreeNode[];
  itemStyle?: { color: string; [key: string]: unknown };
}

/**
 * 집계 행 → 트리맵 노드.
 * - 하위 분류가 없으면 평평한 목록 (색은 한 가지 — 면적과 라벨로 구분)
 * - 있으면 상위 분류마다 범주색, 하위 분류는 부모 색을 이어받음. 상위가 8개를 넘으면 합계 상위 7개 + "기타"(회색)
 * 음수·0 은 면적으로 표현할 수 없어 제외합니다.
 */
export function toTreeNodes(
  rows: AggregatedRow[],
  groupKey: string,
  subKey: string | null,
  valueKey: string,
  /** 사용자가 고른 색: 하위 분류가 없으면 single, 있으면 상위 분류 이름별 byCategory */
  colors: { single?: string; byCategory?: Record<string, string> } = {},
): TreeNode[] {
  const positive = rows
    .map((r) => ({ group: String(r[groupKey] ?? ''), sub: subKey ? String(r[subKey] ?? '') : '', value: Number(r[valueKey]) }))
    .filter((r) => Number.isFinite(r.value) && r.value > 0);

  if (!subKey) {
    const color = colors.single ?? DEFAULT_COLORS[0];
    return positive.map((r) => ({ name: r.group, value: r.value, itemStyle: { color } }));
  }

  const totals = new Map<string, number>();
  for (const r of positive) totals.set(r.group, (totals.get(r.group) ?? 0) + r.value);

  let kept = [...totals.keys()];
  const folded = kept.length > MAX_GROUPS;
  if (folded) {
    kept = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, MAX_GROUPS - 1).map(([name]) => name);
  }
  const keptSet = new Set(kept);
  // 색은 이름 순으로 고정 (데이터가 바뀌어도 같은 분류는 같은 색)
  const colorOf = new Map(
    [...kept].sort((a, b) => a.localeCompare(b, 'ko', { numeric: true })).map((name, i) => [name, DEFAULT_COLORS[i]]),
  );

  const groups = new Map<string, Map<string, number>>();
  for (const r of positive) {
    const group = keptSet.has(r.group) ? r.group : OTHER_GROUP;
    const children = groups.get(group) ?? new Map<string, number>();
    children.set(r.sub, (children.get(r.sub) ?? 0) + r.value);
    groups.set(group, children);
  }

  return [...groups.entries()].map(([name, children]) => {
    const color = colors.byCategory?.[name] ?? colorOf.get(name) ?? OTHER_COLOR;
    // 하위 칸은 부모 색 + 흰 테두리로 나눔
    const nodes = [...children.entries()].map(([sub, value]) => ({
      name: sub,
      value,
      itemStyle: { color, borderColor: '#ffffff', borderWidth: 1 },
    }));
    return {
      name,
      value: nodes.reduce((a, n) => a + n.value, 0),
      // 위쪽 이름 띠(upperLabel)는 부모 칸의 테두리 영역에 그려지므로 테두리를 부모 색으로
      itemStyle: { color, borderColor: color, borderWidth: 2, gapWidth: 0 },
      children: nodes,
    };
  });
}

/**
 * 트리맵: 비중을 면적으로. 조각이 많아 파이로는 읽기 어려울 때.
 * 칸 사이 2px 흰 간격, 칸 안에 이름·값을 직접 표시하고(색만으로 구분하지 않음), 툴팁에 전체 대비 비율.
 */
export function buildTreemapChart(aggregated: AggregatedRow[], config: ResolvedChartConfig): EChartsOptions {
  const { dataMapping, options } = config;
  const [groupDim, subDim] = dataMapping.dimensions.filter((d) => d.isSelected);
  const measure = dataMapping.measures.find((m) => m.isSelected);

  const title = {
    text: options?.title.text ?? '',
    show: false,
    textStyle: { ...DEFAULT_TEXT_STYLE, ...options?.title.textStyle },
    triggerEvent: true,
  };

  if (!groupDim || !measure) {
    return { title, legend: { show: false }, series: [] };
  }

  const valueKey = measure.label ?? measure.field;
  const fmt = numberFormatters(config.style?.number);
  const nodes = toTreeNodes(
    aggregated,
    groupDim.label ?? groupDim.field,
    subDim ? subDim.label ?? subDim.field : null,
    valueKey,
    config.style?.colors ?? {},
  );
  const total = nodes.reduce((a, n) => a + n.value, 0);
  const nested = Boolean(subDim);
  const pctOf = (v: number) => (total > 0 ? `${((v / total) * 100).toFixed(1)}%` : '-');

  const series: Series[] = [{
    type: 'treemap',
    name: valueKey,
    data: nodes,
    left: 4,
    right: 4,
    top: 4,
    bottom: 4,
    roam: false,
    nodeClick: false,
    breadcrumb: { show: false },
    label: {
      show: true,
      color: '#ffffff',
      fontSize: 12,
      lineHeight: 16,
      overflow: 'truncate',
      formatter: (p: { name: string; value: number }) => `{name|${p.name}}\n${fmt.short(p.value)}`,
      rich: { name: { fontWeight: 'bold', color: '#ffffff', fontSize: 12 } },
    },
    upperLabel: { show: false },
    levels: [
      // levels[0] = 보이지 않는 루트. gapWidth = 상위 칸 사이 흰 간격
      { itemStyle: { borderColor: CHART_INK.surface, borderWidth: 0, gapWidth: nested ? 3 : 2 } },
      // levels[1] = 상위 분류. 하위 분류가 있으면 이름·합계를 칸 위쪽 띠에 표시
      ...(nested
        ? [{
            upperLabel: {
              show: true,
              height: 22,
              color: '#ffffff',
              fontSize: 12,
              overflow: 'truncate',
              formatter: (p: { name: string; value: number }) => `{name|${p.name}}  ${fmt.short(p.value)}`,
              rich: { name: { fontWeight: 'bold', color: '#ffffff', fontSize: 12 } },
            },
          }]
        : []),
    ],
    itemStyle: { borderRadius: 3 },
    emphasis: { itemStyle: { borderColor: CHART_INK.label } },
  }];

  return {
    textStyle: { fontFamily: CHART_FONT },
    animationDuration: 400,
    title,
    series,
    tooltip: chartTooltip({
      trigger: 'item',
      formatter: (p: { treePathInfo?: { name: string }[]; value: number; marker: string }) => {
        const path = (p.treePathInfo ?? []).slice(1).map((n) => escapeHtml(n.name)).join(' › ');
        return `${path}<br/>${p.marker}${fmt.detail(p.value)}  (전체의 ${pctOf(p.value)})`;
      },
    }),
    legend: { show: false },
  };
}

export function createTreemapChartOptions(): EChartsOptions {
  return {
    title: { text: '트리맵', textStyle: { ...DEFAULT_TEXT_STYLE }, triggerEvent: true },
    series: [],
    legend: { show: false },
    tooltip: { trigger: 'item' },
  };
}
