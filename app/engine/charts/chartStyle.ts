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

/**
 * 순차 팔레트(크기): 한 색상의 옅음 → 진함. 달력·히트맵·지도에서 "색 계열"로 고름.
 * 각 계열의 4번째 단계는 범주형 팔레트(DEFAULT_COLORS)의 같은 색상.
 */
export const SEQUENTIAL_SCHEMES = {
  violet: { label: '보라', colors: ['#ebe6fc', '#b7a6f1', '#8a6fe8', '#6a4ce2', '#47309f'] },
  blue: { label: '파랑', colors: ['#e4effc', '#a9cbf3', '#6ba6ea', '#257de0', '#1a5ca8'] },
  green: { label: '초록', colors: ['#e3f5e6', '#a3dcad', '#5bbf6c', '#1f9a33', '#0b6b1c'] },
  orange: { label: '주황', colors: ['#fdeee5', '#f9c4a3', '#f6995f', '#f47230', '#b84d17'] },
  gray: { label: '회색', colors: ['#f4f4f5', '#d4d4d8', '#a1a1aa', '#71717a', '#3f3f46'] },
} as const;
/** 기본 5가지 + 사용자가 고른 색으로 만드는 계열('custom') */
export type SequentialScheme = keyof typeof SEQUENTIAL_SCHEMES | 'custom';
export const DEFAULT_SCHEME: SequentialScheme = 'violet';
export const DEFAULT_CUSTOM_SCHEME_COLOR = '#0f766e';

/** 두 hex 색을 t(0~1) 비율로 섞음 */
function mixHex(a: string, b: string, t: number) {
  const pa = a.match(/[0-9a-f]{2}/gi)!.map((h) => parseInt(h, 16));
  const pb = b.match(/[0-9a-f]{2}/gi)!.map((h) => parseInt(h, 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

/**
 * 색 하나 → 순차 팔레트 5단계 (옅음 → 진함). 흰색과 섞어 옅은 단계를, 검정과 섞어 가장 진한 단계를 만들고
 * 4번째 단계가 고른 색 그대로 (기본 계열과 같은 구조)
 */
export function rampFrom(color: string): string[] {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return [...SEQUENTIAL_SCHEMES.violet.colors];
  return [mixHex(color, '#ffffff', 0.88), mixHex(color, '#ffffff', 0.6), mixHex(color, '#ffffff', 0.3), color.toLowerCase(), mixHex(color, '#000000', 0.32)];
}

/** 팔레트 단계 사이를 t(0~1) 위치에서 보간한 색 (visualMap 연속형과 같은 방식) */
export function colorAt(ramp: string[], t: number) {
  const x = Math.min(Math.max(t, 0), 1) * (ramp.length - 1);
  const i = Math.min(Math.floor(x), ramp.length - 2);
  return mixHex(ramp[i], ramp[i + 1], x - i);
}

/** 이 배경 위에는 흰 글자가 읽기 좋은지 (WCAG 상대 휘도 기준: 흰 글자 대비가 회색 잉크 대비보다 클 때) */
export function prefersWhiteText(background: string) {
  const [r, g, b] = background.match(/[0-9a-f]{2}/gi)!.map((h) => {
    const c = parseInt(h, 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const inkLum = 0.0466; // #3f3f46
  return (1.05) / (lum + 0.05) > (lum + 0.05) / (inkLum + 0.05);
}

export const sequentialColors = (scheme?: SequentialScheme, customColor?: string): string[] => {
  if (scheme === 'custom') return rampFrom(customColor ?? DEFAULT_CUSTOM_SCHEME_COLOR);
  return [...SEQUENTIAL_SCHEMES[scheme && scheme in SEQUENTIAL_SCHEMES ? scheme : DEFAULT_SCHEME].colors];
};
/** 기존 이름 (보라 계열) */
export const SEQUENTIAL_VIOLET = sequentialColors('violet');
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
