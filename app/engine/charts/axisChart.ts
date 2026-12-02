import { DEFAULT_COLORS, DEFAULT_NAME_TEXT_STYLE, DEFAULT_TEXT_STYLE } from "../default/echart-options.defaults";
import { CHART_FONT, CHART_INK, chartTooltip, withAlpha } from "./chartStyle";
import type { AggregatedRow } from "../types/aggregation.types";
import type { EChartsOptions, ResolvedChartConfig } from "../types/chart-config.types";
import type { Series, Xaxis, Yaxis } from "../types/echart-options.types";
import { numberFormatters } from "../utils/format";

type AxisChartType = 'bar' | 'line' | 'scatter';

/** 범주형 팔레트 색 수(8). 구분 값이 이보다 많으면 나머지는 "기타"로 묶음 (색을 반복하거나 새로 만들지 않음) */
const MAX_SERIES = DEFAULT_COLORS.length;
export const OTHER_SERIES = '기타';
/** "기타" 묶음은 범주색을 쓰지 않고 중립 회색 */
export const OTHER_COLOR = '#a1a1aa';

/** 차트에 그릴 시리즈 하나: 범례 이름, dataset 에서 값을 읽을 키, 색 */
interface SeriesDef {
  name: string;
  key: string;
  color?: string;
}

/**
 * 구분(시리즈) 차원으로 행을 펼침.
 * [{월, 카테고리, 매출}] → [{월, "s:의류": 10, "s:식품": 20}] + 시리즈 목록.
 * 색은 구분 값 이름 순서로 고정해(값 크기 순이 아님) 데이터가 바뀌어도 같은 항목은 같은 색을 유지.
 */
export function pivotBySeries(
  rows: AggregatedRow[],
  xKey: string,
  seriesKey: string,
  valueKey: string,
  /**
   * 합계·건수처럼 더할 수 있는 값인지.
   * - true: 해당 X에 값이 없는 구분은 0으로 채우고(그 달 매출 없음 = 0, 선·누적이 끊기지 않음), "기타"는 합계
   * - false(평균·최대·최소): 빈칸은 그대로 두고(0으로 채우면 왜곡), "기타"는 묶인 값들의 평균(근사)
   */
  additive = true,
  /** 사용자가 고른 항목별 색 (이름 → 색). 없으면 이름 순서대로 팔레트 색 */
  colorOverrides: Record<string, string> = {},
): { source: AggregatedRow[]; defs: SeriesDef[] } {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const name = String(row[seriesKey] ?? '');
    totals.set(name, (totals.get(name) ?? 0) + Number(row[valueKey] ?? 0));
  }

  // 8개를 넘으면 합계가 큰 7개만 남기고 나머지는 "기타"
  let kept = [...totals.keys()];
  const folded = kept.length > MAX_SERIES;
  if (folded) {
    kept = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, MAX_SERIES - 1).map(([name]) => name);
  }
  const keptSet = new Set(kept);
  // 이름 순 (숫자는 크기 순: 지점2 < 지점10)
  const names = kept.sort((a, b) => a.localeCompare(b, 'ko', { numeric: true }));
  if (folded) names.push(OTHER_SERIES);

  const keyOf = (name: string) => `s:${name}`;
  const byX = new Map<string, AggregatedRow>();
  const otherCount = new Map<string, number>();   // 더할 수 없는 값의 "기타" 평균 계산용
  for (const row of rows) {
    const x = String(row[xKey] ?? '');
    const raw = String(row[seriesKey] ?? '');
    const name = keptSet.has(raw) ? raw : OTHER_SERIES;
    const target = byX.get(x) ?? { [xKey]: x };
    const value = Number(row[valueKey] ?? 0);
    if (name === OTHER_SERIES && !additive) {
      const n = (otherCount.get(x) ?? 0) + 1;
      otherCount.set(x, n);
      const prev = Number(target[keyOf(name)] ?? 0);
      target[keyOf(name)] = prev + (value - prev) / n;   // 누적 평균
    } else {
      target[keyOf(name)] = Number(target[keyOf(name)] ?? 0) + value;
    }
    byX.set(x, target);
  }

  const source = [...byX.values()];
  if (additive) {
    for (const row of source) {
      for (const name of names) row[keyOf(name)] ??= 0;
    }
  }

  return {
    source,
    defs: names.map((name, i) => ({
      name,
      key: keyOf(name),
      color: colorOverrides[name] ?? (name === OTHER_SERIES && folded ? OTHER_COLOR : DEFAULT_COLORS[i % DEFAULT_COLORS.length]),
    })),
  };
}

