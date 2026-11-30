import type { AggregatedRow, DimensionField, MeasureField } from "../types/aggregation.types";

export function aggregate(
  groupedData: Record<string, any[]>,
  dimensions: DimensionField[],
  measures: MeasureField[]
): AggregatedRow[] {
  const rows: AggregatedRow[] = [];
  const selectedDimensions = dimensions.filter(d => d.isSelected);
  const selectedMeasures = measures.filter(m => m.isSelected);

  for (const [groupKey, rowsInGroup] of Object.entries(groupedData)) {
    const row: AggregatedRow = {};

    groupKey.split('||').forEach((value, idx) => {
      const dim = selectedDimensions[idx];
      if (!dim) return;
      row[dim.label ?? dim.field] = value;
    });

    for (const m of selectedMeasures) {
      // 빈 값(null, '')은 0 이 아니라 "값 없음"으로 보고 합계·평균·최소·최대에서 제외
      const values = rowsInGroup
        .map(r => r[m.field])
        .filter(v => v !== null && v !== undefined && v !== '')
        .map(Number)
        .filter(Number.isFinite);

      let result = 0;
      switch (m.agg) {
        case 'sum':          result = values.reduce((a, b) => a + b, 0); break;
        case 'avg':          result = values.reduce((a, b) => a + b, 0) / (values.length || 1); break;
        case 'min':          result = values.length ? Math.min(...values) : 0; break;
        case 'max':          result = values.length ? Math.max(...values) : 0; break;
        case 'count':        result = rowsInGroup.length; break;
        case 'distinctCount': result = new Set(values).size; break;
      }

      if (m.digits != null) result = Number(result.toFixed(m.digits));
      row[m.label ?? m.field] = result;
    }

    rows.push(row);
  }

  return rows;
}
