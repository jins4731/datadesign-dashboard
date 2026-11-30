/**
 * 업로드한 시트의 "정리 단계".
 * 원본 셀 배열(AOA) → 헤더 행 감지 · 2줄 헤더 병합 · 헤더 정리 · 합계 행 감지 · 타입 추론 · 값 변환.
 * 순수 함수로 두어 UI 에서 옵션을 바꿀 때마다 다시 계산합니다.
 */

export type Cell = string | number | boolean | Date | null;
export type ColumnType = 'string' | 'number' | 'date';

export interface NormalizeOptions {
  /** 헤더 행 (0부터). 없으면 자동 감지 */
  headerRow?: number;
  /** 헤더 줄 수 (병합된 2줄 헤더면 2). 없으면 자동 감지 */
  headerDepth?: 1 | 2;
  /** 합계·소계 행 제외 여부 (기본 true) */
  excludeTotals?: boolean;
}

export interface NormalizedColumn {
  /** 정리된 컬럼명 (데이터 행의 키) */
  key: string;
  /** 추론된 타입 */
  type: ColumnType;
  /** 원본 열 위치 */
  index: number;
}

export interface NormalizedSheet {
  headerRow: number;
  headerDepth: 1 | 2;
  columns: NormalizedColumn[];
  /** 원본 값 그대로의 행 (타입 변환은 convertRows 에서) */
  rawRows: Cell[][];
  /** rawRows 기준 합계 행 위치 */
  totalRows: number[];
  excludeTotals: boolean;
  /** 원본 AOA 기준, 데이터로 쓰인 행의 원래 행 번호 (미리보기 표시용) */
  sourceRowNumbers: number[];
}

const HEADER_SCAN_ROWS = 10;
const TYPE_THRESHOLD = 0.9;
const TOTAL_LABEL = /^(합계|소계|총계|총합|누계|계|total|subtotal|grandtotal|sum)$/i;

/** 값이 없음을 뜻하는 표기 ("-", "N/A" 등)는 빈칸으로 취급 */
const NULL_TOKEN = /^(-+|n\/?a|#n\/a|null|none|없음)$/i;
const isEmpty = (v: Cell | undefined) =>
  v === null || v === undefined || (typeof v === 'string' && (v.trim() === '' || NULL_TOKEN.test(v.trim())));
const isText = (v: Cell | undefined): v is string => typeof v === 'string' && v.trim() !== '' && parseNumber(v) === null;

/** "30,000", "₩30,000", "15%", "(1,200)" 같은 텍스트 숫자 → number. 숫자가 아니면 null */
export function parseNumber(v: Cell | undefined): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  let s = v.trim().replace(/[,\s₩$€¥원%]/g, '');
  if (s === '') return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1); }   // 회계식 음수 (1,200)
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? (negative ? -n : n) : null;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Date 또는 "2025-01-15", "2025.1.15", "2025/01/15" → "2025-01-15". 날짜가 아니면 null */
export function parseDate(v: Cell | undefined): string | null {
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return null;
    // SheetJS(cellDates)는 엑셀 날짜를 로컬 시간 기준 Date 로 만든다
    return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
  }
  if (typeof v !== 'string') return null;
  const m = v.trim().match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})\.?$/);
  if (!m) return null;
  const [, y, mo, d] = m.map(Number);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}

/** 위쪽 행 중 텍스트 칸이 가장 많은 행을 헤더로 추정 (동점이면 위쪽) */
export function detectHeaderRow(aoa: Cell[][]): number {
  let best = 0;
  let bestScore = -1;
  for (let r = 0; r < Math.min(aoa.length, HEADER_SCAN_ROWS); r++) {
    const row = aoa[r] ?? [];
    const filled = row.filter((v) => !isEmpty(v)).length;
    if (filled < 2 && aoa.length > 1) continue;   // 제목 한 칸짜리 행은 제외
    const score = row.filter(isText).length;
    if (score > bestScore) { best = r; bestScore = score; }
  }
  // 2줄 헤더면 아래 줄(세부 항목)이 텍스트가 더 많아 선택되므로, 바로 위 줄과 2줄 헤더를 이루면 위 줄부터 헤더
  const above = aoa[best - 1];
  if (best > 0 && above && above.filter((v) => !isEmpty(v)).length >= 2 && detectHeaderDepth(aoa, best - 1) === 2) {
    return best - 1;
  }
  return best;
}

/**
 * 병합된 2줄 헤더인지 추정.
 * 헤더 행에 빈 칸이 있고, 바로 아래 행이 숫자 없이 텍스트로 그 빈 칸을 채우면 2줄 헤더로 봄.
 */
export function detectHeaderDepth(aoa: Cell[][], headerRow: number): 1 | 2 {
  const top = aoa[headerRow] ?? [];
  const next = aoa[headerRow + 1] ?? [];
  const width = Math.max(top.length, next.length);
  let fillsGap = false;
  for (let c = 0; c < width; c++) {
    if (!isEmpty(next[c]) && !isText(next[c])) return 1;      // 아래 행에 숫자·날짜가 있으면 데이터 행
    if (isEmpty(top[c]) && isText(next[c])) fillsGap = true;
  }
  return fillsGap ? 2 : 1;
}

