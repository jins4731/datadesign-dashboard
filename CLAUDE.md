# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 프로젝트

Self-Service BI 대시보드 빌더: Excel 업로드(정리 단계) → 시트를 Dataset으로 변환 → 템플릿 선택 + 컬럼 매핑 또는 직접 차트 추가 → Drag & Drop 대시보드 구성 → 사용자별 저장. UI 텍스트와 코드 주석은 한국어로 작성되어 있습니다.

## 명령어

```bash
npm run dev        # React Router 개발 서버 (Vite)
npm run build      # 프로덕션 빌드 (react-router build)
npm run start      # ./build/server/index.js 실행
npm run typecheck  # react-router typegen && tsc — 유일한 정적 검사 (lint/테스트 설정 없음)
npx drizzle-kit push      # app/server/db/schema.ts를 Postgres에 반영 (DATABASE_URL 사용)
npx drizzle-kit generate  # ./drizzle 에 마이그레이션 생성
```

필수 환경변수 (`.env`): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `DATABASE_URL` (Supabase Postgres, Transaction mode pooler).

## 기술 스택 (실제 사용 중인 것)

React 19 + React Router v7 framework mode (SSR 활성화, `vercelPreset`, Vercel `icn1` 리전에 배포. Dockerfile도 존재). Tailwind v4 + shadcn/ui (new-york 스타일, 컴포넌트는 `app/common/components/ui`, 경로 별칭 `~/*` → `app/*`). 차트: `echarts-for-react`. 레이아웃: `flexlayout-react`. Excel 파싱: `xlsx`.

**README의 백엔드 설명은 최신이 아닙니다:** README에는 TypeORM/better-sqlite3로 되어 있지만, 실제 영속화는 **Drizzle ORM + `postgres` (Supabase Postgres)** 입니다. `app/server/db/index.ts`의 `prepare: false`는 Supabase Transaction pooler 때문에 필수이므로 제거하지 마세요.

## 아키텍처

### 라우팅 & 인증
- 라우트는 `app/routes.ts`에 명시적으로 선언합니다 (파일 기반 라우팅 아님). 페이지는 `app/features/<feature>/pages/`에 위치합니다.
- 화면은 세 갈래입니다:
  - `/` 랜딩 페이지 (`features/marketing`, 로그인 없이 공개), `/terms`·`/privacy` 이용약관·개인정보처리방침 (`features/legal`, 운영자 정보는 `legal-info.ts` 한 곳에서 관리 — 비어 있으면 페이지에 "입력 필요"로 표시. 수집 항목·쿠키·위탁사·저장 위치 등 내용은 실제 동작을 적은 것이므로 결제·분석 도구·탈퇴 기능 등을 추가하면 함께 고쳐야 함)
  - `/auth/*` 로그인·회원가입 (단독 화면)
  - 앱 화면: `features/app-shell/app-layout.tsx` 레이아웃 라우트(로더에서 `requireUser`) 아래에 `/app`(홈) · `/fileupload` · `/templates` · `/visualization`
  - 로그인 후 이동·로그인 상태에서 `/auth/*` 접근 시 `/app`, 로그아웃 후 `/`
  - 화면 틀: 왼쪽 `app-shell/app-sidebar.tsx`(메뉴 — 하위 경로도 선택 표시, "올린 데이터" 시트 목록·행/열 수·삭제 확인, 맨 아래 계정 메뉴의 로그아웃 = `/auth/logout` POST, 접으면 아이콘 줄) + 상단 바(사이드바 토글·로고·페이지 도구 슬롯). 이메일·로그아웃은 상단 바가 아니라 계정 메뉴에 있습니다.
- `root.tsx`는 문서 틀(`Layout`)과 업로드 데이터 상태만 가지며, 화면 틀은 각 레이아웃이 그립니다. 랜딩 페이지 문구(FAQ 등)는 현재 제품 동작을 그대로 적은 것이므로 기능이 바뀌면 함께 고칩니다.
- 라우트 타입은 생성되는 `./+types/<route>`에서 가져옵니다 (라우트 변경 후 `typecheck`/dev 실행으로 재생성).
- 서버 전용 코드는 `app/server/*.server.ts`에 있습니다. 인증은 `@supabase/ssr`로 요청 쿠키를 파싱하며, `createSupabaseServerClient`가 반환하는 `responseHeaders`를 Set-Cookie 전달을 위해 응답에 포함해야 합니다.
- `requireUser(request)` (미인증 시 `/auth/login`으로 리다이렉트) / `getOptionalUser(request)`는 성능을 위해 의도적으로 `getSession()`(네트워크 요청 없이 쿠키를 로컬에서 읽음)을 사용합니다. 특별한 이유가 없다면 유지하세요.

