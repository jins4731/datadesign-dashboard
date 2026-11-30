import { ChartBar, ChartLine, ChartPie, ChartScatter } from "lucide-react";
import type { ChartType } from "~/engine/types/chart-config.types";
import type { DashboardTemplate, LayoutSpec } from "../types";

const ICONS: Record<ChartType, typeof ChartBar> = {
  bar: ChartBar,
  line: ChartLine,
  scatter: ChartScatter,
  pie: ChartPie,
};

/** 템플릿 레이아웃 썸네일. enabled 에 없는 아이템은 흐리게 표시 */
const TemplatePreview = ({
  template,
  enabled,
  className = "h-32",
}: {
  template: DashboardTemplate;
  enabled?: Set<string>;
  className?: string;
}) => {
  const itemsById = new Map(template.items.map((i) => [i.id, i]));

  const renderNode = (spec: LayoutSpec, vertical: boolean, key: string | number): React.ReactNode => {
    if (typeof spec === "string") {
      const item = itemsById.get(spec);
      if (!item) return null;
      const Icon = ICONS[item.type];
      const active = !enabled || enabled.has(item.id);
      return (
        <div
          key={key}
          title={item.title}
          className={`flex flex-1 min-w-0 min-h-0 flex-col items-center justify-center gap-1 rounded-md border p-1 text-center transition-opacity
            ${active ? "bg-violet-500/10 border-violet-500/30 text-violet-400" : "bg-muted/30 border-dashed opacity-40 text-muted-foreground"}`}
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span className="w-full truncate text-[10px] leading-tight">{item.title}</span>
        </div>
      );
    }

    return (
      <div
        key={key}
        className={`flex min-w-0 min-h-0 gap-1 ${vertical ? "flex-col" : "flex-row"}`}
        style={{ flex: spec.weight ?? 50 }}
      >
        {spec.children.map((child, i) => renderNode(child, !vertical, i))}
      </div>
    );
  };

  return (
    <div className={`flex flex-row gap-1 rounded-lg border bg-background p-1.5 ${className}`}>
      {template.layout.map((spec, i) => renderNode(spec, true, i))}
    </div>
  );
};

export default TemplatePreview;
