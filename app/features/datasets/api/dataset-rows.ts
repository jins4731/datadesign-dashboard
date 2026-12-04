import { requireUser } from "~/server/auth.server";
import { getDatasetRows } from "~/server/dataset.server";
import type { Route } from "./+types/dataset-rows";

/** GET /api/datasets/:id — 압축된 행 데이터(gzip) 그대로. 브라우저가 풀어서 씀 (본인 것만) */
export async function loader({ request, params }: Route.LoaderArgs) {
  const { user, responseHeaders } = await requireUser(request);
  const rows = await getDatasetRows(params.id, user.id);
  const headers = new Headers(responseHeaders);
  if (!rows) return new Response("not found", { status: 404, headers });
  // octet-stream: 브라우저가 자동으로 풀지 않도록 (DecompressionStream 으로 직접 품)
  headers.set("Content-Type", "application/octet-stream");
  headers.set("Cache-Control", "private, no-store");
  return new Response(new Uint8Array(rows), { headers });
}
