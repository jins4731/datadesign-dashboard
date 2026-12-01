import { ChevronDown } from "lucide-react";
import { SectionHeading } from "./section";

/** 답변은 현재 제품 동작 그대로 적습니다 (기능이 바뀌면 함께 수정) */
const FAQS = [
  {
    q: "어떤 파일을 올릴 수 있나요?",
    a: "엑셀 파일(.xlsx, .xls)을 올릴 수 있습니다. 한 파일에 시트가 여러 개라면 필요한 시트를 골라 데이터로 추가합니다.",
  },
  {
    q: "엑셀을 특별한 양식으로 맞춰야 하나요?",
    a: "한 행에 한 건씩 입력된 표라면 대부분 그대로 읽습니다. 위쪽 제목 행, 병합된 2줄 헤더, 합계 행, 쉼표가 들어간 숫자는 자동으로 정리합니다. 처음이라면 템플릿마다 제공하는 샘플 엑셀을 받아 데이터를 채워 올리는 것이 가장 빠릅니다.",
  },
  {
    q: "올린 데이터는 어디에 저장되나요?",
    a: "엑셀 파일은 브라우저에서 읽어 처리하며, 올리는 것만으로는 서버에 저장되지 않습니다. 대시보드를 '저장'하면 나중에 다시 열 수 있도록 대시보드 설정과 함께 데이터가 내 계정에 저장됩니다. 저장한 대시보드는 언제든 직접 삭제할 수 있고, 삭제하면 함께 저장된 데이터도 지워집니다.",
  },
  {
    q: "매주 새 데이터로 다시 만들 수 있나요?",
    a: "같은 양식의 엑셀을 올리고 같은 템플릿을 고르면 컬럼이 자동으로 연결되어, 확인만 하고 새 대시보드를 만들 수 있습니다.",
  },
  {
    q: "목표값처럼 엑셀에 없는 숫자는 어떻게 넣나요?",
    a: "목표 달성률처럼 엑셀에 없는 값은 템플릿을 적용할 때 화면에서 직접 입력하고, 대시보드를 만든 뒤에도 바꿀 수 있습니다.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-24 px-4 py-24">
      <div className="mx-auto max-w-3xl space-y-10">
        <SectionHeading eyebrow="자주 묻는 질문" title="궁금한 점이 있으신가요?" />
        <div className="divide-y rounded-2xl border">
          {FAQS.map(({ q, a }) => (
            <details key={q} className="group px-6 py-5 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                {q}
                <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              <p className="mt-3 leading-relaxed text-muted-foreground">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
