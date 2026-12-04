import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";

import type { Route } from "./+types/root";
import "./app.css";
import { useCallback, useRef, useState } from "react";
import { loadDataset } from "./features/datasets/client";
import type { DatasetMeta } from "./features/datasets/types";
import type { AggregationType, SortType } from "./engine/types/aggregation.types";
import { ChartRegistryProvider } from "./features/datavisualization/context/ChartRegistryProvider";
import { getOptionalUser } from "./server/auth.server";

export const links: Route.LinksFunction = () => [
  // 한글 본문 글꼴: Pretendard (라틴 문자도 포함). 사용하는 글자만 내려받는 dynamic subset 버전
  { rel: "preconnect", href: "https://cdn.jsdelivr.net", crossOrigin: "anonymous" },
  {
    rel: "stylesheet",
    href: "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css",
  },
];

export async function loader({ request }: Route.LoaderArgs) {
  const { user } = await getOptionalUser(request);
  return { user };
}

/** 페이지 공통 문서 틀. 화면 구성(랜딩 / 앱 사이드바 / 로그인)은 각 레이아웃 라우트가 담당 */
export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased">
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

/** 하위 라우트에 전달되는 업로드 데이터 상태 (useOutletContext 로 사용) */
export interface RootOutletContext {
  addNode: ({ node }: { node: TableData }) => void;
  deleteNode: ({ id, label, children }: { id: string; label: string; children: any[] }) => void;
  dataTables: TableData[];
  /** 저장된 데이터 중 아직 불러오지 않은 것을 불러와 dataTables 에 추가 (이미 있거나 불러오는 중이면 건너뜀) */
  loadDatasets: (metas: DatasetMeta[]) => Promise<void>;
  /** 임시 데이터(샘플·예전 저장본)를 저장한 뒤 새 id 의 데이터로 바꿈 */
  replaceTable: (oldId: string, next: TableData) => void;
}

export interface ColumnNode {
  id: string;
  parentId: string;
  label: string;
  type: string;
  icon?: React.ReactNode;
  sort?: SortType;
  agg?: AggregationType
};

export interface TableNode {
  id: string;
  label: string;
  children: ColumnNode[];
  isSelected?: boolean;
};

export interface TableData {
  table: TableNode,
  data: any[];
  /** 내 계정에 저장된 데이터면 그 id (= table.id). 없으면 이 탭에만 있는 임시 데이터 (샘플·예전 대시보드 저장본) */
  datasetId?: string;
}

/**
 * 화면에서 쓰는 데이터(dataTables)를 보관하는 곳. 업로드한 데이터는 내 계정(datasets 테이블)에 저장되고,
 * 여기는 이번 탭에서 불러온 것의 캐시 (필요할 때 loadDatasets 로 불러옴). 샘플 데이터처럼 저장하지 않은 임시 데이터도 여기 있음.
 * 랜딩 ↔ 앱 화면을 클라이언트 이동하는 동안에도 유지되도록 레이아웃 라우트보다 위인 root 에 둡니다.
 */
export default function App() {
  const [dataTables, setDataTables] = useState<TableData[]>([]);

  const addNode = ({ node }: { node: TableData }) => {
    const isDuplicate = dataTables.some(dt => dt.table.id === node.table.id);
    if (isDuplicate) return;
    setDataTables(prev => [...prev, node]);
  };

  const deleteNode = ({ id, children }: { id: string; label: string; children: any[] }) => {
    const isParent = children.length > 0;

    if (isParent) {
      setDataTables(prev => prev.filter(t => t.table.id !== id));
    } else {
      // id(`시트명_컬럼명`)를 '_' 로 나누면 시트명·컬럼명에 '_' 가 있을 때 깨지므로
      // 컬럼 노드를 직접 찾아 그 label(= 데이터 행의 키)로 삭제
      setDataTables(prev =>
        prev.map(p => {
          const column = p.table.children.find(child => child.id === id);
          if (!column) return p;

          return {
            data: p.data.map(d => {
              const copy = { ...d };
              delete copy[column.label];
              return copy;
            }),
            table: {
              ...p.table,
              children: p.table.children.filter(child => child.id !== id)
            }
          };
        })
      );
    }
  };

  // 불러오는 중인 데이터 (같은 데이터를 두 번 받지 않도록)
  const loading = useRef(new Map<string, Promise<void>>());
  const loaded = useRef(new Set<string>());
  loaded.current = new Set(dataTables.map((dt) => dt.table.id));

  const loadDatasets = useCallback(async (metas: DatasetMeta[]) => {
    const jobs = metas.map((meta) => {
      if (loaded.current.has(meta.id)) return Promise.resolve();
      const pending = loading.current.get(meta.id);
      if (pending) return pending;
      const job = loadDataset(meta)
        .then((table) => {
          loaded.current.add(meta.id);
          setDataTables((prev) => (prev.some((dt) => dt.table.id === meta.id) ? prev : [...prev, table]));
        })
        .finally(() => loading.current.delete(meta.id));
      loading.current.set(meta.id, job);
      return job;
    });
    await Promise.all(jobs);
  }, []);

  const replaceTable = useCallback((oldId: string, next: TableData) => {
    setDataTables((prev) => [...prev.filter((dt) => dt.table.id !== oldId && dt.table.id !== next.table.id), next]);
  }, []);

  const context: RootOutletContext = { addNode, deleteNode, dataTables, loadDatasets, replaceTable };

  return (
    <ChartRegistryProvider>
      <Outlet context={context} />
    </ChartRegistryProvider>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Oops!";
  let details = "An unexpected error occurred.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : "Error";
    details =
      error.status === 404
        ? "The requested page could not be found."
        : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="pt-16 p-4 container mx-auto">
      <h1>{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className="w-full p-4 overflow-x-auto">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
