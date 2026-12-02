import type { FC } from "react";
import type { ChartSettings } from "~/engine/types/chart-config.types";
import type { SlotEditorContext } from "../common/slotEditor";

/** 설정 패널의 탭. 새 탭(예: 필터)은 여기에 추가하고 섹션의 tab 으로 연결 */
export type SettingsTabKey = "data" | "filter" | "format";
export const SETTINGS_TABS: { key: SettingsTabKey; label: string }[] = [
  { key: "data", label: "데이터" },
  { key: "filter", label: "필터" },
  { key: "format", label: "서식" },
];

/** 패널이 편집하는 아이템 설정 (편집 즉시 대시보드에 반영됨) */
export type SettingsDraft = Pick<ChartSettings, "type" | "bind" | "params" | "options" | "display" | "style" | "filters" | "resultFilter">;

/** 모든 섹션 컴포넌트의 공통 props */
export interface SectionProps {
  draft: SettingsDraft;
  /** 바꾼 부분만 넘기면 아이템 설정에 병합되어 차트에 바로 반영 */
  update: (patch: Partial<SettingsDraft>) => void;
  context: SlotEditorContext;
}

/**
 * 설정 섹션 선언. 패널은 탭별로 appliesTo 가 true 인 섹션을 순서대로 접고 펴는 목록으로 그림.
 * 새 설정(범례·라벨, 숫자 형식 …)은 섹션 컴포넌트를 만들고 SETTINGS_SECTIONS(sections.tsx)에 한 줄 추가.
 */
export interface SettingsSectionDef {
  key: string;
  tab: SettingsTabKey;
  title: string;
  appliesTo?: (draft: SettingsDraft, context: SlotEditorContext) => boolean;
  Component: FC<SectionProps>;
}

/** 어디서 열었는지(차트 클릭 위치 등) → 처음 보여줄 탭·섹션 */
export interface SettingsTarget {
  tab?: SettingsTabKey;
  section?: string;
}

export function targetFromOption(componentType: string): SettingsTarget {
  switch (componentType) {
    case "yAxis":
      return { tab: "format", section: "axis" };
    case "style":
      return { tab: "format" };
    case "filter":
      return { tab: "filter" };
    case "xAxis":
    case "series":
    case "title":
      return { tab: "data", section: "fields" };
    default:
      // 머리글 ⚙: 마지막으로 본 탭 그대로
      return {};
  }
}
