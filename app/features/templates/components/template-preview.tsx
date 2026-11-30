import { useEffect, useMemo, useState } from "react";
import ReactEcharts from "echarts-for-react";
import { Unplug } from "lucide-react";
import { resolveItem, type ResolveResult } from "~/engine/resolve";
import { runEngine } from "~/engine/runEngine";
import type { DataMapping } from "~/engine/types/binding.types";
import { isEChartType, type EChartType } from "~/engine/types/chart-config.types";
import type { TableData } from "~/root";
import { ITEM_COMPONENTS } from "~/features/datavisualization/items/components/itemRegistry";
import { formatCompact } from "~/features/datavisualization/items/utils/format";
import { cn } from "~/lib/utils";
import type { DashboardTemplate, LayoutSpec, TemplateParamValues } from "../types";
import { templateItemSettings } from "../utils/instantiate";
import { buildSampleDataset } from "../utils/sampleData";

/** 대시보드와 같은 엔진 결과를 작은 크기에 맞게 다듬음 (축 이름·범례·파이 라벨 숨김, 글자 축소) */
function toPreviewOption(type: EChartType, resolved: Extract<ResolveResult, { ok: true }>) {
  const option = runEngine(resolved.data, type, resolved.config) as any;
  const axis = (a: any) =>
    a && {
      ...a,
      name: "",
      triggerEvent: false,
      axisLabel: { fontSize: 9, hideOverlap: true, ...(a.type === "value" ? { formatter: formatCompact } : {}) },
    };

  return {
    ...option,
    animation: false,
    backgroundColor: "transparent",
    // 미리보기에는 패널 머리글이 없으므로 차트 제목을 표시
    title: { ...option.title, show: true, left: 6, top: 4, triggerEvent: false, textStyle: { ...option.title?.textStyle, fontSize: 11 } },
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
 * 템플릿 미리보기: 템플릿 아이템을 실제 대시보드와 같은 경로로 렌더링합니다.
 * 차트는 ECharts, KPI·표·목표 진행은 대시보드와 같은 위젯 컴포넌트(compact)를 사용합니다.
 * mapping/dataTables 를 주면 사용자 데이터로, 없으면 템플릿 샘플 데이터로 그립니다.
 */
const TemplatePreview = ({
  template,
  mapping,
  dataTables,
  paramValues,
  className = "h-48",
}: {
  template: DashboardTemplate;
  mapping?: DataMapping;
  dataTables?: TableData[];
  /** 매핑 화면에서 입력 중인 목표값 등 */
  paramValues?: TemplateParamValues;
  className?: string;
}) => {
  // ECharts 는 DOM 이 필요하고, SSR 에서는 echarts-for-react default import 가 모듈 객체로 들어오므로 브라우저에서만 렌더링
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const items = useMemo(() => {
    const source = mapping && dataTables ? { mapping, dataTables } : buildSampleDataset(template);
    return new Map(
      template.items.map((item) => {
        const settings = templateItemSettings(template, item, paramValues);
        const resolved = resolveItem(settings, source.mapping, source.dataTables);
        const option = resolved.ok && isEChartType(item.type) ? toPreviewOption(item.type, resolved) : null;
        return [item.id, { item, settings, resolved, option }];
      }),
    );
  }, [template, mapping, dataTables, paramValues]);

  const renderLeaf = (entry: NonNullable<ReturnType<typeof items.get>>) => {
    const { item, settings, resolved, option } = entry;

    if (!isEChartType(item.type)) {
      const Widget = ITEM_COMPONENTS[item.type];
      return <Widget id={item.id} settings={settings} resolved={resolved} compact />;
    }
    if (!option) {
      return (
        <div className="flex h-full flex-col items-center justify-center gap-1 p-1 text-center text-muted-foreground opacity-60">
          <Unplug className="h-4 w-4" />
          <span className="w-full truncate text-[10px]">{item.title}</span>
          <span className="text-[9px]">컬럼 미연결</span>
        </div>
      );
    }
    return mounted ? (
      <ReactEcharts option={option} style={{ height: "100%", width: "100%" }} />
    ) : (
      <div className="h-full w-full animate-pulse bg-muted/30" />
    );
  };

  const renderNode = (spec: LayoutSpec, vertical: boolean, key: string | number): React.ReactNode => {
    if (typeof spec === "string") {
      const entry = items.get(spec);
      if (!entry) return null;
      return (
        <div key={key} className="flex-1 min-w-0 min-h-0 overflow-hidden rounded-md border bg-muted/20">
          {renderLeaf(entry)}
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
    <div className={cn("flex flex-row gap-1 rounded-lg border bg-background p-1", className)}>
      {template.layout.map((spec, i) => renderNode(spec, true, i))}
    </div>
  );
};

export default TemplatePreview;
