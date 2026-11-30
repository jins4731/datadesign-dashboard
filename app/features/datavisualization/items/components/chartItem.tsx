import React from "react";
import ReactEcharts from "echarts-for-react";
import { runEngine } from "~/engine/runEngine";
import { isEChartType } from "~/engine/types/chart-config.types";
import { useChartRegistry } from "../../hooks/useChartRegistry";
import { MissingData, type ItemProps } from "./widgets/widgetFrame";

/** bar / line / scatter / pie 공통 아이템. 슬롯 해석(resolveItem)은 대시보드에서 수행해 결과만 받습니다. */
const ChartItem = ({ id, settings, resolved, openOption }: ItemProps) => {
  const { register } = useChartRegistry(id);
  const type = settings.type;

  const option = React.useMemo(
    () => (resolved.ok && isEChartType(type) ? runEngine(resolved.data, type, resolved.config) : null),
    [resolved, type],
  );

  if (!resolved.ok || !option) {
    return <MissingData id={id} resolved={resolved} openOption={openOption} />;
  }

  const onEvents = {
    click: (params: any) => {
      const componentType = params.componentType;
      if (!["xAxis", "yAxis", "title", "series"].includes(componentType)) return;
      openOption?.({ id, componentType });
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
