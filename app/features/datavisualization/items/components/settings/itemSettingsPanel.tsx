import { useEffect, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { Button } from "~/common/components/ui/button";
import { ITEM_SPECS } from "~/engine/items/specs";
import type { SlotEditorContext } from "../common/slotEditor";
import { SETTINGS_SECTIONS } from "./sections";
import { SETTINGS_TABS, type SettingsDraft, type SettingsTabKey } from "./settingsRegistry";

const COLLAPSED_KEY = "sheetboard.settings.collapsed";

/** 접어 둔 섹션 (브라우저별 편의 기능 — 저장소가 막혀 있어도 동작) */
function readCollapsed(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? "[]"));
  } catch {
    return new Set();
  }
}
function writeCollapsed(keys: Set<string>) {
  try {
    localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...keys]));
  } catch {
    /* 저장 못 해도 무시 */
  }
}

/**
 * 항목 설정 패널 (대시보드 오른쪽에 붙는 패널, 모달 아님).
 * 편집은 즉시 대시보드에 반영되고(update), 취소하면 연 시점으로 되돌림(onCancel).
 * 탭·섹션은 settingsRegistry / sections.tsx 선언을 보고 그림 — 새 설정은 선언만 추가.
 */
export function ItemSettingsPanel({
  draft,
  context,
  tab,
  onTabChange,
  focusSection,
  update,
  onCancel,
  onDone,
}: {
  draft: SettingsDraft;
  context: SlotEditorContext;
  tab: SettingsTabKey;
  onTabChange: (tab: SettingsTabKey) => void;
  /** 이 섹션을 펼치고 보이게 스크롤 (축 클릭 등). 값이 바뀔 때마다 한 번 */
  focusSection?: { key: string; nonce: number };
  update: (patch: Partial<SettingsDraft>) => void;
  onCancel: () => void;
  onDone: () => void;
}) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  // SSR 과 첫 렌더를 맞추기 위해 저장된 접힘 상태는 마운트 후에 읽음
  useEffect(() => setCollapsed(readCollapsed()), []);
  const toggleSection = (key: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      writeCollapsed(next);
      return next;
    });

  const visible = SETTINGS_SECTIONS.filter((s) => s.appliesTo?.(draft, context) ?? true);
  const tabs = SETTINGS_TABS.filter((t) => visible.some((s) => s.tab === t.key));
  const activeTab = tabs.some((t) => t.key === tab) ? tab : tabs[0]?.key ?? "data";
  const sections = visible.filter((s) => s.tab === activeTab);

  // 축 클릭 등으로 특정 섹션을 열었을 때: 펼치고 그 위치로 스크롤
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  useEffect(() => {
    if (!focusSection) return;
    setCollapsed((prev) => {
      if (!prev.has(focusSection.key)) return prev;
      const next = new Set(prev);
      next.delete(focusSection.key);
      return next;
    });
    requestAnimationFrame(() => sectionRefs.current[focusSection.key]?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  }, [focusSection?.key, focusSection?.nonce]);

  const title = draft.options?.title?.text || ITEM_SPECS[draft.type].label;

  return (
    <aside
      aria-label="항목 설정"
      onKeyDown={(e) => {
        // 선택 상자·메뉴가 열려 있을 때의 Esc 는 그쪽이 먼저 처리
        if (e.key === "Escape" && !e.defaultPrevented) onDone();
      }}
      // 좁은 화면에서는 화면 전체를 덮는 패널, 넓은 화면에서는 캔버스 옆에 붙는 패널
      className="fixed inset-0 z-40 flex flex-col bg-background md:static md:z-auto md:w-[360px] md:shrink-0 md:rounded-xl md:border"
    >
      <header className="flex items-start gap-2 border-b px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">{ITEM_SPECS[draft.type].label} 설정</p>
          <h2 className="truncate text-sm font-semibold">{title}</h2>
        </div>
        <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label="설정 닫기" onClick={onDone}>
          <X className="h-4 w-4" />
        </Button>
      </header>

      {tabs.length > 1 && (
        <div role="tablist" aria-label="설정 분류" className="flex gap-1 border-b px-3">
          {tabs.map((t) => {
            const selected = t.key === activeTab;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onTabChange(t.key)}
                className={`-mb-px border-b-2 px-2.5 py-2 text-sm transition ${
                  selected ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      )}

      {/* 섹션 목록: 패널 전체가 하나로 스크롤 */}
      <div className="scrollbar-thin min-h-0 flex-1 divide-y overflow-y-auto">
        {sections.map(({ key, title: sectionTitle, Component }) => {
          const open = !collapsed.has(key);
          return (
            <section key={key} ref={(el) => { sectionRefs.current[key] = el; }} className="px-4">
              <button
                type="button"
                onClick={() => toggleSection(key)}
                aria-expanded={open}
                className="flex w-full items-center justify-between py-3 text-left"
              >
                <span className="text-xs font-semibold tracking-wide text-muted-foreground">{sectionTitle}</span>
                <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "" : "-rotate-90"}`} />
              </button>
              {open && (
                <div className="pb-4">
                  <Component draft={draft} update={update} context={context} />
                </div>
              )}
            </section>
          );
        })}
      </div>

      <footer className="flex items-center justify-between gap-2 border-t px-4 py-3">
        <p className="text-xs text-muted-foreground">바꾸면 바로 반영됩니다</p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onCancel}>
            취소
          </Button>
          <Button type="button" size="sm" onClick={onDone}>
            완료
          </Button>
        </div>
      </footer>
    </aside>
  );
}
