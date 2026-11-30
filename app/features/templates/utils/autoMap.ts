import type { DataMapping } from "~/engine/types/binding.types";
import type { TableData, TableNode } from "~/root";
import type { DashboardTemplate, TemplateRole, TemplateSource } from "../types";

/**
 * 역할에 연결할 수 있는 컬럼 타입인지.
 * 텍스트 역할(기간·카테고리 등)은 날짜 컬럼도 허용 — 날짜는 "2025-01-15" 텍스트로 저장되므로 묶기 기준으로 쓸 수 있음
 */
export const roleAcceptsColumn = (roleType: TemplateRole['type'], columnType: string) =>
  roleType === columnType || (roleType === 'string' && columnType === 'date');

const normalize = (s: string) => s.toLowerCase().replace(/[\s_\-()]/g, '');

const matchesHint = (label: string, hints: string[] = []) => {
  const n = normalize(label);
  return hints.some((h) => n.includes(normalize(h)));
};

/** 시트의 컬럼으로 소스의 역할을 얼마나 채울 수 있는지 점수화 */
function scoreTable(source: TemplateSource, table: TableNode) {
  let score = matchesHint(table.label, source.hints) ? 3 : 0;
  for (const role of source.roles) {
    const candidates = table.children.filter((c) => roleAcceptsColumn(role.type, c.type));
    if (candidates.some((c) => matchesHint(c.label, role.hints))) score += 2;
    else if (role.required && candidates.length > 0) score += 1;
    else if (role.required) score -= 5;
  }
  return score;
}

/** 시트 안에서 역할별 컬럼 자동 선택. 필수 역할은 힌트가 맞지 않아도 남은 같은 타입 컬럼으로 채움 */
export function autoMapColumns(roles: TemplateRole[], table: TableNode | undefined) {
  const result: Record<string, string | null> = {};
  if (!table) {
    for (const role of roles) result[role.key] = null;
    return result;
  }

  const used = new Set<string>();
  // 1차: 힌트 일치
  for (const role of roles) {
    const col = table.children.find(
      (c) => roleAcceptsColumn(role.type, c.type) && !used.has(c.label) && matchesHint(c.label, role.hints),
    );
    result[role.key] = col?.label ?? null;
    if (col) used.add(col.label);
  }
  // 2차: 필수 역할은 남은 같은 타입 컬럼으로
  for (const role of roles) {
    if (result[role.key] || !role.required) continue;
    const col = table.children.find((c) => roleAcceptsColumn(role.type, c.type) && !used.has(c.label));
    result[role.key] = col?.label ?? null;
    if (col) used.add(col.label);
  }
  return result;
}

/** 소스별로 가장 잘 맞는 시트를 고르고(가능하면 서로 다른 시트), 컬럼까지 자동 매핑 */
export function autoMap(template: DashboardTemplate, dataTables: TableData[]): DataMapping {
  const mapping: DataMapping = { sources: {} };
  const usedTables = new Set<string>();

  for (const source of template.sources) {
    const ranked = dataTables
      .map((dt) => ({ table: dt.table, score: scoreTable(source, dt.table) }))
      .sort((a, b) => b.score - a.score);
    const pick = ranked.find((r) => !usedTables.has(r.table.id)) ?? ranked[0];

    if (pick) usedTables.add(pick.table.id);
    mapping.sources[source.key] = {
      tableId: pick?.table.id ?? null,
      columns: autoMapColumns(source.roles, pick?.table),
    };
  }
  return mapping;
}

/** 필수 역할이 모두 연결되었는지 */
export function isMappingComplete(template: DashboardTemplate, mapping: DataMapping) {
  return template.sources.every((source) => {
    const m = mapping.sources[source.key];
    return m?.tableId && source.roles.every((role) => !role.required || m.columns[role.key]);
  });
}
