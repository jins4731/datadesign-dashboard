import type { DimensionField, GroupedData } from "../types/aggregation.types";
import { bucketDate } from "./dateGrain";

export function groupBy(data: any[], dimensions: DimensionField[]): GroupedData {
  const grouped: GroupedData = {};
  const selectedDimensions = dimensions.filter(d => d.isSelected);

  rows: for (const row of data) {
    const parts: string[] = [];
    for (const d of selectedDimensions) {
      if (d.grain) {
        // 날짜 차원: 단위 구간으로 묶음. 날짜가 없는 행은 시간 축에 놓을 수 없으므로 제외
        const bucket = bucketDate(row[d.field], d.grain);
        if (bucket === null) continue rows;
        parts.push(bucket);
      } else {
        parts.push(String(row[d.field] ?? ''));
      }
    }

    const key = parts.join('||');
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(row);
  }

  return grouped;
}
