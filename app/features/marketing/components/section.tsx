import { cn } from "~/lib/utils";

/** 강조 단어용 그라데이션 글자 */
export function GradientText({ children }: { children: React.ReactNode }) {
  return (
    <span className="bg-gradient-to-r from-violet-600 via-indigo-500 to-sky-500 bg-clip-text text-transparent">
      {children}
    </span>
  );
}

/** 섹션 제목: 작은 꼬리표 + 큰 제목 + 설명 */
export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "center",
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: "center" | "left";
}) {
  return (
    <div className={cn("space-y-3", align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-xl")}>
      {eyebrow && <p className="text-sm font-semibold text-primary">{eyebrow}</p>}
      <h2 className="text-3xl font-bold tracking-tight text-balance md:text-4xl">{title}</h2>
      {description && <p className="text-base leading-relaxed text-muted-foreground text-pretty">{description}</p>}
    </div>
  );
}

/** 주요 행동 버튼 스타일 (링크·버튼 공통) */
export const primaryCta =
  "inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-violet-600 to-indigo-500 px-6 py-3 text-base font-semibold text-white shadow-lg shadow-violet-500/25 transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-xl hover:shadow-violet-500/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600";

export const secondaryCta =
  "inline-flex items-center justify-center gap-2 rounded-full border bg-background px-6 py-3 text-base font-semibold text-foreground shadow-sm transition-colors hover:bg-muted";

/** 제품 화면을 감싸는 브라우저 창 모양 틀 */
export function BrowserFrame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-2xl border bg-background shadow-2xl shadow-violet-500/10 ring-1 ring-black/5", className)}>
      <div className="flex items-center gap-2 border-b bg-muted/50 px-4 py-2.5">
        <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
        <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
        <span className="h-3 w-3 rounded-full bg-[#28c840]" />
        <span className="ml-3 hidden rounded-md bg-background px-3 py-0.5 text-xs text-muted-foreground sm:block">
          sheetboard · 비즈니스 개요
        </span>
      </div>
      {children}
    </div>
  );
}
