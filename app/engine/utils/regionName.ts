/**
 * 시도 이름 맞추기 (지도 차트용).
 * 지도 데이터(engine/geo/korea-sido-2026.json, 2026-10-01 기준 16개 시도)의 정식 이름으로 바꿉니다.
 * 2026년 기준 광주광역시·전라남도는 "전남광주통합특별시" 하나이므로 둘 다 그 이름으로 바뀌어 함께 집계됩니다.
 */
export const SIDO_NAMES = [
  '서울특별시', '부산광역시', '대구광역시', '인천광역시', '대전광역시', '울산광역시', '세종특별자치시',
  '경기도', '강원특별자치도', '충청북도', '충청남도', '전북특별자치도', '전남광주통합특별시',
  '경상북도', '경상남도', '제주특별자치도',
] as const;

export type SidoName = (typeof SIDO_NAMES)[number];

/** 접미사(특별시·광역시·도 등)를 뗀 이름 → 정식 이름 */
const BY_STEM: Record<string, SidoName> = {
  서울: '서울특별시',
  부산: '부산광역시',
  대구: '대구광역시',
  인천: '인천광역시',
  대전: '대전광역시',
  울산: '울산광역시',
  세종: '세종특별자치시',
  경기: '경기도',
  강원: '강원특별자치도',
  충북: '충청북도', 충청북: '충청북도',
  충남: '충청남도', 충청남: '충청남도',
  전북: '전북특별자치도', 전라북: '전북특별자치도',
  // 2026년 통합: 광주·전남 → 전남광주통합특별시
  광주: '전남광주통합특별시', 전남: '전남광주통합특별시', 전라남: '전남광주통합특별시',
  전남광주: '전남광주통합특별시', 광주전남: '전남광주통합특별시',
  경북: '경상북도', 경상북: '경상북도',
  경남: '경상남도', 경상남: '경상남도',
  제주: '제주특별자치도',
};

const SUFFIX = /(통합특별시|특별자치시|특별자치도|특별시|광역시|직할시|시|도)$/;
const EXACT = new Set<string>(SIDO_NAMES);

function lookup(text: string): SidoName | null {
  const compact = text.replace(/\s+/g, '');
  if (!compact) return null;
  if (EXACT.has(compact)) return compact as SidoName;
  return BY_STEM[compact] ?? BY_STEM[compact.replace(SUFFIX, '')] ?? null;
}

/**
 * 엑셀 값 → 정식 시도 이름. 못 맞추면 null.
 * "서울", "서울시", "서울특별시", "서울특별시 강남구"(주소 앞부분), "강원도"(옛 이름) 모두 맞춥니다.
 */
export function normalizeSido(value: unknown): SidoName | null {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return lookup(text) ?? lookup(text.split(/\s+/)[0] ?? '');
}
