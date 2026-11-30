import type { IJsonModel, IJsonTabNode, IJsonTabSetNode } from "flexlayout-react";
import type { ChartType } from "~/engine/types/chart-config.types";

 export const json1 = {
      global: {},
      borders: [],
      layout: {
          type: "row",
          weight: 100,
          children: [
              {
                  type: "tabset",
                  weight: 50,
                  children: [
                      {
                          className:'item1',
                          type: "tab",
                          name: "Chart 1",
                          component: 'barChart',
                          config: {open: false}
                          // component: defaultItem || 'chart'
                      },
                      {
                          className:'item2',
                          type: "tab",
                          name: "Chart 2",
                          component: "barChart",
                          config: {open: false}
                          // component: defaultItem || 'chart'
                      }
                  ]
              },
              {
                  type: "tabset",
                  weight: 50,
                  children: [
                      {
                          className:'item3',
                          type: "tab",
                          name: "Chart 3",
                          component: "barChart",
                          config: {open: false}
                      }
                  ]
              }
          ]
      }
  };

export const json2 = {
      global: {},
      borders: [],
      layout: {
          type: "row",
          weight: 100,
          children: [
              {
                  type: "tabset",
                  weight: 50,
                  children: [
                      {
                          className:'item1',
                          type: "tab",
                          name: "BarChart 1",
                          component: 'barChart',
                          config: {open: false}
                          // component: defaultItem || 'chart'
                      }
                  ]
              },
              {
                  type: "tabset",
                  weight: 50,
                  children: [
                      {
                          className:'item2',
                          type: "tab",
                          name: "LineChart 1",
                          component: "barChart",
                          config: {open: false}
                      }
                  ]
              },
              {
                  type: "tabset",
                  weight: 50,
                  children: [
                      {
                          className:'item3',
                          type: "tab",
                          name: "PieChart 1",
                          component: "barChart",
                          config: {open: false}
                      }
                  ]
              }
          ]
      }
  };

export const baseChildren: IJsonModel['layout']['children'] = [
    {
        type: "tabset",
        weight: 50,
        children: [{
            className: "item1",
            type: "tab",
            name: "BarChart 1",
            component: "bar",  
            id: 'item1',
            config: { 
                open: false,
                type: 'bar',
                dimensions: [],
                measures: [] 
            }
        }]
    }
];

export function createTabSetItem(
  id: string,
  name: string,
  type: ChartType
) {
  return {
    type: "tabset",
    weight: 50,
    children: [
      {
        type: "tab",
        id,
        name,
        component: type,
      }
    ]
  };
}

export function createLayoutJson(
    items: IJsonModel['layout']['children']
): IJsonModel {
    return {
    global: {},
    borders: [],
    layout: {
      type: "row",
      weight: 100,
      children: [
        ...items
      ]
    }
  };
};

export function getNextIndexByType(
  items: IJsonModel["layout"]["children"],
  type: ChartType
) {
  let max = 0;
  let totalCount = 0;

  items.forEach(tabset => {
    (tabset as IJsonTabSetNode).children?.forEach(tab => {
        totalCount++;
        if ((tab as IJsonTabNode).component === type) { 
            const match = tab.name?.match(/\d+$/);
            if (match) {
                max = Math.max(max, Number(match[0]));
            }
        }
    });
  });

  return {
    next: max + 1,
    totalCount
  }
}

export function getNextIndexFromLayout(
  layout: IJsonModel["layout"],
  type: ChartType
) {
  let max = 0;

  const walk = (node: any) => {
    if (!node) return;

    if (node.type === "tab" && node.component === type && node.id) {
      const match = node.id.match(/(\d+)$/);
      if (match) {
        max = Math.max(max, Number(match[1]));
      }
    }

    if (node.children) {
      node.children.forEach(walk);
    }
  };

  walk(layout);
  return max + 1;
}

/**
 * 레이아웃이 세로·가로로 패널을 몇 개 쌓았는지 계산.
 * flexlayout 은 루트 row 가 가로 배치이고, 중첩될 때마다 세로 ↔ 가로가 번갈아 바뀝니다.
 * - 가로 row: 높이는 자식 중 최대, 너비는 자식 합
 * - 세로 row: 높이는 자식 합, 너비는 자식 중 최대
 */
export function measureLayout(layout: IJsonModel["layout"]): { rows: number; cols: number } {
  const walk = (node: any, horizontal: boolean): { rows: number; cols: number } => {
    if (!node) return { rows: 0, cols: 0 };
    if (node.type === "tabset") return { rows: 1, cols: 1 };
    const kids = (node.children ?? []).map((child: any) => walk(child, !horizontal));
    if (kids.length === 0) return { rows: 0, cols: 0 };
    const sum = (key: "rows" | "cols") => kids.reduce((total: number, k: { rows: number; cols: number }) => total + k[key], 0);
    const max = (key: "rows" | "cols") => Math.max(...kids.map((k: { rows: number; cols: number }) => k[key]));
    return horizontal ? { rows: max("rows"), cols: sum("cols") } : { rows: sum("rows"), cols: max("cols") };
  };
  return walk(layout, true);
}
