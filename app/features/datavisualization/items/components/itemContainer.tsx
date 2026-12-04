import { memo, useCallback, useMemo } from "react";
import { resolveItem } from "~/engine/resolve";
import type { ActiveOption } from "../../pages/visualization";
import { useDashboard, useDashboardStore } from "../store/dashboardStore";
import { dashboardFilterMiss, describeFilter, isActiveFilter, type ItemFilter } from "~/engine/utils/filter";
import { FilterX } from "lucide-react";
import { ITEM_COMPONENTS } from "./itemRegistry";
import { EmptyByFilter } from "./widgets/emptyByFilter";
import type { EmptyCause } from "~/engine/resolve";

/**
 * 대시보드 패널 하나: 저장소에서 "자기 설정"과 공통 매핑·데이터만 구독해 해석(resolveItem)한 뒤 항목 컴포넌트에 넘김.
 * 다른 항목의 설정이 바뀌어도 이 항목의 settings 객체는 그대로라 다시 렌더·계산하지 않음.
 * (항목 컴포넌트 자체는 props 만 받는 순수 컴포넌트로 두어 템플릿 미리보기에서도 그대로 재사용)
 */
export const ItemContainer = memo(function ItemContainer({
  id,
  openOption,
}: {
  id: string;
  /** 페이지에서 항상 같은 함수로 넘겨야 memo 가 유지됨 */
  openOption: (option: ActiveOption) => void;
}) {
  const settings = useDashboard((s) => s.chartConfigs[id]);
  const mapping = useDashboard((s) => s.mapping);
  const dataTables = useDashboard((s) => s.dataTables);
  const dashboardFilters = useDashboard((s) => s.dashboardFilters);
  const store = useDashboardStore();

  const resolved = useMemo(
    () => (settings ? resolveItem(settings, mapping, dataTables, dashboardFilters, id) : null),
    [settings, mapping, dataTables, dashboardFilters, id],
  );

  // 차트끼리 연동: 이 항목에서 클릭해 만든 대시보드 필터 (항목마다 하나)
  // 실제로 거르고 있을 때만 (값이 비면 차트 강조도 풀림)
  const own = dashboardFilters.find((f) => f.origin === id && isActiveFilter(f));
  const toggle = useCallback(
    (filter: ItemFilter) =>
      store.setState((prev) => {
        const current = prev.dashboardFilters.find((f) => f.origin === id);
        const rest = prev.dashboardFilters.filter((f) => f.origin !== id);
        // 같은 값을 다시 누르면 해제, 다른 값이면 바꿈
        const next = current?.label === filter.label ? rest : [...rest, filter];
        return { ...prev, dashboardFilters: next };
      }),
    [store, id],
  );
  const clear = useCallback(
    () =>
      store.setState((prev) =>
        prev.dashboardFilters.some((f) => f.origin === id)
          ? { ...prev, dashboardFilters: prev.dashboardFilters.filter((f) => f.origin !== id) }
          : prev,
      ),
    [store, id],
  );
  const crossFilter = useMemo(() => ({ selected: own?.label, toggle, clear }), [own?.label, toggle, clear]);

  /** 0행 경고에서 원인 조건 하나 해제 (항목 필터는 이 항목 설정에서, 대시보드 필터는 목록에서) */
  const removeCause = useCallback(
    (cause: EmptyCause) =>
      store.setState((prev) => {
        if (cause.scope === "dashboard") {
          return { ...prev, dashboardFilters: prev.dashboardFilters.filter((f) => f.id !== cause.filterId) };
        }
        const current = prev.chartConfigs[id];
        if (!current) return prev;
        const filters = (current.filters ?? []).filter((f) => f.id !== cause.filterId);
        return { ...prev, chartConfigs: { ...prev.chartConfigs, [id]: { ...current, filters } } };
      }),
    [store, id],
  );

  // 필터 적용 범위: 대시보드 필터(다른 차트 클릭 포함)가 있는데 이 항목에는 하나도 걸리지 않으면 이유와 함께 흐리게.
  // 이 항목에서 클릭해 만든 조건은 자기 자신에 걸지 않으므로 제외 (선택한 값을 강조하는 중)
  const missReasons = useMemo(() => {
    if (!resolved?.ok || resolved.dashboardFilters > 0) return null;
    const others = dashboardFilters.filter((f) => isActiveFilter(f) && f.origin !== id);
    if (others.length === 0) return null;
    const columnTypes = new Map(resolved.table.children.map((c) => [c.label, c.type]));
    return others.map((f) => {
      const column = "column" in f.ref ? f.ref.column : "";
      return `${describeFilter(f, column)}: ${dashboardFilterMiss(f, columnTypes) ?? "적용 안 됨"}`;
    });
  }, [resolved, dashboardFilters, id]);

  if (!settings || !resolved) return null;

  // 원래 데이터는 있는데 필터로 모두 빠졌으면 빈 차트 대신 원인 안내
  if (resolved.ok && resolved.emptyCauses) {
    return (
      <EmptyByFilter
        causes={resolved.emptyCauses}
        originTitle={(origin) => store.getState().chartConfigs[origin]?.options?.title?.text || "다른 차트"}
        onRemove={removeCause}
        onOpenItemFilters={() => openOption({ id, componentType: "filter" })}
        onOpenDashboardFilters={() => openOption({ id, componentType: "dashboardFilter" })}
      />
    );
  }

  const ItemComponent = ITEM_COMPONENTS[settings.type];
  const item = <ItemComponent id={id} settings={settings} resolved={resolved} openOption={openOption} crossFilter={crossFilter} />;
  if (!missReasons || !resolved.ok) return item;

  const reason = [
    `대시보드 필터가 이 항목에는 적용되지 않습니다 (시트: ${resolved.table.label})`,
    ...missReasons.map((r) => `· ${r}`),
  ].join("\n");
  return (
    // 걸러지지 않은 항목: 흐리게 (마우스를 올리면 원래대로 읽을 수 있게)
    <div className="group/scope relative h-full w-full">
      <div className="h-full w-full opacity-40 transition-opacity duration-150 group-hover/scope:opacity-100">{item}</div>
      <span
        role="note"
        title={reason}
        aria-label={reason}
        className="pointer-events-auto absolute left-2 top-1.5 z-10 inline-flex items-center gap-1 rounded-md border bg-background/95 px-1.5 py-0.5 text-[11px] text-muted-foreground shadow-sm"
      >
        <FilterX className="h-3 w-3" aria-hidden />
        필터 미적용
      </span>
    </div>
  );
});