/** 헤더 이름 만들기: 2줄이면 위 칸(병합 시 왼쪽 값 이어받음) + 아래 칸, 빈 이름·중복 정리 */
function buildHeaderNames(aoa: Cell[][], headerRow: number, depth: 1 | 2, width: number) {
  const top = aoa[headerRow] ?? [];
  const bottom = depth === 2 ? aoa[headerRow + 1] ?? [] : [];
  const names: string[] = [];
  let carried = '';

  for (let c = 0; c < width; c++) {
    const t = isEmpty(top[c]) ? '' : String(top[c]).trim();
    const b = isEmpty(bottom[c]) ? '' : String(bottom[c]).trim();
    let name: string;
    if (depth === 2) {
      // 병합 셀은 왼쪽 첫 칸에만 값이 있으므로, 아래 칸이 있는 빈 위 칸은 왼쪽 값을 이어받음
      if (t) carried = t;
      const upper = t || (b ? carried : '');
      name = upper && b && upper !== b ? `${upper} ${b}` : upper || b;
    } else {
      name = t;
    }
    names.push(name.replace(/\s+/g, ' '));
  }

  // 빈 이름 → 컬럼N, 중복 → 이름 (2)
  const seen = new Map<string, number>();
  return names.map((n, i) => {
    const base = n || `컬럼${i + 1}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return { name: count === 1 ? base : `${base} (${count})`, blank: !n };
  });
}

/** 값 목록으로 컬럼 타입 추론: 비어 있지 않은 값의 90% 이상이 날짜/숫자면 그 타입 */
export function inferType(values: Cell[]): ColumnType {
  const filled = values.filter((v) => !isEmpty(v));
  if (filled.length === 0) return 'string';
  const ratio = (pred: (v: Cell) => boolean) => filled.filter(pred).length / filled.length;
  if (ratio((v) => v instanceof Date || (typeof v === 'string' && parseDate(v) !== null)) >= TYPE_THRESHOLD) return 'date';
  if (ratio((v) => parseNumber(v) !== null) >= TYPE_THRESHOLD) return 'number';
  return 'string';
}

/** 행의 첫 텍스트 칸이 합계/소계 등인지 */
function isTotalRow(row: Cell[]) {
  const first = row.find((v) => !isEmpty(v));
  return typeof first === 'string' && TOTAL_LABEL.test(first.replace(/\s/g, ''));
}

export function normalizeSheet(aoa: Cell[][], options: NormalizeOptions = {}): NormalizedSheet {
  const headerRow = Math.min(options.headerRow ?? detectHeaderRow(aoa), Math.max(aoa.length - 1, 0));
  const headerDepth = options.headerDepth ?? detectHeaderDepth(aoa, headerRow);
  const excludeTotals = options.excludeTotals ?? true;

  const dataStart = headerRow + headerDepth;
  const rawRows: Cell[][] = [];
  const sourceRowNumbers: number[] = [];
  for (let r = dataStart; r < aoa.length; r++) {
    const row = aoa[r] ?? [];
    if (row.every(isEmpty)) continue;
    rawRows.push(row);
    sourceRowNumbers.push(r);
  }

  // 헤더 아래 데이터에만 있는 열도 포함 (헤더가 빈 열)
  const width = Math.max(
    aoa[headerRow]?.length ?? 0,
    headerDepth === 2 ? aoa[headerRow + 1]?.length ?? 0 : 0,
    ...rawRows.map((r) => r.length),
  );
  const headers = buildHeaderNames(aoa, headerRow, headerDepth, width);
  const totalRows = rawRows.flatMap((row, i) => (isTotalRow(row) ? [i] : []));
  const totalSet = new Set(totalRows);
  const typeSampleRows = rawRows.filter((_, i) => !totalSet.has(i));   // 합계 행은 타입 추론에서 제외

  const columns: NormalizedColumn[] = headers
    .map((h, index) => ({ ...h, index }))
    // 헤더도 없고 값도 전혀 없는 열은 버림
    .filter((h) => !h.blank || rawRows.some((r) => !isEmpty(r[h.index])))
    .map((h) => ({
      key: h.name,
      index: h.index,
      type: inferType(typeSampleRows.map((r) => r[h.index] ?? null)),
    }));

  return { headerRow, headerDepth, columns, rawRows, totalRows, excludeTotals, sourceRowNumbers };
}

/** 셀 값을 컬럼 타입에 맞게 변환. 변환할 수 없는 숫자/날짜는 null */
export function convertValue(v: Cell | undefined, type: ColumnType): string | number | null {
  if (isEmpty(v ?? null)) return type === 'string' ? '' : null;
  if (type === 'number') return parseNumber(v ?? null);
  if (type === 'date') return parseDate(v ?? null);
  if (v instanceof Date) return parseDate(v);
  return String(v).trim();
}

/** 정리 결과 → 객체 행 (선택한 컬럼과 타입으로 변환, 합계 행 제외 옵션 반영) */
export function convertRows(
  sheet: NormalizedSheet,
  columns: { key: string; type: ColumnType; index: number }[],
): Record<string, string | number | null>[] {
  const totalSet = new Set(sheet.excludeTotals ? sheet.totalRows : []);
  return sheet.rawRows
    .filter((_, i) => !totalSet.has(i))
    .map((row) => Object.fromEntries(columns.map((c) => [c.key, convertValue(row[c.index], c.type)])));
}
