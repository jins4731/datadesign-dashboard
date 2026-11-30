import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import { BrandLogo } from "./brand";

/** 랜딩 페이지 섹션 링크. 약관 페이지 등 다른 페이지에서도 동작하도록 경로(/)를 포함 */
export const NAV_LINKS = [
  { href: "/#how", label: "사용 방법" },
  { href: "/#features", label: "기능" },
  { href: "/#templates", label: "템플릿" },
  { href: "/#faq", label: "자주 묻는 질문" },
];

/** 상단에 떠 있는 둥근 메뉴 바 (스크롤해도 따라옴) */
export function SiteHeader({ isLoggedIn }: { isLoggedIn: boolean }) {
  return (
    <header className="sticky top-3 z-50 px-4">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 rounded-full border border-border/70 bg-background/80 py-2 pl-5 pr-2 shadow-sm backdrop-blur-md">
        <Link to="/" aria-label="Sheetboard 홈">
          <BrandLogo />
        </Link>

        <nav aria-label="주요 메뉴" className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1">
          {isLoggedIn ? (
            <Link
              to="/app"
              className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background transition-opacity hover:opacity-90"
            >
              내 대시보드
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <>
              <Link
                to="/auth/login"
                className="hidden rounded-full px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
              >
                로그인
              </Link>
              <Link
                to="/auth/signup"
                className="inline-flex items-center rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background transition-opacity hover:opacity-90"
              >
                시작하기
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
