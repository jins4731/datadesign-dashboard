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
  bar: ['xAxis', 'yAxis', 'series', 'title'],
  line: ['xAxis', 'yAxis', 'series', 'title'],
  scatter: ['xAxis', 'yAxis', 'series', 'title'],
  pie: ['series', 'title'],
  // 위젯은 제목 클릭(title)과 데이터 설정 버튼(series)으로 다이얼로그를 엶
  kpi: ['series', 'title'],
  table: ['series', 'title'],
  progress: ['series', 'title'],
};

