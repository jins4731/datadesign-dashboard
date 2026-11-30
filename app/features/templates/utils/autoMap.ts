import type { TableData, TableNode } from "~/root";
import type { DashboardTemplate, TemplateField, TemplateMapping, TemplateSource } from "../types";

const normalize = (s: string) => s.toLowerCase().replace(/[\s_\-()]/g, '');

const matchesHint = (label: string, hints: string[] = []) => {
  const n = normalize(label);
  return hints.some((h) => n.includes(normalize(h)));
};

/** 시트의 컬럼으로 소스의 역할을 얼마나 채울 수 있는지 점수화 */
function scoreTable(source: TemplateSource, table: TableNode) {
  let score = matchesHint(table.label, source.hints) ? 3 : 0;
  for (const field of source.fields) {
    const candidates = table.children.filter((c) => c.type === field.type);
    if (candidates.some((c) => matchesHint(c.label, field.hints))) score += 2;
    else if (field.required && candidates.length > 0) score += 1;
    else if (field.required) score -= 5;
  }
  return score;
}

/** 시트 안에서 역할별 컬럼 자동 선택. 필수 역할은 힌트가 맞지 않아도 남은 같은 타입 컬럼으로 채움 */
export function autoMapFields(fields: TemplateField[], table: TableNode | undefined) {
  const result: Record<string, string | null> = {};
  if (!table) {
    for (const f of fields) result[f.key] = null;
    return result;
  }

  const used = new Set<string>();
  // 1차: 힌트 일치
  for (const f of fields) {
    const col = table.children.find(
      (c) => c.type === f.type && !used.has(c.label) && matchesHint(c.label, f.hints),
    );
    result[f.key] = col?.label ?? null;
    if (col) used.add(col.label);
  }
  // 2차: 필수 역할은 남은 같은 타입 컬럼으로
  for (const f of fields) {
    if (result[f.key] || !f.required) continue;
    const col = table.children.find((c) => c.type === f.type && !used.has(c.label));
    result[f.key] = col?.label ?? null;
    if (col) used.add(col.label);
  }
  return result;
}

/** 소스별로 가장 잘 맞는 시트를 고르고(가능하면 서로 다른 시트), 컬럼까지 자동 매핑 */
export function autoMap(template: DashboardTemplate, dataTables: TableData[]): TemplateMapping {
  const mapping: TemplateMapping = {};
  const usedTables = new Set<string>();

  for (const source of template.sources) {
    const ranked = dataTables
      .map((dt) => ({ table: dt.table, score: scoreTable(source, dt.table) }))
      .sort((a, b) => b.score - a.score);
    const pick = ranked.find((r) => !usedTables.has(r.table.id)) ?? ranked[0];

    if (pick) usedTables.add(pick.table.id);
    mapping[source.key] = {
      tableId: pick?.table.id ?? null,
      fields: autoMapFields(source.fields, pick?.table),
    };
  }
  return mapping;
}

/** 필수 역할이 모두 매핑되었는지 */
export function isMappingComplete(template: DashboardTemplate, mapping: TemplateMapping) {
  return template.sources.every((source) => {
    const m = mapping[source.key];
    return m?.tableId && source.fields.every((f) => !f.required || m.fields[f.key]);
  });
}
