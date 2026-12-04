import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from './db/index';
import { dashboards, datasets } from './db/schema';
import { DATASET_MAX_BYTES, type DatasetColumn, type DatasetMeta } from '~/features/datasets/types';

/** 데이터 저장 (본인 계정). 압축 크기 제한은 여기서도 확인 */
export async function createDataset({
  userId, name, fileName, columns, rowCount, rowsGz,
}: {
  userId: string;
  name: string;
  fileName: string | null;
  columns: DatasetColumn[];
  rowCount: number;
  rowsGz: Buffer;
}) {
  if (rowsGz.byteLength > DATASET_MAX_BYTES) throw new Error('too-large');
  const [row] = await db
    .insert(datasets)
    .values({ id: crypto.randomUUID(), userId, name, fileName, columns, rowCount, sizeBytes: rowsGz.byteLength, rowsGz })
    .returning({ id: datasets.id, createdAt: datasets.createdAt });
  return row;
}

/**
 * 내 데이터 목록 (행 데이터 제외) + 그 데이터를 쓰는 저장된 대시보드 이름.
 * 대시보드 chartsJson(v3)의 datasetIds 배열로 사용 여부를 판단
 */
export async function listDatasets(userId: string): Promise<DatasetMeta[]> {
  const [rows, boards] = await Promise.all([
    db
      .select({
        id: datasets.id,
        name: datasets.name,
        fileName: datasets.fileName,
        columns: datasets.columns,
        rowCount: datasets.rowCount,
        sizeBytes: datasets.sizeBytes,
        createdAt: datasets.createdAt,
      })
      .from(datasets)
      .where(eq(datasets.userId, userId))
      .orderBy(desc(datasets.createdAt)),
    db
      .select({ name: dashboards.name, ids: sql<string[] | null>`${dashboards.chartsJson}->'datasetIds'` })
      .from(dashboards)
      .where(eq(dashboards.userId, userId)),
  ]);

  return rows.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
    usedBy: boards.filter((b) => Array.isArray(b.ids) && b.ids.includes(r.id)).map((b) => b.name),
  }));
}

/** 압축된 행 데이터 (본인 것만). 없으면 null */
export async function getDatasetRows(id: string, userId: string) {
  const [row] = await db
    .select({ rowsGz: datasets.rowsGz })
    .from(datasets)
    .where(and(eq(datasets.id, id), eq(datasets.userId, userId)));
  return row?.rowsGz ?? null;
}

/** 데이터 삭제 (복구 불가, 본인 것만). 지운 것이 없으면 false */
export async function deleteDataset({ id, userId }: { id: string; userId: string }) {
  const rows = await db
    .delete(datasets)
    .where(and(eq(datasets.id, id), eq(datasets.userId, userId)))
    .returning({ id: datasets.id });
  return rows.length > 0;
}
