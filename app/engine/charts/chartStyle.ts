/**
 * 차트 공통 스타일 (라이트 테마 기준).
 * 글자는 시리즈 색이 아닌 회색 계열 잉크로, 축·격자는 데이터보다 눈에 덜 띄게 둡니다.
 */
import { formatNumber } from "../utils/format";

export const CHART_FONT = '"Pretendard Variable", Pretendard, system-ui, sans-serif';

export const CHART_INK = {
  /** 본문 수준 글자 (라벨) */
  label: '#3f3f46',      // zinc-700
  /** 축 눈금 글자 */
  axisLabel: '#71717a',  // zinc-500
  legend: '#52525b',     // zinc-600
  axisLine: '#e4e4e7',   // zinc-200
  gridLine: '#f0f0f2',
  /** 파이 조각 사이 간격 등 배경색 */
  surface: '#ffffff',
};

/** 순차 팔레트(크기): 브랜드 바이올렛 한 색, 옅음 → 진함. 달력·히트맵 공용 */
export const SEQUENTIAL_VIOLET = ['#ebe6fc', '#b7a6f1', '#8a6fe8', '#6a4ce2', '#47309f'];
/** 값이 없는 칸 */
export const EMPTY_CELL = '#f4f4f5';

/** 툴팁: 흰 카드 + 천 단위 구분 숫자 */
export function chartTooltip(extra: { trigger: 'item' | 'axis'; [key: string]: unknown }) {
  return {
    backgroundColor: '#ffffff',
    borderColor: '#e4e4e7',
    borderWidth: 1,
    padding: [8, 12],
    textStyle: { color: '#18181b', fontSize: 12, fontFamily: CHART_FONT },
    extraCssText: 'border-radius: 10px; box-shadow: 0 6px 20px rgba(24, 24, 27, 0.08);',
    valueFormatter: (v: unknown) => (typeof v === 'number' ? formatNumber(v) : String(v ?? '')),
    ...extra,
  };
}

/** "#6a4ce2" + 0.2 → "rgba(106, 76, 226, 0.2)" (면 채움 그라데이션용) */
export function withAlpha(hex: string, alpha: number) {
  const m = hex.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return hex;
  const [r, g, b] = m.slice(1).map((h) => parseInt(h, 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** 툴팁 formatter 로 HTML 을 직접 만들 때 엑셀 값(이름 등)을 그대로 넣지 않도록 */
export function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
