import { Form, Link, Outlet, useLoaderData, useOutletContext } from "react-router";
import { Button } from "~/common/components/ui/button";
import { SidebarProvider, SidebarTrigger } from "~/common/components/ui/sidebar";
import { AppSidebar } from "~/features/navigation/compoenets/app-sidebar";
import { BrandMark } from "~/features/marketing/components/brand";
import { requireUser } from "~/server/auth.server";
import type { RootOutletContext } from "~/root";
import type { Route } from "./+types/app-layout";
import { HEADER_SLOT_ID } from "./useHeaderSlot";

/** 앱 화면(대시보드·업로드·템플릿)은 모두 로그인이 필요하므로 레이아웃에서 한 번에 확인 */
export async function loader({ request }: Route.LoaderArgs) {
  const { user } = await requireUser(request);
  return { email: user.email ?? "" };
}

/** 로그인 후 앱 화면: 왼쪽 사이드바 + 상단 바. 화면 높이에 맞춰 내부만 스크롤 */
export default function AppLayout() {
  const { email } = useLoaderData<typeof loader>();
  const context = useOutletContext<RootOutletContext>();

  return (
    <SidebarProvider className="flex h-screen overflow-hidden bg-muted/40">
      <AppSidebar dataTables={context.dataTables} deleteNode={context.deleteNode} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 items-center gap-3 border-b bg-background px-4">
          <SidebarTrigger />
          <Link to="/app" className="flex shrink-0 items-center gap-2" aria-label="Sheetboard 홈">
            <BrandMark className="h-6 w-6" />
            <span className="text-sm font-semibold">Sheetboard</span>
          </Link>

          {/* 페이지별 도구(예: 대시보드의 데이터 선택·항목 추가·저장)가 들어오는 자리. useHeaderSlot + createPortal 로 채움 */}
          <div id={HEADER_SLOT_ID} className="flex min-w-0 flex-1 items-center gap-2" />

          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden text-xs text-muted-foreground xl:block">{email}</span>
            <Form action="/auth/logout" method="post">
              <Button type="submit" variant="ghost" size="sm" className="h-8 text-xs">
                로그아웃
              </Button>
            </Form>
          </div>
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
