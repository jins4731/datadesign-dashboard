import { data } from "react-router";
import { requireUser } from "~/server/auth.server";
import { createDataset, deleteDataset } from "~/server/dataset.server";
import { DATASET_MAX_BYTES, type DatasetColumn } from "../types";
import type { Route } from "./+types/datasets";

/**
 * POST /api/datasets — 데이터 저장(intent=create, 행은 브라우저에서 gzip 한 파일) / 삭제(intent=delete).
 * 본인 계정 것만 다룸
 */
export async function action({ request }: Route.ActionArgs) {
  const { user, responseHeaders } = await requireUser(request);
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");

  if (intent === "delete") {
    const id = String(form.get("id") ?? "");
    const ok = id ? await deleteDataset({ id, userId: user.id }) : false;
    return data({ ok, intent, id }, { status: ok ? 200 : 404, headers: responseHeaders });
  }

  if (intent === "create") {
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
      return data({ ok: false, intent, error: "잘못된 요청입니다." }, { status: 400, headers: responseHeaders });
    }
    if (file.size > DATASET_MAX_BYTES) {
      return data({ ok: false, intent, error: "too-large" }, { status: 413, headers: responseHeaders });
    }
    const rowsGz = Buffer.from(await file.arrayBuffer());
    // gzip 파일인지만 확인 (매직 넘버 1f 8b)
    if (rowsGz[0] !== 0x1f || rowsGz[1] !== 0x8b) {
      return data({ ok: false, intent, error: "잘못된 요청입니다." }, { status: 400, headers: responseHeaders });
    }
    try {
      const row = await createDataset({ userId: user.id, name, fileName, columns, rowCount, rowsGz });
      return data({ ok: true, intent, id: row.id }, { headers: responseHeaders });
    } catch (error) {
      console.error("[dataset] 저장 실패", error);
      return data({ ok: false, intent, error: "저장하지 못했습니다. 잠시 후 다시 시도해 주세요." }, { status: 500, headers: responseHeaders });
    }
  }

  return data({ ok: false, intent, error: "잘못된 요청입니다." }, { status: 400, headers: responseHeaders });
}
