import type { ChartType, EChartsOptions } from "../types/chart-config.types";
import { withAlpha } from "./chartStyle";

/** 선택하지 않은 값의 불투명도 */
const DIM = 0.3;

const dimColor = (color: unknown, keep: boolean) =>
  keep || typeof color !== "string" || !color.startsWith("#") ? color : withAlpha(color, DIM);

type Node = { name?: string; itemStyle?: Record<string, unknown>; children?: Node[] };

/** 트리맵 칸과 그 하위 칸을 흐리게 */
function dimTree(node: Node, keep: boolean): Node {
  return {
    ...node,
    itemStyle: node.itemStyle && { ...node.itemStyle, color: dimColor(node.itemStyle.color, keep), borderColor: dimColor(node.itemStyle.borderColor, keep) },
    children: node.children?.map((child) => dimTree(child, keep)),
  };
}

/**
 * 차트끼리 연동: 클릭한 차트 자신은 거르지 않고, 고른 값만 그대로 두고 나머지를 흐리게.
 * 라인은 고른 항목에 세로 기준선. (산점도·워터폴·달력은 그대로)
 */
export function highlightSelection(option: EChartsOptions, type: ChartType, selected: string | undefined): EChartsOptions {
  if (!selected) return option;
  const series = (Array.isArray(option.series) ? option.series : [option.series]) as any[];

  const next = series.map((s, i) => {
    if (!s) return s;
    if (type === "bar" && typeof s.itemStyle?.color === "string") {
      const color = s.itemStyle.color as string;
      // 막대는 데이터셋으로 그려 칸마다 스타일을 줄 수 없으므로 색 함수로
      return { ...s, itemStyle: { ...s.itemStyle, color: (p: { name: string }) => (p.name === selected ? color : withAlpha(color, DIM)) } };
    }
    if ((type === "pie" || type === "funnel" || type === "map") && Array.isArray(s.data)) {
      return {
        ...s,
        data: s.data.map((d: any) =>
          d?.name === selected ? d : { ...d, itemStyle: { ...d?.itemStyle, opacity: DIM } },
        ),
      };
    }
    if (type === "line" && i === 0) {
      // 라인은 칸별로 흐리게 할 수 없어, 고른 X축 항목에 세로 기준선
      // (점이 눈금 위에 놓여 시작·끝이 같은 띠는 폭이 0이 되므로 선으로)
      return {
        ...s,
        markLine: {
          silent: true,
          symbol: "none",
          label: { show: false },
          lineStyle: { color: "#6a4ce2", type: "solid", width: 2, opacity: 0.45 },
          data: [{ xAxis: selected }],
        },
      };
    }
    if (type === "treemap" && Array.isArray(s.data)) {
      return { ...s, data: s.data.map((node: Node) => dimTree(node, node.name === selected)) };
    }
    return s;
  });

  return { ...option, series: next } as EChartsOptions;
}
