import React from "react";
import ReactEcharts from "echarts-for-react";
import { Unplug } from "lucide-react";
import { Button } from "~/common/components/ui/button";
import { runEngine } from "~/engine/runEngine";
import type { ResolveResult } from "~/engine/resolve";
import type { ChartType } from "~/engine/types/chart-config.types";
import type { ActiveOption } from "../../pages/visualization";
import { useChartRegistry } from "../../hooks/useChartRegistry";

/** bar / line / scatter / pie 공통 아이템. 슬롯 해석(resolveItem)은 대시보드에서 수행해 결과만 받습니다. */
const ChartItem = ({
  id,
  type,
  resolved,
  openOption,
}: {
  id: string;
  type: ChartType;
  resolved: ResolveResult;
  openOption: (option: ActiveOption) => void;
}) => {
  const { register } = useChartRegistry(id);

  const option = React.useMemo(
    () => (resolved.ok ? runEngine(resolved.data, type, resolved.config) : null),
    [resolved, type],
  );

  if (!resolved.ok || !option) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center">
        <Unplug className="h-6 w-6 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">
          {!resolved.ok && resolved.reason === 'no-table'
            ? "연결된 데이터 시트가 없습니다."
            : `데이터 연결이 필요합니다: ${!resolved.ok ? resolved.missingSlots.join(", ") : ""}`}
        </p>
        <Button size="sm" variant="outline" onClick={() => openOption({ id, componentType: "series" })}>
          데이터 설정
        </Button>
      </div>
    );
  }

  const onEvents = {
    click: (params: any) => {
      const componentType = params.componentType;
      if (!["xAxis", "yAxis", "title", "series"].includes(componentType)) return;
      openOption({ id, componentType });
    },
  };

  return (
    <div className="w-full h-full relative overflow-hidden">
      <ReactEcharts
        option={option}
        theme={"dark"}
        onEvents={onEvents}
        style={{ height: "100%", width: "100%" }}
        replaceMerge={["series", "xAxis", "yAxis"]}
        onChartReady={(chart) => {
          register(id, chart);
        }}
      />
    </div>
  );
};

export default ChartItem;
