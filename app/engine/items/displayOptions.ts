import type { ChartDisplay, ChartType } from "../types/chart-config.types";

/** 옵션을 보여줄지 정할 때 쓰는 현재 데이터 상태 */
export interface DisplayContext {
  /** X축(항목)이 날짜 컬럼인지: 정렬·상위 N개는 시간 순서를 깨므로 쓸 수 없음 */
  dateX: boolean;
  /** 구분(시리즈 나누기)이 연결되어 있는지 */
  hasSeries: boolean;
  /** 값이 여러 개인지 */
  multiValue: boolean;
}

type Base = {
  key: keyof ChartDisplay;
  label: string;
  description?: string;
  /** false 면 이 옵션을 숨김 (이 차트에서 의미가 없는 옵션) */
  when?: (ctx: DisplayContext) => boolean;
  /**
   * 지금 데이터에서는 쓸 수 없는 이유. 문자열을 돌려주면 숨기지 않고 흐리게 보여 주며 이유를 안내
   * (숨기면 사용자가 기능이 없다고 오해하므로). 빌더도 같은 조건에서 값을 무시해야 함
   */
  disabledWhen?: (ctx: DisplayContext) => string | null;
};

export type DisplayOptionSpec =
  | (Base & { kind: 'boolean'; default: boolean })
  | (Base & { kind: 'choice'; default: string; choices: { value: string; label: string }[] })
  | (Base & { kind: 'number'; placeholder: string; min: number; max: number });

/** X축이 날짜면 정렬·상위 N개를 쓸 수 없음 (axisChart 도 날짜 축이면 적용하지 않음) */
const dateXReason = (ctx: DisplayContext) =>
  ctx.dateX ? 'X축이 날짜면 쓸 수 없습니다 (시간 흐름이 끊김)' : null;

const stacked: DisplayOptionSpec = {
  key: 'stacked',
  label: '누적해서 쌓기',
  kind: 'boolean',
  default: false,
  description: '구분이나 값이 여러 개일 때 위로 쌓음',
};

/**
 * 차트별 표시 옵션 (설정 창 [표시·색상] 탭의 "표시" 칸). 저장 위치는 ChartSettings.display.
 * 새 옵션은 여기 선언하고 해당 차트 빌더에서 display 값을 읽으면 창은 자동으로 따라옴.
 */
export const DISPLAY_OPTIONS: Partial<Record<ChartType, DisplayOptionSpec[]>> = {
  bar: [
    stacked,
    { key: 'horizontal', label: '가로 막대', kind: 'boolean', default: false, description: '순위나 이름이 긴 항목에 적합' },
    {
      key: 'sort',
      label: '정렬',
      kind: 'choice',
      default: 'none',
      choices: [
        { value: 'none', label: '원래 순서' },
        { value: 'desc', label: '큰 순' },
        { value: 'asc', label: '작은 순' },
      ],
      disabledWhen: dateXReason,
    },
    {
      key: 'topN',
      label: '상위 N개만',
      kind: 'number',
      placeholder: '전체',
      min: 1,
      max: 50,
      description: '나머지는 "기타"로 묶음 (합계·건수일 때)',
      disabledWhen: dateXReason,
    },
  ],
  line: [
    stacked,
    { key: 'smooth', label: '부드러운 선', kind: 'boolean', default: false },
    {
      key: 'points',
      label: '점 표시',
      kind: 'choice',
      default: 'auto',
      choices: [
        { value: 'auto', label: '자동' },
        { value: 'show', label: '항상' },
        { value: 'hide', label: '숨김' },
      ],
      description: '자동: 점이 24개 이하일 때만',
    },
    {
      key: 'area',
      label: '면 채움',
      kind: 'choice',
      default: 'auto',
      choices: [
        { value: 'auto', label: '자동' },
        { value: 'show', label: '채움' },
        { value: 'hide', label: '없음' },
      ],
      description: '자동: 선이 하나이거나 누적일 때만',
    },
    {
      key: 'topN',
      label: '상위 N개만',
      kind: 'number',
      placeholder: '전체',
      min: 1,
      max: 50,
      description: '값이 큰 항목만 남김 (순서는 그대로, 나머지는 뺌)',
      disabledWhen: dateXReason,
    },
  ],
  pie: [
    { key: 'donut', label: '도넛 모양', kind: 'boolean', default: true },
    {
      key: 'pieLabel',
      label: '조각 라벨',
      kind: 'choice',
      default: 'percent',
      choices: [
        { value: 'percent', label: '이름 + 비율' },
        { value: 'value', label: '이름 + 값' },
        { value: 'none', label: '없음' },
      ],
    },
  ],
  waterfall: [
    { key: 'showTotal', label: '끝에 합계 막대', kind: 'boolean', default: true },
    {
      key: 'firstAsTotal',
      label: '첫 항목을 시작값으로',
      kind: 'boolean',
      default: false,
      description: '예: 전월 매출 → 요인들 → 이번 달 매출',
    },
  ],
};
