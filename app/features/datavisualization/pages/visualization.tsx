import React, { useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useHeaderSlot } from "~/features/app-shell/useHeaderSlot";
import { measureLayout } from "../items/utils/layoutJson";
import { requireUser } from "~/server/auth.server";
import { saveDashboard, getDashboard, updateDashboard, renameDashboard } from "~/server/dashboard.server";
import type { Route } from "./+types/visualization";
import { Action, Actions, BorderNode, Layout, TabSetNode, type ITabSetRenderValues } from 'flexlayout-react';
import "flexlayout-react/style/light.css";
import "./visualization.css";
import ItemGroup from '../items/components/common/itemGroup';
import { loadSavedDashboard, type SavedChartsJsonV3 } from "../items/utils/savedDashboard";
import type { AppOutletContext } from "~/features/app-shell/app-layout";
import { DatasetTooLargeError, saveDataset, toTableNode } from "~/features/datasets/client";
import { ChevronDown, Download, ListFilter, Save, Settings, Trash2 } from 'lucide-react';
import { isActiveFilter, savedFilters, sameSavedFilters } from "~/engine/utils/filter";
import { isActiveResultFilter } from "~/engine/utils/resultFilter";
import { Button } from "~/common/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "~/common/components/ui/dialog";
import { Input } from "~/common/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/common/components/ui/dropdown-menu";
import { DeleteDashboardDialog } from "~/common/components/delete-dashboard-dialog";
import type { HomeActionResult } from "~/features/home/pages/home";
import { useBlocker, useFetcher, useLoaderData, useLocation, useNavigate, useOutletContext } from "react-router";
import type { TableData, TableNode } from "~/root";
import { useLayoutItems } from "../items/hook/useLayoutItems";
import { isEChartType, type ChartSettings } from "~/engine/types/chart-config.types";
import { getTemplate } from "~/features/templates/data/templates";
import { instantiateTemplate } from "~/features/templates/utils/instantiate";
import type { TemplateSelection } from "~/features/templates/types";
import { SettingsPanelContainer } from "../items/components/settings/settingsPanelContainer";
import { DashboardFilterPanel } from "../items/components/dashboardFilterPanel";
import { ItemContainer } from "../items/components/itemContainer";
import { DashboardStoreContext, type DashboardState } from "../items/store/dashboardStore";
import { targetFromOption, type SettingsDraft, type SettingsTabKey } from "../items/components/settings/settingsRegistry";
import { useSidebar } from "~/common/components/ui/sidebar";
import { ChartRegistryContext } from "~/features/datavisualization/context/ChartRegistryContext";

/**
 * 패널 하나가 차지해야 하는 최소 크기(px). 세로·가로로 쌓인 패널 수 × 이 값을 캔버스 최소 크기로 두고,
 * 화면이 그보다 작을 때만 스크롤합니다 (useLayoutItems 의 tabSetMinHeight 150 + 머리글보다 여유 있게)
 */
const PANEL_MIN_SIZE = 240;

/** 항목에 걸린 필터 수 (행 조건 + 합계로 거르기) — 패널 머리글 필터 표시용 */
const countFilters = (c: ChartSettings) =>
  (c.filters ?? []).filter(isActiveFilter).length + (isActiveResultFilter(c.resultFilter) ? 1 : 0);

/** 레이아웃 동작 중 화면 상태만 바뀌는 것 (저장할 내용 변경 아님) */
const VIEW_ONLY_ACTIONS = new Set<string>([Actions.SELECT_TAB, Actions.SET_ACTIVE_TABSET, Actions.MAXIMIZE_TOGGLE]);

/** "오후 3:12" (오늘) 또는 "6월 28일 오후 3:12" */
function formatSavedAt(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const time = d.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay ? time : `${d.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' })} ${time}`;
}

export type ActiveOption = {
  id: string;
  componentType: string;
};


export async function loader({ request }: Route.LoaderArgs) {
  const { user } = await requireUser(request);

  const url = new URL(request.url);
  const dashboardId = url.searchParams.get('dashboardId');

  let dashboard = null;
  if (dashboardId) {
    dashboard = await getDashboard(dashboardId, user.id);
  }

  return { dashboard };
}

/** 저장 요청 종류: 새로 만들기(처음 저장·복사본) / 덮어쓰기 / 이름만 바꾸기 */
export type SaveIntent = 'create' | 'update' | 'rename';

export type SaveResult =
  | { ok: true; intent: SaveIntent; id: string; name: string; savedAt: string }
  | { ok: false; intent: SaveIntent; error: string };

const MAX_NAME_LENGTH = 100;

