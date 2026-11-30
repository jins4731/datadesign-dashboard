import { useEffect, useState } from "react";

/** 앱 상단 바 안에서 페이지별 도구를 넣는 자리의 id (app-layout.tsx) */
export const HEADER_SLOT_ID = "app-header-slot";

/**
 * 앱 상단 바의 빈 자리 요소. 페이지에서 `slot && createPortal(<도구/>, slot)` 으로 렌더합니다.
 * 서버 렌더링에서는 DOM 이 없으므로 null 이고, 브라우저에서 마운트된 뒤에 채워집니다.
 * portal 은 React 트리 문맥(상태·outlet context)을 그대로 유지합니다.
 */
export function useHeaderSlot() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById(HEADER_SLOT_ID)), []);
  return slot;
}
