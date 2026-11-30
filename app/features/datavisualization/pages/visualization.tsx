import React, { useContext, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useHeaderSlot } from "~/features/app-shell/useHeaderSlot";
import { measureLayout } from "../items/utils/layoutJson";
import { requireUser } from "~/server/auth.server";
import { saveDashboard, getDashboard } from "~/server/dashboard.server";
import type { Route } from "./+types/visualization";
import { Action, Actions, BorderNode, Layout, TabSetNode, type ITabSetRenderValues } from 'flexlayout-react';
import "flexlayout-react/style/light.css";
import "./visualization.css";
import { ITEM_COMPONENTS } from "../items/components/itemRegistry";
import ItemGroup from '../items/components/common/itemGroup';
import type { SlotEditorContext } from "../items/components/common/slotEditor";
import { loadSavedDashboard, type SavedChartsJson } from "../items/utils/savedDashboard";
import { resolveItem, type ResolveResult } from "~/engine/resolve";
import { Download, Save, Settings2 } from 'lucide-react';
import { Button } from "~/common/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "~/common/components/ui/dialog";
import { Input } from "~/common/components/ui/input";
import { useFetcher, useLoaderData, useLocation, useOutletContext } from "react-router";
import type { TableData, TableNode } from "~/root";
import { useLayoutItems } from "../items/hook/useLayoutItems";
import { isEChartType, type ChartSettings } from "~/engine/types/chart-config.types";
import { getTemplate } from "~/features/templates/data/templates";
import { instantiateTemplate } from "~/features/templates/utils/instantiate";
import type { TemplateSelection } from "~/features/templates/types";
import ItemOptionDialog from "../items/components/common/itemOptionDialog";
import { ChartRegistryContext } from "~/features/datavisualization/context/ChartRegistryContext";

/**
 * 패널 하나가 차지해야 하는 최소 크기(px). 세로·가로로 쌓인 패널 수 × 이 값을 캔버스 최소 크기로 두고,
 * 화면이 그보다 작을 때만 스크롤합니다 (useLayoutItems 의 tabSetMinHeight 150 + 머리글보다 여유 있게)
 */
const PANEL_MIN_SIZE = 240;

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

export async function action({ request }: Route.ActionArgs) {
  const { user } = await requireUser(request);
  const formData = await request.formData();

  const name = formData.get('name') as string;
  const layoutJson = JSON.parse(formData.get('layoutJson') as string);
  const chartsJson = JSON.parse(formData.get('chartsJson') as string);

  const id = await saveDashboard({ userId: user.id, name, layoutJson, chartsJson });
  return { success: true, id };
}