/**
 * 막대 정렬·상위 N개.
 * - sizeKeys: 행의 크기 (값들의 합) — 정렬과 상위 N개 선택 기준
 * - foldKeys: 상위 N개 밖의 행을 "기타" 한 행으로 더할 값 키 (합계·건수처럼 더할 수 있는 값만).
 *   비어 있으면(평균 등) 나머지 행은 뺌
 */
export function sortAndTop(
  rows: AggregatedRow[],
  xKey: string,
  sizeKeys: string[],
  foldKeys: string[],
  { sort = 'none', topN }: { sort?: 'none' | 'desc' | 'asc'; topN?: number | null },
): AggregatedRow[] {
  const size = (row: AggregatedRow) => sizeKeys.reduce((a, k) => a + (Number(row[k]) || 0), 0);
  let out = [...rows];
  if (sort !== 'none') out.sort((a, b) => (sort === 'desc' ? size(b) - size(a) : size(a) - size(b)));
  const n = topN && topN > 0 ? Math.floor(topN) : null;
  if (n === null || out.length <= n) return out;

  // 상위 N개는 값 큰 순으로 고름 (정렬이 "원래 순서"여도 순서는 유지)
  const keep = new Set([...out].sort((a, b) => size(b) - size(a)).slice(0, n));
  const kept = out.filter((row) => keep.has(row));
  const rest = out.filter((row) => !keep.has(row));
  if (foldKeys.length === 0) return kept;
  const other: AggregatedRow = { [xKey]: OTHER_SERIES };
  for (const k of foldKeys) other[k] = rest.reduce((a, row) => a + (Number(row[k]) || 0), 0);
  return [...kept, other];
}

/**
 * 막대·라인·산점도.
 * 제목은 대시보드 패널 머리글(탭 이름)에 표시하므로 차트 안에서는 숨깁니다 (PNG 내보내기 때만 표시).
 * 눈금·격자는 옅게, 막대 끝은 4px 둥글게, 선은 2px, 시리즈가 2개 이상일 때만 범례를 표시합니다.
 * - 구분(시리즈) 차원이 있으면 그 값마다 막대·선을 나눔 (값은 첫 번째 측정값 하나)
 * - display.stacked: 시리즈를 위로 쌓기 (라인은 누적 영역), display.horizontal: 가로 막대
 */
