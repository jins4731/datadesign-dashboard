import type { DataMapping } from "~/engine/types/binding.types";
import type { TableData } from "~/root";
import type { DashboardTemplate, TemplateRole } from "../types";

export const SAMPLE_ROWS = 30;

/** 시드 고정 난수 (mulberry32). 서버/클라이언트 렌더 결과와 매번의 미리보기가 같도록 */
function seededRandom(seedText: string) {
  let seed = 0;
  for (const ch of seedText) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) | 0;
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleValue(role: TemplateRole, rowIndex: number, random: () => number) {
  const { sample } = role;
  if ('values' in sample) {
    if (sample.sequential) {
      return sample.values[Math.floor((rowIndex * sample.values.length) / SAMPLE_ROWS)];
    }
    return sample.values[Math.floor(random() * sample.values.length)];
  }
  if ('dateRange' in sample) {
    // 기간을 행 수만큼 고르게 나눠 날짜 순으로 배분 (업로드 정리 단계와 같은 "YYYY-MM-DD" 형식)
    const start = Date.UTC(...isoParts(sample.dateRange[0]));
    const end = Date.UTC(...isoParts(sample.dateRange[1]));
    const t = new Date(start + Math.floor(((end - start) * rowIndex) / Math.max(SAMPLE_ROWS - 1, 1) / 86400000) * 86400000);
    return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
  }
  const [min, max] = sample.range;
  const value = min + random() * (max - min);
  return sample.integer ? Math.round(value) : Number(value.toFixed(2));
}

const pad = (n: number) => String(n).padStart(2, '0');
const isoParts = (iso: string): [number, number, number] => {
  const [y, m, d] = iso.split('-').map(Number);
  return [y, m - 1, d];
};

/** 샘플 컬럼의 타입: 날짜 샘플이면 date, 아니면 역할 타입 */
export const sampleColumnType = (role: TemplateRole) => ('dateRange' in role.sample ? 'date' : role.type);

/**
 * 템플릿의 샘플 데이터셋과, 그 데이터에 정확히 맞는 매핑.
 * 시트명 = source.label, 컬럼명 = role.label (샘플 엑셀과 같은 규격)
 */
export function buildSampleDataset(template: DashboardTemplate): { dataTables: TableData[]; mapping: DataMapping } {
  const mapping: DataMapping = { sources: {} };
  const dataTables: TableData[] = [];

  for (const source of template.sources) {
    const sheetName = source.label;
    const random = seededRandom(`${template.id}:${source.key}`);
    const data = Array.from({ length: SAMPLE_ROWS }, (_, i) =>
      Object.fromEntries(source.roles.map((role) => [role.label, sampleValue(role, i, random)])),
    );

    dataTables.push({
      table: {
        id: sheetName,
        label: sheetName,
        children: source.roles.map((role) => ({
          id: `${sheetName}_${role.label}`,
          parentId: sheetName,
          label: role.label,
          type: sampleColumnType(role),
        })),
      },
      data,
    });

    mapping.sources[source.key] = {
      tableId: sheetName,
      columns: Object.fromEntries(source.roles.map((role) => [role.key, role.label])),
    };
  }

  return { dataTables, mapping };
}
