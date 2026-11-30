import { useEffect, useMemo, useState } from "react";
import ReactEcharts from "echarts-for-react";
import { Unplug } from "lucide-react";
import { resolveItem, type ResolveResult } from "~/engine/resolve";
import { runEngine } from "~/engine/runEngine";
import type { DataMapping } from "~/engine/types/binding.types";
import type { ChartType } from "~/engine/types/chart-config.types";
import type { TableData } from "~/root";
import type { DashboardTemplate, LayoutSpec } from "../types";
import { templateItemSettings } from "../utils/instantiate";
import { buildSampleDataset } from "../utils/sampleData";

/** 축 숫자를 짧게 (1,400,000 → 140만) */
const compactNumber = (v: unknown) => {
  if (typeof v !== "number") return String(v);
  const abs = Math.abs(v);
  if (abs >= 1e8) return `${+(v / 1e8).toFixed(1)}억`;
  if (abs >= 1e4) return `${+(v / 1e4).toFixed(1)}만`;
  return v.toLocaleString();
};

/** 대시보드와 같은 엔진 결과를 작은 크기에 맞게 다듬음 (축 이름·범례·파이 라벨 숨김, 글자 축소) */
function toPreviewOption(type: ChartType, resolved: Extract<ResolveResult, { ok: true }>) {
  const option = runEngine(resolved.data, type, resolved.config) as any;
  const axis = (a: any) =>
    a && {
      ...a,
      name: "",
      triggerEvent: false,
      axisLabel: { fontSize: 9, hideOverlap: true, ...(a.type === "value" ? { formatter: compactNumber } : {}) },
    };

  return {
    ...option,
    animation: false,
    backgroundColor: "transparent",
    title: { ...option.title, triggerEvent: false, textStyle: { ...option.title?.textStyle, fontSize: 11 } },
    legend: { show: false },
    grid: { left: 8, right: 10, top: 34, bottom: 4, containLabel: true },
    xAxis: axis(option.xAxis),
    yAxis: axis(option.yAxis),
    series: option.series.map((s: any) =>
      type === "pie"
        ? { ...s, radius: ["30%", "62%"], center: ["50%", "58%"], label: { show: false } }
        : { ...s, symbolSize: type === "scatter" ? 6 : 3 },
    ),
  };
}

/**
 * 템플릿 미리보기: 템플릿 아이템을 실제 차트로 렌더링합니다.
 * mapping/dataTables 를 주면 사용자 데이터로, 없으면 템플릿 샘플 데이터로 그립니다.
 */
const TemplatePreview = ({
  template,
  mapping,
  dataTables,
  className = "h-48",
}: {
  template: DashboardTemplate;
  mapping?: DataMapping;
  dataTables?: TableData[];
  className?: string;
}) => {
  // ECharts 는 DOM 이 필요하고, SSR 에서는 echarts-for-react default import 가 모듈 객체로 들어오므로 브라우저에서만 렌더링
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const items = useMemo(() => {
    const source = mapping && dataTables ? { mapping, dataTables } : buildSampleDataset(template);
    return new Map(
      template.items.map((item) => {
        const resolved = resolveItem(templateItemSettings(template, item), source.mapping, source.dataTables);
        return [item.id, { item, option: resolved.ok ? toPreviewOption(item.type, resolved) : null }];
      }),
    );
  }, [template, mapping, dataTables]);

  const renderNode = (spec: LayoutSpec, vertical: boolean, key: string | number): React.ReactNode => {
    if (typeof spec === "string") {
      const entry = items.get(spec);
      if (!entry) return null;
      return (
        <div key={key} className="flex-1 min-w-0 min-h-0 overflow-hidden rounded-md border bg-muted/20">
          {entry.option ? (
            mounted ? (
              <ReactEcharts option={entry.option} theme="dark" style={{ height: "100%", width: "100%" }} />
            ) : (
              <div className="h-full w-full animate-pulse bg-muted/30" />
            )
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-1 p-1 text-center text-muted-foreground opacity-60">
              <Unplug className="h-4 w-4" />
              <span className="w-full truncate text-[10px]">{entry.item.title}</span>
              <span className="text-[9px]">컬럼 미연결</span>
            </div>
          )}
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

  // 루트는 가로 배치, 그 아래 그룹부터 세로 ↔ 가로가 번갈아 바뀜 (flexlayout row 규칙과 동일)
  return (
    <div className={`flex flex-row gap-1 rounded-lg border bg-background p-1 ${className}`}>
      {template.layout.map((spec, i) => renderNode(spec, true, i))}
    </div>
  );
};

export default TemplatePreview;
