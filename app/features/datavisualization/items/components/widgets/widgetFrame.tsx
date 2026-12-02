import { Unplug } from "lucide-react";
import { Button } from "~/common/components/ui/button";
import type { ResolveResult } from "~/engine/resolve";
import type { ItemFilter } from "~/engine/utils/filter";
import type { ChartSettings } from "~/engine/types/chart-config.types";
import type { ActiveOption } from "../../../pages/visualization";

export interface ItemProps {
  id: string;
  settings: ChartSettings;
  resolved: ResolveResult;
  /** 대시보드에서만 전달. 미리보기에서는 편집 불가 */
  openOption?: (option: ActiveOption) => void;
  /** 템플릿 미리보기처럼 작은 칸에 그릴 때 */
  compact?: boolean;
  /**
   * 차트끼리 연동 (대시보드에서만). selected = 이 차트에서 고른 값의 표시 이름,
   * toggle = 클릭한 값으로 거르기(같은 값이면 해제), clear = 해제
   */
  crossFilter?: {
    selected?: string;
    toggle: (filter: ItemFilter) => void;
    clear: () => void;
  };
}

/** 데이터가 연결되지 않았을 때의 안내 (차트·위젯 공통) */
export function MissingData({ id, resolved, openOption, compact }: Omit<ItemProps, "settings">) {
  if (resolved.ok) return null;
  const message =
    resolved.reason === "no-table" ? "연결된 데이터 시트가 없습니다." : `데이터 연결이 필요합니다: ${resolved.missingSlots.join(", ")}`;

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-2 text-center text-muted-foreground">
      <Unplug className={compact ? "h-4 w-4 opacity-60" : "h-6 w-6"} />
      {compact ? (
        <span className="text-[9px] opacity-60">컬럼 미연결</span>
      ) : (
        <p className="text-sm">{message}</p>
      )}
      {openOption && !compact && (
        <Button size="sm" variant="outline" onClick={() => openOption({ id, componentType: "series" })}>
          데이터 설정
        </Button>
      )}
    </div>
  );
}

/**
 * ECharts 가 아닌 아이템의 공통 틀.
 * 대시보드에서는 패널 머리글(탭)이 제목과 설정 버튼을 담당하므로 본문만 그리고,
 * 머리글이 없는 템플릿 미리보기(compact)에서만 제목을 함께 표시합니다.
 */
export function WidgetFrame({
  id,
  settings,
  resolved,
  openOption,
  compact,
  children,
}: ItemProps & { children: React.ReactNode }) {
  const title = settings.options?.title?.text ?? "";

  return (
    <div className={`flex h-full w-full flex-col overflow-hidden ${compact ? "p-1.5" : "px-5 py-4"}`}>
      {compact && <span className="truncate text-[11px] font-semibold">{title}</span>}
      <div className="min-h-0 flex-1">
        {resolved.ok ? children : <MissingData id={id} resolved={resolved} openOption={openOption} compact={compact} />}
      </div>
    </div>
  );
}
