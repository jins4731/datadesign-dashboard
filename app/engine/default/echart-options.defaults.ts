import type { ActiveOption } from "~/features/datavisualization/pages/visualization";
import type { ChartType } from "../types/chart-config.types";
import type { PartialTextStyle, TextStyle } from "../types/echart-options.types";

/** 라이트 테마(흰 배경) 기준 차트 글자색 */
export const DEFAULT_TEXT_STYLE: TextStyle = {
  color: '#18181b',   // zinc-900
  fontWeight: 'bolder',
  fontFamily: 'sans-serif',
  fontSize: 18,
};

export const DEFAULT_NAME_TEXT_STYLE: PartialTextStyle = {
  color: '#52525b',   // zinc-600
  fontSize: 12
};

/**
 * 다크 테마 시절 기본 글자색. 저장된 대시보드에 이 값이 남아 있으면 흰 배경에서 안 보이므로
 * 불러올 때 현재 기본값으로 바꿉니다 (savedDashboard.ts).
 */
export const LEGACY_DARK_TEXT_COLORS = ['#eeeeee'];

/**
 * 범주형 팔레트 (흰 배경 기준). 브랜드 색 바이올렛을 1번에 두고,
 * 색각 이상(CVD)·일반 시각 모두 인접 색이 구분되도록 순서를 검증한 값입니다 (dataviz validate_palette, light).
 * 주황·청록·노랑·분홍은 흰 배경 대비가 3:1 미만이라 파이 라벨 등 텍스트 표시를 함께 유지합니다.
 * 순서를 바꾸면 다시 검증하세요: 바이올렛 바로 옆에 파랑을 두면 구분이 안 됩니다.
 */
export const DEFAULT_COLORS = [
  '#6a4ce2', // violet
  '#f47230', // orange
  '#257de0', // blue
  '#00b894', // aqua
  '#f2a600', // yellow
  '#ee7fac', // magenta
  '#008a17', // green
  '#ec4647', // red
];

export const CHART_OPTION_SUPPORT: Record<ChartType, ActiveOption['componentType'][]> = {
  // 'style' = 설정 창의 [표시·색상] 탭이 있는 항목 (없으면 [데이터] 탭만). 'xAxis'·'yAxis' = 축 클릭으로 설정 창을 엶
  bar: ['xAxis', 'yAxis', 'series', 'style'],
  line: ['xAxis', 'yAxis', 'series', 'style'],
  scatter: ['xAxis', 'yAxis', 'series', 'style'],
  pie: ['series', 'style'],
  funnel: ['series', 'style'],
  calendar: ['series', 'style'],
  heatmap: ['series', 'style'],
  treemap: ['series', 'style'],
  map: ['series', 'style'],
  // X축은 항목 순서라 설정할 것이 없고, Y축 이름만 바꿀 수 있음
  waterfall: ['yAxis', 'series', 'style'],
  // 'series' = 항목 설정(제목·데이터) 창. 모든 항목은 패널 머리글의 설정 버튼으로도 엶
  kpi: ['series', 'style'],
  table: ['series'],
  progress: ['series', 'style'],
};

