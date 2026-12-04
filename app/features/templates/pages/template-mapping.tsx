import { useEffect, useMemo, useState } from "react";
import type { AppOutletContext } from "~/features/app-shell/app-layout";
import { data, Link, useNavigate, useOutletContext } from "react-router";
import { ArrowLeft, Check, FileDown, Sparkles, TriangleAlert } from "lucide-react";
import { Button } from "~/common/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/common/components/ui/select";
import { requireUser } from "~/server/auth.server";
import type { TableData } from "~/root";
import type { Route } from "./+types/template-mapping";
import { getTemplate } from "../data/templates";
import TemplatePreview from "../components/template-preview";
import TemplateParams, { initialParamInputs, parseParamInputs, type ParamInputs } from "../components/template-params";
import { downloadSampleExcel } from "../utils/sampleExcel";
import { autoMap, autoMapColumns, isMappingComplete, roleAcceptsColumn } from "../utils/autoMap";
import { isItemResolvable } from "../utils/instantiate";
import type { TemplateSelection } from "../types";
import type { DataMapping } from "~/engine/types/binding.types";

// Radix Select 는 빈 문자열 value 를 허용하지 않으므로 "선택 안 함" 표시용 값
const NONE = "__none__";

export async function loader({ request, params }: Route.LoaderArgs) {
  await requireUser(request);
  const template = getTemplate(params.templateId);
  if (!template) throw data("템플릿을 찾을 수 없습니다.", { status: 404 });
  return { templateId: template.id };
}

export function meta({ data }: Route.MetaArgs) {
  const template = getTemplate(data?.templateId);
  return [{ title: `${template ? `${template.name} · ` : ""}데이터 연결 · Sheetboard` }];
}

/**
 * 시트·컬럼을 고르려면 내 데이터의 컬럼과 행(미리보기)이 필요하므로, 화면을 열 때 내 데이터를 모두 불러온 뒤 그림
 * (자동 매핑은 처음 그릴 때 한 번 계산하므로 불러오기가 끝난 다음에 그려야 함)
 */
const TemplateMappingPage = (props: Route.ComponentProps) => {
  const { dataTables, datasets, loadDatasets } = useOutletContext<AppOutletContext>();
  const [ready, setReady] = useState(() => datasets.every((d) => dataTables.some((dt) => dt.table.id === d.id)));
  const [loadError, setLoadError] = useState(false);
  useEffect(() => {
    if (ready) return;
    loadDatasets(datasets)
      .catch(() => setLoadError(true))
      .finally(() => setReady(true));
  }, []);

  if (!ready) {
    return <div className="flex h-full items-center justify-center text-sm text-muted-foreground">내 데이터를 불러오는 중…</div>;
  }
  return (
    <>
      {loadError && (
        <p role="alert" className="mb-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
          일부 데이터를 불러오지 못했습니다. 새로고침하면 다시 시도합니다.
        </p>
      )}
      <TemplateMapping {...props} />
    </>
  );
};

