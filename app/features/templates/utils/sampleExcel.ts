import * as XLSX from "xlsx";
import { isRoleRef } from "~/engine/types/binding.types";
import type { DashboardTemplate, TemplateRole, TemplateSource } from "../types";
import { buildSampleDataset, sampleColumnType, SAMPLE_ROWS } from "./sampleData";

export const GUIDE_SHEET_NAME = "사용 방법";

const TYPE_LABELS = { string: "텍스트", number: "숫자", date: "날짜" } as const;

/** 엑셀 시트 이름 규칙: 31자 이하, []:*?/\ 사용 불가 */
const safeSheetName = (name: string) => name.replace(/[[\]:*?/\\]/g, " ").slice(0, 31);

/** 역할을 쓰는 차트 제목 목록 */
function chartsUsingRole(template: DashboardTemplate, source: TemplateSource, role: TemplateRole) {
  return template.items
    .filter((item) => item.source === source.key)
    .filter((item) =>
      Object.values(item.bind).some((values) => values.some((v) => isRoleRef(v.ref) && v.ref.role === role.key)),
    )
    .map((item) => item.title);
}

/** 한글은 엑셀에서 약 2칸 너비 */
const textWidth = (s: string) => [...s].reduce((w, ch) => w + (/[ㄱ-힝]/.test(ch) ? 2 : 1), 0);

function setColumnWidths(ws: XLSX.WorkSheet, rows: unknown[][], min = 8, max = 60) {
  const widths: number[] = [];
  for (const row of rows) {
    row.forEach((cell, c) => {
      const len = cell == null ? 0 : textWidth(cell instanceof Date ? "2025-01-01" : String(cell));
      widths[c] = Math.max(widths[c] ?? min, len + 2);
    });
  }
  ws["!cols"] = widths.map((wch) => ({ wch: Math.min(wch, max) }));
}

/** "사용 방법" 시트: 작성 규칙 + 컬럼 설명 표 */
function buildGuideSheet(template: DashboardTemplate) {
  const sheetNames = template.sources.map((s) => `'${safeSheetName(s.label)}'`).join(", ");
  const rows: unknown[][] = [
    [`${template.name} 템플릿 샘플 데이터`],
    [template.description],
    [],
    ["작성 방법"],
    [`• 데이터 시트(${sheetNames})의 1행은 컬럼명입니다. 컬럼명을 그대로 두면 업로드할 때 자동으로 연결됩니다.`],
    [`• 2행부터 샘플 데이터 ${SAMPLE_ROWS}행이 들어 있습니다. 샘플을 지우고 실제 데이터를 한 행에 한 건씩 입력하세요.`],
    ["• 필요한 컬럼은 오른쪽에 추가해도 됩니다. 추가한 컬럼은 대시보드의 차트 옵션에서 고를 수 있습니다."],
    ["• 날짜는 날짜 형식으로, 금액·수량은 숫자로 입력하세요. (1,000 처럼 쉼표가 있어도 숫자로 인식합니다)"],
    ["• 합계·소계 행은 넣지 않는 것이 좋습니다. 대시보드가 직접 합계를 계산합니다."],
    [`• 이 '${GUIDE_SHEET_NAME}' 시트는 업로드할 때 데이터 테이블로 추가하지 않아도 됩니다.`],
    [],
    ["컬럼 설명"],
    ["시트", "컬럼", "형식", "필수", "설명", "사용하는 차트"],
  ];

  for (const source of template.sources) {
    for (const role of source.roles) {
      rows.push([
        safeSheetName(source.label),
        role.label,
        TYPE_LABELS[sampleColumnType(role)],
        role.required ? "필수" : "선택",
        role.description ?? "",
        chartsUsingRole(template, source, role).join(", "),
      ]);
    }
  }

  const ws = XLSX.utils.aoa_to_sheet(rows);
  // 긴 안내 문장은 첫 열 너비 계산에서 제외 (표 기준으로 맞춤)
  setColumnWidths(ws, rows.slice(12));
  return ws;
}

/** 데이터 시트: 1행 컬럼명 + 샘플 행. 날짜는 날짜 셀, 숫자는 천 단위 구분 서식 */
function buildDataSheet(source: TemplateSource, data: Record<string, unknown>[]) {
  const header = source.roles.map((r) => r.label);
  const types = source.roles.map(sampleColumnType);

  const body = data.map((row) =>
    source.roles.map((role, c) => {
      const v = row[role.label];
      if (types[c] === "date" && typeof v === "string") {
        const [y, m, d] = v.split("-").map(Number);
        return new Date(y, m - 1, d);   // 로컬 날짜 (업로드 정리 단계도 로컬 기준으로 읽음)
      }
      return v;
    }),
  );

  const rows = [header, ...body];
  const ws = XLSX.utils.aoa_to_sheet(rows, { cellDates: true, dateNF: "yyyy-mm-dd" });

  // 숫자 열은 1,000 형식으로 표시
  types.forEach((type, c) => {
    if (type !== "number") return;
    for (let r = 1; r < rows.length; r++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      if (cell && cell.t === "n") cell.z = "#,##0";
    }
  });

  setColumnWidths(ws, rows);
  return ws;
}

/** 템플릿 샘플 엑셀 (사용 방법 시트 + 데이터 시트) */
export function buildSampleWorkbook(template: DashboardTemplate): XLSX.WorkBook {
  const { dataTables } = buildSampleDataset(template);
  const wb = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(wb, buildGuideSheet(template), GUIDE_SHEET_NAME);
  template.sources.forEach((source, i) => {
    XLSX.utils.book_append_sheet(wb, buildDataSheet(source, dataTables[i].data), safeSheetName(source.label));
  });
  return wb;
}

export const sampleFileName = (template: DashboardTemplate) =>
  `${template.name.replace(/\s*&\s*/g, "·").replace(/[\\/:*?"<>|]/g, "")}_샘플.xlsx`;

/** 브라우저에서 샘플 엑셀 다운로드 */
export function downloadSampleExcel(template: DashboardTemplate) {
  XLSX.writeFile(buildSampleWorkbook(template), sampleFileName(template));
}
