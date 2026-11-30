import { useMemo } from "react";
import { computeProgress } from "~/engine/widgets";
import { formatCompact, formatNumber, formatPercent } from "../../utils/format";
import { WidgetFrame, type ItemProps } from "./widgetFrame";

/** 목표 진행: 실적 / 목표값 막대 */
const ProgressItem = (props: ItemProps) => {
  const { id, settings, resolved, openOption, compact } = props;
  const progress = useMemo(
    () => (resolved.ok ? computeProgress(resolved.data, resolved.config, settings.params?.target) : null),
    [resolved, settings.params?.target],
  );
  const fmt = compact ? formatCompact : formatNumber;

  return (
    <WidgetFrame {...props}>
      {/* 위쪽 정렬: 공간이 좁을 때 가운데 정렬이면 내용이 제목 위로 넘침 */}
      {progress && (
        <div className={`flex h-full flex-col overflow-hidden ${compact ? "gap-1 pt-0.5" : "gap-2 pt-2"}`}>
          {progress.ratio === null ? (
            <div className={`text-muted-foreground ${compact ? "text-[9px]" : "text-sm"}`}>
              실적 {fmt(progress.actual)} ·{" "}
              {openOption && !compact ? (
                <button type="button" className="underline" onClick={() => openOption({ id, componentType: "series" })}>
                  목표값을 입력하세요
                </button>
              ) : (
                "목표값 미입력"
              )}
            </div>
          ) : (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <span className={`font-bold tabular-nums ${compact ? "text-sm" : "text-3xl"}`}>{formatPercent(progress.ratio)}</span>
                {!compact && (
                  <span className="tabular-nums text-xs text-muted-foreground">
                    {fmt(progress.actual)} / {fmt(progress.target)}
                  </span>
                )}
              </div>
              <div className={`w-full overflow-hidden rounded-full bg-muted ${compact ? "h-1.5" : "h-3"}`}>
                <div
                  className={`h-full rounded-full transition-[width] ${progress.ratio >= 1 ? "bg-emerald-500" : "bg-violet-500"}`}
                  style={{ width: `${Math.min(progress.ratio, 1) * 100}%` }}
                />
              </div>
              {!compact && (
                <div className="text-xs text-muted-foreground">
                  {progress.ratio >= 1
                    ? `목표 달성 (초과 ${formatNumber((progress.actual ?? 0) - (progress.target ?? 0))})`
                    : `목표까지 ${formatNumber((progress.target ?? 0) - (progress.actual ?? 0))}`}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </WidgetFrame>
  );
};

export default ProgressItem;
