import { db } from './db/index';
import { dashboards } from './db/schema';
import { eq, and, desc } from 'drizzle-orm';

export async function saveDashboard({
  userId, name, layoutJson, chartsJson,
}: {
  userId: string;
  name: string;
  layoutJson: object;
  chartsJson: object;
}) {
  const [row] = await db
    .insert(dashboards)
    .values({ id: crypto.randomUUID(), userId, name, layoutJson, chartsJson })
    .returning({ id: dashboards.id, updatedAt: dashboards.updatedAt });
  return row;
}

/**
 * 저장된 대시보드 덮어쓰기. 본인 대시보드만 수정되며(userId 조건), 없거나 다른 사람 것이면 null.
 * updatedAt 을 갱신하므로 홈의 목록(수정 시각 순)에서 맨 위로 올라갑니다.
 */
export async function updateDashboard({
  id, userId, name, layoutJson, chartsJson,
}: {
  id: string;
  userId: string;
  name: string;
  layoutJson: object;
  chartsJson: object;
}) {
  const [row] = await db
    .update(dashboards)
    .set({ name, layoutJson, chartsJson, updatedAt: new Date() })
    .where(and(eq(dashboards.id, id), eq(dashboards.userId, userId)))
    .returning({ id: dashboards.id, updatedAt: dashboards.updatedAt });
  return row ?? null;
}

/** 이름만 바꾸기 (내용은 그대로). 없거나 다른 사람 것이면 null */
export async function renameDashboard({ id, userId, name }: { id: string; userId: string; name: string }) {
  const [row] = await db
    .update(dashboards)
    .set({ name, updatedAt: new Date() })
    .where(and(eq(dashboards.id, id), eq(dashboards.userId, userId)))
    .returning({ id: dashboards.id, updatedAt: dashboards.updatedAt });
  return row ?? null;
}

export async function listDashboards(userId: string) {
  return db
    .select({ id: dashboards.id, name: dashboards.name, updatedAt: dashboards.updatedAt })
    .from(dashboards)
    .where(eq(dashboards.userId, userId))
    .orderBy(desc(dashboards.updatedAt));
}

export async function getDashboard(id: string, userId: string) {
  const [row] = await db
    .select()
    .from(dashboards)
    .where(and(eq(dashboards.id, id), eq(dashboards.userId, userId)));
  return row ?? null;
}

/** 대시보드 삭제 (복구 불가). 본인 것만 지워지며, 지운 것이 없으면 false */
export async function deleteDashboard({ id, userId }: { id: string; userId: string }) {
  const rows = await db
    .delete(dashboards)
    .where(and(eq(dashboards.id, id), eq(dashboards.userId, userId)))
    .returning({ id: dashboards.id });
  return rows.length > 0;
}
