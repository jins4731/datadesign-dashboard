import type { DateGrain } from "../types/aggregation.types";

export const GRAIN_LABELS: Record<DateGrain, string> = {
  day: '일',
  week: '주',
  month: '월',
  quarter: '분기',
  year: '연',
};

const pad = (n: number) => String(n).padStart(2, '0');

/** "2025-01-15" (업로드 정리 단계의 날짜 저장 형식) → [연, 월, 일]. 날짜가 아니면 null */
function parseIsoDate(value: unknown): [number, number, number] | null {
  if (typeof value !== 'string') return null;
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** ISO 주차 (월요일 시작, 1월 4일이 속한 주가 1주차). 연말·연초는 다른 해의 주차가 될 수 있음 */
function isoWeek(y: number, m: number, d: number): [number, number] {
  const date = new Date(Date.UTC(y, m - 1, d));
  const day = date.getUTCDay() || 7;                 // 월=1 … 일=7
  date.setUTCDate(date.getUTCDate() + 4 - day);      // 그 주의 목요일
  const weekYear = date.getUTCFullYear();
  const yearStart = Date.UTC(weekYear, 0, 1);
  const week = Math.ceil(((date.getTime() - yearStart) / 86400000 + 1) / 7);
  return [weekYear, week];
}

/**
 * 날짜 값 → 단위 구간 라벨. 문자열 정렬이 곧 시간 순서가 되는 형식을 사용합니다.
 * 일 2025-01-15 · 주 2025-W03 · 월 2025-01 · 분기 2025-Q1 · 연 2025
 */
export function bucketDate(value: unknown, grain: DateGrain): string | null {
  const parsed = parseIsoDate(value);
  if (!parsed) return null;
  const [y, m, d] = parsed;

  switch (grain) {
    case 'day':     return `${y}-${pad(m)}-${pad(d)}`;
    case 'week': {
      const [wy, w] = isoWeek(y, m, d);
      return `${wy}-W${pad(w)}`;
    }
    case 'month':   return `${y}-${pad(m)}`;
    case 'quarter': return `${y}-Q${Math.ceil(m / 3)}`;
    case 'year':    return `${y}`;
  }
}

/**
 * 정렬용 구간 라벨 → 화면 표시용 한국어 라벨.
 * 2025-01-15 → 2025년 1월 15일 · 2025-W03 → 2025년 3주차 · 2025-01 → 2025년 1월 · 2025-Q1 → 2025년 1분기 · 2025 → 2025년
 * 정렬은 bucketDate 형식으로 끝낸 뒤에 바꿔야 합니다 (한국어 라벨은 글자 순서가 시간 순서가 아님: "2025년 10월" < "2025년 2월").
 * 형식이 맞지 않으면 원래 값을 그대로 돌려줍니다.
 */
export function formatBucket(bucket: string, grain: DateGrain): string {
  const num = (s: string) => String(Number(s));
  let m: RegExpMatchArray | null;
  switch (grain) {
    case 'day':
      m = bucket.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      return m ? `${m[1]}년 ${num(m[2])}월 ${num(m[3])}일` : bucket;
    case 'week':
      m = bucket.match(/^(\d{4})-W(\d{2})$/);
      return m ? `${m[1]}년 ${num(m[2])}주차` : bucket;
    case 'month':
      m = bucket.match(/^(\d{4})-(\d{2})$/);
      return m ? `${m[1]}년 ${num(m[2])}월` : bucket;
    case 'quarter':
      m = bucket.match(/^(\d{4})-Q([1-4])$/);
      return m ? `${m[1]}년 ${m[2]}분기` : bucket;
    case 'year':
      return /^\d{4}$/.test(bucket) ? `${bucket}년` : bucket;
  }
}

/**
 * 집계 결과 행의 날짜 차원 값을 표시용 라벨로 바꾼 새 행 목록 (정렬이 끝난 뒤 호출).
 * dims: 날짜 차원 (키 = label ?? field, grain)
 */
export function formatDateDims<T extends Record<string, unknown>>(
  rows: T[],
  dims: { key: string; grain: DateGrain }[],
): T[] {
  if (dims.length === 0) return rows;
  return rows.map((row) => {
    const next: Record<string, unknown> = { ...row };
    for (const { key, grain } of dims) {
      if (typeof next[key] === 'string') next[key] = formatBucket(next[key] as string, grain);
    }
    return next as T;
  });
}
