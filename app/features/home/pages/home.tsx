import { useLoaderData } from "react-router";
import { Welcome } from "../components/welcome";
import { requireUser } from "~/server/auth.server";
import { listDashboards } from "~/server/dashboard.server";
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

export default function Home() {
  const { savedDashboards } = useLoaderData<typeof loader>();
  return <Welcome savedDashboards={savedDashboards} />;
}
