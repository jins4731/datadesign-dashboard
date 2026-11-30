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
import { useState } from "react";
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
}

/**
 * 업로드 데이터(dataTables)는 DB 가 아닌 여기 메모리에 보관합니다.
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

  const context: RootOutletContext = { addNode, deleteNode, dataTables };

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
