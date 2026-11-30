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
  const [min, max] = sample.range;
  const value = min + random() * (max - min);
  return sample.integer ? Math.round(value) : Number(value.toFixed(2));
}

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
          type: role.type,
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
