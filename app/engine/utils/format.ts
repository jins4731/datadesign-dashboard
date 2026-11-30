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
