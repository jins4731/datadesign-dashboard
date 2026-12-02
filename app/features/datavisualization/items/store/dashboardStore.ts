import { createContext, useContext, useSyncExternalStore } from "react";
import type { ChartSettings } from "~/engine/types/chart-config.types";
import type { DataMapping } from "~/engine/types/binding.types";
import type { TableData } from "~/root";
import type { ItemFilter } from "~/engine/utils/filter";

export type ChartConfigMap = Record<string, ChartSettings>;

/** 대시보드 편집 상태 (flexlayout 레이아웃 Model 은 별도) */
export interface DashboardState {
  chartConfigs: ChartConfigMap;
  mapping: DataMapping;
  dataTables: TableData[];
  /** 대시보드 전체 필터 (컬럼 이름 기준, 그 컬럼이 있는 시트의 항목에 모두 적용) */
  dashboardFilters: ItemFilter[];
}

/**
 * 대시보드 상태 저장소 (옵저버 패턴: subscribe / notify).
 * 각 항목은 useDashboard 셀렉터로 "자기 설정"만 구독하므로, 항목 하나를 바꾸면 그 항목만 다시 렌더·계산됩니다.
 * 상태는 불변으로 바꿈 — 바꾼 부분만 새 객체({ ...prev, [id]: next })라 다른 항목은 같은 객체로 남아 셀렉터 비교가 동작.
 */
export function createDashboardStore(initial: DashboardState) {
  let state = initial;
  const listeners = new Set<() => void>();

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /** 새 상태를 돌려주는 함수로 변경. 같은 객체를 돌려주면 아무에게도 알리지 않음 */
    setState(updater: (prev: DashboardState) => DashboardState) {
      const next = updater(state);
      if (next === state) return;
      state = next;
      listeners.forEach((listener) => listener());
    },
  };
}

export type DashboardStore = ReturnType<typeof createDashboardStore>;

export const DashboardStoreContext = createContext<DashboardStore | null>(null);

export function useDashboardStore(): DashboardStore {
  const store = useContext(DashboardStoreContext);
  if (!store) throw new Error("useDashboardStore 는 DashboardStoreContext 안에서만 사용할 수 있습니다.");
  return store;
}

/**
 * 저장소에서 필요한 부분만 구독 (Redux useSelector 와 같은 개념).
 * 선택한 값이 이전과 같은 객체(또는 같은 원시값)면 다시 렌더하지 않음.
 * ⚠️ 셀렉터 안에서 새 객체·배열을 만들어 돌려주지 말 것 (매번 달라져 무한 렌더) — 계산은 구독한 값으로 useMemo 에서.
 */
export function useDashboard<T>(selector: (state: DashboardState) => T): T {
  const store = useDashboardStore();
  const read = () => selector(store.getState());
  return useSyncExternalStore(store.subscribe, read, read);
}