### 클라이언트 데이터 상태는 `root.tsx`에 있음
업로드된 Dataset은 **DB에 저장되지 않습니다.** root `App` 컴포넌트의 `useState<TableData[]>`에 보관되며, `<Outlet context={{ addNode, deleteNode, dataTables }}>`를 통해 페이지로 전달됩니다 (`useOutletContext`로 사용). 저장된 대시보드를 불러오지 않는 한 새로고침하면 사라집니다 — 전체 페이지 이동(주소 직접 입력 등)도 마찬가지이므로 페이지 간 이동은 `Link`/`navigate`로 합니다.
- `TableData = { table: TableNode, data: Record<string, string | number | null>[] }`. `TableNode.id`는 시트 이름, `ColumnNode.id`는 `` `${sheetName}_${columnKey}` ``, `parentId = sheetName`, **`ColumnNode.label`이 데이터 행의 키**입니다. `deleteNode`는 id를 쪼개지 않고 노드를 찾아 `label`로 삭제합니다.
- `ColumnNode.type`은 `'string' | 'number' | 'date'`이며 업로드 정리 단계에서 정해집니다. 날짜 값은 `"YYYY-MM-DD"` 문자열로 저장됩니다.
- root는 페이지를 `ChartRegistryProvider`로 감쌉니다. 아이템 id를 키로 실제 ECharts 인스턴스를 보관하는 레지스트리이며, 탭셋 헤더의 PNG 다운로드 등에 사용됩니다.

### 엑셀 업로드 (`features/fileupload`)
- `file-input.tsx`는 시트를 첫 행 헤더로 가정하지 않고 원본 셀 배열(AOA)로 읽습니다 (`cellDates: true`, `header: 1`).
- `utils/normalizeSheet.ts`(순수 함수)가 "정리 단계"를 담당합니다: 헤더 행 자동 감지(위의 제목 행 건너뜀), 병합된 2줄 헤더 병합, 빈·중복 헤더 이름 정리, 합계·소계 행 감지, 여러 행 기반 타입 추론(`"30,000"`·`"15%"`·`"(1,200)"`→숫자, `N/A`·`-`→빈 값), 값 변환(`convertRows`). 숫자/날짜로 바꿀 수 없는 값은 `null`이 됩니다.
- `excel-data-table.tsx`에서 사용자가 헤더 행·2줄 헤더·합계 행 제외·컬럼 타입을 수정할 수 있고, 변환된 값이 미리보기로 보입니다.

### 차트 엔진 (`app/engine`) — 슬롯 · 역할 · 매핑
아이템 설정은 실제 컬럼명을 직접 들고 있지 않습니다. 네 층으로 분리되어 있고, **그릴 때마다** 실제 컬럼으로 해석합니다(late binding):

1. **아이템 슬롯** (`engine/items/specs.ts`의 `ITEM_SPECS`): 아이템 종류별 입력 칸. 예) bar/line/scatter = `x`(dimension) + `values`(measure, 복수) + `series`(구분, 선택), pie = `category` + `value`, funnel = `stage` + `value`, calendar = `date`(일 단위 고정) + `value`, heatmap = `x` + `y` + `value`, treemap = `group` + `sub`(선택) + `value`, map = `region` + `value`, waterfall = `category` + `value`, kpi = `value` + `date`(선택), table = `rows`(복수) + `values`(복수), progress = `actual`. dimension은 모든 타입, measure는 `number`, date는 `date` 컬럼만 허용(`acceptsType`). `SlotSpec.grain`이 있으면 날짜 단위가 고정되고 편집 UI에서 단위 선택이 숨겨집니다. 엑셀 컬럼이 아닌 직접 입력 값(목표값 등)은 `ItemSpec.params`로 선언하고 `ChartSettings.params`에 저장합니다.
2. **아이템 설정** `ChartSettings = { type, source, bind, options }` (`types/chart-config.types.ts`). `bind`는 슬롯 key → `SlotValue[]`이고, `SlotValue.ref`는 `{ role }`(템플릿 역할) 또는 `{ column }`(실제 컬럼명)입니다. `agg`/`color`/`digits`/`grain`도 여기에 둡니다 (`types/binding.types.ts`).
3. **매핑** `DataMapping = { sources: Record<sourceKey, { tableId, columns: Record<roleKey, columnName> }> }`. 템플릿 없이 추가한 아이템은 `sheet:<tableId>` 소스를 쓰고 `{ column }` 참조만 사용합니다.
4. **해석** `resolveItem(settings, mapping, dataTables)` (`engine/resolve.ts`) → `{ ok, data, config: ResolvedChartConfig }` 또는 `{ ok: false, reason, missingSlots }`. 필수 슬롯이 비면 차트 대신 "데이터 연결 필요" 안내가 표시됩니다.

