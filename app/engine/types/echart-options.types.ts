/* ---------- 공통 타입 ---------- */

export type FontWeight = 'normal' | 'bolder' | 'lighter';
export type FontFamily =
  | 'sans-serif'
  | 'serif'
  | 'monospace'
  | 'Arial'
  | 'Courier New';
export type AxisType = 'value' | 'category' | 'time' | 'log';
export type LocationType = 'start' | 'middle' | 'end';

export interface TextStyle {
  color: string;
  fontWeight: FontWeight;
  fontFamily: FontFamily;
  fontSize: number;
}

export interface PartialTextStyle {
  [key: string]: unknown;
  color?: string;
  fontSize?: number;
}

export interface AxisLabel {
  [key: string]: unknown;
  show?: boolean;
  rotate?: number;
}

/* ---------- ECharts 옵션 ---------- */

export interface Dataset {
  dimensions: string[];
  source: Record<string, any>;
}

export interface Title {
  /** ECharts 의 나머지 옵션(axisLabel, splitLine, itemStyle 등)도 그대로 전달 */
  [key: string]: unknown;
  text: string;
  textStyle?: TextStyle;
  subtext?: string;
  subtextStyle?: TextStyle;
  triggerEvent: boolean;
}

export interface Tooltip {
  /** ECharts 의 나머지 옵션(axisLabel, splitLine, itemStyle 등)도 그대로 전달 */
  [key: string]: unknown;
  trigger: 'item' | 'axis' | 'none';
}

export interface Legend {
  /** ECharts 의 나머지 옵션(axisLabel, splitLine, itemStyle 등)도 그대로 전달 */
  [key: string]: unknown;
  show: boolean;
}

export interface Xaxis {
  /** ECharts 의 나머지 옵션(axisLabel, splitLine, itemStyle 등)도 그대로 전달 */
  [key: string]: unknown;
  id: string;
  type: AxisType;
  name: string;
  nameLocation: LocationType;
  nameTextStyle: PartialTextStyle;
  axisLabel?: AxisLabel;
  triggerEvent: boolean;
}

 export interface Yaxis {
  /** ECharts 의 나머지 옵션(axisLabel, splitLine, itemStyle 등)도 그대로 전달 */
  [key: string]: unknown;
  id: string;
  type: AxisType;
  name: string;
  nameLocation: LocationType;
  nameTextStyle: PartialTextStyle;
  axisLabel?: AxisLabel;
  triggerEvent: boolean;
}

export interface Series {
  /** ECharts 의 나머지 옵션(axisLabel, splitLine, itemStyle 등)도 그대로 전달 */
  [key: string]: unknown;
  type: string;
  name: string;
  encode?: {
    x: string;
    y: string;
    itemName: string;
    tooltip?: string[];
  };
  colorBy?: 'series' | 'data';
  itemStyle?: {
    /** borderWidth, borderRadius 등 나머지 ECharts itemStyle 옵션 */
    [key: string]: unknown;
    color?: string;
    borderType?: 'solid' | 'dashed' | 'dotted';
    borderColor?: string;
  };
}

export interface PieSeries {
  /** ECharts 의 나머지 옵션(axisLabel, splitLine, itemStyle 등)도 그대로 전달 */
  [key: string]: unknown;
  type: 'pie';
  radius?: string | [string, string];
  data: PieDataItem[];
}

export type PieDataItem = {
  name: string;
  value: number;
  itemStyle?: {
    color?: string;
  }
}