import { Link } from "react-router";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { getTemplate } from "~/features/templates/data/templates";
import TemplatePreview from "~/features/templates/components/template-preview";
import { BrowserFrame, GradientText, primaryCta, secondaryCta } from "./section";

const HERO_TEMPLATE = getTemplate("business-overview")!;

export function Hero({ isLoggedIn }: { isLoggedIn: boolean }) {
  return (
    <section className="relative px-4 pb-20 pt-16 md:pt-24">
      {/* 배경 그라데이션 */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[680px] overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-gradient-to-r from-violet-300/40 via-indigo-200/40 to-sky-200/40 blur-3xl" />
      </div>

      <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
        <p className="inline-flex items-center gap-1.5 rounded-full border bg-background/70 px-3 py-1 text-sm font-medium text-muted-foreground shadow-sm">
          <Sparkles className="h-4 w-4 text-primary" />
          엑셀 보고서를 대시보드로
        </p>

        <h1 className="mt-6 text-5xl font-bold leading-[1.1] tracking-tight text-balance md:text-7xl">
          엑셀은 그대로,
          <br />
          보고는 <GradientText>한눈에</GradientText>
        </h1>

        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground text-pretty md:text-xl">
          Sheetboard는 엑셀 파일을 올리면 템플릿에 맞춰 KPI·차트·표가 담긴 대시보드를 만들어 줍니다.
          매주 같은 양식이라면 새 파일을 올릴 때 컬럼이 자동으로 연결됩니다.
        </p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link to={isLoggedIn ? "/templates" : "/auth/signup"} className={primaryCta}>
            지금 시작하기
            <ArrowRight className="h-4 w-4" />
          </Link>
          <a href="#templates" className={secondaryCta}>템플릿 둘러보기</a>
        </div>

        <ul className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
          {["엑셀(.xlsx) 그대로 업로드", "설치 없이 브라우저에서", "템플릿별 샘플 엑셀 제공"].map((text) => (
            <li key={text} className="flex items-center gap-1.5">
              <Check className="h-4 w-4 text-primary" />
              {text}
            </li>
          ))}
        </ul>
      </div>

      {/* 실제 제품 화면: 템플릿을 샘플 데이터로 렌더링 (스크린샷이 아닌 실제 컴포넌트) */}
      <div className="mx-auto mt-16 max-w-5xl">
        <BrowserFrame>
          <div className="overflow-x-auto bg-muted/30 p-3">
            <div className="min-w-[760px]">
              <TemplatePreview template={HERO_TEMPLATE} className="h-[480px] border-0 bg-transparent p-0" />
            </div>
          </div>
        </BrowserFrame>
        <p className="mt-3 text-center text-xs text-muted-foreground">샘플 데이터로 만든 &lsquo;비즈니스 개요&rsquo; 템플릿 화면입니다.</p>
      </div>
    </section>
  );
}