이후 `runEngine(rawData, type, resolvedConfig)` → `groupBy` → `aggregate` → (날짜 차원이면 시간 순 정렬) → `buildEChartsOptions` (pie는 `charts/pieChart.ts`, funnel은 `funnelChart.ts`, calendar는 `calendarChart.ts`, heatmap은 `heatmapChart.ts`, treemap은 `treemapChart.ts`, map은 `mapChart.ts`, waterfall은 `waterfallChart.ts`, 그 외는 `charts/axisChart.ts`).
- **퍼널**: 단계를 값 큰 순으로 놓고 바이올렛 한 색을 진→옅게(단계는 범주가 아닌 흐름). 라벨에 첫 단계 대비 %, 툴팁에 직전 단계 대비 전환율.
- **달력 히트맵**: `runEngine`이 calendar일 때 `aggregateRows(..., { formatLabels: false })`로 날짜를 `YYYY-MM-DD` 그대로 둡니다. 기간은 마지막 날짜 기준 최근 1년, 색은 바이올렛 순차 팔레트(`visualMap`). ECharts `cellSize: 'auto'`는 칸을 길쭉하게 늘리므로 `ChartItem`이 ResizeObserver로 패널 크기를 재서 `fitCalendar`로 정사각형 칸을 맞춥니다(`replaceMerge`에 `calendar`·`visualMap` 포함).
- **히트맵**: 달력처럼 `formatLabels: false`로 받아 `axisCategories`가 두 축을 각각 정렬(날짜 차원은 구간 라벨 순 = 시간 순, 그 외는 숫자 인식 이름 순)한 뒤 한국어 라벨로 바꿉니다. ECharts heatmap 시리즈는 모두 `visualMap`이 있어야 하므로 값 없는 칸은 별도 시리즈가 아니라 grid 회색 배경으로 표시합니다. 칸이 48개 이하일 때만 칸 안에 값.
- **트리맵**: 하위 분류가 없으면 바이올렛 한 색(면적·라벨로 구분), 있으면 상위 분류마다 `DEFAULT_COLORS`(이름 순, 8개 초과 시 상위 7개 + 회색 "기타"). 상위 이름 띠(`upperLabel`)는 부모 칸의 테두리 영역에 그려지므로 부모 `borderColor`를 부모 색으로 두고 `levels[1]`에만 켭니다(`levels[0]`은 보이지 않는 루트).
- **지도 (시도)**: `engine/geo/korea-sido-2026.json`(2026-10-01 기준 16개 시도, 약 70KB, 출처·가공 방법은 `engine/geo/README.md`). `ChartItem`이 지도 차트를 처음 그릴 때 `ensureKoreaMap()`이 JSON과 `echarts`를 동적 import 해 `registerMap` 합니다(다른 화면 번들에 포함되지 않음, 등록 전에는 "지도를 불러오는 중"). `runEngine`이 집계 **전에** `utils/regionName.ts`의 `normalizeSido`로 지역 값을 정식 이름으로 바꿉니다("서울"·"서울시"·"서울특별시 강남구" → 서울특별시, 옛 이름 강원도·전라북도 포함, 2026년 통합으로 광주·전남 → 전남광주통합특별시). 못 맞춘 이름은 차트 위쪽에 안내합니다. **지도 데이터는 CC BY 4.0·공공누리 제1유형이라 출처표시가 의무**이며 차트 아래 `KOREA_MAP_ATTRIBUTION`으로 표시합니다 — 지도 파일을 바꾸면 문구·`SIDO_NAMES`·README를 함께 고칩니다.
- **워터폴**: 항목은 집계 결과 순서(= 엑셀에 처음 나온 순서, 날짜면 시간 순)대로 누적합니다. `toWaterfallSteps`가 막대마다 `[low, high]` 구간을 계산하고, ECharts custom 시리즈(`renderItem`)로 직접 그려 누적이 음수가 되어도 정확합니다(종류별 시리즈 3개 + 점선 연결 시리즈). 색은 증가 파랑·감소 주황·합계 바이올렛(초록·빨강은 상태 색으로 남김). `ChartSettings.display.showTotal`(기본 true)·`firstAsTotal`로 끝 합계 막대·첫 항목 시작값을 고릅니다.
- **서식(표시)**: 설정 패널 [서식] 탭의 "표시" 섹션은 `engine/items/displayOptions.ts`의 `DISPLAY_OPTIONS`(차트별 `boolean`/`choice`/`number` 선언, `when`은 이 차트에서 의미 없는 옵션 숨김, `disabledWhen`은 지금 데이터에서 못 쓰는 옵션을 숨기지 않고 흐리게 + 이유 안내 — 예: X축이 날짜면 정렬·상위 N개. 숨기면 기능이 없다고 오해하므로 데이터 조건은 `disabledWhen`을 쓰고, 빌더도 같은 조건에서 값을 무시)를 `displayOptionsEditor.tsx`가 그립니다. 값은 `ChartSettings.display`에 저장하고 빌더가 읽습니다: 막대 `stacked`·`horizontal`·`sort`·`topN`(`sortAndTop`, 나머지는 합계·건수면 회색 "기타"로 묶음), 라인 `stacked`·`smooth`·`points`·`area`, 파이 `donut`·`pieLabel`, 워터폴 `showTotal`·`firstAsTotal`.
- **필터**: `ChartSettings.filters: ItemFilter[]`(`engine/utils/filter.ts`) — 항목별 조건으로, 컬럼은 참조(`FieldRef`)로 들고 있어 슬롯처럼 늦게 해석합니다. 종류는 `values`(텍스트 값 고르기, `exclude`면 빼기, 아무것도 안 고르면 조건 없음, 빈 값 key는 `EMPTY_VALUE`), `range`(숫자 min/max), `dateRange`(YYYY-MM-DD from/to). `resolveItem`이 `applyItemFilters`로 행을 거른 `data`를 돌려주므로 차트·위젯·KPI 증감이 모두 같은 행을 씁니다(AND). 시트에 없는 컬럼을 가리키는 조건은 무시합니다(이름이 바뀐 엑셀에서 차트가 통째로 비지 않도록). 설정 패널 [필터] 탭(`settings/filterSection.tsx`)은 원본 행(`context.rows`)으로 값 목록·행 수를, 걸러진 결과(`context.resolved`)로 "전체 N행 중 M행 사용"을 보여 주고, 날짜는 데이터의 마지막 날짜 기준 빠른 선택(30일·3개월·1년)이 있습니다. 필터가 걸린 항목은 패널 머리글에 필터 아이콘(누르면 필터 탭)을 표시하며, 페이지는 "필터 걸린 항목 목록" 문자열만 구독해 그때만 머리글을 다시 그립니다. KPI는 필터가 있으면 "전체 기간" 대신 "필터 적용". 필터는 **집계 전 원본 행**에 적용됩니다(숫자 범위 = 행마다의 값, 합계로 거르는 `HAVING`이 아님 — 화면에도 안내). Y축 최소·최대(서식)는 보이는 범위만 바꾸는 별개 기능.
- **대시보드 필터**: `DashboardState.dashboardFilters: ItemFilter[]` — 대시보드 전체에 거는 조건. 컬럼을 **이름**(`{ column }`)으로 들고 있어 시트를 가리지 않으며, `resolveItem(settings, mapping, dataTables, dashboardFilters)`가 이 시트에 같은 이름·같은 종류(`FILTER_COLUMN_TYPE`)의 컬럼이 있을 때만 항목 필터와 AND로 적용합니다(없는 항목은 그대로). 결과의 `filtered`(실제로 거르는 조건이 있는지 — KPI "필터 적용")·`dashboardFilters`(그중 대시보드 조건 수 — 항목 [필터] 탭 안내). 화면은 상단 바 [필터] 버튼(걸린 조건 수 배지) → 설정 패널 자리의 `DashboardFilterPanel`(둘 중 하나만 열림, 바로 반영, "모두 지우기", 조건마다 "항목 N개 중 M개에 적용"). 편집기(`ValuesEditor`·`RangeEditor`·`DateRangeEditor`)는 `filterSection.tsx`의 것을 같이 씁니다. 저장 시 `chartsJson.dashboardFilters`, 변경은 "저장되지 않은 변경"으로 셉니다.
- **차트끼리 연동**: 차트의 데이터(막대·파이 조각·퍼널 단계·트리맵 상위 분류·지도 시도·워터폴 항목·달력 날짜)를 누르면 `engine/utils/crossFilter.ts`의 `crossFilterFor`가 분류 축(구분이 아닌 첫 차원)의 값을 대시보드 필터로 바꿉니다(`id: cross:<itemId>`, `origin`=만든 항목, `label`=표시 이름). 텍스트는 값, 날짜는 그 구간(`bucketRange` — 월이면 1일~말일, ISO 주), 지도는 그 시도로 정규화되는 원래 값들. 숫자 분류·히트맵은 연동하지 않고 예전처럼 설정을 엽니다. 항목마다 하나: 같은 값을 다시 누르면 해제, 다른 값이면 교체, 빈 곳 클릭(ECharts `getZr()` click, 대상 없음)이면 해제. 라인은 점이 작아 그림 영역 클릭을 가장 가까운 X 항목 선택으로 봅니다(`convertFromPixel`). `resolveItem(..., itemId)`가 `origin === itemId`인 조건을 자기 자신에는 적용하지 않고, 대신 `engine/charts/selection.ts`의 `highlightSelection`이 고른 값만 진하게(막대 색 함수·파이/퍼널/지도 opacity·트리맵 색, 라인은 세로 `markLine` — 점이 눈금 위라 같은 시작·끝 `markArea`는 폭 0). 연동 상태는 `ItemContainer`가 저장소에서 읽어 `ItemProps.crossFilter`(`selected`·`toggle`·`clear`)로 넘깁니다(미리보기에는 없음). 임시 상태라 저장에서 빼고(`savedFilters`) "저장되지 않은 변경"으로 세지 않으며(`sameSavedFilters`), 항목을 지우면 그 항목의 연동 필터도 지웁니다. 대시보드 필터 패널에서는 "'차트 이름'에서 선택 · 저장되지 않음"과 "값: 가전 [해제]" 한 줄로만 보여 주고 편집기는 열지 않습니다(값을 바꾸면 차트 강조와 어긋나므로 — 바꾸려면 차트를 누름). 강조(`crossFilter.selected`)는 그 조건이 실제로 거르고 있을 때(`isActiveFilter`)만. 축 클릭·⚙는 그대로 설정을 엽니다.
- **필터 적용 범위 표시**: 대시보드 필터(차트 클릭 포함, 그 항목 자신이 만든 연동 조건은 제외)가 걸려 있는데 이 항목에는 하나도 걸리지 않으면(`resolved.dashboardFilters === 0`) `ItemContainer`가 항목을 흐리게(opacity 40%, 마우스를 올리면 원래대로) 하고 왼쪽 위에 "필터 미적용" 표시를 붙입니다. 표시의 `title`에 이유(`dashboardFilterMiss` — "'지역' 컬럼이 없음"·종류가 다름, 시트 이름). 0행 경고(조건은 걸렸는데 행이 없음)와는 별개이며, 패널 머리글은 건드리지 않습니다.
- **0행 경고**: 원래 행이 있는데 필터(항목·대시보드·차트 클릭)로 모두 빠지면 `resolveItem`이 `emptyCauses`(`EmptyCause` — 그 조건 하나만으로 0행이 되는 조건, 없으면 겹친 조건 전부. `describeFilter`로 "지역 = 서울" 같은 설명, `missingValues`로 이 시트에 없는 값)를 돌려주고, `ItemContainer`가 항목 대신 `widgets/emptyByFilter.tsx`(원인 조건·"이 시트에는 '서울' 값이 없습니다 (표기가 다를 수 있음)"·조건별 [해제]·항목/대시보드 필터 보기 — `openOption`의 `componentType: 'dashboardFilter'`는 대시보드 필터 패널을 엶)를 그립니다. 대시보드 필터 패널도 조건마다, 항목이 쓰는 시트 중 이 조건 하나로 0행이 되는 시트를 경고합니다(차트 클릭 조건의 원래 차트 시트는 제외). 합계로 거르기(집계 후)로 비는 경우는 해당하지 않음.
- **합계로 거르기**: `ChartSettings.resultFilter`(`engine/utils/resultFilter.ts`의 `ResultFilter` — `valueIndex`·`min`·`max`)는 행 필터와 달리 **집계 후** 차트에 그려지는 값(X축 항목·분류별 집계값, 구분이 있으면 구분 값 합 = 누적 높이)으로 항목을 고릅니다. `runEngine`이 `aggregateRows` 다음에 `applyResultFilter`를 적용하며 대상은 `RESULT_FILTER_TYPES`(막대·라인·산점도·파이·퍼널·트리맵). 설정은 [필터] 탭의 "합계로 거르기" 섹션("N개 중 M개 표시"), 패널 머리글 필터 아이콘 수에도 포함(`countFilters`). 라인 차트는 [서식] → 표시에 "상위 N개만"(나머지는 빼고 순서 유지, X축이 날짜면 비활성).
- **서식(범례·값 라벨·숫자 형식·축 범위)**: `ChartSettings.style`의 `legend`(`auto`/`top`/`bottom`/`none` — auto는 축 차트·워터폴은 시리즈 2개 이상일 때 위, 파이는 아래), `valueLabels`(막대·라인: 막대·점 위 값, 누적 막대는 안쪽 흰 글자, 가로 막대는 오른쪽), `number`(`engine/utils/format.ts`의 `NumberFormat` — `style` auto/compact/full, `decimals`, `suffix`), `yAxis.min/max`. 숫자는 `numberFormatters(style.number)`가 주는 `detail`(툴팁·표·KPI 본 숫자)과 `short`(축 눈금·값 라벨·작은 카드) 두 포맷터로 **모든 차트 빌더와 위젯이 같은 규칙**을 따릅니다 — 새 차트·위젯에서도 `formatNumber`/`formatCompact`를 직접 쓰지 말고 이 포맷터를 쓰세요. 설정 패널 섹션은 `sections.tsx`의 `axis`(Y축 이름·최소·최대), `legend`, `valueLabels`, `number`.
- **서식(색)**: 설정 패널 [서식] 탭의 "색상" 섹션(`settings/sections.tsx`의 `ColorsSection`, 항목마다 색 칩 → 누르면 견본 펼침)에서 고릅니다. 차트마다 칠하는 대상이 달라 `engine/style/colors.ts`의 `getColorTarget`이 모드를 정합니다 — `value`(막대·라인·산점도, 구분 없음: `bind` 값의 `color`), `category`(파이·구분·트리맵 하위 분류 있음: `style.colors.byCategory` 이름→색), `single`(퍼널·트리맵 평평·KPI·목표 진행), `scheme`(히트맵·달력·지도: `SEQUENTIAL_SCHEMES` 5가지 또는 `'custom'` — `schemeColor` 한 색으로 `rampFrom`이 옅음→진함 5단계를 만듦, 히트맵 칸 글자색은 `colorAt`+`prefersWhiteText`로 실제 칸 밝기에 맞춤), `waterfall`(증가·감소·합계), `none`(표). 기본 색은 빌더와 같은 함수(`pivotBySeries`, `toTreeNodes` …)로 계산하므로 새 차트를 추가하면 `getColorTarget`과 빌더 양쪽에 색 적용을 넣습니다. 데이터 칸(SlotEditor)에는 색 입력이 없습니다. 구분 8개 초과의 "기타"는 중립 회색(`OTHER_COLOR`), 목표 진행 100% 이상은 상태색(초록) 고정.
- 툴팁 formatter로 HTML을 만들 때 엑셀 값은 `chartStyle.ts`의 `escapeHtml`을 거칩니다. 순차 팔레트는 `SEQUENTIAL_VIOLET`/`EMPTY_CELL`(달력·히트맵 공용).
- `createDefaultBind`는 필수 차원 칸이 여럿이면(히트맵 가로·세로) 텍스트 → 날짜 순으로 서로 다른 컬럼을 고릅니다.
- **구분(시리즈 나누기)**: 막대·라인·산점도의 `series` 슬롯(`SlotSpec.series`)에서 온 차원은 `DimensionField.isSeries`로 표시되어 X축과 함께 묶인 뒤, `axisChart.ts`의 `pivotBySeries`가 구분 값마다 시리즈로 펼칩니다(구분을 쓰면 값은 첫 번째 하나만). 색은 구분 값 이름 순(데이터 크기 순이 아님)으로 `DEFAULT_COLORS`를 배정하고, 8개를 넘으면 합계 상위 7개 + "기타"로 묶습니다(색을 반복하지 않음). 합계·건수는 빈 칸을 0으로 채우고, 평균·최대·최소는 비워 둡니다.
- **표시 방식** `ChartSettings.display = { stacked, horizontal }`: 누적(막대=누적 막대, 라인=누적 영역)과 가로 막대(막대만, 카테고리 축 `inverse`, 축 클릭 다이얼로그는 끔). 설정 패널 [서식] 탭에서 바꿉니다.
- 집계 결과 행의 키는 `label ?? field`입니다. 빌더도 같은 키로 읽어야 합니다. 같은 컬럼을 다른 집계로 두 번 쓰면 `resolveItem`이 라벨을 `컬럼 (agg)`로 구분합니다.
- `aggregate`는 빈 값(`null`, `''`)을 0이 아니라 "값 없음"으로 보고 sum/avg/min/max에서 제외합니다. `count`는 행 수입니다.
- **날짜 묶기**: dimension에 연결된 컬럼의 타입이 `date`일 때만 `SlotValue.grain`(기본 `month`)을 적용합니다. `utils/dateGrain.ts`의 `bucketDate`가 `2025-01-15`/`2025-W03`(ISO 주차)/`2025-01`/`2025-Q1`/`2025`로 바꾸며, 이 라벨은 문자열 정렬이 곧 시간 순서입니다. 날짜가 빈 행은 날짜 차트에서 제외됩니다. 차트·위젯은 모두 `utils/aggregateRows.ts`(묶기 → 집계 → 정렬용 라벨로 시간 순 정렬 → `formatBucket`으로 "2025년 1분기" 같은 표시용 라벨 변환)를 거칩니다. 한국어 라벨은 글자 순서가 시간 순서가 아니므로("2025년 10월" < "2025년 2월") **정렬 전에 바꾸면 안 됩니다.**
- 아이템 종류: `ChartType = EChartType('bar'|'line'|'scatter'|'pie'|'funnel'|'calendar'|'heatmap'|'treemap'|'map'|'waterfall') | WidgetType('kpi'|'table'|'progress')`. ECharts 차트는 `runEngine`(EChartType만 받음)으로, 위젯은 `engine/widgets.ts`의 순수 함수(`computeKpi`/`computeTable`/`computeProgress`, 같은 `groupBy`→`aggregate` 사용)로 계산하므로 같은 데이터면 차트와 위젯의 숫자가 일치합니다.
- 새 아이템 타입 추가 시: `ChartType` 확장 → `ITEM_SPECS`에 슬롯(필요하면 `params`) 선언 → `createDefaultOptions` 기본값 → ECharts면 `engine/charts` 빌더 + `buildEChartsOptions` 연결, 위젯이면 `engine/widgets.ts` 계산 함수 + `items/components/widgets/`에 컴포넌트(`WidgetFrame` 사용, `compact` 지원) → `items/components/itemRegistry.ts`의 `ITEM_COMPONENTS`에 등록 → `ItemGroup` 버튼과 `CHART_OPTION_SUPPORT`. 슬롯 편집 UI(`slotEditor.tsx`, 설정 패널의 params 섹션)와 템플릿 매핑·미리보기는 정의를 보고 자동으로 따라옵니다.
- 위젯은 ECharts 클릭 이벤트가 없으므로 패널 머리글의 ⚙ 버튼으로 설정 패널을 엽니다 (`WidgetFrame`은 본문·미연결 안내만 담당).

