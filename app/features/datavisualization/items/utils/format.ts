import type { DateGrain } from "~/engine/types/aggregation.types";

// 숫자 형식은 차트 빌더와 같은 규칙을 쓰도록 엔진에서 가져옴
export { formatCompact, formatNumber } from "~/engine/utils/format";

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
