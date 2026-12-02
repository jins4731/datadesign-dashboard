import { useMemo } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { computeKpi } from "~/engine/widgets";
import { formatPercent, PREVIOUS_PERIOD_LABEL } from "../../utils/format";
import { numberFormatters } from "~/engine/utils/format";
import { isActiveFilter } from "~/engine/utils/filter";
import { WidgetFrame, type ItemProps } from "./widgetFrame";

/**
 * 값 배열 → SVG 스파크라인 (차트 라이브러리 없이 그려 SSR 에서도 안전).
 * fill 이면 부모가 준 높이를 모두 채워 카드의 남는 공간을 추이 그래프로 씀
 */
function Sparkline({ values, compact, fill, color }: { values: number[]; compact?: boolean; fill?: boolean; color?: string }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values.map((v, i) => `${(i / (values.length - 1)) * 100},${28 - ((v - min) / span) * 24}`).join(" ");

  return (
    <svg
      viewBox="0 0 100 30"
      preserveAspectRatio="none"
      className={`w-full ${fill ? "h-full min-h-8" : compact ? "h-5" : "h-10"}`}
      aria-hidden
    >
      {/* 색을 고르지 않으면 브랜드 색(text-primary), 고르면 그 색 */}
      <polyline
        points={`0,30 ${points} 100,30`}
        fill={color ?? "currentColor"}
        fillOpacity={color ? 0.15 : undefined}
        className={color ? undefined : "text-primary/15"}
        stroke="none"
      />
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth={compact ? 1.5 : 2}
        vectorEffect="non-scaling-stroke"
        className={color ? undefined : "text-primary"}
        style={color ? { color } : undefined}
      />
    </svg>
  );
}

/**
 * KPI 카드. 숫자 → 직전 기간 대비 증감 → 추이 그래프를 위에서부터 붙여 쌓고,
 * 남는 높이는 추이 그래프가 채움 (가운데가 비지 않도록). 날짜가 없으면 숫자를 카드 가운데에 둠
 */
const KpiItem = (props: ItemProps) => {
  const { resolved, compact, settings } = props;
  const color = settings.style?.colors?.single;
  const fmt = numberFormatters(settings.style?.number);
  // 필터가 걸려 있으면 "전체 기간" 대신 "필터 적용"
  const filtered = (settings.filters ?? []).some(isActiveFilter);
  const kpi = useMemo(() => (resolved.ok ? computeKpi(resolved.data, resolved.config) : null), [resolved]);

  return (
    <WidgetFrame {...props}>
      {kpi && (
        <div className={`flex h-full flex-col overflow-hidden ${compact ? "gap-0.5" : "gap-2"} ${kpi.trend ? "" : "justify-center"}`}>
          <div>
            <div className={`font-bold tabular-nums tracking-tight ${compact ? "text-base" : "text-3xl"}`}>
              {compact ? fmt.short(kpi.value) : fmt.detail(kpi.value)}
            </div>
            {!compact && <div className="text-xs text-muted-foreground">{kpi.label} · {filtered ? "필터 적용" : "전체 기간"}</div>}
          </div>

          {kpi.trend && kpi.trend.change !== null && kpi.trend.last && (
            <div className={`flex items-center gap-1.5 ${compact ? "text-[9px]" : "text-xs"}`}>
              <span
                className={`inline-flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 font-medium ${
                  kpi.trend.change >= 0 ? "bg-emerald-500/10 text-emerald-700" : "bg-rose-500/10 text-rose-600"
                }`}
              >
                {kpi.trend.change >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                {formatPercent(kpi.trend.change, true)}
              </span>
              {!compact && (
                <span className="truncate text-muted-foreground">
                  {kpi.trend.last.period} · {PREVIOUS_PERIOD_LABEL[kpi.trend.grain]} 대비
                </span>
              )}
            </div>
          )}

          {kpi.trend &&
            (compact ? (
              <Sparkline values={kpi.trend.points.map((p) => p.value)} compact color={color} />
            ) : (
              // 남는 높이를 추이 그래프가 채움
              <div className="min-h-0 flex-1">
                <Sparkline values={kpi.trend.points.map((p) => p.value)} fill color={color} />
              </div>
            ))}
        </div>
      )}
    </WidgetFrame>
  );
};

export default KpiItem;
