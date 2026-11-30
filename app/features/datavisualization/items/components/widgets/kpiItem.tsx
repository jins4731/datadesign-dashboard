import { useMemo } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { computeKpi } from "~/engine/widgets";
import { formatCompact, formatNumber, formatPercent, PREVIOUS_PERIOD_LABEL } from "../../utils/format";
import { WidgetFrame, type ItemProps } from "./widgetFrame";

/** 값 배열 → SVG 스파크라인 (차트 라이브러리 없이 그려 SSR 에서도 안전) */
function Sparkline({ values, compact }: { values: number[]; compact?: boolean }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values.map((v, i) => `${(i / (values.length - 1)) * 100},${28 - ((v - min) / span) * 24}`).join(" ");

  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className={`w-full ${compact ? "h-5" : "h-10"}`} aria-hidden>
      <polyline points={`0,30 ${points} 100,30`} fill="currentColor" className="text-violet-500/15" stroke="none" />
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth={compact ? 1.5 : 2}
        vectorEffect="non-scaling-stroke"
        className="text-violet-400"
      />
    </svg>
  );
}

const KpiItem = (props: ItemProps) => {
  const { resolved, compact } = props;
  const kpi = useMemo(() => (resolved.ok ? computeKpi(resolved.data, resolved.config) : null), [resolved]);

  return (
    <WidgetFrame {...props}>
      {kpi && (
        <div className="flex h-full flex-col justify-between gap-1 overflow-hidden">
          <div>
            <div className={`font-bold tabular-nums tracking-tight ${compact ? "text-base" : "text-2xl xl:text-3xl"}`}>
              {compact ? formatCompact(kpi.value) : formatNumber(kpi.value)}
            </div>
            {!compact && <div className="text-xs text-muted-foreground">{kpi.label} · 전체 기간</div>}
          </div>

          {kpi.trend && (
            <div className="space-y-1">
              {kpi.trend.change !== null && kpi.trend.last && (
                <div className={`flex items-center gap-1.5 ${compact ? "text-[9px]" : "text-xs"}`}>
                  <span
                    className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-medium ${
                      kpi.trend.change >= 0 ? "bg-emerald-500/15 text-emerald-400" : "bg-rose-500/15 text-rose-400"
                    }`}
                  >
                    {kpi.trend.change >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    {formatPercent(kpi.trend.change, true)}
                  </span>
                  {!compact && (
                    <span className="text-muted-foreground">
                      {kpi.trend.last.period} · {PREVIOUS_PERIOD_LABEL[kpi.trend.grain]} 대비
                    </span>
                  )}
                </div>
              )}
              <Sparkline values={kpi.trend.points.map((p) => p.value)} compact={compact} />
            </div>
          )}
        </div>
      )}
    </WidgetFrame>
  );
};

export default KpiItem;
