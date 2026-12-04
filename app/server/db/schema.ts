import { customType, index, integer, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

/** Postgres bytea ↔ Node Buffer (gzip 으로 압축한 행 데이터 보관용) */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => 'bytea',
});

/**
 * RLS 를 켜고 정책은 두지 않음: Supabase 공개 데이터 API(anon 키)로는 읽을 수 없고,
 * 앱은 서버에서 DATABASE_URL(postgres 역할)로 직접 접근하므로 영향 없음. 본인 것만 다루는 건 서버 코드의 userId 조건.
 */
export const dashboards = pgTable('dashboards', {
  id:         text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId:     text('user_id').notNull(),
  name:       text('name').notNull().default('새 대시보드'),
  layoutJson: jsonb('layout_json').notNull().default({}),  // flexlayout model JSON
  chartsJson: jsonb('charts_json').notNull().default({}),  // ChartSettings map + 매핑 + 데이터 참조(v3: datasetIds)
  createdAt:  timestamp('created_at').defaultNow().notNull(),
  updatedAt:  timestamp('updated_at').defaultNow().notNull(),
}).enableRLS();

/**
 * 업로드한 데이터(시트 하나). 행은 gzip 으로 압축한 JSON 을 bytea 로 보관 —
 * Vercel 요청·응답 크기 제한(약 4.5MB) 안에서 큰 엑셀도 오가도록 브라우저에서 압축·해제.
 */
export const datasets = pgTable('datasets', {
  id:        text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId:    text('user_id').notNull(),
  name:      text('name').notNull(),                         // 시트 이름 (화면 표시용, 중복 가능)
  fileName:  text('file_name'),                              // 원본 엑셀 파일 이름
  columns:   jsonb('columns').notNull().$type<{ label: string; type: string }[]>(),
  rowCount:  integer('row_count').notNull(),
  sizeBytes: integer('size_bytes').notNull(),                // 압축된 크기
  rowsGz:    bytea('rows_gz').notNull(),                     // gzip(JSON.stringify(rows))
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => [index('datasets_user_id_idx').on(t.userId)]).enableRLS();
