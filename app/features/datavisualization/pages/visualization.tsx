import React, { useContext, useMemo, useState } from "react";
import { requireUser } from "~/server/auth.server";
import { saveDashboard, getDashboard } from "~/server/dashboard.server";
import type { Route } from "./+types/visualization";
import { Action, Actions, BorderNode, Layout, TabSetNode, type ITabSetRenderValues } from 'flexlayout-react';
import "flexlayout-react/style/dark.css";
import "./visualization.css";
import { ITEM_COMPONENTS } from "../items/components/itemRegistry";
import ItemGroup from '../items/components/common/itemGroup';
import type { SlotEditorContext } from "../items/components/common/slotEditor";
import { loadSavedDashboard, type SavedChartsJson } from "../items/utils/savedDashboard";
import { resolveItem, type ResolveResult } from "~/engine/resolve";
import { Download, Save } from 'lucide-react';
import { Button } from "~/common/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "~/common/components/ui/dialog";
import { Input } from "~/common/components/ui/input";
import { useFetcher, useLoaderData, useLocation, useOutletContext } from "react-router";
import type { TableData, TableNode } from "~/root";
import { useLayoutItems } from "../items/hook/useLayoutItems";
import type { ChartSettings } from "~/engine/types/chart-config.types";
import { getTemplate } from "~/features/templates/data/templates";
import { instantiateTemplate } from "~/features/templates/utils/instantiate";
import type { TemplateSelection } from "~/features/templates/types";
import ItemOptionDialog from "../items/components/common/itemOptionDialog";
import { ChartRegistryContext } from "~/features/datavisualization/context/ChartRegistryContext";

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

  const onAction = (action: Action | undefined) => {
    if (!action) return;
    if (action.type === Actions.DELETE_TAB) {
      const itemId = action.data.node;
      if (itemId) removeItem(itemId);
      return undefined;
    }
    return action;
  };

  const onRenderTabSet = (node: TabSetNode | BorderNode, renderValues: ITabSetRenderValues) => {
    const selectedNode = node.getSelectedNode() as any;
    if (!selectedNode) return;

    const id = selectedNode.getId();

    const onDownload = () => {
      const chart = registry?.get(id);
      if (!chart) return;
      chart.resize();
      const dataUrl = chart.getDataURL({ type: "png", pixelRatio: 2, backgroundColor: "#transparent" });
      if (!dataUrl) return;
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `${id}.png`;
      a.click();
    };

    renderValues.buttons.push(
      <Button key="download" variant="default" size="icon" className="h-7 w-7" onClick={onDownload}>
        <Download className="h-4 w-4" />
      </Button>
    );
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

  return (
    <div className="flex h-full flex-col gap-4 bg-muted/30">
      <div className="shrink-0 flex items-center justify-between rounded-xl border bg-background px-4 py-2.5 shadow-sm">
        <ItemGroup tables={tables} selectTable={selectTable} addItem={(type) => addItem(type, selectedTable)} />
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 text-xs"
          onClick={() => setShowSaveDialog(true)}
        >
          <Save className="h-3.5 w-3.5" />
          저장
        </Button>
      </div>

      <div className="flex-1 rounded-xl border bg-background shadow-sm overflow-hidden">
        <Layout
          model={model}
          factory={factory}
          onRenderTabSet={onRenderTabSet}
          onAction={onAction}
        />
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
              onApply={(next) => updateItemConfigBatch(dialogState.id, next)}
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
