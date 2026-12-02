import { useEffect, useMemo } from "react";
import { resolveItem } from "~/engine/resolve";
import type { DashboardTemplate } from "~/features/templates/types";
import { useDashboard } from "../../store/dashboardStore";
import type { SlotEditorContext } from "../common/slotEditor";
import { ItemSettingsPanel } from "./itemSettingsPanel";
import type { SettingsDraft, SettingsTabKey } from "./settingsRegistry";

/**
 * 설정 패널이 편집 중인 항목 하나만 구독 (페이지는 편집 때 다시 렌더되지 않음).
 * 슬롯 편집에 필요한 시트 컬럼·템플릿 역할·해석 결과(항목별 색 목록용)를 여기서 만듦.
 */
export function SettingsPanelContainer({
  itemId,
  template,
  tab,
  onTabChange,
  focusSection,
  update,
  onCancel,
  onDone,
  onMissing,
}: {
  itemId: string;
  template: DashboardTemplate | undefined;
  tab: SettingsTabKey;
  onTabChange: (tab: SettingsTabKey) => void;
  focusSection?: { key: string; nonce: number };
  update: (patch: Partial<SettingsDraft>) => void;
  onCancel: () => void;
  onDone: () => void;
  /** 항목이 지워졌을 때 (패널 닫기) */
  onMissing: () => void;
}) {
  const settings = useDashboard((s) => s.chartConfigs[itemId]);
  const mapping = useDashboard((s) => s.mapping);
  const dataTables = useDashboard((s) => s.dataTables);
  const dashboardFilters = useDashboard((s) => s.dashboardFilters);

  useEffect(() => {
    if (!settings) onMissing();
  }, [settings]);

  const context = useMemo<SlotEditorContext | null>(() => {
    if (!settings) return null;
    const source = mapping.sources[settings.source];
    const dataTable = dataTables.find((dt) => dt.table.id === source?.tableId);
    const table = dataTable?.table;
    const templateSource = template?.sources.find((s) => s.key === settings.source);
    return {
      table,
      // 서식 탭이 항목별 색 목록(파이 조각·구분 값 등)을 만들 때 사용
      resolved: resolveItem(settings, mapping, dataTables, dashboardFilters, itemId),
      rows: dataTable?.data,
      roles: (templateSource?.roles ?? []).map((role) => ({
        key: role.key,
        label: role.label,
        type: role.type,
        column: source?.columns[role.key] ?? null,
      })),
    };
  }, [settings, mapping, dataTables, dashboardFilters, template, itemId]);

  if (!settings || !context) return null;
  return (
    <ItemSettingsPanel
      key={itemId}
      draft={settings}
      context={context}
      tab={tab}
      onTabChange={onTabChange}
      focusSection={focusSection}
      update={update}
      onCancel={onCancel}
      onDone={onDone}
    />
  );
}