export function buildAxisChart(
  type: AxisChartType,
  aggregated: AggregatedRow[],
  config: ResolvedChartConfig
): EChartsOptions {
  const { dataMapping, options, display } = config;
  const selectedDimensions = dataMapping.dimensions.filter(d => d.isSelected);
  const selectedMeasures = dataMapping.measures.filter(m => m.isSelected);

  const xDim = selectedDimensions.find(d => !d.isSeries);
  const seriesDim = selectedDimensions.find(d => d.isSeries);
  const dimensionKey = xDim?.label ?? xDim?.field ?? '';

  // 시리즈 목록과 dataset: 구분이 있으면 펼치고, 없으면 측정값마다 시리즈 하나
  let source: AggregatedRow[] = aggregated;
  let defs: SeriesDef[];
  const firstMeasure = selectedMeasures[0];
  if (seriesDim && firstMeasure) {
    const pivot = pivotBySeries(aggregated, dimensionKey, seriesDim.label ?? seriesDim.field, firstMeasure.label ?? firstMeasure.field, firstMeasure.agg === 'sum' || firstMeasure.agg === 'count', config.style?.colors?.byCategory);
    source = pivot.source;
    defs = pivot.defs;
  } else {
    defs = selectedMeasures.map(m => ({ name: m.label ?? m.field, key: m.label ?? m.field, color: m.color }));
  }

  // 막대 정렬·상위 N개, 라인 상위 N개 (X축이 날짜면 시간 순서를 지키기 위해 적용하지 않음)
  const sortable = type === 'bar' && ((display?.sort && display.sort !== 'none') || display?.topN);
  const lineTop = type === 'line' && display?.topN;
  if (!xDim?.grain && (sortable || lineTop)) {
    const isAdditive = (agg?: string) => agg === 'sum' || agg === 'count';
    // 크기 기준: 구분이 있으면 구분 값 합계(누적 막대 전체 높이), 없으면 첫 번째 값
    const sizeKeys = seriesDim ? defs.map((d) => d.key) : defs.slice(0, 1).map((d) => d.key);
    // 라인은 "기타" 점을 만들지 않고 나머지를 뺌 (선 위의 기타 한 점은 의미가 없음)
    const foldKeys = type === 'line'
      ? []
      : seriesDim
        ? isAdditive(firstMeasure?.agg) ? defs.map((d) => d.key) : []
        : selectedMeasures.filter((m) => isAdditive(m.agg)).map((m) => m.label ?? m.field);
    source = sortAndTop(source, dimensionKey, sizeKeys, foldKeys, type === 'line' ? { topN: display?.topN } : display);
  }

  const hasOtherRow = source.some((r) => r[dimensionKey] === OTHER_SERIES);
  const multiSeries = defs.length > 1;
  const stacked = Boolean(display?.stacked) && type !== 'scatter';
  const horizontal = Boolean(display?.horizontal) && type === 'bar';
  // 가로 막대에서는 값 축이 아래로 가므로 Y축 이름(값 이름)은 표시하지 않음
  const yName = horizontal ? '' : options?.yAxis?.name ?? '';

  // 서식: 숫자 형식, 범례 위치(자동 = 시리즈 2개 이상일 때 위), 값 라벨, 값 축 범위
  const style = config.style;
  const fmt = numberFormatters(style?.number);
  const legendMode = style?.legend ?? 'auto';
  const showLegend = legendMode === 'none' ? false : legendMode === 'auto' ? multiSeries : true;
  const legendBottom = legendMode === 'bottom';
  const valueLabels = Boolean(style?.valueLabels) && (type === 'bar' || type === 'line');
  const yMin = style?.yAxis?.min;
  const yMax = style?.yAxis?.max;

  const dataset = [{
    dimensions: [dimensionKey, ...defs.map(d => d.key)],
    source,
  }];

  const title = {
    text: options?.title.text ?? '',
    show: false,
    textStyle: { ...DEFAULT_TEXT_STYLE, ...options?.title.textStyle },
    triggerEvent: true
  };

  // 축 클릭으로 축 설정 창을 여는데, 가로 막대는 축 방향이 바뀌어 헷갈리므로 클릭을 끔 (설정은 ⚙ 버튼)
  const categoryAxis = {
    type: 'category',
    // 카테고리 축 이름은 눈금 라벨과 툴팁으로 충분해 표시하지 않음
    name: '',
    nameLocation: 'end',
    nameTextStyle: { ...DEFAULT_NAME_TEXT_STYLE, ...options?.xAxis?.nameTextStyle },
    triggerEvent: !horizontal,
    axisLine: { lineStyle: { color: CHART_INK.axisLine } },
    axisTick: { show: false },
    axisLabel: { color: CHART_INK.axisLabel, fontSize: 12, margin: 10, hideOverlap: true },
    // 가로 막대는 첫 항목이 맨 위에 오도록
    ...(horizontal ? { inverse: true } : {}),
  } as const;

  const valueAxis = {
    type: 'value',
    // 값 축 이름은 세로로 돌리지 않고 축 위쪽에 가로로 (숫자와 겹치지 않음)
    name: yName,
    nameLocation: 'end',
    nameGap: 14,
    nameTextStyle: {
      ...DEFAULT_NAME_TEXT_STYLE,
      ...options?.yAxis?.nameTextStyle,
      align: 'left',
      padding: [0, 0, 0, -2],
    },
    triggerEvent: !horizontal,
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: CHART_INK.axisLabel, fontSize: 12, formatter: (v: number) => fmt.short(v), hideOverlap: true },
    splitLine: { lineStyle: { color: CHART_INK.gridLine, type: 'dashed' } },
    ...(typeof yMin === 'number' ? { min: yMin } : {}),
    ...(typeof yMax === 'number' ? { max: yMax } : {}),
  } as const;

  const xAxis: Xaxis = { id: 'xAxis-main', ...(horizontal ? valueAxis : categoryAxis) };
  const yAxis: Yaxis = { id: 'yAxis-main', ...(horizontal ? categoryAxis : valueAxis) };

  const showSymbols = display?.points === 'show' ? true : display?.points === 'hide' ? false : source.length <= 24;
  const series: Series[] = defs.map(def => {
    const { name, key, color } = def;
    const base: Series = {
      type,
      name,
      encode: horizontal
        ? { x: key, y: dimensionKey, itemName: dimensionKey }
        : { x: dimensionKey, y: key, itemName: dimensionKey },
      itemStyle: { color },
      emphasis: { focus: 'series' },
      ...(stacked ? { stack: 'total' } : {}),
      // 값 라벨: 누적 막대는 조각 안쪽(흰 글자), 가로 막대는 오른쪽, 그 외는 위쪽
      ...(valueLabels
        ? {
            label: {
              show: true,
              position: type === 'bar' && stacked ? 'inside' : horizontal ? 'right' : 'top',
              color: type === 'bar' && stacked ? '#ffffff' : CHART_INK.label,
              fontSize: 11,
              formatter: (p: { value?: Record<string, unknown> }) => {
                const v = Number(p.value?.[key]);
                return Number.isFinite(v) && v !== 0 ? fmt.short(v) : '';
              },
            },
          }
        : {}),
    };

    if (type === 'bar') {
      // 상위 N개로 묶은 "기타" 막대는 개별 항목이 아니므로 중립 회색 (구분이 있으면 조각마다 구분 색을 유지)
      const barColor = (hasOtherRow && !seriesDim && color
        ? (p: { name?: string }) => (p.name === OTHER_SERIES ? OTHER_COLOR : color)
        : color) as string | undefined; // ECharts 는 색 자리에 함수도 받음
      return {
        ...base,
        barMaxWidth: 36,
        barGap: '20%',
        // 누적 막대는 조각 사이에 흰 간격, 아니면 막대 끝만 둥글게
        itemStyle: stacked
          ? { color: barColor, borderColor: CHART_INK.surface, borderWidth: 1 }
          : { color: barColor, borderRadius: horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0] },
      };
    }
    if (type === 'line') {
      // 면 채움(자동): 누적이면 시리즈마다 옅은 단색(누적 영역), 시리즈 하나면 그라데이션, 여러 개면 없음(겹쳐서 탁해짐)
      // "채움"을 고르면 여러 개여도 아주 옅게, "없음"이면 채우지 않음
      const areaStyle = !color || display?.area === 'hide'
        ? undefined
        : stacked
          ? { color: withAlpha(color, 0.22) }
          : multiSeries
            ? display?.area === 'show' ? { color: withAlpha(color, 0.1) } : undefined
            : {
                color: {
                  type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
                  colorStops: [{ offset: 0, color: withAlpha(color, 0.18) }, { offset: 1, color: withAlpha(color, 0) }],
                },
              };
      return {
        ...base,
        symbol: 'circle',
        symbolSize: 6,
        showSymbol: showSymbols,
        smooth: display?.smooth ? 0.35 : false,
        lineStyle: { width: 2, color },
        ...(areaStyle ? { areaStyle } : {}),
      };
    }
    // scatter
    return {
      ...base,
      symbolSize: 10,
      itemStyle: { color, opacity: 0.85, borderColor: '#ffffff', borderWidth: 1 },
    };
  });

  return {
    textStyle: { fontFamily: CHART_FONT },
    animationDuration: 400,
    dataset,
    title,
    grid: {
      left: 4,
      right: horizontal ? 24 : 16,
      top: (yName ? 36 : 16) + (showLegend && !legendBottom ? 24 : 0) + (valueLabels && !horizontal ? 8 : 0),
      bottom: showLegend && legendBottom ? 28 : 4,
      containLabel: true,
    },
    xAxis,
    yAxis,
    series,
    tooltip: chartTooltip({
      trigger: 'axis',
      axisPointer: { type: type === 'bar' ? 'shadow' : 'line' },
      valueFormatter: (v: unknown) => (typeof v === 'number' ? fmt.detail(v) : String(v ?? '')),
    }),
    // 범례: 자동이면 시리즈가 2개 이상일 때만 (하나면 패널 제목이 곧 시리즈 이름)
    legend: {
      show: showLegend,
      type: 'scroll',
      ...(legendBottom ? { bottom: 0, left: 'center' } : { top: 0, right: 0 }),
      icon: 'roundRect',
      itemWidth: 10,
      itemHeight: 10,
      textStyle: { color: CHART_INK.legend, fontSize: 12 },
    },
  };
}

export function createAxisChartOptions(type: AxisChartType): EChartsOptions {
  return {
      title: {
        text: `${type} Chart`,
        textStyle: { ...DEFAULT_TEXT_STYLE },
        triggerEvent: true
      },
      xAxis: {
        id: 'xAxis-main',
        type: 'category',
        name: '',
        nameLocation: 'end',
        nameTextStyle: { ...DEFAULT_NAME_TEXT_STYLE },
        triggerEvent: true
      },
      yAxis: {
        id: 'yAxis-main',
        type: 'value',
        name: '',
        nameLocation: 'end',
        nameTextStyle: { ...DEFAULT_NAME_TEXT_STYLE },
        triggerEvent: true
      },
      series: [],
      legend: { show: true },
      tooltip: { trigger: 'axis' }
  };
}
