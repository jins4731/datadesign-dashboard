import { data } from "react-router";
import { requireUser } from "~/server/auth.server";
import { createDataset, deleteDataset, replaceDataset } from "~/server/dataset.server";
import { DATASET_MAX_BYTES, type DatasetColumn } from "../types";
import type { Route } from "./+types/datasets";

type Parsed =
  | { ok: true; name: string; fileName: string | null; columns: DatasetColumn[]; rowCount: number; rowsGz: Buffer }
  | { ok: false; status: number; error: string };

/** 저장·바꾸기 공통: 폼에서 컬럼·행 수·압축 파일을 읽고 확인 */
async function parseUpload(form: FormData): Promise<Parsed> {
  const name = String(form.get("name") ?? "").trim();
  const fileName = form.get("fileName") ? String(form.get("fileName")) : null;
  const rowCount = Number(form.get("rowCount"));
  const file = form.get("rows");
  let columns: DatasetColumn[] = [];
  try {
    columns = JSON.parse(String(form.get("columns") ?? "[]"));
  } catch {
    columns = [];
  }
  const validColumns =
    Array.isArray(columns) && columns.length > 0 &&
    columns.every((c) => typeof c?.label === "string" && ["string", "number", "date"].includes(c?.type));
  if (!name || !validColumns || !Number.isInteger(rowCount) || rowCount < 0 || !(file instanceof Blob)) {
    return { ok: false, status: 400, error: "잘못된 요청입니다." };
  }
  if (file.size > DATASET_MAX_BYTES) return { ok: false, status: 413, error: "too-large" };
  const rowsGz = Buffer.from(await file.arrayBuffer());
  // gzip 파일인지만 확인 (매직 넘버 1f 8b)
  if (rowsGz[0] !== 0x1f || rowsGz[1] !== 0x8b) return { ok: false, status: 400, error: "잘못된 요청입니다." };
  return { ok: true, name, fileName, columns, rowCount, rowsGz };
}

/**
 * POST /api/datasets — 데이터 저장(create) / 새 엑셀로 바꾸기(replace) / 삭제(delete).
 * 행은 브라우저에서 gzip 한 파일. 본인 계정 것만 다룸
 */
export async function action({ request }: Route.ActionArgs) {
  const { user, responseHeaders } = await requireUser(request);
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");
  const fail = (status: number, error: string) => data({ ok: false, intent, error }, { status, headers: responseHeaders });

  if (intent === "delete") {
    const id = String(form.get("id") ?? "");
    const ok = id ? await deleteDataset({ id, userId: user.id }) : false;
    return data({ ok, intent, id }, { status: ok ? 200 : 404, headers: responseHeaders });
  }

  if (intent === "create" || intent === "replace") {
    const parsed = await parseUpload(form);
    if (!parsed.ok) return fail(parsed.status, parsed.error);
    const { name, fileName, columns, rowCount, rowsGz } = parsed;
    try {
      if (intent === "replace") {
        const id = String(form.get("id") ?? "");
        const row = id ? await replaceDataset({ id, userId: user.id, fileName, columns, rowCount, rowsGz }) : null;
        if (!row) return fail(404, "데이터를 찾을 수 없습니다. 삭제되었을 수 있습니다.");
        return data({ ok: true, intent, id: row.id }, { headers: responseHeaders });
      }
      const row = await createDataset({ userId: user.id, name, fileName, columns, rowCount, rowsGz });
      return data({ ok: true, intent, id: row.id }, { headers: responseHeaders });
    } catch (error) {
      console.error(`[dataset] ${intent} 실패`, error);
      return fail(500, "저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    }
  }

  return fail(400, "잘못된 요청입니다.");
}