const TemplateMapping = ({ loaderData }: Route.ComponentProps) => {
  const template = getTemplate(loaderData.templateId)!;
  const { dataTables } = useOutletContext<{ dataTables: TableData[] }>();
  const navigate = useNavigate();

  const [mapping, setMapping] = useState<DataMapping>(() => autoMap(template, dataTables));
  // 목표값 등 직접 입력 값 (입력 중인 문자열 그대로 보관, 숫자 변환은 parseParamInputs)
  const [paramInputs, setParamInputs] = useState<ParamInputs>(() => initialParamInputs(template));
  const { values: paramValues, invalid: invalidParams } = useMemo(() => parseParamInputs(paramInputs), [paramInputs]);

  const setParamInput = (itemId: string, key: string, raw: string) =>
    setParamInputs((prev) => ({ ...prev, [itemId]: { ...prev[itemId], [key]: raw } }));

  const enabledItems = useMemo(
    () => new Set(
      template.items.filter((i) => isItemResolvable(template, i, mapping, dataTables)).map((i) => i.id),
    ),
    [template, mapping, dataTables],
  );
  const complete = isMappingComplete(template, mapping);

  const setSourceTable = (sourceKey: string, tableId: string) => {
    const source = template.sources.find((s) => s.key === sourceKey)!;
    const table = dataTables.find((dt) => dt.table.id === tableId)?.table;
    // 시트를 바꾸면 해당 시트 기준으로 컬럼을 다시 자동 매핑
    setMapping((prev) => ({
      ...prev,
      sources: { ...prev.sources, [sourceKey]: { tableId, columns: autoMapColumns(source.roles, table) } },
    }));
  };

  const setRoleColumn = (sourceKey: string, roleKey: string, column: string) => {
    setMapping((prev) => {
      const current = prev.sources[sourceKey];
      return {
        ...prev,
        sources: {
          ...prev.sources,
          [sourceKey]: { ...current, columns: { ...current.columns, [roleKey]: column === NONE ? null : column } },
        },
      };
    });
  };

  const apply = () => {
    const selection: TemplateSelection = { templateId: template.id, mapping, params: paramValues };
    navigate("/visualization", { state: { template: selection } });
  };

  if (dataTables.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
        <p className="text-sm text-muted-foreground">
          업로드된 데이터가 없습니다. 먼저 엑셀 파일을 업로드해 데이터 테이블을 추가하세요.
        </p>
        <div className="flex gap-2">
          <Button asChild variant="ghost" size="sm"><Link to="/templates">템플릿 목록</Link></Button>
          <Button asChild size="sm"><Link to="/fileupload">파일 업로드</Link></Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-2">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="icon" className="h-8 w-8">
            <Link to="/templates" aria-label="템플릿 목록으로"><ArrowLeft className="h-4 w-4" /></Link>
          </Button>
          <div>
            <h2 className="text-xl font-semibold tracking-tight">{template.name}</h2>
            <p className="text-sm text-muted-foreground">템플릿의 각 항목에 사용할 데이터 컬럼을 연결하세요.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5"
            title="이 템플릿이 기대하는 컬럼 형식의 샘플 엑셀"
            onClick={() => downloadSampleExcel(template)}
          >
            <FileDown className="h-3.5 w-3.5" />
            샘플 엑셀
          </Button>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setMapping(autoMap(template, dataTables))}>
            <Sparkles className="h-3.5 w-3.5" />
            자동 매핑
          </Button>
        </div>
      </div>

      <div className="grid min-h-0 grid-cols-1 gap-4 lg:grid-cols-[1fr_460px]">
        {/* 매핑 설정 */}
        <div className="space-y-4">
          {template.sources.map((source) => {
            const sourceMapping = mapping.sources[source.key];
            const table = dataTables.find((dt) => dt.table.id === sourceMapping?.tableId)?.table;

            return (
              <section key={source.key} className="rounded-xl border bg-background p-4 shadow-sm">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-medium">{source.label}</h3>
                    {source.description && (
                      <p className="text-xs text-muted-foreground">{source.description}</p>
                    )}
                  </div>
                  <Select
                    value={sourceMapping?.tableId ?? undefined}
                    onValueChange={(v) => setSourceTable(source.key, v)}
                  >
                    <SelectTrigger className="h-8 w-[200px] text-xs">
                      <SelectValue placeholder="시트 선택" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {dataTables.map((dt) => (
                          <SelectItem key={dt.table.id} value={dt.table.id}>
                            {dt.table.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>

                <div className="divide-y rounded-lg border">
                  {source.roles.map((role) => {
                    const candidates = table?.children.filter((c) => roleAcceptsColumn(role.type, c.type)) ?? [];
                    const value = sourceMapping?.columns[role.key] ?? null;
                    const missing = role.required && !value;

                    return (
                      <div key={role.key} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-sm">
                            <span className="font-medium">{role.label}</span>
                            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                              {role.type === "number" ? "숫자" : "텍스트"}
                            </span>
                            {role.required
                              ? <span className="text-[10px] text-primary">필수</span>
                              : <span className="text-[10px] text-muted-foreground">선택</span>}
                          </div>
                          {role.description && (
                            <p className="text-xs text-muted-foreground">{role.description}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {missing && <TriangleAlert className="h-4 w-4 text-amber-500" aria-label="필수 항목 미연결" />}
                          {value && <Check className="h-4 w-4 text-emerald-500" aria-label="연결됨" />}
                          <Select
                            value={value ?? NONE}
                            onValueChange={(v) => setRoleColumn(source.key, role.key, v)}
                            disabled={!table}
                          >
                            <SelectTrigger className="h-8 w-[200px] text-xs">
                              <SelectValue placeholder="컬럼 선택" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectGroup>
                                <SelectItem value={NONE}>연결 안 함</SelectItem>
                                {candidates.map((c) => (
                                  <SelectItem key={c.id} value={c.label}>{c.label}</SelectItem>
                                ))}
                              </SelectGroup>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {table && source.roles.some((f) => !table.children.some((c) => roleAcceptsColumn(f.type, c.type))) && (
                  <p className="mt-2 text-xs text-amber-500">
                    이 시트에 일부 타입의 컬럼이 없습니다. 업로드 화면에서 컬럼 타입(숫자/텍스트)을 확인하세요.
                  </p>
                )}
              </section>
            );
          })}

          <TemplateParams
            template={template}
            mapping={mapping}
            dataTables={dataTables}
            inputs={paramInputs}
            onChange={setParamInput}
            enabledItems={enabledItems}
          />
        </div>

        {/* 미리보기 & 적용 */}
        <aside className="space-y-3 lg:sticky lg:top-0 lg:self-start">
          <div className="rounded-xl border bg-background p-4 shadow-sm">
            <h3 className="mb-2 text-sm font-medium">미리보기 <span className="font-normal text-muted-foreground">· 내 데이터</span></h3>
            <TemplatePreview
              template={template}
              mapping={mapping}
              dataTables={dataTables}
              paramValues={paramValues}
              className="h-80"
            />
            <ul className="mt-3 space-y-1 text-xs">
              {template.items.map((item) => {
                const ok = enabledItems.has(item.id);
                return (
                  <li key={item.id} className={`flex items-center gap-1.5 ${ok ? "" : "text-muted-foreground"}`}>
                    {ok
                      ? <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      : <span className="h-3.5 w-3.5 shrink-0 text-center">–</span>}
                    <span className="truncate">{item.title}</span>
                    {!ok && <span className="ml-auto shrink-0">컬럼 미연결</span>}
                  </li>
                );
              })}
            </ul>
          </div>

          <Button
            className="w-full"
            disabled={!complete || enabledItems.size === 0 || invalidParams.size > 0}
            onClick={apply}
          >
            대시보드 만들기 ({enabledItems.size}개 차트)
          </Button>
          {!complete && (
            <p className="text-center text-xs text-muted-foreground">필수 항목을 모두 연결해야 합니다.</p>
          )}
          {complete && invalidParams.size > 0 && (
            <p className="text-center text-xs text-rose-600">목표값을 숫자로 입력하세요.</p>
          )}
        </aside>
      </div>
    </div>
  );
};

export default TemplateMappingPage;
