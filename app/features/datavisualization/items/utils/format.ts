import type { DateGrain } from "~/engine/types/aggregation.types";

/** 1234567.891 → "1,234,567.89" */
export const formatNumber = (v: number | null | undefined) =>
  v === null || v === undefined || !Number.isFinite(v) ? "—" : v.toLocaleString("ko-KR", { maximumFractionDigits: 2 });

/** 1,400,000 → "140만" (좁은 공간용) */
export const formatCompact = (v: unknown) => {
  if (typeof v !== "number" || !Number.isFinite(v)) return String(v ?? "—");
  const abs = Math.abs(v);
  if (abs >= 1e8) return `${+(v / 1e8).toFixed(1)}억`;
  if (abs >= 1e4) return `${+(v / 1e4).toFixed(1)}만`;
  return v.toLocaleString("ko-KR", { maximumFractionDigits: 1 });
};

/** 0.1234 → "+12.3%" */
export const formatPercent = (ratio: number, signed = false) =>
  `${signed && ratio > 0 ? "+" : ""}${(ratio * 100).toFixed(1)}%`;

/** 직전 기간 표현 (전월 대비 등) */
export const PREVIOUS_PERIOD_LABEL: Record<DateGrain, string> = {
  day: "전일",
  week: "전주",
  month: "전월",
  quarter: "전분기",
  year: "전년",
};
