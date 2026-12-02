import type { EChartType, EChartsOptions, ResolvedChartConfig } from "./types/chart-config.types";
import { aggregateRows } from "./utils/aggregateRows";
import { buildEChartsOptions } from "./charts/buildEChartsOptions";
import { normalizeSido } from "./utils/regionName";
import { applyResultFilter, RESULT_FILTER_TYPES } from "./utils/resultFilter";

/** 원본 행 + 실제 컬럼으로 해석된 설정(resolveItem 결과) → ECharts 옵션 */
export function runEngine(rawData: any[], type: EChartType, config: ResolvedChartConfig): EChartsOptions {
  const { dataMapping } = config;
  // 지도: 집계 전에 지역 이름을 정식 시도 이름으로 맞춤 ("서울"·"서울시" 가 한 지역으로, 평균 등 모든 집계가 정확하도록)
  if (type === 'map') {
    const field = dataMapping.dimensions.find((d) => d.isSelected)?.field;
    if (field) rawData = rawData.map((row) => ({ ...row, [field]: normalizeSido(row[field]) ?? row[field] }));
  }
  // 묶기·집계, 날짜 차원은 시간 순 정렬 후 "2025년 1분기" 같은 표시용 라벨로 변환
  const aggregated = aggregateRows(rawData, dataMapping.dimensions, dataMapping.measures, {
    // 달력: 실제 날짜가 필요 / 히트맵: 두 축을 각각 시간 순으로 정렬한 뒤 직접 라벨로 바꿈
    formatLabels: type !== 'calendar' && type !== 'heatmap',
  });
  // 합계로 거르기: 집계된 값(그려지는 값) 기준으로 항목을 고름
  const shown = RESULT_FILTER_TYPES.has(type) ? applyResultFilter(aggregated, config) : aggregated;
  return buildEChartsOptions(type, shown, config);
}
