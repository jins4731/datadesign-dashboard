import type { AggregatedRow, DimensionField, MeasureField } from "../types/aggregation.types";
import { aggregate } from "./aggregate";
import { formatDateDims } from "./dateGrain";
import { groupBy } from "./group-by";

/**
 * 차원별 집계 행 (차트·위젯 공통).
 * 1) 묶기·집계  2) 날짜 차원이 있으면 정렬용 라벨(2025-Q1)로 시간 순 정렬  3) 날짜 라벨을 표시용(2025년 1분기)으로 변환
 * 정렬을 먼저 해야 합니다: 한국어 라벨은 글자 순서가 시간 순서와 다릅니다.
 */
export function aggregateRows(
  data: any[],
  dimensions: DimensionField[],
  measures: MeasureField[],
  /** false 면 날짜를 정렬용 형식(2025-01-15) 그대로 둠 — 달력 히트맵처럼 실제 날짜가 필요한 차트용 */
  { formatLabels = true }: { formatLabels?: boolean } = {},
): AggregatedRow[] {
  const selected = dimensions.filter((d) => d.isSelected);
  const rows = aggregate(groupBy(data, selected), selected, measures);

  const dateDims = selected.filter((d) => d.grain);
  if (dateDims.length === 0) return rows;

  const sortKey = dateDims[0].label ?? dateDims[0].field;
  rows.sort((a, b) => String(a[sortKey]).localeCompare(String(b[sortKey])));
  if (!formatLabels) return rows;

  return formatDateDims(
    rows,
    dateDims.map((d) => ({ key: d.label ?? d.field, grain: d.grain! })),
  );
}