export async function action({ request }: Route.ActionArgs): Promise<SaveResult> {
  const { user } = await requireUser(request);
  const formData = await request.formData();

  const intentRaw = String(formData.get('intent') ?? 'create');
  const intent: SaveIntent = intentRaw === 'update' || intentRaw === 'rename' ? intentRaw : 'create';
  const name = String(formData.get('name') ?? '').trim().slice(0, MAX_NAME_LENGTH);
  const id = String(formData.get('dashboardId') ?? '');
  if (!name) return { ok: false, intent, error: '이름을 입력해 주세요.' };
  if (intent !== 'create' && !id) return { ok: false, intent, error: '저장된 대시보드가 아닙니다.' };

  try {
    if (intent === 'rename') {
      const row = await renameDashboard({ id, userId: user.id, name });
      if (!row) return { ok: false, intent, error: '대시보드를 찾을 수 없습니다. 삭제되었거나 권한이 없습니다.' };
      return { ok: true, intent, id: row.id, name, savedAt: row.updatedAt.toISOString() };
    }

    const layoutJson = JSON.parse(String(formData.get('layoutJson')));
    const chartsJson = JSON.parse(String(formData.get('chartsJson')));
    if (intent === 'update') {
      const row = await updateDashboard({ id, userId: user.id, name, layoutJson, chartsJson });
      if (!row) return { ok: false, intent, error: '대시보드를 찾을 수 없습니다. 삭제되었거나 권한이 없습니다.' };
      return { ok: true, intent, id: row.id, name, savedAt: row.updatedAt.toISOString() };
    }
    const row = await saveDashboard({ userId: user.id, name, layoutJson, chartsJson });
    return { ok: true, intent, id: row.id, name, savedAt: row.updatedAt.toISOString() };
  } catch (error) {
    console.error('[dashboard] 저장 실패', error);
    return { ok: false, intent, error: '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.' };
  }
}