### 대시보드 (`features/datavisualization`)
- **상태 저장소** (`items/store/dashboardStore.ts`): `chartConfigs: Record<itemId, ChartSettings>`, `mapping: DataMapping`, `dataTables`는 React 상태가 아니라 옵저버 패턴 저장소(`subscribe`/`getState`/`setState`)에 있고, 컴포넌트는 `useDashboard(selector)`(`useSyncExternalStore`, Redux `useSelector`와 같은 개념)로 **필요한 부분만 구독**합니다. 각 패널은 `ItemContainer`(`React.memo`)가 자기 설정만 구독해 `resolveItem`까지 하므로, **항목 하나를 바꾸면 그 항목만 다시 렌더·계산**되고 대시보드 페이지는 렌더되지 않습니다(매핑·데이터 변경은 전부 재계산 — 정상). 규칙: 상태는 불변으로 바꾸고(`{ ...prev, [id]: next }` — 다른 항목은 같은 객체 유지), 셀렉터에서 새 객체·배열을 만들어 돌려주지 말 것(무한 렌더), 페이지는 저장·취소 등 이벤트 때 `store.getState()`로 읽고 구독은 항목 수(`itemCount`)만. `ItemContainer`에 넘기는 함수는 항상 같은 참조(ref + `useCallback`)여야 memo가 유지됩니다. 항목 컴포넌트(`ChartItem` 등)는 props만 받는 순수 컴포넌트로 남겨 템플릿 미리보기에서 그대로 재사용합니다.
- `useLayoutItems`는 flexlayout `Model`과 저장소를 만들고 `addItem`·`removeItem`·`updateItemConfigBatch`·`replaceItemConfig`를 제공합니다 (항목 추가·삭제는 Model 을 새로 만들므로 전체가 다시 그려짐). 아이템 id는 `item-<type>-<n>`이며 탭의 `component`가 차트 타입입니다.
- `visualization.tsx`가 `resolveItem` 결과를 `useMemo`로 계산해 `ITEM_COMPONENTS[type]`(차트는 공통 `ChartItem`, 위젯은 KPI/표/목표 진행 컴포넌트)에 넘깁니다.
- **항목 제목은 패널 머리글(flexlayout 탭 이름) 하나뿐입니다.** ECharts 제목은 `show: false`(PNG 저장 때만 잠깐 표시), 위젯도 대시보드에서는 제목을 그리지 않습니다(템플릿 미리보기 `compact`에서만 표시). 제목을 바꾸는 경로는 두 가지이며 서로 맞춥니다: 머리글 더블클릭(`Actions.RENAME_TAB` → `options.title.text` 갱신), 설정 패널의 제목 입력(입력할 때마다 → `Actions.renameTab`).
- 패널 머리글 버튼(`onRenderTabSet`): ⚙ 설정, ⬇ PNG(차트만), 최대화 — 좁은 패널에서도 제목이 보이도록 버튼을 늘리지 않습니다.
- **설정 패널** (`items/components/settings/`): 모달이 아니라 캔버스 오른쪽에 붙는 `<aside>`(360px, 768px 미만에서는 전체 덮개)라 차트를 가리지 않고, **편집 즉시** `updateItemConfigBatch`로 반영됩니다. 열 때 아이템 설정 스냅샷을 잡아 "취소"는 `replaceItemConfig`로 통째로 되돌리고(제목 포함, 같은 객체면 아무것도 바꾸지 않음), "완료"·✕·Esc는 그대로 닫습니다. 스냅샷에는 연 시점의 저장소 상태·변경 번호·레이아웃 변경 수도 담아, 연 뒤 그 항목 말고 바뀐 것(다른 항목·매핑·저장 대상 필터·패널 배치 — 제목 변경 제외)이 없으면 취소 후 변경 번호를 연 시점으로 돌려 "저장되지 않은 변경"이 남지 않게 합니다(그 사이 저장했다면 저장본과 달라졌으므로 남음). 패널을 여는 동안 왼쪽 사이드바를 아이콘 줄(`collapsible="icon"`)로 접고 닫으면 원래대로(사용자가 접어 둔 상태면 유지). 구조는 선언식: `settingsRegistry.ts`의 `SETTINGS_TABS`(데이터·서식)와 `sections.tsx`의 `SETTINGS_SECTIONS`(`{ key, tab, title, appliesTo, Component }`) — **새 설정은 섹션 컴포넌트(`SectionProps`: `draft`·`update(patch)`·`context`)를 만들고 목록에 한 줄 추가**, 섹션이 없는 탭은 자동으로 숨김(표 → 데이터만). 섹션은 접고 펴며 접힘 상태는 localStorage. 여는 곳 → 탭·섹션은 `targetFromOption`(Y축 클릭 → 서식/축, X축·시리즈 → 데이터/데이터 연결, ⚙ → 마지막 탭). 열린 채 다른 항목의 ⚙를 누르면 대상만 바뀌고, 항목이 지워지면 닫힙니다.
- 차트 공통 스타일은 `engine/charts/chartStyle.ts`(글꼴, 회색 잉크, 툴팁). 범례는 시리즈 2개 이상일 때만, Y축 이름은 축 위쪽에 가로로, X축 이름은 표시하지 않음, 값 축 숫자는 `formatCompact`(만·억). 숫자 형식은 `engine/utils/format.ts` 한 곳에서 차트·위젯이 공유합니다.
- 대시보드 캔버스의 최소 크기는 세로·가로로 쌓인 패널 수(`layoutJson.ts`의 `measureLayout`) × `PANEL_MIN_SIZE`(240px)입니다. 패널이 화면에 다 들어가면 스크롤이 없고, 많이 쌓였을 때만 스크롤합니다. 패널을 끌어 옮기면 `onModelChange`로 다시 계산합니다. 패널 간격·최소 크기는 `useLayoutItems`의 `withDashboardGlobals`, 패널 모양은 `visualization.css`의 `.dashboard-canvas` 규칙입니다.
- 대시보드 도구(데이터 선택·항목 추가·저장)는 별도 줄 없이 앱 상단 바 안에 있습니다. `app-layout.tsx`의 헤더 슬롯(`HEADER_SLOT_ID`)에 `useHeaderSlot()` + `createPortal`로 렌더하며, 다른 페이지도 같은 방식으로 상단 바에 도구를 넣을 수 있습니다.
- 테마는 라이트가 기본입니다 (`<html>`에 `dark` 클래스 없음, flexlayout `light.css`, ECharts 기본 테마). `app.css`의 `.dark` 변수는 나중의 테마 토글을 위해 남겨 두었습니다. 차트 글자색은 `DEFAULT_TEXT_STYLE`/`DEFAULT_NAME_TEXT_STYLE`, 범주형 색은 `DEFAULT_COLORS`(브랜드 바이올렛 1번, 색각 이상 구분까지 검증한 순서 — 순서를 바꾸면 다시 검증)입니다. 다크 시절 저장된 기본 글자색 `#eeeeee`는 `loadSavedDashboard`가 불러올 때 현재 기본값으로 바꿉니다.
- **ECharts 이벤트(`onEvents`)는 항상 같은 객체로 넘기세요.** `echarts-for-react` 3.0.5는 `onEvents`가 바뀌면 새 함수를 감싼 함수로 등록하고 옛 함수는 원래 함수로 해제하려 해서 지워지지 않습니다 — 렌더마다 새 객체를 넘기면 클릭 처리가 쌓여 한 번 클릭에 여러 번 실행됩니다(차트 연동에서 다른 조각을 누르면 교체 직후 해제되던 버그). `ChartItem`처럼 `useMemo(() => ({ click: (p) => ref.current(p) }), [])` + ref로 최신 처리 함수를 읽습니다. ECharts 인스턴스에 직접 거는 이벤트(`getZr().on`)도 `onChartReady`에서 한 번만 걸고 ref로 최신 함수를 부릅니다.
- ECharts는 SSR에서 렌더하지 않습니다 (`echarts-for-react` default import가 서버에서는 모듈 객체로 들어와 오류). 새 화면에서 차트를 쓸 때는 마운트 후에만 렌더하세요 (`template-preview.tsx` 참고).
- 저장: 페이지 `action`이 `dashboards` 테이블에 `layoutJson = model.toJson()`, `chartsJson = { version: 2, chartConfigs, mapping, dataTables, templateId }`를 저장합니다 — 원본 데이터셋이 `chartsJson`에 포함됩니다. `/visualization?dashboardId=…`는 `items/utils/savedDashboard.ts`의 `loadSavedDashboard`로 복원하며, 버전이 없는 v1 저장본(아이템마다 `dataMapping` 컬럼 목록)은 `{ column }` 참조로 자동 변환합니다. 페이지 `action`은 `intent`로 나뉩니다: `create`(처음 저장·복사본, `saveDashboard`), `update`(덮어쓰기, `updateDashboard`), `rename`(이름만, `renameDashboard`). update·rename은 `userId` 조건으로 본인 것만 수정하고 `updatedAt`을 갱신합니다(홈 목록이 수정 시각 순). 화면: 저장된 대시보드면 "저장"(Ctrl/⌘+S)이 바로 덮어쓰고 ▾ 메뉴에 이름 바꾸기·복사본으로 저장, 처음이면 이름 입력 후 만들고 주소를 `?dashboardId=`로 `replace`(state `keepMounted`). "저장되지 않은 변경"은 `chartConfigs`·`mapping` 참조 변경과 flexlayout `onModelChange`(탭 선택·최대화 제외)로 셉니다. 나갈 때 경고: `hasUnsaved`(저장 후 변경 있음, 또는 저장한 적 없는데 항목 있음)면 앱 안 이동은 React Router `useBlocker`로 막고 확인 창(계속 편집 / 저장하지 않고 나가기 / 저장된 대시보드면 저장하고 나가기), 탭 닫기·새로고침은 `beforeunload`(브라우저 기본 문구). 처음 저장 후 주소 변경(state `keepMounted`)과 삭제 후 이동(`allowLeave`)은 막지 않습니다. 주소가 같은 이동(템플릿 대시보드에서 사이드바 "대시보드" → `/visualization`)도 화면이 새로 만들어지므로 막습니다. 브라우저 자동화로 확인할 때 변경이 남은 채 새로고침·탭 닫기를 하면 브라우저 경고 창이 떠 자동화가 멈추므로 주의. 삭제는 홈 라우트(`/app`)의 `action`(`intent: delete`, `deleteDashboard`, 본인 것만)이 담당하며, 홈 목록 카드와 대시보드 화면 ▾ 메뉴가 같은 action을 쓰고 확인 창은 `common/components/delete-dashboard-dialog.tsx`입니다(대시보드 화면에서 삭제하면 `/app`으로 이동). 개인정보처리방침·FAQ에 "직접 삭제 가능"이 적혀 있으므로 동작을 바꾸면 함께 고칩니다. 페이지 기본 export `VisualizationPage`는 대시보드 id·템플릿·새 대시보드가 바뀌면 `key`를 바꿔 화면을 새로 만듭니다 — 같은 라우트라 그대로 두면 이전 대시보드의 저장 대상이 남아 덮어쓸 수 있음.

