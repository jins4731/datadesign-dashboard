import { Link } from "react-router";
import { ArrowRight, FileDown } from "lucide-react";
import { TEMPLATES } from "~/features/templates/data/templates";
import TemplatePreview from "~/features/templates/components/template-preview";
import { downloadSampleExcel } from "~/features/templates/utils/sampleExcel";
import { GradientText, SectionHeading } from "./section";

/** 템플릿 목록: 앱 안의 갤러리와 같은 실제 미리보기. 샘플 엑셀은 로그인 없이 받을 수 있음 */
export function TemplateShowcase({ isLoggedIn }: { isLoggedIn: boolean }) {
  return (
    <section id="templates" className="scroll-mt-24 bg-muted/50 px-4 py-24">
      <div className="mx-auto max-w-6xl space-y-12">
        <SectionHeading
          eyebrow="템플릿"
          title={<>바로 쓸 수 있는 <GradientText>대시보드 템플릿</GradientText></>}
          description="템플릿을 고르고 엑셀 컬럼만 연결하면 됩니다. 아래 화면은 모두 샘플 데이터로 그린 실제 결과입니다."
        />

        <div className="grid gap-6 md:grid-cols-2">
          {TEMPLATES.map((template) => (
            <article key={template.id} className="flex flex-col gap-4 rounded-3xl border bg-background p-5 shadow-sm">
              <TemplatePreview template={template} className="h-64" />
              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-semibold">{template.name}</h3>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{template.category}</span>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">{template.description}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => downloadSampleExcel(template)}
                  className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
                >
                  <FileDown className="h-4 w-4" />
                  샘플 엑셀 받기
                </button>
                <Link
                  to={isLoggedIn ? `/templates/${template.id}` : "/auth/signup"}
                  className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background transition-opacity hover:opacity-90"
                >
                  이 템플릿으로 시작
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