const Visualization = () => {
  const { dashboard } = useLoaderData<typeof loader>();
  const { dataTables, datasets, loadDatasets, addNode, deleteNode, replaceTable } = useOutletContext<AppOutletContext>();
  const registry = useContext(ChartRegistryContext);
  const location = useLocation();

  // 초기 상태는 마운트 시 한 번만 계산 (저장된 대시보드 > 템플릿 선택 > 빈 대시보드)
  const [boot] = useState(() => {
    if (dashboard) {
      return loadSavedDashboard(dashboard.id, dashboard.layoutJson, dashboard.chartsJson);
    }
    const selection = (location.state as { template?: TemplateSelection } | null)?.template;
    const template = getTemplate(selection?.templateId);
    if (template && selection) {
      const { initial } = instantiateTemplate(template, selection.mapping, dataTables, selection.params);
      return { initial, datasetIds: [] as string[], legacyTables: [] as TableData[], templateId: template.id };
    }
    return { initial: undefined, datasetIds: [] as string[], legacyTables: [] as TableData[], templateId: undefined };
  });
  const template = getTemplate(boot.templateId);

  // 데이터 준비: 저장된 대시보드(v3)는 쓰는 데이터를 내 데이터에서 불러오고, 예전 저장본(v1·v2)은 들어 있던 데이터를 임시 데이터로.
  // 불러오는 동안 항목은 "연결된 데이터 시트가 없습니다" 대신 위의 안내가 덮음
  const [dataLoading, setDataLoading] = useState(boot.datasetIds.length > 0);
  const [dataLoadError, setDataLoadError] = useState<string | null>(null);
  useEffect(() => {
    for (const node of boot.legacyTables) addNode({ node });
    // 예전 저장본의 임시 데이터는 이 대시보드에서만 의미가 있으므로 나가면 정리 (저장했다면 이미 새 id 의 내 데이터로 바뀜)
    const cleanup = () => {
      for (const { table } of boot.legacyTables) deleteNode({ id: table.id, label: table.label, children: table.children });
    };
    if (boot.datasetIds.length === 0) return cleanup;
    const metas = datasets.filter((d) => boot.datasetIds.includes(d.id));
    loadDatasets(metas)
      .catch(() => setDataLoadError('데이터를 불러오지 못했습니다. 새로고침해 주세요.'))
      .finally(() => setDataLoading(false));
    return cleanup;
  }, []);
  // 저장된 대시보드가 쓰던 데이터 중 내 데이터에서 지워진 것
  const missingDatasets = boot.datasetIds.filter((id) => !datasets.some((d) => d.id === id)).length;

  // 아이템 설정·매핑은 저장소(store)에 있음 — 이 페이지는 항목 편집 때 다시 렌더되지 않고,
  // 필요한 값만 useDashboard 로 구독하거나(항목 수) 쓸 때 store.getState() 로 읽음
  const { model, store, addItem, updateItemConfigBatch, replaceItemConfig, removeItem, setDashboardFilters } = useLayoutItems(boot.initial, dataTables);
  const itemCount = useSyncExternalStore(
    store.subscribe,
    () => Object.keys(store.getState().chartConfigs).length,
    () => Object.keys(store.getState().chartConfigs).length,
  );
  // 필터가 걸린 항목 목록 (예: "item-bar-1:2"). 패널 머리글의 필터 표시를 다시 그리기 위한 구독 —
  // 문자열(원시값)이라 필터가 생기거나 없어질 때만 페이지가 다시 렌더됨
  const readFilteredKey = () =>
    Object.entries(store.getState().chartConfigs)
      .map(([id, c]) => [id, countFilters(c)] as const)
      .filter(([, n]) => n > 0)
      .map(([id, n]) => `${id}:${n}`)
      .join(',');
  useSyncExternalStore(store.subscribe, readFilteredKey, readFilteredKey);
  // 대시보드 필터 중 실제로 무언가를 거르는 조건 수 (상단 [필터] 버튼 표시)
  const readDashboardFilterCount = () => store.getState().dashboardFilters.filter(isActiveFilter).length;
  const dashboardFilterCount = useSyncExternalStore(store.subscribe, readDashboardFilterCount, readDashboardFilterCount);
  // 대시보드 필터 패널 (설정 패널과 같은 자리 — 둘 중 하나만 열림)
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);

  // 새 항목에 쓸 시트: 고른 id 만 상태로 두고 목록은 데이터에서 만듦 (사이드바에서 시트를 지우면 바로 빠지도록)
  const [pickedTableId, setPickedTableId] = useState<string | null | undefined>(
    () => Object.values(store.getState().mapping.sources).find((s) => s.tableId)?.tableId,
  );
  // 고를 수 있는 데이터: 내 데이터 전체(아직 안 불러온 것 포함 — 컬럼 정보는 목록에 있음) + 이 탭의 임시 데이터
  const allTables = useMemo<TableNode[]>(
    () => [
      ...datasets.map((d) => toTableNode(d.id, d.name, d.columns)),
      ...dataTables.filter((dt) => !datasets.some((d) => d.id === dt.table.id)).map((dt) => dt.table),
    ],
    [datasets, dataTables],
  );
  const tables = useMemo<TableNode[]>(() => {
    const selectedId = allTables.some((t) => t.id === pickedTableId) ? pickedTableId : allTables[0]?.id;
    return allTables.map((t) => ({ ...t, isSelected: t.id === selectedId }));
  }, [allTables, pickedTableId]);
  // 항목 설정 패널 (오른쪽). 편집은 즉시 반영, 취소하면 연 시점 상태(스냅샷)로 되돌림
  const [settingsTarget, setSettingsTarget] = useState<{ id: string; focus?: { key: string; nonce: number } } | null>(null);
  const [settingsTab, setSettingsTab] = useState<SettingsTabKey>('data');
  /**
   * 설정 패널을 연 시점: 그 항목 설정 + "취소"로 저장 상태까지 되돌리기 위한 정보
   * (연 뒤 다른 변경이 없었다면 취소 후 "저장되지 않은 변경" 표시도 연 시점으로)
   */
  const settingsSnapshot = useRef<{
    id: string;
    config: ChartSettings;
    state: DashboardState;
    version: number;
    layoutChanges: number;
  } | null>(null);
  // 제목 변경 외의 레이아웃 변경 수 (설정 패널을 연 동안 패널을 옮겼는지 확인용)
  const layoutChanges = useRef(0);
  const headerSlot = useHeaderSlot();

  // 패널을 끌어 옮기거나 나누면 flexlayout 이 모델을 직접 바꾸므로, 그때마다 캔버스 최소 크기를 다시 계산
  const [layoutVersion, setLayoutVersion] = useState(0);
  const canvasMin = useMemo(() => {
    const { rows, cols } = measureLayout(model.toJson().layout);
    return { height: rows * PANEL_MIN_SIZE, width: cols * PANEL_MIN_SIZE };
  }, [model, layoutVersion]);
  // 설정 패널을 여는 동안 왼쪽 메뉴를 아이콘 줄로 접어 캔버스 폭을 확보하고, 닫으면 원래대로
  // (사용자가 직접 접어 둔 상태였다면 그대로 둠)
  const { open: sidebarOpen, setOpen: setSidebarOpen, isMobile } = useSidebar();
  const sidebarWasOpen = useRef<boolean | null>(null);
  const panelOpen = settingsTarget !== null || filterPanelOpen;
  useEffect(() => {
    if (isMobile) return;
    if (panelOpen && sidebarWasOpen.current === null) {
      sidebarWasOpen.current = sidebarOpen;
      if (sidebarOpen) setSidebarOpen(false);
    } else if (!panelOpen && sidebarWasOpen.current !== null) {
      if (sidebarWasOpen.current) setSidebarOpen(true);
      sidebarWasOpen.current = null;
    }
  }, [panelOpen]);
  // 패널을 연 채 다른 화면으로 이동해도 메뉴는 원래대로
  useEffect(() => () => {
    if (sidebarWasOpen.current) setSidebarOpen(true);
  }, []);

  // 저장: 저장된 대시보드면 "저장" 이 바로 덮어쓰고, 처음이면 이름을 묻고 새로 만듦
  const navigate = useNavigate();
  const saveFetcher = useFetcher<typeof action>();
  const [savedId, setSavedId] = useState<string | null>(dashboard?.id ?? null);
  const [saveName, setSaveName] = useState(dashboard?.name ?? template?.name ?? '새 대시보드');
  const [savedAt, setSavedAt] = useState<string | null>(dashboard ? String(dashboard.updatedAt) : null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveDialog, setSaveDialog] = useState<null | 'create' | 'rename' | 'copy'>(null);
  const [dialogName, setDialogName] = useState('');

  // 저장되지 않은 변경: 바뀔 때마다 번호를 올리고(ref — 페이지를 다시 렌더하지 않음), 저장 요청을 보낸 시점의 번호와 비교
  // (저장 중에 또 바꾸면 저장이 끝나도 "저장되지 않은 변경" 이 남음). 화면에는 dirty 가 바뀔 때만 반영
  const changeVersion = useRef(0);
  const savedVersion = useRef(0);
  const submittedVersion = useRef(0);
  const [dirty, setDirty] = useState(false);
  const markChanged = () => {
    changeVersion.current += 1;
    setDirty(true); // 이미 true 면 React 가 렌더를 건너뜀
  };
  // 아이템 설정·매핑이 실제로 다른 객체로 바뀌었을 때만 변경으로 셈 (데이터 갱신은 제외)
  useEffect(() => {
    let last = store.getState();
    return store.subscribe(() => {
      const next = store.getState();
      if (
        next.chartConfigs !== last.chartConfigs ||
        next.mapping !== last.mapping ||
        // 차트 클릭으로 만든 연동 필터는 저장하지 않으므로 변경으로 치지 않음
        !sameSavedFilters(next.dashboardFilters, last.dashboardFilters)
      ) markChanged();
      last = next;
    });
  }, [store]);
  // 임시 데이터를 내 데이터로 저장하는 중 (대시보드 저장 직전)
  const [persisting, setPersisting] = useState(false);
  const saving = saveFetcher.state !== 'idle' || persisting;

  const selectedTableId = tables.find((t) => t.isSelected)?.id;
  const selectedTable = allTables.find((t) => t.id === selectedTableId);

  useEffect(() => {
    const meta = datasets.find((d) => d.id === selectedTableId);
    if (meta) loadDatasets([meta]).catch(() => undefined);
  }, [selectedTableId]);

  const getItem = (id: string) => store.getState().chartConfigs[id];

  /** 설정 패널 열기. 어디서 열었는지에 따라 탭·섹션을 고르고, 다른 항목으로 바꾸면 그 항목의 스냅샷을 새로 잡음 */
  const openSettingsImpl = (option: ActiveOption) => {
    // 0행 경고의 "대시보드 필터 보기": 항목 설정 대신 대시보드 필터 패널
    if (option.componentType === 'dashboardFilter') {
      closeSettings();
      setFilterPanelOpen(true);
      return;
    }
    const { tab, section } = targetFromOption(option.componentType);
    if (tab) setSettingsTab(tab);
    if (settingsSnapshot.current?.id !== option.id) {
      const current = getItem(option.id);
      settingsSnapshot.current = current
        ? { id: option.id, config: current, state: store.getState(), version: changeVersion.current, layoutChanges: layoutChanges.current }
        : null;
    }
    setFilterPanelOpen(false);
    setSettingsTarget({ id: option.id, focus: section ? { key: section, nonce: Date.now() } : undefined });
  };
  // 항목에는 항상 같은 함수를 넘김 (ItemContainer 의 memo 유지). 내용은 최신 구현을 호출
  const openSettingsRef = useRef(openSettingsImpl);
  openSettingsRef.current = openSettingsImpl;
  const openSettings = useCallback((option: ActiveOption) => openSettingsRef.current(option), []);

  /** 편집 즉시 반영. 제목을 바꾸면 패널 머리글(탭 이름)도 함께 */
  const updateSettings = (patch: Partial<SettingsDraft>) => {
    if (!settingsTarget) return;
    const { id } = settingsTarget;
    const prevTitle = getItem(id)?.options?.title?.text;
    updateItemConfigBatch(id, patch);
    const nextTitle = patch.options?.title?.text;
    if (patch.options && nextTitle !== undefined && nextTitle !== prevTitle) model.doAction(Actions.renameTab(id, nextTitle));
  };

  const closeSettings = () => {
    setSettingsTarget(null);
    settingsSnapshot.current = null;
  };

  /** 취소: 연 시점 상태로 통째로 되돌리고(제목 포함) 닫기 */
  const cancelSettings = () => {
    const snapshot = settingsSnapshot.current;
    const current = snapshot ? getItem(snapshot.id) : undefined;
    if (snapshot && current) {
      replaceItemConfig(snapshot.id, snapshot.config);
      const title = snapshot.config.options?.title?.text;
      if (title !== undefined && title !== current.options?.title?.text) {
        model.doAction(Actions.renameTab(snapshot.id, title));
      }
      // 연 뒤 이 항목 말고는 바뀐 것이 없으면(다른 항목·매핑·저장 대상 필터·패널 배치) 변경 번호도 연 시점으로 —
      // 아무것도 안 바꾼 것과 같으므로 "저장되지 않은 변경"이 남지 않음 (그 사이 저장했다면 저장본과 달라졌으니 남음)
      const now = store.getState();
      const otherItemsSame =
        Object.keys(now.chartConfigs).length === Object.keys(snapshot.state.chartConfigs).length &&
        Object.entries(now.chartConfigs).every(([id, c]) => c === snapshot.state.chartConfigs[id]);
      if (
        otherItemsSame &&
        now.mapping === snapshot.state.mapping &&
        sameSavedFilters(now.dashboardFilters, snapshot.state.dashboardFilters) &&
        layoutChanges.current === snapshot.layoutChanges
      ) {
        changeVersion.current = snapshot.version;
        setDirty(changeVersion.current !== savedVersion.current);
      }
    }
    closeSettings();
  };

  /** 대시보드 필터 패널 열고 닫기. 열면 항목 설정 패널은 닫음 (편집 내용은 이미 반영되어 있으므로 "완료" 처리) */
  const toggleFilterPanel = () => {
    if (!filterPanelOpen) closeSettings();
    setFilterPanelOpen(!filterPanelOpen);
  };

  /** 새 항목에 쓸 데이터 고르기. 아직 불러오지 않은 내 데이터면 이때 불러옴 */
  const selectTable = (id: string) => {
    setPickedTableId(id);
    const meta = datasets.find((d) => d.id === id);
    if (meta) loadDatasets([meta]).catch(() => setDataLoadError('데이터를 불러오지 못했습니다. 새로고침해 주세요.'));
  };

  // 각 패널은 ItemContainer 가 자기 설정만 구독해 그림 (다른 항목이 바뀌어도 다시 그리지 않음)
  const factory = (node: any) => <ItemContainer id={node.getId()} openOption={openSettings} />;

  /** 항목 제목: 패널 머리글(탭 이름)과 아이템 설정(options.title.text)을 함께 바꿈 */
  const setItemTitle = (id: string, text: string) => {
    const settings = getItem(id);
    if (!settings?.options) return;
    updateItemConfigBatch(id, { options: { ...settings.options, title: { ...settings.options.title, text } } });
  };

  const onAction = (action: Action | undefined) => {
    if (!action) return;
    if (action.type === Actions.DELETE_TAB) {
      const itemId = action.data.node;
      if (itemId) removeItem(itemId);
      return undefined;
    }
    // 머리글 더블클릭으로 이름을 바꾸면 아이템 설정의 제목도 맞춤 (PNG 내보내기·저장에 사용)
    if (action.type === Actions.RENAME_TAB) {
      setItemTitle(action.data.node, action.data.text);
    }
    return action;
  };

  /** 패널 머리글 오른쪽 버튼: 설정, (차트만) PNG 저장. 최대화 버튼은 flexlayout 기본 버튼 */
  const onRenderTabSet = (node: TabSetNode | BorderNode, renderValues: ITabSetRenderValues) => {
    const selectedNode = node.getSelectedNode() as any;
    if (!selectedNode) return;

    const id = selectedNode.getId();
    const settings = getItem(id);

    // 차트 제목은 화면에서는 머리글에만 보이므로, 이미지로 저장할 때만 차트 안에 제목을 잠깐 표시
    const onDownload = () => {
      const chart = registry?.get(id);
      if (!chart) return;
      const name = selectedNode.getName?.() ?? id;
      const grid = (chart.getOption() as any)?.grid?.[0];
      const prevTop = grid?.top;
      chart.setOption({
        animation: false,
        title: { show: true, text: name, left: 4, top: 0, textStyle: { fontSize: 15, fontWeight: 600, color: "#18181b" } },
        grid: { top: (Number(prevTop) || 16) + 32 },
      });
      const dataUrl = chart.getDataURL({ type: "png", pixelRatio: 2, backgroundColor: "#ffffff" });
      chart.setOption({ animation: true, title: { show: false }, grid: { top: prevTop } });
      if (!dataUrl) return;
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `${name}.png`;
      a.click();
    };

    const iconButton = "inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";
    // 필터가 걸린 항목: 머리글에 표시 (누르면 필터 탭)
    const activeFilters = settings ? countFilters(settings) : 0;
    if (activeFilters > 0) {
      renderValues.buttons.push(
        <button
          key="filter"
          type="button"
          title={`필터 ${activeFilters}개 적용 중`}
          aria-label={`필터 ${activeFilters}개 적용 중`}
          className={`${iconButton} text-primary hover:text-primary`}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => openSettings({ id, componentType: "filter" })}
        >
          <ListFilter className="h-4 w-4" />
        </button>,
      );
    }
    renderValues.buttons.push(
      <button
        key="settings"
        type="button"
        title="설정 (데이터·필터·서식)"
        aria-label="설정"
        className={iconButton}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={() => openSettings({ id, componentType: "settings" })}
      >
        <Settings className="h-4 w-4" />
      </button>,
    );
    if (settings && isEChartType(settings.type)) {
      renderValues.buttons.push(
        <button
          key="download"
          type="button"
          title="이미지(PNG)로 저장"
          aria-label="이미지(PNG)로 저장"
          className={iconButton}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={onDownload}
        >
          <Download className="h-4 w-4" />
        </button>,
      );
    }
  };

  /**
   * 대시보드가 쓰는 임시 데이터(샘플·예전 저장본)를 먼저 내 데이터로 저장하고 매핑을 새 id 로 바꿈.
   * 저장한 대시보드에는 데이터 id 만 남기기 위해 (v3)
   */
  const persistTempTables = async () => {
    const { mapping } = store.getState();
    const usedIds = new Set(Object.values(mapping.sources).map((src) => src.tableId).filter((id): id is string => Boolean(id)));
    const temps = dataTables.filter((dt) => usedIds.has(dt.table.id) && !dt.datasetId && !datasets.some((d) => d.id === dt.table.id));
    if (temps.length === 0) return;
    const renamed = new Map<string, string>();
    for (const temp of temps) {
      const saved = await saveDataset(temp);
      renamed.set(temp.table.id, saved.table.id);
      replaceTable(temp.table.id, saved);
    }
    store.setState((prev) => ({
      ...prev,
      mapping: {
        ...prev.mapping,
        sources: Object.fromEntries(
          Object.entries(prev.mapping.sources).map(([key, src]) => [key, { ...src, tableId: (src.tableId && renamed.get(src.tableId)) || src.tableId }]),
        ),
      },
    }));
  };

  const submitSave = async (intent: SaveIntent, name: string) => {
    setSaveError(null);
    if (intent === 'rename') {
      saveFetcher.submit({ intent, name, dashboardId: savedId ?? '' }, { method: 'post' });
      return;
    }
    try {
      setPersisting(true);
      await persistTempTables();
    } catch (error) {
      setSaveError(
        error instanceof DatasetTooLargeError
          ? '데이터가 너무 커서 저장하지 못했습니다. 쓰지 않는 컬럼을 빼고 다시 올려 주세요.'
          : '데이터를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.',
      );
      leaveAfterSave.current = false;
      return;
    } finally {
      setPersisting(false);
    }
    submittedVersion.current = changeVersion.current;
    // 저장 시점의 상태를 저장소에서 한 번 읽음 (이 페이지는 항목 편집을 구독하지 않음)
    const { chartConfigs, mapping, dashboardFilters } = store.getState();
    const datasetIds = [...new Set(Object.values(mapping.sources).map((src) => src.tableId).filter((id): id is string => Boolean(id)))];
    saveFetcher.submit(
      {
        intent,
        name,
        dashboardId: intent === 'update' ? savedId ?? '' : '',
        layoutJson: JSON.stringify(model.toJson()),
        chartsJson: JSON.stringify({
          version: 3,
          chartConfigs,
          mapping,
          datasetIds,
          templateId: boot.templateId,
          dashboardFilters: savedFilters(dashboardFilters),
        } satisfies SavedChartsJsonV3),
      },
      { method: 'post' }
    );
  };

  /** 상단 "저장" 버튼·Ctrl+S: 저장된 대시보드면 바로 덮어쓰기, 처음이면 이름 입력 창 */
  const handleSaveClick = () => {
    if (saving) return;
    if (savedId) submitSave('update', saveName);
    else openSaveDialog('create');
  };

  const openSaveDialog = (mode: 'create' | 'rename' | 'copy') => {
    setDialogName(mode === 'copy' ? `${saveName} 복사본` : saveName);
    setSaveDialog(mode);
  };

  const confirmSaveDialog = () => {
    const name = dialogName.trim();
    if (!name || !saveDialog) return;
    submitSave(saveDialog === 'rename' ? 'rename' : 'create', name);
    setSaveDialog(null);
  };

  // 저장 결과 반영: 새로 만들었으면 주소를 그 대시보드로 바꿔 이후 저장이 덮어쓰기가 되도록
  const handledResult = useRef<SaveResult | undefined>(undefined);
  useEffect(() => {
    const result = saveFetcher.data;
    if (saveFetcher.state !== 'idle' || !result || handledResult.current === result) return;
    handledResult.current = result;
    if (!result.ok) {
      setSaveError(result.error);
      leaveAfterSave.current = false;
      return;
    }
    setSaveName(result.name);
    setSavedAt(result.savedAt);
    if (result.intent !== 'rename') {
      savedVersion.current = submittedVersion.current;
      setDirty(changeVersion.current !== savedVersion.current);
    }
    // "저장하고 나가기": 저장이 끝난 뒤 막아 두었던 이동을 이어서 진행
    if (leaveAfterSave.current && blockerRef.current?.state === 'blocked') {
      leaveAfterSave.current = false;
      allowLeave.current = true;
      blockerRef.current.proceed();
      return;
    }
    if (result.id !== savedId) {
      setSavedId(result.id);
      navigate(`/visualization?dashboardId=${result.id}`, { replace: true, preventScrollReset: true, state: KEEP_MOUNTED });
    }
  }, [saveFetcher.state, saveFetcher.data]);

  // Ctrl+S / ⌘+S 로 저장 (브라우저의 "페이지 저장" 대신)
  const saveShortcut = useRef(handleSaveClick);
  saveShortcut.current = handleSaveClick;
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveShortcut.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // 삭제: 홈의 삭제 action(/app)을 그대로 사용하고, 성공하면 홈으로
  const deleteFetcher = useFetcher<HomeActionResult>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const deletePending = deleteFetcher.state !== 'idle';
  useEffect(() => {
    const result = deleteFetcher.data;
    if (deleteFetcher.state !== 'idle' || !result) return;
    if (result.ok) {
      setConfirmDelete(false);
      allowLeave.current = true;   // 지운 대시보드이므로 "저장되지 않은 변경" 경고 없이 이동
      navigate('/app');
    } else {
      setConfirmDelete(false);
      setSaveError(result.error);
    }
  }, [deleteFetcher.state, deleteFetcher.data]);
  const submitDelete = () => {
    if (!savedId) return;
    deleteFetcher.submit({ intent: 'delete', dashboardId: savedId }, { method: 'post', action: '/app' });
  };

  // 나갈 때 경고: 저장 후 바뀐 내용이 있거나, 한 번도 저장하지 않았는데 항목이 있으면
  const hasUnsaved = dirty || (!savedId && itemCount > 0);
  const hasUnsavedRef = useRef(hasUnsaved);
  hasUnsavedRef.current = hasUnsaved;
  const allowLeave = useRef(false);
  const leaveAfterSave = useRef(false);

  // 앱 안 이동(사이드바·링크·뒤로 가기): 확인 창. 처음 저장 후 주소 바꾸기(KEEP_MOUNTED)는 제외.
  // 주소가 같아도 막음: 사이드바 "대시보드"(/visualization)를 누르면 주소는 같지만 화면이 새 대시보드로 다시 만들어짐
  const blocker = useBlocker(({ nextLocation }) => {
    if (!hasUnsavedRef.current || allowLeave.current) return false;
    return !(nextLocation.state as { keepMounted?: boolean } | null)?.keepMounted;
  });
  const blockerRef = useRef(blocker);
  blockerRef.current = blocker;

  // 탭 닫기·새로고침·주소 직접 입력: 브라우저 기본 경고 (문구는 브라우저가 정함)
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!hasUnsavedRef.current || allowLeave.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  const leaveWithoutSaving = () => {
    if (blocker.state !== 'blocked') return;
    allowLeave.current = true;
    blocker.proceed();
  };
  const saveAndLeave = () => {
    if (blocker.state !== 'blocked' || !savedId || saving) return;
    leaveAfterSave.current = true;
    submitSave('update', saveName);
  };

  const saveStatus = saving
    ? { text: '저장 중…', tone: 'muted' as const }
    : saveError
      ? { text: '저장 실패', tone: 'error' as const }
      : hasUnsaved
        ? { text: '저장되지 않은 변경', tone: 'muted' as const }
        : savedId && savedAt
          ? { text: `저장됨 · ${formatSavedAt(savedAt)}`, tone: 'muted' as const }
          : null;

  // 도구(데이터 선택·항목 추가·저장)는 별도 줄 대신 앱 상단 바 안에 표시
  const toolbar = (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <span aria-hidden className="h-5 w-px shrink-0 bg-border" />
      <ItemGroup tables={tables} selectTable={selectTable} addItem={(type) => addItem(type, selectedTable)} />
      <Button
        variant={filterPanelOpen || dashboardFilterCount > 0 ? 'secondary' : 'outline'}
        size="sm"
        className="h-8 shrink-0 gap-1.5"
        aria-pressed={filterPanelOpen}
        title="대시보드 필터: 모든 항목에 같은 조건 적용"
        onClick={toggleFilterPanel}
      >
        <ListFilter className={`h-4 w-4 ${dashboardFilterCount > 0 ? 'text-primary' : ''}`} />
        필터
        {dashboardFilterCount > 0 && (
          <span className="rounded-full bg-primary px-1.5 text-[11px] font-medium leading-4 text-primary-foreground">
            {dashboardFilterCount}
          </span>
        )}
      </Button>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        {saveStatus && (
          <span
            role="status"
            title={saveError ?? undefined}
            className={`hidden whitespace-nowrap text-xs lg:inline ${saveStatus.tone === 'error' ? 'text-destructive' : 'text-muted-foreground'}`}
          >
            {saveStatus.text}
          </span>
        )}
        <div className="flex items-center">
          <Button
            size="sm"
            className={`h-8 gap-1.5 ${savedId ? 'rounded-r-none' : ''}`}
            onClick={handleSaveClick}
            disabled={saving}
            title={savedId ? `"${saveName}"에 덮어쓰기 (Ctrl+S)` : '대시보드 저장 (Ctrl+S)'}
          >
            <Save className="h-4 w-4" />
            저장
          </Button>
          {savedId && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  size="sm"
                  className="h-8 rounded-l-none border-l border-primary-foreground/25 px-1.5"
                  disabled={saving}
                  aria-label="저장 옵션"
                >
                  <ChevronDown className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => openSaveDialog('rename')}>이름 바꾸기…</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => openSaveDialog('copy')}>복사본으로 저장…</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(true)}>
                  <Trash2 className="h-4 w-4" />
                  삭제…
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <DashboardStoreContext.Provider value={store}>
    <div className="flex h-full gap-2">
      {headerSlot && createPortal(toolbar, headerSlot)}

      {/* 패널 캔버스: 쌓인 패널이 화면에 다 들어가면 그대로, 눌릴 만큼 많을 때만 최소 크기를 두고 스크롤 */}
      <div className="dashboard-canvas scrollbar-thin relative h-full min-w-0 flex-1 overflow-auto rounded-xl bg-muted/50">
        <div className="relative h-full" style={{ minHeight: canvasMin.height, minWidth: canvasMin.width }}>
          <Layout
            model={model}
            factory={factory}
            onRenderTabSet={onRenderTabSet}
            onAction={onAction}
            onModelChange={(_model, layoutAction) => {
              // 캔버스 최소 크기는 패널 배치가 바뀔 때만 다시 계산 (제목 변경·탭 선택 때 페이지를 다시 렌더하지 않도록)
              if (!VIEW_ONLY_ACTIONS.has(layoutAction.type) && layoutAction.type !== Actions.RENAME_TAB) setLayoutVersion((v) => v + 1);
              // 탭 선택·최대화처럼 내용이 바뀌지 않는 동작은 "저장되지 않은 변경" 으로 치지 않음
              if (!VIEW_ONLY_ACTIONS.has(layoutAction.type)) markChanged();
              if (!VIEW_ONLY_ACTIONS.has(layoutAction.type) && layoutAction.type !== Actions.RENAME_TAB) layoutChanges.current += 1;
            }}
          />
          {itemCount === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 text-center">
              <div className="max-w-sm space-y-2">
                <p className="text-base font-semibold">아직 항목이 없습니다</p>
                <p className="text-sm text-muted-foreground">
                  위의 <strong className="font-medium text-foreground">항목 추가</strong>에서 차트·KPI·표를 고르거나,
                  템플릿으로 시작하면 한 번에 구성됩니다.
                </p>
              </div>
            </div>
          )}
          {/* 저장된 대시보드의 데이터를 내 데이터에서 불러오는 중 */}
          {dataLoading && itemCount > 0 && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/70 text-sm text-muted-foreground">
              데이터를 불러오는 중…
            </div>
          )}
        </div>
      </div>
      {(dataLoadError || missingDatasets > 0) && (
        <p role="alert" className="pointer-events-none fixed bottom-4 left-1/2 z-30 -translate-x-1/2 rounded-md border bg-background px-3 py-2 text-xs text-destructive shadow-sm">
          {dataLoadError ?? `이 대시보드가 쓰던 데이터 ${missingDatasets}개가 내 데이터에서 삭제되어 해당 항목이 비어 있습니다.`}
        </p>
      )}

      {/* 항목 설정 패널: 캔버스 오른쪽에 붙어 차트를 가리지 않음 (좁은 화면에서는 전체 덮개) */}
      {settingsTarget && (
        <SettingsPanelContainer
          itemId={settingsTarget.id}
          template={template}
          tab={settingsTab}
          onTabChange={setSettingsTab}
          focusSection={settingsTarget.focus}
          update={updateSettings}
          onCancel={cancelSettings}
          onDone={closeSettings}
          onMissing={closeSettings}
        />
      )}
      {filterPanelOpen && <DashboardFilterPanel onChange={setDashboardFilters} onClose={() => setFilterPanelOpen(false)} />}

      {/* 저장하지 않은 변경이 있을 때 다른 화면으로 이동하려 하면 */}
      <Dialog open={blocker.state === 'blocked'} onOpenChange={(open) => { if (!open && !saving) blocker.reset?.(); }}>
        <DialogContent className="sm:max-w-[400px] rounded-xl shadow-lg">
          <DialogHeader>
            <DialogTitle>저장하지 않은 변경이 있습니다</DialogTitle>
            <DialogDescription>
              {savedId
                ? '이대로 나가면 마지막 저장 이후의 변경이 사라집니다.'
                : '아직 저장하지 않은 대시보드입니다. 이대로 나가면 지금 화면이 사라집니다.'}
            </DialogDescription>
          </DialogHeader>
          {saveError && <p role="alert" className="text-sm text-destructive">{saveError}</p>}
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="ghost" onClick={() => blocker.reset?.()} disabled={saving}>계속 편집</Button>
            <Button variant="outline" onClick={leaveWithoutSaving} disabled={saving}>저장하지 않고 나가기</Button>
            {savedId && (
              <Button onClick={saveAndLeave} disabled={saving}>{saving ? '저장 중…' : '저장하고 나가기'}</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DeleteDashboardDialog
        name={saveName}
        open={confirmDelete}
        onOpenChange={(open) => { if (!deletePending) setConfirmDelete(open); }}
        onConfirm={submitDelete}
        pending={deletePending}
      />

      {/* 저장 다이얼로그 */}
      <Dialog open={saveDialog !== null} onOpenChange={(open) => { if (!open) setSaveDialog(null); }}>
        <DialogContent className="sm:max-w-[360px] rounded-xl shadow-lg">
          <DialogHeader>
            <DialogTitle>
              {saveDialog === 'rename' ? '이름 바꾸기' : saveDialog === 'copy' ? '복사본으로 저장' : '대시보드 저장'}
            </DialogTitle>
          </DialogHeader>
          {saveDialog === 'copy' && (
            <p className="text-sm text-muted-foreground">지금 화면을 새 대시보드로 저장합니다. 원래 대시보드는 그대로 남습니다.</p>
          )}
          <Input
            value={dialogName}
            onChange={(e) => setDialogName(e.target.value)}
            placeholder="대시보드 이름"
            maxLength={100}
            autoFocus
            onKeyDown={(e) => { if (e.key === 'Enter') confirmSaveDialog(); }}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setSaveDialog(null)}>취소</Button>
            <Button onClick={confirmSaveDialog} disabled={!dialogName.trim()}>
              {saveDialog === 'rename' ? '바꾸기' : '저장'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
    </DashboardStoreContext.Provider>
  );
};

/** 저장 후 주소만 ?dashboardId= 로 바꿀 때(화면 유지) 넘기는 navigation state */
const KEEP_MOUNTED = { keepMounted: true } as const;

/**
 * 같은 /visualization 라우트 안에서 다른 대시보드·템플릿·새 대시보드로 이동하면 화면 상태(레이아웃, 저장 대상 id)를
 * 처음부터 다시 만들도록 key 를 바꿈. 그대로 두면 이전 대시보드의 저장 대상이 남아 엉뚱한 대시보드를 덮어쓸 수 있음.
 * 처음 저장한 직후 주소를 바꾸는 경우(KEEP_MOUNTED)만 화면을 유지합니다.
 */
const VisualizationPage = () => {
  const location = useLocation();
  const keyRef = useRef<string | null>(null);
  const state = location.state as ({ template?: unknown; keepMounted?: boolean } | null);
  if (keyRef.current === null || !state?.keepMounted) {
    const dashboardId = new URLSearchParams(location.search).get('dashboardId');
    keyRef.current = dashboardId ? `dashboard:${dashboardId}` : `${state?.template ? 'template' : 'new'}:${location.key}`;
  }
  return <Visualization key={keyRef.current} />;
};

export default VisualizationPage;
