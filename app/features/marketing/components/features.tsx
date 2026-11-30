import { useState } from "react";
import {
  CalendarRange,
  ChartColumnBig,
  Download,
  Eye,
  FileSpreadsheet,
  Globe,
  Layers,
  LayoutGrid,
  Palette,
  Save,
  Target,
  Wand2,
} from "lucide-react";
import { cn } from "~/lib/utils";
import { GradientText, SectionHeading } from "./section";

/** 기능 1 그림: 엑셀 값 변환 예시 */
function CleanupVisual() {
  const conversions = [
    ["30,000", "30000", "쉼표가 있는 숫자"],
    ["₩5,000", "5000", "통화 기호"],
    ["(1,200)", "-1200", "회계식 음수"],
    ["2025.1.5", "2025-01-05", "점으로 쓴 날짜"],
    ["N/A", "빈 값", "값 없음 표기"],
  ];
  return (
    <div className="w-full max-w-md space-y-2">
      {conversions.map(([from, to, note]) => (
        <div key={from} className="flex items-center gap-3 rounded-xl bg-white px-4 py-3 shadow-sm ring-1 ring-black/5">
          <code className="w-24 shrink-0 font-mono text-sm text-zinc-500">{from}</code>
          <span aria-hidden className="text-zinc-300">→</span>
          <code className="w-28 shrink-0 font-mono text-sm font-semibold text-violet-700">{to}</code>
          <span className="ml-auto text-xs text-zinc-500">{note}</span>
        </div>
      ))}
    </div>
  );
}

