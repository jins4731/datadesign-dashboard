/**
 * 숫자 표시 형식 (차트 축·툴팁·위젯 공통).
 * 엔진(차트 빌더)과 화면 컴포넌트가 같은 규칙으로 숫자를 보여 주도록 한 곳에 둡니다.
 */

/**
 * 1234567.891 → "1,234,568", 12.345 → "12.35".
 * 100 이상은 소수점을 빼고(평균 매출 141,186.13 → 141,186), 그보다 작은 값만 소수 둘째 자리까지 표시
 */
export const formatNumber = (v: number | null | undefined) => {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return v.toLocaleString("ko-KR", { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 2 });
};

/** 1,400,000 → "140만", 230,000,000 → "2.3억" (좁은 공간·축 눈금용) */
export const formatCompact = (v: unknown) => {
  if (typeof v !== "number" || !Number.isFinite(v)) return String(v ?? "—");
  const abs = Math.abs(v);
  if (abs >= 1e8) return `${+(v / 1e8).toFixed(1)}억`;
  if (abs >= 1e4) return `${+(v / 1e4).toFixed(1)}만`;
  return v.toLocaleString("ko-KR", { maximumFractionDigits: 1 });
};

/**
 * 사용자가 고르는 숫자 형식 (설정 패널 [서식] → 숫자 형식). 차트 축·툴팁·라벨·위젯이 모두 같은 규칙을 따름
 * - style: auto = 넓은 곳(툴팁·표·KPI)은 전체 숫자, 좁은 곳(축 눈금·라벨)은 만·억 / compact = 어디서나 만·억 / full = 어디서나 전체 숫자
 * - decimals: 소수점 자릿수 (null = 자동: 100 이상은 0자리, 그보다 작으면 최대 2자리)
 * - suffix: 단위 (예: "원", "%", "건")
 */
export interface NumberFormat {
  style?: 'auto' | 'compact' | 'full';
  decimals?: number | null;
  suffix?: string;
}

export type NumberFormatter = (v: number | null | undefined) => string;

const fullWith = (decimals: number | null | undefined): NumberFormatter => (v) => {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  if (decimals === null || decimals === undefined) return formatNumber(v);
  return v.toLocaleString("ko-KR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
};

const compactWith = (decimals: number | null | undefined): NumberFormatter => (v) => {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  if (decimals === null || decimals === undefined) return formatCompact(v);
  const abs = Math.abs(v);
  if (abs >= 1e8) return `${(v / 1e8).toFixed(decimals)}억`;
  if (abs >= 1e4) return `${(v / 1e4).toFixed(decimals)}만`;
  return v.toLocaleString("ko-KR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
};

/**
 * 숫자 형식 → 두 가지 포맷터.
 * - detail: 툴팁·표·KPI 본 숫자처럼 자리가 넉넉한 곳
 * - short: 축 눈금·값 라벨·작은 카드처럼 좁은 곳
 */
export function numberFormatters(fmt: NumberFormat | undefined): { detail: NumberFormatter; short: NumberFormatter } {
  const style = fmt?.style ?? 'auto';
  const suffix = fmt?.suffix?.trim() ?? '';
  const full = fullWith(fmt?.decimals);
  const compact = compactWith(fmt?.decimals);
  const withSuffix = (f: NumberFormatter): NumberFormatter => (v) => {
    const text = f(v);
    return suffix && text !== "—" ? `${text}${suffix}` : text;
  };
  return {
    detail: withSuffix(style === 'compact' ? compact : full),
    short: withSuffix(style === 'full' ? full : compact),
  };
}
