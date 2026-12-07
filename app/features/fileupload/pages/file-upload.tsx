import { useState } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router";
import { FileUp } from "lucide-react";
import type { AppOutletContext } from "~/features/app-shell/app-layout";
import ExcelDataTable from "../components/excel-data-table";
import FileInput, { type SheetData } from "../components/file-input";
import type { Route } from "./+types/file-upload";
import { requireUser } from "~/server/auth.server";

export async function loader({ request }: Route.LoaderArgs) {
  await requireUser(request);
  return null;
}

const FileUpload = () => {
  const [sheetData, setSheetData] = useState<SheetData[]>([]);
  const [searchParams] = useSearchParams();
  const { datasets } = useOutletContext<AppOutletContext>();
  const replaceId = searchParams.get("replace");
  const replaceTarget = datasets.find((d) => d.id === replaceId);

  return (
    <div className="flex flex-col gap-5 h-full">
      {/* 새 엑셀로 바꾸기 모드 안내 (사이드바 "올린 데이터" ⋯ → 새 엑셀로 바꾸기) */}
      {replaceId && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-2.5 text-sm">
          {replaceTarget ? (
            <span className="flex items-center gap-2">
              <FileUp className="h-4 w-4 text-primary" aria-hidden />
              <span>
                <strong className="font-medium">"{replaceTarget.name}"</strong>을(를) 새 엑셀로 바꿉니다
                <span className="ml-1 text-muted-foreground">
                  (지금 {replaceTarget.rowCount.toLocaleString("ko-KR")}행 · {replaceTarget.columns.length}열
                  {replaceTarget.usedBy.length > 0 && ` · 대시보드 ${replaceTarget.usedBy.length}개에서 사용 중`}). 같은 양식의 엑셀을 올려 주세요.
                </span>
              </span>
            </span>
          ) : (
            <span className="text-destructive">바꿀 데이터를 찾을 수 없습니다. 삭제되었을 수 있습니다.</span>
          )}
          <Link to="/fileupload" className="text-xs text-muted-foreground underline-offset-2 hover:underline">
            바꾸지 않고 새로 올리기
          </Link>
        </div>
      )}
      <FileInput setSheetData={setSheetData} />
      {sheetData.length > 0 && (
        <div className="flex-1 min-h-0 min-w-0">
          <ExcelDataTable sheetData={sheetData} />
        </div>
      )}
      {/* 스크롤 영역 */}
    </div>
  )
}

export default FileUpload;