/** 기능 2 그림: 날짜 단위 묶기 */
function DateGrainVisual() {
  const quarters = [
    { label: "2025-Q1", value: 72 },
    { label: "2025-Q2", value: 88 },
    { label: "2025-Q3", value: 64 },
    { label: "2025-Q4", value: 96 },
  ];
  return (
    <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
      <div className="mb-4 flex gap-1 rounded-full bg-zinc-100 p-1 text-xs font-medium">
        {["일", "주", "월", "분기", "연"].map((g) => (
          <span key={g} className={cn("flex-1 rounded-full py-1 text-center", g === "분기" ? "bg-white text-violet-700 shadow-sm" : "text-zinc-500")}>
            {g}
          </span>
        ))}
      </div>
      <div className="flex h-40 items-end gap-3">
        {quarters.map((q) => (
          <div key={q.label} className="flex flex-1 flex-col items-center gap-2">
            <div className="w-full rounded-t-md bg-violet-500" style={{ height: `${q.value}%` }} />
            <span className="text-[11px] text-zinc-500">{q.label}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-center text-xs text-zinc-500">주문일 365개를 분기 4개로 묶어 시간 순으로 표시</p>
    </div>
  );
}

/** 기능 3 그림: KPI 카드와 목표 달성률 */
function KpiVisual() {
  return (
    <div className="grid w-full max-w-md grid-cols-2 gap-3">
      <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
        <p className="text-xs font-semibold text-zinc-500">총 매출</p>
        <p className="mt-1 text-2xl font-bold tabular-nums">2,034,000</p>
        <span className="mt-2 inline-block rounded bg-emerald-500/10 px-1.5 py-0.5 text-xs font-medium text-emerald-700">+12.4% 전월 대비</span>
      </div>
      <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
        <p className="text-xs font-semibold text-zinc-500">주문 건수</p>
        <p className="mt-1 text-2xl font-bold tabular-nums">324</p>
        <span className="mt-2 inline-block rounded bg-rose-500/10 px-1.5 py-0.5 text-xs font-medium text-rose-600">-3.1% 전월 대비</span>
      </div>
      <div className="col-span-2 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
        <div className="flex items-baseline justify-between">
          <p className="text-xs font-semibold text-zinc-500">매출 목표 달성률</p>
          <p className="text-xs tabular-nums text-zinc-500">2,034,000 / 2,500,000</p>
        </div>
        <p className="mt-1 text-2xl font-bold tabular-nums">81.4%</p>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-zinc-100">
          <div className="h-full w-[81.4%] rounded-full bg-violet-600" />
        </div>
      </div>
    </div>
  );
}

/** 기능 4 그림: 샘플 엑셀 구성 */
function SampleExcelVisual() {
  return (
    <div className="w-full max-w-md overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-black/5">
      <div className="grid grid-cols-4 border-b bg-emerald-50 text-xs font-semibold text-emerald-900">
        {["카테고리", "매출액", "수량", "날짜"].map((h) => <span key={h} className="border-r px-2 py-1.5 last:border-r-0">{h}</span>)}
      </div>
      {[["가전", "121,657", "17", "2025-01-01"], ["의류", "35,851", "4", "2025-01-07"], ["식품", "56,707", "9", "2025-01-13"]].map((r, i) => (
        <div key={i} className="grid grid-cols-4 border-b text-xs tabular-nums">
          {r.map((c, j) => <span key={j} className="border-r px-2 py-1.5 last:border-r-0">{c}</span>)}
        </div>
      ))}
      <div className="flex gap-1 bg-zinc-50 px-2 pt-1.5 text-[11px]">
        <span className="rounded-t border border-b-0 bg-white px-2 py-1 text-zinc-500">사용 방법</span>
        <span className="rounded-t border border-b-0 bg-white px-2 py-1 font-semibold text-emerald-700">주문 데이터</span>
      </div>
    </div>
  );
}

const FEATURES = [
  {
    icon: Wand2,
    title: "지저분한 엑셀도 그대로",
    description: "보고서용으로 꾸민 엑셀을 따로 정리할 필요가 없습니다. 형식이 섞인 값도 숫자·날짜로 바꿔 읽습니다.",
    visual: CleanupVisual,
  },
  {
    icon: CalendarRange,
    title: "날짜는 월·분기로 자동 묶기",
    description: "주문일처럼 매일 쌓이는 날짜를 일·주·월·분기·연 단위로 묶어 추이를 보여 줍니다.",
    visual: DateGrainVisual,
  },
  {
    icon: Target,
    title: "KPI와 목표 달성률",
    description: "핵심 숫자 카드에 직전 기간 대비 증감을 함께 표시하고, 목표값을 넣으면 달성률을 막대로 보여 줍니다.",
    visual: KpiVisual,
  },
  {
    icon: FileSpreadsheet,
    title: "샘플 엑셀로 바로 시작",
    description: "템플릿마다 필요한 컬럼과 샘플 30행이 들어 있는 엑셀을 내려받아, 데이터만 채워 올리면 됩니다.",
    visual: SampleExcelVisual,
  },
];

const MORE_FEATURES = [
  { icon: ChartColumnBig, title: "차트·KPI·표·목표 7종" },
  { icon: LayoutGrid, title: "드래그로 자유 배치" },
  { icon: Download, title: "차트별 PNG 저장" },
  { icon: Save, title: "대시보드 저장·다시 열기" },
  { icon: Layers, title: "여러 시트를 한 화면에" },
  { icon: Eye, title: "연결 전 실제 데이터 미리보기" },
  { icon: Palette, title: "색각 이상까지 고려한 차트 색" },
  { icon: Globe, title: "설치 없이 브라우저에서" },
];

export function Features() {
  const [active, setActive] = useState(0);
  const Visual = FEATURES[active].visual;

  return (
    <section id="features" className="scroll-mt-24 px-4 py-24">
      <div className="mx-auto max-w-6xl space-y-12">
        <SectionHeading
          eyebrow="기능"
          title={<>보고서 만드는 시간을 <GradientText>줄여 주는 기능</GradientText></>}
          description="엑셀을 다듬고, 차트를 다시 그리고, 숫자를 옮겨 적던 일을 Sheetboard가 대신합니다."
        />

        <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
          <div className="flex flex-col gap-3" role="tablist" aria-label="주요 기능">
            {FEATURES.map((f, i) => (
              <button
                key={f.title}
                type="button"
                role="tab"
                aria-selected={i === active}
                onClick={() => setActive(i)}
                className={cn(
                  "flex gap-4 rounded-2xl border p-5 text-left transition-all",
                  i === active ? "border-primary/30 bg-primary/5 shadow-sm" : "bg-background hover:bg-muted/60",
                )}
              >
                <span className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                  i === active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                )}>
                  <f.icon className="h-5 w-5" />
                </span>
                <span className="space-y-1">
                  <span className="block font-semibold">{f.title}</span>
                  <span className={cn("block text-sm leading-relaxed text-muted-foreground", i !== active && "line-clamp-1")}>
                    {f.description}
                  </span>
                </span>
              </button>
            ))}
          </div>

          <div role="tabpanel" className="flex min-h-[380px] items-center justify-center rounded-3xl bg-gradient-to-br from-violet-100 via-indigo-50 to-sky-100 p-6 md:p-10">
            <Visual />
          </div>
        </div>

        <ul className="grid grid-cols-2 gap-x-6 gap-y-8 border-t pt-12 md:grid-cols-4">
          {MORE_FEATURES.map(({ icon: Icon, title }) => (
            <li key={title} className="flex flex-col gap-3">
              <Icon className="h-6 w-6 text-primary" strokeWidth={1.75} />
              <span className="font-medium">{title}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
