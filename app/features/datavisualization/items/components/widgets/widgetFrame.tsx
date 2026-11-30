import { Settings2, Unplug } from "lucide-react";
import { Button } from "~/common/components/ui/button";
import type { ResolveResult } from "~/engine/resolve";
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
 * ECharts 가 아닌 아이템의 공통 틀: 제목(클릭 → 제목 설정), 데이터 설정 버튼, 미연결 안내.
 * 차트는 ECharts 클릭 이벤트로 다이얼로그를 열지만 위젯은 이 버튼들로 엽니다.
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
  const titleColor = settings.options?.title?.textStyle?.color;

  return (
    <div className={`group flex h-full w-full flex-col overflow-hidden ${compact ? "p-1.5" : "p-3"}`}>
      <div className="flex items-center justify-between gap-2">
        {openOption && !compact ? (
          <button
            type="button"
            title="제목 설정"
            onClick={() => openOption({ id, componentType: "title" })}
            className="truncate text-left text-sm font-semibold hover:underline"
            style={titleColor ? { color: titleColor } : undefined}
          >
            {title}
          </button>
        ) : (
          <span
            className={`truncate font-semibold ${compact ? "text-[11px]" : "text-sm"}`}
            style={titleColor ? { color: titleColor } : undefined}
          >
            {title}
          </span>
        )}
        {openOption && !compact && (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0 opacity-60 group-hover:opacity-100"
            aria-label="데이터 설정"
            onClick={() => openOption({ id, componentType: "series" })}
          >
            <Settings2 className="h-4 w-4" />
          </Button>
        )}
      </div>
      <div className="min-h-0 flex-1">
        {resolved.ok ? children : <MissingData id={id} resolved={resolved} openOption={openOption} compact={compact} />}
      </div>
    </div>
  );
}
