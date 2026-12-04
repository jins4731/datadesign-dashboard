import type { ColumnNode, TableData, TableNode } from "~/root";
import { DATASET_MAX_BYTES, type DatasetColumn, type DatasetMeta } from "./types";

/** 문자열 → gzip (브라우저 내장 CompressionStream, 패키지 없음) */
export async function gzipText(text: string): Promise<Blob> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Response(stream).blob();
}

/** gzip → 문자열 */
export async function gunzipText(blob: Blob): Promise<string> {
  const stream = blob.stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).text();
}

/** 저장된 데이터의 컬럼 → 화면에서 쓰는 TableNode (id = 데이터 id) */
export function toTableNode(id: string, name: string, columns: DatasetColumn[]): TableNode {
  return {
    id,
    label: name,
    children: columns.map((c): ColumnNode => ({ id: `${id}_${c.label}`, parentId: id, label: c.label, type: c.type })),
  };
}

export class DatasetTooLargeError extends Error {
  constructor(public sizeBytes: number) {
    super("too-large");
  }
}

/**
 * 데이터를 내 계정에 저장하고, 저장된 id 로 바꾼 TableData 를 돌려줌.
 * 행은 브라우저에서 gzip 으로 압축해 보냄 (압축 3MB 넘으면 DatasetTooLargeError)
 */
export function saveDataset(table: TableData, fileName?: string | null): Promise<TableData> {
  return sendDataset("create", table, fileName);
}

/**
 * 저장된 데이터(id)의 내용을 새 엑셀로 바꿈 — 이 데이터를 쓰는 대시보드가 모두 새 내용으로 그려짐.
 * 이름은 그대로 두고 컬럼·행만 교체
 */
export function replaceDataset(id: string, name: string, table: TableData, fileName?: string | null): Promise<TableData> {
  return sendDataset("replace", { ...table, table: { ...table.table, label: name } }, fileName, id);
}

async function sendDataset(intent: "create" | "replace", table: TableData, fileName?: string | null, id?: string): Promise<TableData> {
  const columns: DatasetColumn[] = table.table.children.map((c) => ({ label: c.label, type: c.type }));
  const gz = await gzipText(JSON.stringify(table.data));
  if (gz.size > DATASET_MAX_BYTES) throw new DatasetTooLargeError(gz.size);

  const form = new FormData();
  form.set("intent", intent);
  if (id) form.set("id", id);
  form.set("name", table.table.label);
  if (fileName) form.set("fileName", fileName);
  form.set("columns", JSON.stringify(columns));
  form.set("rowCount", String(table.data.length));
  form.set("rows", gz, "rows.json.gz");

  const res = await fetch("/api/datasets", { method: "POST", body: form });
  const body = (await res.json().catch(() => null)) as { ok: boolean; id?: string; error?: string } | null;
  if (!res.ok || !body?.ok || !body.id) {
    if (body?.error === "too-large") throw new DatasetTooLargeError(gz.size);
    throw new Error(body?.error ?? "저장하지 못했습니다.");
  }
  return { table: toTableNode(body.id, table.table.label, columns), data: table.data, datasetId: body.id };
}

/** 저장된 데이터의 행을 불러와 TableData 로 */
export async function loadDataset(meta: DatasetMeta): Promise<TableData> {
  const res = await fetch(`/api/datasets/${encodeURIComponent(meta.id)}`);
  if (!res.ok) throw new Error(`데이터를 불러오지 못했습니다 (${res.status})`);
  const rows = JSON.parse(await gunzipText(await res.blob()));
  return { table: toTableNode(meta.id, meta.name, meta.columns), data: rows, datasetId: meta.id };
}

/** 새 엑셀로 바꿀 때 컬럼 비교: 빠진 컬럼(그 컬럼을 쓰는 항목이 비게 됨)·종류가 바뀐 컬럼·새로 생긴 컬럼 */
export function compareColumns(before: DatasetColumn[], after: DatasetColumn[]) {
  const next = new Map(after.map((c) => [c.label, c.type]));
  const prev = new Map(before.map((c) => [c.label, c.type]));
  return {
    missing: before.filter((c) => !next.has(c.label)).map((c) => c.label),
    typeChanged: before
      .filter((c) => next.has(c.label) && next.get(c.label) !== c.type)
      .map((c) => ({ label: c.label, from: c.type, to: next.get(c.label)! })),
    added: after.filter((c) => !prev.has(c.label)).map((c) => c.label),
  };
}

/** 사람이 읽는 크기 */
export const formatBytes = (n: number) =>
  n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`;
