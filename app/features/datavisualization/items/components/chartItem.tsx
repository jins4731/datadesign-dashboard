import React from "react";
import ReactEcharts from "echarts-for-react";
import { fitCalendar } from "~/engine/charts/calendarChart";
import { ensureKoreaMap, isKoreaMapReady } from "~/engine/geo/registerKoreaMap";
import { runEngine } from "~/engine/runEngine";
import { isEChartType } from "~/engine/types/chart-config.types";
import { crossFilterFor } from "~/engine/utils/crossFilter";
import { highlightSelection } from "~/engine/charts/selection";
import { useChartRegistry } from "../../hooks/useChartRegistry";
import { MissingData, type ItemProps } from "./widgets/widgetFrame";

/** ECharts 차트 공통 아이템 (막대·라인·산점도·파이·퍼널·달력). 슬롯 해석(resolveItem)은 대시보드에서 수행해 결과만 받습니다. */
const ChartItem = ({ id, settings, resolved, openOption, crossFilter }: ItemProps) => {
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

  const selected = crossFilter?.selected;
  const fitted = React.useMemo(() => {
    const sized = option && type === "calendar" && size ? fitCalendar(option, size) : option;
    // 이 차트에서 클릭해 다른 차트를 거르고 있으면 고른 값만 진하게
    return sized && highlightSelection(sized, type, selected);
  }, [option, type, size, selected]);

  /** 클릭한 값으로 다른 차트 거르기. 걸 수 없으면 false */
  const selectValue = (click: { name?: string; value?: unknown; treePath?: string[] }) => {
    if (!crossFilter || !resolved.ok) return false;
    const filter = crossFilterFor(type, click, resolved, id);
    if (!filter) return false;
    crossFilter.toggle(filter);
    return true;
  };

  // 데이터가 아닌 곳 클릭. ECharts 인스턴스 이벤트는 처음 한 번만 걸므로 최신 처리 함수는 ref 로
  const zrClickRef = React.useRef<(chart: any, e: { target?: unknown; offsetX: number; offsetY: number }) => void>(undefined);
  zrClickRef.current = (chart, e) => {
    if (e.target) return;
    // 라인: 점이 작아 맞히기 어려우므로 그림 영역 안이면 가장 가까운 X축 항목을 고른 것으로
    if (type === "line" && fitted && chart.containPixel("grid", [e.offsetX, e.offsetY])) {
      const index = chart.convertFromPixel({ xAxisIndex: 0 }, e.offsetX);
      const dataset = (fitted as any).dataset?.[0];
      const key = dataset?.dimensions?.[0];
      const row = typeof index === "number" ? dataset?.source?.[Math.round(index)] : undefined;
      if (row && key !== undefined && selectValue({ name: String(row[key]) })) return;
    }
    // 그 밖의 빈 곳 = 연동 해제
    crossFilter?.clear();
  };

  // ECharts 클릭 처리. 최신 내용은 ref 로 읽고 onEvents 객체는 처음 것을 계속 넘김 —
  // echarts-for-react 3.0.5 는 onEvents 가 바뀌면 새 함수를 등록하면서 옛 함수는 지우지 못해(감싼 함수로 등록하고 원래 함수로 해제),
  // 렌더할 때마다 클릭 처리가 하나씩 쌓임 → 한 번 클릭에 여러 번 실행 (연동: 다른 조각을 누르면 교체 직후 해제되는 버그)
  const clickRef = React.useRef<(params: any) => void>(() => {});
  clickRef.current = (params: any) => {
    const componentType = params.componentType;
    // 데이터 클릭: 그 값으로 다른 차트 거르기 (차트끼리 연동). 걸 수 없는 차트는 설정 열기
    if (
      componentType === "series" &&
      selectValue({ name: params.name, value: params.value, treePath: params.treePathInfo?.map((n: { name: string }) => n.name) })
    ) {
      return;
    }
    if (!["xAxis", "yAxis", "title", "series"].includes(componentType)) return;
    openOption?.({ id, componentType });
  };
  const onEvents = React.useMemo(() => ({ click: (params: any) => clickRef.current(params) }), []);

  if (!resolved.ok || !option || !fitted) {
    return <MissingData id={id} resolved={resolved} openOption={openOption} />;
  }
  if (type === "map" && !mapReady) {
    return <div className="flex h-full items-center justify-center text-xs text-muted-foreground">지도를 불러오는 중…</div>;
  }

  return (
    <div ref={containerRef} className="w-full h-full relative overflow-hidden">
      <ReactEcharts
        option={fitted}
        onEvents={onEvents}
        style={{ height: "100%", width: "100%" }}
        replaceMerge={["series", "xAxis", "yAxis", "calendar", "visualMap"]}
        onChartReady={(chart) => {
          register(id, chart);
          chart.getZr().on("click", (e: { target?: unknown; offsetX: number; offsetY: number }) => zrClickRef.current?.(chart, e));
        }}
      />
    </div>
  );
};

export default ChartItem;
