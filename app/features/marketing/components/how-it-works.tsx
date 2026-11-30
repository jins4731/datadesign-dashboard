import { useState } from "react";
import { Check, FileSpreadsheet, LayoutDashboard, Link2 } from "lucide-react";
import { cn } from "~/lib/utils";
import { getTemplate } from "~/features/templates/data/templates";
import TemplatePreview from "~/features/templates/components/template-preview";
import { GradientText, SectionHeading } from "./section";

/** 1단계 그림: 지저분한 엑셀을 어떻게 정리해 읽는지 */
function UploadVisual() {
  const rows = [
    { cells: ["2025년 상반기 주문 내역", "", ""], tag: "제목 행 건너뜀", kind: "skip" },
    { cells: ["주문일", "상품분류", "판매금액"], tag: "헤더로 인식", kind: "header" },
    { cells: ["2025-01-03", "의류", "30,000"], tag: "글자 숫자 → 숫자", kind: "data" },
    { cells: ["2025-01-08", "식품", "12,000"], kind: "data" },
    { cells: ["합계", "", "42,000"], tag: "합계 행 제외", kind: "skip" },
  ] as const;

  return (
    <div className="w-full max-w-md rounded-xl bg-white p-3 text-[13px] shadow-xl ring-1 ring-black/5">
      <div className="mb-2 flex items-center gap-2 text-xs font-medium text-zinc-500">
        <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
        주문내역.xlsx
      </div>
      <div className="divide-y rounded-lg border">
        {rows.map((row, i) => (
          <div
            key={i}
            className={cn(
              "flex items-center gap-2 px-2 py-1.5",
              row.kind === "header" && "bg-violet-50 font-semibold",
              row.kind === "skip" && "text-zinc-400 line-through",
            )}
          >
            <span className="grid flex-1 grid-cols-3 gap-2 tabular-nums">
              {row.cells[1] === "" && row.cells[2] === "" ? (
                // 제목 행처럼 첫 칸에만 값이 있는 행은 한 줄로
                <span className="col-span-3 truncate">{row.cells[0]}</span>
              ) : (
                row.cells.map((c, j) => <span key={j} className={cn(j === 2 && "text-right")}>{c}</span>)
              )}
            </span>
            {"tag" in row && row.tag && (
              <span className={cn(
                "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium no-underline",
                row.kind === "skip" ? "bg-zinc-100 text-zinc-500" : "bg-violet-100 text-violet-700",
              )}>
                {row.tag}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/** 2단계 그림: 템플릿 항목 ↔ 엑셀 컬럼 자동 연결 */
function ConnectVisual() {
  const links = [
    ["카테고리", "상품분류"],
    ["매출액", "판매금액"],
    ["날짜", "주문일"],
  ];
  return (
    <div className="w-full max-w-md space-y-2 rounded-xl bg-white p-4 shadow-xl ring-1 ring-black/5">
      <div className="mb-1 flex items-center justify-between text-xs font-medium text-zinc-500">
        <span>템플릿 항목</span>
        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700">자동 연결됨</span>
        <span>내 엑셀 컬럼</span>
      </div>
      {links.map(([role, column]) => (
        <div key={role} className="flex items-center gap-2 text-sm">
          <span className="flex-1 rounded-lg bg-violet-50 px-3 py-2 font-medium text-violet-700">{role}</span>
          <Link2 className="h-4 w-4 shrink-0 text-zinc-400" />
          <span className="flex flex-1 items-center justify-between rounded-lg border px-3 py-2">
            {column}
            <Check className="h-4 w-4 text-emerald-600" />
          </span>
        </div>
      ))}
    </div>
  );
}

/** 3단계 그림: 실제 템플릿 렌더링 */
function DashboardVisual() {
  return (
    <div className="w-full max-w-xl overflow-hidden rounded-xl bg-white p-2 shadow-xl ring-1 ring-black/5">
      <TemplatePreview template={getTemplate("sales-summary")!} className="h-72 border-0 p-0" />
    </div>
  );
}

const STEPS = [
  {
    key: "upload",
    label: "업로드",
    icon: FileSpreadsheet,
    title: "엑셀 파일 올리기",
    description:
      "위쪽 제목 행, 병합된 2줄 헤더, 합계 행, '30,000'처럼 글자로 저장된 숫자까지 자동으로 정리해 읽습니다. 어떻게 읽었는지 보여 주고, 직접 고칠 수도 있습니다.",
    points: ["헤더 행 자동 감지", "날짜·숫자 형식 자동 인식", "합계·소계 행 제외"],
    visual: UploadVisual,
    tone: "from-violet-500 to-indigo-500",
  },
  {
    key: "connect",
    label: "연결",
    icon: Link2,
    title: "템플릿 고르고 연결하기",
    description:
      "템플릿이 필요로 하는 항목(카테고리, 매출액, 날짜…)을 컬럼 이름으로 찾아 자동으로 연결합니다. 샘플 엑셀 양식대로 올리면 확인만 하면 됩니다.",
    points: ["컬럼 이름으로 자동 매칭", "연결하는 동안 실제 데이터로 미리보기", "목표값은 화면에서 바로 입력"],
    visual: ConnectVisual,
    tone: "from-sky-500 to-teal-400",
  },
  {
    key: "done",
    label: "완성",
    icon: LayoutDashboard,
    title: "대시보드 완성",
    description:
      "KPI·차트·표가 배치된 대시보드가 바로 만들어집니다. 위치를 옮기고, 차트를 PNG로 내려받고, 저장해 두었다가 다시 열 수 있습니다.",
    points: ["드래그로 배치 변경", "차트별 PNG 저장", "대시보드 저장·다시 열기"],
    visual: DashboardVisual,
    tone: "from-orange-400 to-amber-300",
  },
];

export function HowItWorks() {
  const [active, setActive] = useState(0);
  const step = STEPS[active];
  const Visual = step.visual;

  return (
    <section id="how" className="scroll-mt-24 bg-muted/50 px-4 py-24">
      <div className="mx-auto max-w-6xl space-y-10">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHeading align="left" eyebrow="사용 방법" title={<>3단계면 <GradientText>보고서 완성</GradientText></>} />

          <div role="tablist" aria-label="사용 단계" className="flex gap-1 rounded-full border bg-background p-1 shadow-sm">
            {STEPS.map((s, i) => (
              <button
                key={s.key}
                type="button"
                role="tab"
                aria-selected={i === active}
                aria-controls={`step-panel-${s.key}`}
                onClick={() => setActive(i)}
                className={cn(
                  "rounded-full px-4 py-2 text-sm font-semibold transition-colors",
                  i === active ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {i + 1}. {s.label}
              </button>
            ))}
          </div>
        </div>

        <div id={`step-panel-${step.key}`} role="tabpanel" className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
          <div className={cn("flex min-h-[360px] items-center justify-center rounded-3xl bg-gradient-to-br p-6 md:p-10", step.tone)}>
            <Visual />
          </div>

          <div className="flex flex-col justify-center gap-5 rounded-3xl border bg-background p-8">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <step.icon className="h-5 w-5" />
            </span>
            <h3 className="text-2xl font-bold tracking-tight">{step.title}</h3>
            <p className="leading-relaxed text-muted-foreground">{step.description}</p>
            <ul className="space-y-2">
              {step.points.map((p) => (
                <li key={p} className="flex items-center gap-2 text-sm font-medium">
                  <Check className="h-4 w-4 text-primary" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
