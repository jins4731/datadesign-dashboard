import React from "react";
import ReactEcharts from "echarts-for-react";
import { fitCalendar } from "~/engine/charts/calendarChart";
import { ensureKoreaMap, isKoreaMapReady } from "~/engine/geo/registerKoreaMap";
import { runEngine } from "~/engine/runEngine";
import { isEChartType } from "~/engine/types/chart-config.types";
import { useChartRegistry } from "../../hooks/useChartRegistry";
import { MissingData, type ItemProps } from "./widgets/widgetFrame";

/** ECharts 차트 공통 아이템 (막대·라인·산점도·파이·퍼널·달력). 슬롯 해석(resolveItem)은 대시보드에서 수행해 결과만 받습니다. */
const ChartItem = ({ id, settings, resolved, openOption }: ItemProps) => {
  const { register } = useChartRegistry(id);
  const type = settings.type;

  const option = React.useMemo(
    () => (resolved.ok && isEChartType(type) ? runEngine(resolved.data, type, resolved.config) : null),
    [resolved, type],
  );

  // 달력 히트맵은 칸을 정사각형으로 맞추려고 패널 크기가 필요함
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState<{ width: number; height: number } | null>(null);
  React.useEffect(() => {
    const el = containerRef.current;
    if (type !== "calendar" || !el) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize((prev) => (prev && prev.width === width && prev.height === height ? prev : { width, height }));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [type, option]);

  // 지도: 시도 지도를 처음 쓸 때 불러와 등록한 뒤에 그림 (등록 전에 그리면 ECharts 오류)
  const [mapReady, setMapReady] = React.useState(isKoreaMapReady);
  React.useEffect(() => {
    if (type !== "map" || mapReady) return;
    let alive = true;
    ensureKoreaMap()
      .then(() => alive && setMapReady(true))
      .catch((error) => console.error("[map] 시도 지도를 불러오지 못했습니다", error));
    return () => {
      alive = false;
    };
  }, [type, mapReady]);

  const fitted = React.useMemo(
    () => (option && type === "calendar" && size ? fitCalendar(option, size) : option),
    [option, type, size],
  );

  if (!resolved.ok || !option || !fitted) {
    return <MissingData id={id} resolved={resolved} openOption={openOption} />;
  }
  if (type === "map" && !mapReady) {
    return <div className="flex h-full items-center justify-center text-xs text-muted-foreground">지도를 불러오는 중…</div>;
  }

  const onEvents = {
    click: (params: any) => {
      const componentType = params.componentType;
      if (!["xAxis", "yAxis", "title", "series"].includes(componentType)) return;
      openOption?.({ id, componentType });
    },
  };

  return (
    <div ref={containerRef} className="w-full h-full relative overflow-hidden">
      <ReactEcharts
        option={fitted}
        onEvents={onEvents}
        style={{ height: "100%", width: "100%" }}
        replaceMerge={["series", "xAxis", "yAxis", "calendar", "visualMap"]}
        onChartReady={(chart) => {
          register(id, chart);
        }}
      />
    </div>
  );
};

export default ChartItem;
