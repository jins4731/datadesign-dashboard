import { memo, useCallback, useMemo } from "react";
import { resolveItem } from "~/engine/resolve";
import type { ActiveOption } from "../../pages/visualization";
import { useDashboard, useDashboardStore } from "../store/dashboardStore";
import { isActiveFilter, type ItemFilter } from "~/engine/utils/filter";
import { ITEM_COMPONENTS } from "./itemRegistry";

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

  if (!settings || !resolved) return null;

  const ItemComponent = ITEM_COMPONENTS[settings.type];
  return <ItemComponent id={id} settings={settings} resolved={resolved} openOption={openOption} crossFilter={crossFilter} />;
});
