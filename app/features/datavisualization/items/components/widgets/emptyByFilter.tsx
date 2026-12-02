import { FilterX } from "lucide-react";
import { Button } from "~/common/components/ui/button";
import type { EmptyCause } from "~/engine/resolve";

/**
 * 0행 경고: 원래 데이터는 있는데 필터 때문에 남은 행이 없을 때 빈 차트 대신 보여 줌.
 * 원인 조건마다 [해제], 시트에 없는 값이면 표기가 다를 수 있다고 안내.
 */
export function EmptyByFilter({
  causes,
  originTitle,
  onRemove,
  onOpenItemFilters,
  onOpenDashboardFilters,
}: {
  causes: EmptyCause[];
  /** 차트 클릭으로 만든 조건의 원래 차트 이름 */
  originTitle: (origin: string) => string;
  onRemove: (cause: EmptyCause) => void;
  onOpenItemFilters: () => void;
  onOpenDashboardFilters: () => void;
}) {
  const shown = causes.slice(0, 3);
  const hasItem = causes.some((c) => c.scope === "item");
  const hasDashboard = causes.some((c) => c.scope === "dashboard");

  return (
    <div className="flex h-full items-center justify-center overflow-auto p-4">
      <div className="w-full max-w-sm space-y-3 text-center">
        <FilterX className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden />
        <p className="text-sm font-medium">필터 조건에 맞는 데이터가 없습니다</p>
        <ul className="space-y-1.5 text-left">
          {shown.map((cause) => (
            <li key={`${cause.scope}:${cause.filterId}`} className="flex items-start gap-2 rounded-md bg-muted/60 px-2.5 py-1.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium" title={cause.text}>{cause.text}</p>
                <p className="text-[11px] text-muted-foreground">
                  {cause.origin ? `"${originTitle(cause.origin)}"에서 선택` : cause.scope === "item" ? "이 항목의 필터" : "대시보드 필터"}
                </p>
                {cause.missing.length > 0 && (
                  <p className="text-[11px] text-amber-700">
                    이 시트에는 {cause.missing.slice(0, 2).map((v) => `'${v || "(빈 값)"}'`).join(", ")}
                    {cause.missing.length > 2 && ` 외 ${cause.missing.length - 2}개`} 값이 없습니다 (표기가 다를 수 있음)
                  </p>
                )}
              </div>
              <Button type="button" variant="outline" size="sm" className="h-6 shrink-0 px-2 text-[11px]" onClick={() => onRemove(cause)}>
                해제
              </Button>
            </li>
          ))}
        </ul>
        {causes.length > shown.length && (
          <p className="text-[11px] text-muted-foreground">외 {causes.length - shown.length}개 조건</p>
        )}
        <div className="flex flex-wrap justify-center gap-2">
          {hasItem && (
            <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={onOpenItemFilters}>
              항목 필터 보기
            </Button>
          )}
          {hasDashboard && (
            <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={onOpenDashboardFilters}>
              대시보드 필터 보기
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
