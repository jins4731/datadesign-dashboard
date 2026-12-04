import { Link, Outlet, useLoaderData, useOutletContext } from "react-router";
import { SidebarProvider, SidebarTrigger } from "~/common/components/ui/sidebar";
import { AppSidebar } from "./app-sidebar";
import { BrandMark } from "~/features/marketing/components/brand";
import { requireUser } from "~/server/auth.server";
import { listDatasets } from "~/server/dataset.server";
import type { DatasetMeta } from "~/features/datasets/types";
import type { RootOutletContext } from "~/root";
import type { Route } from "./+types/app-layout";
import { HEADER_SLOT_ID } from "./useHeaderSlot";

/** 앱 화면(대시보드·업로드·템플릿)은 모두 로그인이 필요하므로 레이아웃에서 한 번에 확인 */
export async function loader({ request }: Route.LoaderArgs) {
  const { user } = await requireUser(request);
  // 내 데이터 목록 (행 데이터 제외). 데이터 저장·삭제(api/datasets) 뒤에 자동으로 다시 불러와짐
  const datasets = await listDatasets(user.id);
  return { email: user.email ?? "", datasets };
}

/** 앱 화면 페이지가 useOutletContext 로 받는 값: root 의 데이터 캐시 + 내 데이터 목록 */
export type AppOutletContext = RootOutletContext & { datasets: DatasetMeta[] };

/** 로그인 후 앱 화면: 왼쪽 사이드바(메뉴·올린 데이터·계정) + 상단 바(페이지 도구). 화면 높이에 맞춰 내부만 스크롤 */
export default function AppLayout() {
  const { email, datasets } = useLoaderData<typeof loader>();
  const rootContext = useOutletContext<RootOutletContext>();
  const context: AppOutletContext = { ...rootContext, datasets };

  return (
    <SidebarProvider className="flex h-screen overflow-hidden bg-muted/40">
      <AppSidebar email={email} datasets={datasets} dataTables={context.dataTables} deleteNode={context.deleteNode} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 items-center gap-3 border-b bg-background px-4">
          <SidebarTrigger />
          <Link to="/app" className="flex shrink-0 items-center gap-2" aria-label="Sheetboard 홈">
            <BrandMark className="h-6 w-6" />
            <span className="text-sm font-semibold">Sheetboard</span>
          </Link>

          {/* 페이지별 도구(예: 대시보드의 데이터 선택·항목 추가·저장)가 들어오는 자리. useHeaderSlot + createPortal 로 채움 */}
          <div id={HEADER_SLOT_ID} className="flex min-w-0 flex-1 items-center gap-2" />
        </header>

        <main className="min-w-0 flex-1 overflow-hidden p-2">
          <div className="h-full min-w-0 rounded-2xl border bg-background p-2 shadow-sm">
            <Outlet context={context} />
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}
