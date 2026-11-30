import { Link } from "react-router";
import { BrandLogo } from "./brand";
import { NAV_LINKS } from "./site-header";

export function SiteFooter({ isLoggedIn }: { isLoggedIn: boolean }) {
  return (
    <footer className="bg-zinc-950 text-zinc-400">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 md:grid-cols-[1.5fr_1fr_1fr]">
        <div className="space-y-3">
          <BrandLogo inverted />
          <p className="max-w-xs text-sm leading-relaxed">
            엑셀 파일을 올리면 템플릿에 맞춰 보고용 대시보드를 만들어 주는 서비스입니다.
          </p>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-white">제품</h2>
          <ul className="space-y-2 text-sm">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <a href={link.href} className="transition-colors hover:text-white">{link.label}</a>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-white">시작하기</h2>
          <ul className="space-y-2 text-sm">
            {isLoggedIn ? (
              <li><Link to="/app" className="transition-colors hover:text-white">내 대시보드</Link></li>
            ) : (
              <>
                <li><Link to="/auth/signup" className="transition-colors hover:text-white">회원가입</Link></li>
                <li><Link to="/auth/login" className="transition-colors hover:text-white">로그인</Link></li>
              </>
            )}
          </ul>
        </div>
      </div>

      <div className="border-t border-zinc-800">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-6 text-xs">
          <p>© {new Date().getFullYear()} Sheetboard. All rights reserved.</p>
          <nav aria-label="약관 및 정책" className="flex gap-4">
            <Link to="/terms" className="transition-colors hover:text-white">이용약관</Link>
            {/* 개인정보처리방침은 이용자가 쉽게 찾도록 강조해 표시 */}
            <Link to="/privacy" className="font-semibold text-zinc-200 transition-colors hover:text-white">개인정보처리방침</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