### 템플릿 (`features/templates`)
- `data/templates.ts`에 코드로 정의합니다: `sources`(필요한 시트와 역할 `TemplateRole` 목록, 역할마다 자동 매핑 `hints`와 샘플 생성 규칙 `sample`), `items`(슬롯에 역할을 연결한 `bind`), `layout`(`LayoutSpec`: 루트는 가로, 중첩될 때마다 세로↔가로 교대).
- `/templates` 갤러리 → `/templates/:templateId` 매핑 화면(`autoMap`으로 시트·컬럼 자동 추천, 텍스트 역할은 날짜 컬럼도 허용) → `navigate('/visualization', { state: { template: { templateId, mapping } } })` → `instantiateTemplate`이 역할 참조를 그대로 복사해 초기 상태를 만듭니다.
- `utils/sampleData.ts`의 `buildSampleDataset`은 시드 고정 샘플 30행과 그에 정확히 맞는 매핑을 만듭니다 (시트명 = `source.label`, 컬럼명 = `role.label`). 갤러리 미리보기(`template-preview.tsx`, 대시보드와 같은 `resolveItem`→`runEngine` 경로)와 샘플 엑셀(`utils/sampleExcel.ts`, "사용 방법" 시트 + 데이터 시트)이 모두 이를 사용하므로, **역할 라벨을 바꾸면 샘플 엑셀의 컬럼명도 바뀝니다.**

### 검증
테스트 러너가 없습니다. 엔진·정리 단계·템플릿 로직은 순수 함수라서, `npx esbuild <script>.ts --bundle --platform=node --format=esm --alias:~=./app --packages=external`로 번들해 `node`로 실행하는 방식으로 확인할 수 있습니다 (번들 결과는 프로젝트 루트에 두고 실행 후 삭제 — 외부 패키지 해석 때문). 로그인이 필요한 화면은 `npm run dev`로 직접 확인합니다.
