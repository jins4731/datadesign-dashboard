import { useEffect, useState } from "react";
import { BarChart, ChevronsUpDown, FileUp, Home, LayoutTemplate, LogOut, MoreHorizontal, Sheet, Trash2, Upload } from "lucide-react";
import { Link, useFetcher, useLocation, useNavigate, useSubmit } from "react-router";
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
import type { DatasetMeta } from "~/features/datasets/types";

/** 사이드바 "올린 데이터" 한 줄: 내 계정에 저장된 데이터 또는 이 탭에만 있는 임시 데이터(샘플 등) */
interface DataRow {
  id: string;
  label: string;
  rowCount: number;
  columnCount: number;
  saved: boolean;
  /** 이 데이터를 쓰는 저장된 대시보드 */
  usedBy: { id: string; name: string }[];
  children: unknown[];
}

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
  datasets,
  dataTables,
  deleteNode,
}: {
  email: string;
  /** 내 계정에 저장된 데이터 */
  datasets: DatasetMeta[];
  /** 이 탭에서 쓰는 데이터 (저장된 것 중 불러온 것 + 임시 데이터) */
  dataTables: TableData[];
  deleteNode: (node: { id: string; label: string; children: any[] }) => void;
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const submit = useSubmit();
  const [confirmDelete, setConfirmDelete] = useState<DataRow | null>(null);
  const deleteFetcher = useFetcher<{ ok: boolean; id?: string }>();
  const deleting = deleteFetcher.state !== "idle";

  const rows: DataRow[] = [
    ...datasets.map((d) => ({
      id: d.id,
      label: d.name,
      rowCount: d.rowCount,
      columnCount: d.columns.length,
      saved: true,
      usedBy: d.usedBy,
      children: d.columns,
    })),
    // 저장하지 않은 임시 데이터 (샘플 데이터·예전 대시보드 저장본)
    ...dataTables
      .filter((dt) => !dt.datasetId && !datasets.some((d) => d.id === dt.table.id))
      .map((dt) => ({
        id: dt.table.id,
        label: dt.table.label,
        rowCount: dt.data.length,
        columnCount: dt.table.children.length,
        saved: false,
        usedBy: [],
        children: dt.table.children,
      })),
  ];

  // 저장된 데이터 삭제가 끝나면 이 탭의 캐시에서도 빼고 창 닫기 (목록은 레이아웃 로더가 다시 불러옴)
  useEffect(() => {
    if (deleteFetcher.state !== "idle" || !deleteFetcher.data?.ok || !deleteFetcher.data.id) return;
    const id = deleteFetcher.data.id;
    deleteNode({ id, label: "", children: [id] });
    setConfirmDelete((current) => (current?.id === id ? null : current));
  }, [deleteFetcher.state, deleteFetcher.data]);

  const removeData = () => {
    if (!confirmDelete) return;
    if (confirmDelete.saved) {
      deleteFetcher.submit({ intent: "delete", id: confirmDelete.id }, { method: "post", action: "/api/datasets" });
      return;
    }
    deleteNode({ id: confirmDelete.id, label: confirmDelete.label, children: confirmDelete.children as any[] });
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

        {/* 올린 데이터: 내 계정에 저장된 데이터 + 이 탭에만 있는 임시 데이터. 아이콘 줄에서는 숨김 */}
        <SidebarGroup className="group-data-[collapsible=icon]:hidden">
          <SidebarGroupLabel>올린 데이터</SidebarGroupLabel>
          <SidebarGroupContent>
            {rows.length === 0 ? (
              <p className="px-2 py-1 text-xs leading-relaxed text-muted-foreground">
                아직 없습니다.{" "}
                <Link to="/fileupload" className="font-medium text-foreground underline-offset-2 hover:underline">
                  엑셀 올리기
                </Link>
              </p>
            ) : (
              <>
                <SidebarMenu>
                  {rows.map((row) => (
                    <SidebarMenuItem key={row.id}>
                      {/* 누르는 동작이 없는 정보 줄이라 버튼이 아닌 div 로 (모양만 메뉴와 맞춤) */}
                      <SidebarMenuButton asChild className="h-auto cursor-default py-1.5 hover:bg-transparent active:bg-transparent">
                        <div>
                          <Sheet className="text-muted-foreground" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm">{row.label}</span>
                            <span className="block text-xs text-muted-foreground">
                              {row.rowCount.toLocaleString("ko-KR")}행 · {row.columnCount}열
                              {!row.saved && <span className="ml-1 text-amber-700">· 임시</span>}
                            </span>
                          </span>
                        </div>
                      </SidebarMenuButton>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <SidebarMenuAction showOnHover aria-label={`${row.label} 데이터 메뉴`} title="데이터 메뉴">
                            <MoreHorizontal />
                          </SidebarMenuAction>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent side="right" align="start" className="w-52">
                          {row.saved && (
                            // 같은 양식의 새 엑셀로 내용만 바꿈 → 이 데이터를 쓰는 대시보드가 모두 갱신
                            <DropdownMenuItem onSelect={() => navigate(`/fileupload?replace=${encodeURIComponent(row.id)}`)}>
                              <FileUp className="h-4 w-4" />
                              새 엑셀로 바꾸기
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(row)}>
                            <Trash2 className="h-4 w-4" />
                            삭제…
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
                {rows.some((r) => !r.saved) && (
                  <p className="px-2 pt-1 text-[11px] leading-relaxed text-muted-foreground">
                    임시 데이터는 새로고침하면 사라집니다. 대시보드를 저장하면 함께 저장됩니다.
                  </p>
                )}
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
            <DialogTitle>"{confirmDelete?.label}" 데이터를 삭제할까요?</DialogTitle>
            <DialogDescription>
              {confirmDelete?.saved
                ? "내 계정에서 지워지며 되돌릴 수 없습니다. 다시 쓰려면 엑셀을 다시 올려야 합니다."
                : "이 탭에만 있는 임시 데이터입니다. 지금 열려 있는 저장하지 않은 대시보드에서 이 데이터를 쓰는 항목은 비게 됩니다."}
            </DialogDescription>
          </DialogHeader>
          {confirmDelete?.saved && confirmDelete.usedBy.length > 0 && (
            <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
              저장된 대시보드 {confirmDelete.usedBy.length}개에서 사용 중입니다 ({confirmDelete.usedBy.slice(0, 3).map((b) => `"${b.name}"`).join(", ")}
              {confirmDelete.usedBy.length > 3 && ` 외 ${confirmDelete.usedBy.length - 3}개`}). 삭제하면 그 대시보드의 항목이 비어 보입니다.
            </p>
          )}
          {deleteFetcher.data && !deleteFetcher.data.ok && !deleting && (
            <p className="text-sm text-destructive">삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.</p>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirmDelete(null)} disabled={deleting}>
              취소
            </Button>
            <Button variant="destructive" onClick={removeData} disabled={deleting}>
              {deleting ? "삭제 중…" : "삭제"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Sidebar>
  );
}
