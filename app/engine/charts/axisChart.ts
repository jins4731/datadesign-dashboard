import { DEFAULT_NAME_TEXT_STYLE, DEFAULT_TEXT_STYLE } from "../default/echart-options.defaults";
import { CHART_FONT, CHART_INK, chartTooltip, withAlpha } from "./chartStyle";
import type { AggregatedRow } from "../types/aggregation.types";
import type { EChartsOptions, ResolvedChartConfig } from "../types/chart-config.types";
import type { Series, Xaxis, Yaxis } from "../types/echart-options.types";
import { formatCompact } from "../utils/format";

type AxisChartType = 'bar' | 'line' | 'scatter';

/**
 * 막대·라인·산점도.
 * 제목은 대시보드 패널 머리글(탭 이름)에 표시하므로 차트 안에서는 숨깁니다 (PNG 내보내기 때만 표시).
 * 눈금·격자는 옅게, 막대 끝은 4px 둥글게, 선은 2px, 시리즈가 2개 이상일 때만 범례를 표시합니다.
 */
export function buildAxisChart(
  type: AxisChartType,
  aggregated: AggregatedRow[],
  config: ResolvedChartConfig
): EChartsOptions {
  const { dataMapping, options } = config;
  const selectedDimensions = dataMapping.dimensions.filter(d => d.isSelected);
  const selectedMeasures = dataMapping.measures.filter(m => m.isSelected);

  const dimensionKey = selectedDimensions[0]?.label ?? selectedDimensions[0]?.field ?? '';
  const measureKeys = selectedMeasures.map(m => m.label ?? m.field);
  const multiSeries = selectedMeasures.length > 1;
  const yName = options?.yAxis?.name ?? '';

  const dataset = [{
    dimensions: [dimensionKey, ...measureKeys],
    source: aggregated
  }];

  const title = {
    text: options?.title.text ?? '',
    show: false,
    textStyle: { ...DEFAULT_TEXT_STYLE, ...options?.title.textStyle },
    triggerEvent: true
  };

  const xAxis: Xaxis = {
    id: 'xAxis-main',
    type: 'category',
    // X축 이름은 눈금 라벨과 툴팁으로 충분해 표시하지 않음 (축 이름 설정은 Y축처럼 필요할 때 다시 쓸 수 있게 보존)
    name: '',
    nameLocation: 'end',
    nameTextStyle: { ...DEFAULT_NAME_TEXT_STYLE, ...options?.xAxis?.nameTextStyle },
    triggerEvent: true,
    axisLine: { lineStyle: { color: CHART_INK.axisLine } },
    axisTick: { show: false },
    axisLabel: { color: CHART_INK.axisLabel, fontSize: 12, margin: 10, hideOverlap: true },
  };

  const yAxis: Yaxis = {
    id: 'yAxis-main',
    type: 'value',
    // Y축 이름은 세로로 돌리지 않고 축 위쪽에 가로로 (숫자와 겹치지 않음)
    name: yName,
    nameLocation: 'end',
    nameGap: 14,
    nameTextStyle: {
      ...DEFAULT_NAME_TEXT_STYLE,
      ...options?.yAxis?.nameTextStyle,
      align: 'left',
      padding: [0, 0, 0, -2],
    },
    triggerEvent: true,
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: CHART_INK.axisLabel, fontSize: 12, formatter: formatCompact },
    splitLine: { lineStyle: { color: CHART_INK.gridLine, type: 'dashed' } },
  };

  const showSymbols = aggregated.length <= 24;
  const series: Series[] = selectedMeasures.map(m => {
    const name = m.label ?? m.field;
    const color = m.color;
    const base: Series = {
      type,
      name,
      encode: { x: dimensionKey, y: name, itemName: dimensionKey },
      itemStyle: { color },
      emphasis: { focus: 'series' },
    };

    if (type === 'bar') {
      return {
        ...base,
        barMaxWidth: 36,
        barGap: '20%',
        itemStyle: { color, borderRadius: [4, 4, 0, 0] },
      };
    }
    if (type === 'line') {
      return {
        ...base,
        symbol: 'circle',
        symbolSize: 6,
        showSymbol: showSymbols,
        lineStyle: { width: 2, color },
        // 시리즈가 하나일 때만 옅은 면 채움 (여러 개면 겹쳐서 탁해짐)
        ...(multiSeries || !color ? {} : {
          areaStyle: {
            color: {
              type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [{ offset: 0, color: withAlpha(color, 0.18) }, { offset: 1, color: withAlpha(color, 0) }],
            },
          },
        }),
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
    grid: { left: 4, right: 16, top: (yName ? 36 : 16) + (multiSeries ? 24 : 0), bottom: 4, containLabel: true },
    xAxis,
    yAxis,
    series,
    tooltip: chartTooltip({ trigger: 'axis', axisPointer: { type: type === 'bar' ? 'shadow' : 'line' } }),
    // 범례는 시리즈가 2개 이상일 때만 (하나면 패널 제목이 곧 시리즈 이름)
    legend: {
      show: multiSeries,
      top: 0,
      right: 0,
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
