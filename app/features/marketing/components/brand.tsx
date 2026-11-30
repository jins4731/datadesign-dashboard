import { cn } from "~/lib/utils";

/** Sheetboard 로고 마크: 시트(격자) 위에 올라가는 막대 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("h-8 w-8", className)} aria-hidden>
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <path d="M8 11h16M8 16h16M8 21h16" className="stroke-primary-foreground/25" strokeWidth="1.5" />
      <rect x="9" y="17" width="3.5" height="7" rx="1" className="fill-primary-foreground" />
      <rect x="14.25" y="13" width="3.5" height="11" rx="1" className="fill-primary-foreground" />
      <rect x="19.5" y="9" width="3.5" height="15" rx="1" className="fill-primary-foreground" />
    </svg>
  );
}

/** 로고 마크 + 이름 */
export function BrandLogo({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <BrandMark className="h-7 w-7" />
      <span className={cn("text-lg font-bold tracking-tight", inverted ? "text-white" : "text-foreground")}>
        Sheetboard
      </span>
    </span>
  );
}
