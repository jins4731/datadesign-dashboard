import { Link } from "react-router";
import { ArrowRight } from "lucide-react";

export function CtaBand({ isLoggedIn }: { isLoggedIn: boolean }) {
  return (
    <section className="px-4 pb-24">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-indigo-600 to-sky-600 px-8 py-16 text-center text-white md:py-20">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-sky-300/20 blur-2xl" />

        <h2 className="relative text-3xl font-bold tracking-tight text-balance md:text-5xl">
          다음 보고서는 Sheetboard로 만들어 보세요
        </h2>
        <p className="relative mx-auto mt-4 max-w-xl text-lg text-white/80">
          엑셀 파일 하나와 몇 번의 클릭이면 충분합니다.
        </p>
        <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            to={isLoggedIn ? "/app" : "/auth/signup"}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3 font-semibold text-violet-700 shadow-lg transition-transform hover:-translate-y-0.5"
          >
            {isLoggedIn ? "내 대시보드로 이동" : "지금 시작하기"}
            <ArrowRight className="h-4 w-4" />
          </Link>
          <a
            href="#templates"
            className="inline-flex items-center justify-center rounded-full border border-white/40 px-6 py-3 font-semibold text-white transition-colors hover:bg-white/10"
          >
            템플릿 둘러보기
          </a>
        </div>
      </div>
    </section>
  );
}