const Visualization = () => {
  const { dashboard } = useLoaderData<typeof loader>();
  const { dataTables: contextDataTables } = useOutletContext<{ dataTables: TableData[] }>();
  const registry = useContext(ChartRegistryContext);
  const location = useLocation();

  // 초기 상태는 마운트 시 한 번만 계산 (저장된 대시보드 > 템플릿 선택 > 빈 대시보드)
  const [boot] = useState(() => {
    if (dashboard) {
      return loadSavedDashboard(dashboard.layoutJson, dashboard.chartsJson);
    }
    const selection = (location.state as { template?: TemplateSelection } | null)?.template;
    const template = getTemplate(selection?.templateId);
    if (template && selection) {
      const { initial } = instantiateTemplate(template, selection.mapping, contextDataTables, selection.params);
      return { initial, dataTables: undefined, templateId: template.id };
    }
    return { initial: undefined, dataTables: undefined, templateId: undefined };
  });

  // 저장된 대시보드는 저장 당시 데이터를, 아니면 업로드된 데이터를 사용
  const dataTables: TableData[] = boot.dataTables ?? contextDataTables;
  const template = getTemplate(boot.templateId);

  const { model, chartConfigs, mapping, addItem, updateItemConfigBatch, removeItem } = useLayoutItems(boot.initial);

  const [tables, setTables] = useState<TableNode[]>(() => {
    const firstMappedTable = Object.values(mapping.sources).find((s) => s.tableId)?.tableId;
    const selectedId = firstMappedTable ?? dataTables[0]?.table.id;
    return dataTables.map((dt) => ({ ...dt.table, isSelected: dt.table.id === selectedId }));
  });
  const [dialogState, setDialogState] = useState<ActiveOption | null>(null);
  const headerSlot = useHeaderSlot();

  // 패널을 끌어 옮기거나 나누면 flexlayout 이 모델을 직접 바꾸므로, 그때마다 캔버스 최소 크기를 다시 계산
  const [layoutVersion, setLayoutVersion] = useState(0);
  const canvasMin = useMemo(() => {
    const { rows, cols } = measureLayout(model.toJson().layout);
    return { height: rows * PANEL_MIN_SIZE, width: cols * PANEL_MIN_SIZE };
  }, [model, layoutVersion]);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [saveName, setSaveName] = useState(dashboard?.name ?? template?.name ?? '새 대시보드');

  const saveFetcher = useFetcher<typeof action>();

  const selectedTableId = tables.find((t) => t.isSelected)?.id;
  const selectedTable = dataTables.find((dt) => dt.table.id === selectedTableId)?.table;

  // 슬롯 → 실제 컬럼 해석. 설정·매핑·데이터가 바뀔 때만 다시 계산
  const resolvedItems = useMemo(() => {
    const result: Record<string, ResolveResult> = {};
    for (const [id, settings] of Object.entries(chartConfigs)) {
      result[id] = resolveItem(settings, mapping, dataTables);
    }
    return result;
  }, [chartConfigs, mapping, dataTables]);

  /** 옵션 다이얼로그에서 고를 수 있는 시트 컬럼과 템플릿 역할 */
  const getSlotContext = (settings: ChartSettings): SlotEditorContext => {
    const source = mapping.sources[settings.source];
    const table = dataTables.find((dt) => dt.table.id === source?.tableId)?.table;
    const templateSource = template?.sources.find((s) => s.key === settings.source);
    return {
      table,
      roles: (templateSource?.roles ?? []).map((role) => ({
        key: role.key,
        label: role.label,
        type: role.type,
        column: source?.columns[role.key] ?? null,
      })),
    };
  };

  const selectTable = (id: string) => {
    setTables((prev) => prev.map((t) => ({ ...t, isSelected: t.id === id })));
  };

  const factory = (node: any) => {
    const id = node.getId();
    const settings = chartConfigs[id];
    const resolved = resolvedItems[id];
    if (!settings || !resolved) return null;

    const ItemComponent = ITEM_COMPONENTS[settings.type];
    return <ItemComponent id={id} settings={settings} resolved={resolved} openOption={setDialogState} />;
  };

  /** 항목 제목: 패널 머리글(탭 이름)과 아이템 설정(options.title.text)을 함께 바꿈 */
  const setItemTitle = (id: string, text: string) => {
    const settings = chartConfigs[id];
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
    const settings = chartConfigs[id];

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
    renderValues.buttons.push(
      <button
        key="settings"
        type="button"
        title="항목 설정"
        aria-label="항목 설정"
        className={iconButton}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={() => setDialogState({ id, componentType: "series" })}
      >
        <Settings2 className="h-4 w-4" />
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

  const handleSave = () => {
    saveFetcher.submit(
      {
        name: saveName,
        layoutJson: JSON.stringify(model.toJson()),
        chartsJson: JSON.stringify({
          version: 2,
          chartConfigs,
          mapping,
          dataTables,
          templateId: boot.templateId,
        } satisfies SavedChartsJson),
      },
      { method: 'post' }
    );
    setShowSaveDialog(false);
  };

  // 도구(데이터 선택·항목 추가·저장)는 별도 줄 대신 앱 상단 바 안에 표시
  const toolbar = (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <span aria-hidden className="h-5 w-px shrink-0 bg-border" />
      <ItemGroup tables={tables} selectTable={selectTable} addItem={(type) => addItem(type, selectedTable)} />
      <Button size="sm" className="ml-auto h-8 shrink-0 gap-1.5" onClick={() => setShowSaveDialog(true)}>
        <Save className="h-4 w-4" />
        저장
      </Button>
    </div>
  );

  return (
    <div className="h-full">
      {headerSlot && createPortal(toolbar, headerSlot)}

      {/* 패널 캔버스: 쌓인 패널이 화면에 다 들어가면 그대로, 눌릴 만큼 많을 때만 최소 크기를 두고 스크롤 */}
      <div className="dashboard-canvas scrollbar-thin relative h-full overflow-auto rounded-xl bg-muted/50">
        <div className="relative h-full" style={{ minHeight: canvasMin.height, minWidth: canvasMin.width }}>
          <Layout
            model={model}
            factory={factory}
            onRenderTabSet={onRenderTabSet}
            onAction={onAction}
            onModelChange={() => setLayoutVersion((v) => v + 1)}
          />
          {Object.keys(chartConfigs).length === 0 && (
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
        </div>
      </div>

      {/* 차트 옵션 다이얼로그 */}
      <Dialog open={!!dialogState} onOpenChange={(open) => { if (!open) setDialogState(null); }}>
        <DialogContent className="sm:max-w-[480px] rounded-xl shadow-lg">
          {dialogState && chartConfigs[dialogState.id] && (
            <ItemOptionDialog
              key={`${dialogState.id}:${dialogState.componentType}`}
              close={() => setDialogState(null)}
              activeOption={dialogState}
              settings={chartConfigs[dialogState.id]}
              context={getSlotContext(chartConfigs[dialogState.id])}
              onApply={(next) => {
                updateItemConfigBatch(dialogState.id, next);
                // 설정 창에서 제목을 바꾸면 패널 머리글(탭 이름)도 함께 변경
                const text = next.options?.title?.text;
                if (text && text !== chartConfigs[dialogState.id]?.options?.title?.text) {
                  model.doAction(Actions.renameTab(dialogState.id, text));
                }
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* 저장 다이얼로그 */}
      <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
        <DialogContent className="sm:max-w-[360px] rounded-xl shadow-lg">
          <DialogHeader>
            <DialogTitle>대시보드 저장</DialogTitle>
          </DialogHeader>
          <Input
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            placeholder="대시보드 이름"
            onKeyDown={(e) => { if (e.key === 'Enter') handleSave(); }}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowSaveDialog(false)}>취소</Button>
            <Button onClick={handleSave} disabled={!saveName.trim()}>저장</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Visualization;
