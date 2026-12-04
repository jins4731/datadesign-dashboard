import { Link, useOutletContext } from "react-router";
import type { AppOutletContext } from "~/features/app-shell/app-layout";
import { ArrowRight, Database, FileDown, Upload } from "lucide-react";
import { Button } from "~/common/components/ui/button";
import { requireUser } from "~/server/auth.server";
import type { TableData } from "~/root";
import type { Route } from "./+types/template-gallery";
import { TEMPLATES } from "../data/templates";
import TemplatePreview from "../components/template-preview";
import { downloadSampleExcel } from "../utils/sampleExcel";

export function meta({}: Route.MetaArgs) {
  return [{ title: "대시보드 템플릿 · Sheetboard" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  await requireUser(request);
  return null;
}

const TemplateGallery = () => {
  const { dataTables, datasets } = useOutletContext<AppOutletContext>();
  // 내 데이터 + 이 탭의 임시 데이터(샘플 등)
  const dataCount = datasets.length + dataTables.filter((dt) => !datasets.some((d) => d.id === dt.table.id)).length;
  const hasData = dataCount > 0;

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-2">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">대시보드 템플릿</h2>
          <p className="text-sm text-muted-foreground">
            템플릿을 고르고 업로드한 데이터의 컬럼을 연결하면 대시보드가 바로 만들어집니다.
          </p>
        </div>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Database className="h-3.5 w-3.5" />
          내 데이터 {dataCount}개
        </span>
      </div>

      {!hasData && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed bg-muted/30 px-4 py-3">
          <p className="text-sm text-muted-foreground">
            템플릿을 적용하려면 먼저 엑셀 파일을 업로드해 데이터 테이블을 추가하세요.
            <br />
            어떤 형식으로 준비할지 모르겠다면 <strong className="font-medium text-foreground">샘플 엑셀</strong>을 받아 데이터를 채워 올리면 자동으로 연결됩니다.
          </p>
          <Button asChild size="sm" className="gap-1.5">
            <Link to="/fileupload">
              <Upload className="h-3.5 w-3.5" />
              파일 업로드
            </Link>
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {TEMPLATES.map((template) => {
          const requiredFields = template.sources.flatMap((s) => s.roles.filter((r) => r.required));
          return (
            <div
              key={template.id}
              className="flex flex-col gap-3 rounded-xl border bg-background p-4 shadow-sm"
            >
              <TemplatePreview template={template} className="h-56" />

              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold">{template.name}</h3>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                    {template.category}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">{template.description}</p>
              </div>

              <div className="space-y-1 text-xs text-muted-foreground">
                <p>
                  데이터셋 {template.sources.length}개 · 차트 {template.items.length}개
                </p>
                <p className="truncate">
                  필수 컬럼: {requiredFields.map((f) => f.label).join(", ")}
                </p>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  title="이 템플릿에 맞는 컬럼과 샘플 30행이 들어 있는 엑셀"
                  onClick={() => downloadSampleExcel(template)}
                >
                  <FileDown className="h-3.5 w-3.5" />
                  샘플 엑셀
                </Button>
                <Button asChild={hasData} disabled={!hasData} size="sm" className="flex-1 gap-1.5">
                  {hasData ? (
                    <Link to={`/templates/${template.id}`}>
                      이 템플릿 사용
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : (
                    <span>데이터 업로드 필요</span>
                  )}
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default TemplateGallery;
