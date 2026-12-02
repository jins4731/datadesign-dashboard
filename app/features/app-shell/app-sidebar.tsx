import { useState } from "react";
import { BarChart, ChevronsUpDown, Home, LayoutTemplate, LogOut, Sheet, Upload, X } from "lucide-react";
import { Link, useLocation, useSubmit } from "react-router";
import { Button } from "~/common/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/common/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/common/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
} from "~/common/components/ui/sidebar";
import type { TableData } from "~/root";

const NAV_ITEMS = [
  { title: "홈", url: "/app", icon: Home },
  { title: "파일 업로드", url: "/fileupload", icon: Upload },
  { title: "템플릿", url: "/templates", icon: LayoutTemplate },
  { title: "대시보드", url: "/visualization", icon: BarChart },
];

/** 하위 화면(예: /templates/:id)에서도 그 메뉴를 선택 상태로 */
const isActivePath = (pathname: string, url: string) => pathname === url || pathname.startsWith(`${url}/`);

/**
 * 앱 왼쪽 메뉴: 화면 이동 + 올린 데이터 목록 + 프로필(로그아웃).
 * collapsible="icon": 접으면 아이콘 줄로 남음 (대시보드 설정 패널을 열 때 자동으로 접힘)
 */
export function AppSidebar({
  email,
  dataTables,
  deleteNode,
}: {
  email: string;
  dataTables: TableData[];
  deleteNode: (node: { id: string; label: string; children: any[] }) => void;
}) {
  const { pathname } = useLocation();
  const submit = useSubmit();
  const [confirmDelete, setConfirmDelete] = useState<TableData | null>(null);

  const removeSheet = () => {
    if (!confirmDelete) return;
    const { table } = confirmDelete;
    deleteNode({ id: table.id, label: table.label, children: table.children });
    setConfirmDelete(null);
  };

  return (
    <Sidebar collapsible="icon" className="border-r bg-sidebar">
      <SidebarContent className="px-2 py-3">
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-1">
              {NAV_ITEMS.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton asChild isActive={isActivePath(pathname, item.url)} tooltip={item.title}>
                    <Link to={item.url}>
                      <item.icon />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* 올린 데이터: 메모리에만 있으므로(새로고침하면 사라짐) 지금 무엇이 있는지 보여 줌. 아이콘 줄에서는 숨김 */}
        <SidebarGroup className="group-data-[collapsible=icon]:hidden">
          <SidebarGroupLabel>올린 데이터</SidebarGroupLabel>
          <SidebarGroupContent>
            {dataTables.length === 0 ? (
              <p className="px-2 py-1 text-xs leading-relaxed text-muted-foreground">
                아직 없습니다.{" "}
                <Link to="/fileupload" className="font-medium text-foreground underline-offset-2 hover:underline">
                  엑셀 올리기
                </Link>
              </p>
            ) : (
              <>
                <SidebarMenu>
                  {dataTables.map((dt) => (
                    <SidebarMenuItem key={dt.table.id}>
                      {/* 누르는 동작이 없는 정보 줄이라 버튼이 아닌 div 로 (모양만 메뉴와 맞춤) */}
                      <SidebarMenuButton asChild className="h-auto cursor-default py-1.5 hover:bg-transparent active:bg-transparent">
                        <div>
                          <Sheet className="text-muted-foreground" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm">{dt.table.label}</span>
                            <span className="block text-xs text-muted-foreground">
                              {dt.data.length.toLocaleString("ko-KR")}행 · {dt.table.children.length}열
                            </span>
                          </span>
                        </div>
                      </SidebarMenuButton>
                      <SidebarMenuAction
                        showOnHover
                        aria-label={`${dt.table.label} 데이터 삭제`}
                        title="데이터 삭제"
                        onClick={() => setConfirmDelete(dt)}
                      >
                        <X />
                      </SidebarMenuAction>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
                <p className="px-2 pt-1 text-[11px] leading-relaxed text-muted-foreground">
                  새로고침하면 사라집니다. 대시보드를 저장하면 데이터도 함께 저장됩니다.
                </p>
              </>
            )}
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" tooltip={email || "계정"} aria-label="계정 메뉴">
                  <span
                    aria-hidden
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
                  >
                    {(email[0] ?? "?").toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm">{email || "계정"}</span>
                  <ChevronsUpDown className="ml-auto h-4 w-4 text-muted-foreground" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="w-56">
                <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">{email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => submit(null, { method: "post", action: "/auth/logout" })}>
                  <LogOut className="h-4 w-4" />
                  로그아웃
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <Dialog open={confirmDelete !== null} onOpenChange={(open) => !open && setConfirmDelete(null)}>
        <DialogContent className="rounded-xl sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>"{confirmDelete?.table.label}" 데이터를 삭제할까요?</DialogTitle>
            <DialogDescription>
              다시 쓰려면 엑셀을 다시 올려야 합니다. 지금 열려 있는 저장하지 않은 대시보드에서 이 데이터를 쓰는 항목은 비게
              됩니다. 저장된 대시보드에는 영향이 없습니다.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirmDelete(null)}>
              취소
            </Button>
            <Button variant="destructive" onClick={removeSheet}>
              삭제
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Sidebar>
  );
}
