import { useLoaderData } from "react-router";
import { Welcome } from "../components/welcome";
import { requireUser } from "~/server/auth.server";
import { deleteDashboard, listDashboards } from "~/server/dashboard.server";
import type { Route } from "./+types/home";

export function meta({}: Route.MetaArgs) {
  return [{ title: "홈 · Sheetboard" }];
}

/** 앱 홈 (/app). 레이아웃에서도 로그인을 확인하지만, 로더는 병렬로 실행되므로 여기서도 사용자 id 를 얻어 둠 */
export async function loader({ request }: Route.LoaderArgs) {
  const { user } = await requireUser(request);
  const savedDashboards = await listDashboards(user.id);
  return { savedDashboards };
}

export type HomeActionResult = { ok: true; deletedId: string } | { ok: false; error: string };

/** 홈 목록에서 대시보드 삭제. 본인 것만 지워짐 */
export async function action({ request }: Route.ActionArgs): Promise<HomeActionResult> {
  const { user } = await requireUser(request);
  const formData = await request.formData();
  if (formData.get("intent") !== "delete") return { ok: false, error: "알 수 없는 요청입니다." };
  const id = String(formData.get("dashboardId") ?? "");
  try {
    const deleted = await deleteDashboard({ id, userId: user.id });
    if (!deleted) return { ok: false, error: "대시보드를 찾을 수 없습니다. 이미 삭제되었거나 권한이 없습니다." };
    return { ok: true, deletedId: id };
  } catch (error) {
    console.error("[dashboard] 삭제 실패", error);
    return { ok: false, error: "삭제하지 못했습니다. 잠시 후 다시 시도해 주세요." };
  }
}

export default function Home() {
  const { savedDashboards } = useLoaderData<typeof loader>();
  return <Welcome savedDashboards={savedDashboards} />;
}
