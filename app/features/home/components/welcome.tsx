import { Link, useNavigate, useOutletContext } from "react-router";
import { ArrowRight, Clock, LayoutDashboard, LayoutTemplate, Sparkles, Upload } from "lucide-react";
import type { RootOutletContext } from "~/root";
import { getTemplate } from "~/features/templates/data/templates";
import { buildSampleDataset } from "~/features/templates/utils/sampleData";
import type { TemplateSelection } from "~/features/templates/types";

type SavedDashboard = {
  id: string;
  name: string;
  updatedAt: Date;
};

function formatDate(date: Date) {
  const d = new Date(date);
  const days = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
  if (days === 0) return "오늘";
  if (days === 1) return "어제";
  if (days < 7) return `${days}일 전`;
  return d.toLocaleDateString("ko-KR", { month: "short", day: "numeric" });
}

/** 샘플 체험에 쓰는 템플릿 (KPI·표·목표 진행까지 모두 보여주는 템플릿) */
const SAMPLE_TEMPLATE_ID = "business-overview";

/** 로그인 후 앱 홈: 빠른 시작 + 저장된 대시보드 목록 */
export function Welcome({ savedDashboards }: { savedDashboards: SavedDashboard[] }) {
  const navigate = useNavigate();
  const { addNode, dataTables } = useOutletContext<RootOutletContext>();

  // 템플릿 샘플 데이터를 데이터 테이블로 추가하고, 그 템플릿으로 바로 대시보드를 엶
  const openSampleDashboard = () => {
    const template = getTemplate(SAMPLE_TEMPLATE_ID)!;
    const sample = buildSampleDataset(template);
    for (const node of sample.dataTables) {
      if (!dataTables.some((dt) => dt.table.id === node.table.id)) addNode({ node });
    }
    const selection: TemplateSelection = { templateId: template.id, mapping: sample.mapping };
    navigate("/visualization", { state: { template: selection } });
  };

  const actions = [
    {
      to: "/templates",
      icon: LayoutTemplate,
      title: "템플릿으로 시작",
      description: "템플릿을 고르고 엑셀 컬럼만 연결하면 대시보드가 완성됩니다.",
      highlight: true,
    },
    {
      to: "/fileupload",
      icon: Upload,
      title: "엑셀 업로드",
      description: "파일을 올리면 헤더·날짜·합계 행을 자동으로 정리해 읽습니다.",
    },
    {
      to: "/visualization",
      icon: LayoutDashboard,
      title: "빈 대시보드",
      description: "차트·KPI·표를 직접 골라 자유롭게 배치합니다.",
    },
  ];

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-5xl flex-col gap-10 px-6 py-10">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight">무엇을 만들어 볼까요?</h1>
            <p className="text-sm text-muted-foreground">엑셀 파일 하나로 보고용 대시보드를 바로 만들 수 있습니다.</p>
          </div>
          <button
            type="button"
            onClick={openSampleDashboard}
            className="inline-flex items-center gap-1.5 rounded-full border bg-background px-4 py-2 text-sm font-medium shadow-sm transition-colors hover:bg-muted"
          >
            <Sparkles className="h-4 w-4 text-primary" />
            샘플 데이터로 체험하기
          </button>
        </header>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {actions.map(({ to, icon: Icon, title, description, highlight }) => (
            <Link
              key={to}
              to={to}
              className={`group flex flex-col gap-3 rounded-2xl border p-5 transition-all hover:-translate-y-0.5 hover:shadow-md ${
                highlight ? "border-primary/30 bg-primary/5" : "bg-background"
              }`}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-5 w-5" />
              </span>
              <div className="space-y-1">
                <h2 className="flex items-center gap-1 font-semibold">
                  {title}
                  <ArrowRight className="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100" />
                </h2>
                <p className="text-sm text-muted-foreground">{description}</p>
              </div>
            </Link>
          ))}
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-muted-foreground">내 대시보드</h2>
          {savedDashboards.length === 0 ? (
            <div className="rounded-2xl border border-dashed px-6 py-10 text-center text-sm text-muted-foreground">
              아직 저장한 대시보드가 없습니다. 대시보드 화면의 <strong className="font-medium text-foreground">저장</strong> 버튼으로 저장하면 여기에 표시됩니다.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
              {savedDashboards.map((d) => (
                <Link
                  key={d.id}
                  to={`/visualization?dashboardId=${d.id}`}
                  className="group flex items-center gap-3 rounded-xl border bg-background px-4 py-3.5 shadow-sm transition-all hover:border-primary/30 hover:shadow-md"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <LayoutDashboard className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{d.name}</span>
                    <span className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {formatDate(d.updatedAt)}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
