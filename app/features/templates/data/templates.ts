import type { AggregationType } from "~/engine/types/aggregation.types";
import { roleRef, type SlotValue } from "~/engine/types/binding.types";
import type { DashboardTemplate, TemplateRole } from "../types";

/** 슬롯 값: 역할 참조 (+ 집계 방식) */
const r = (role: string, agg?: AggregationType): SlotValue => (agg ? { ref: roleRef(role), agg } : { ref: roleRef(role) });

// ─── 공통 역할 정의 ──────────────────────────────────────────────
const categoryRole: TemplateRole = {
  key: 'category',
  label: '카테고리',
  type: 'string',
  required: true,
  description: '상품·품목·분류 등 묶어서 볼 기준',
  hints: ['카테고리', '분류', '품목', '상품', '제품', 'category', 'product', 'item'],
  sample: { values: ['의류', '식품', '가전', '도서', '뷰티'] },
};

const regionRole: TemplateRole = {
  key: 'region',
  label: '지역',
  type: 'string',
  required: false,
  description: '지역, 지점, 판매 채널 등',
  hints: ['지역', '채널', '지점', '매장', '시도', 'region', 'channel', 'store', 'branch'],
  sample: { values: ['서울', '경기', '부산', '대구', '광주'] },
};

const periodRole: TemplateRole = {
  key: 'period',
  label: '날짜',
  type: 'string',
  required: false,
  description: '주문일·거래일 등 날짜 (월 단위로 묶어 표시). 텍스트 기간(예: 2025-01)도 가능',
  hints: ['월', '기간', '일자', '날짜', '연도', '분기', '주문일', '거래일', '판매일', '결제일', '일시',
    'month', 'date', 'period', 'year', 'quarter'],
  sample: { dateRange: ['2025-01-01', '2025-06-30'] },
};

const amountRole: TemplateRole = {
  key: 'amount',
  label: '매출액',
  type: 'number',
  required: true,
  hints: ['매출', '금액', '판매액', '매출액', 'sales', 'amount', 'revenue', 'price'],
  sample: { range: [20000, 300000], integer: true },
};

const quantityRole: TemplateRole = {
  key: 'quantity',
  label: '수량',
  type: 'number',
  required: false,
  hints: ['수량', '판매량', '개수', 'qty', 'quantity', 'count'],
  sample: { range: [1, 20], integer: true },
};

// ─── 템플릿 목록 ────────────────────────────────────────────────
export const TEMPLATES: DashboardTemplate[] = [
  {
    id: 'business-overview',
    name: '비즈니스 개요',
    description: '핵심 지표(KPI)와 목표 달성률, 월별 추이, 카테고리 요약 표를 한 화면에 보는 경영 대시보드',
    category: '경영',
    sources: [
      {
        key: 'sales',
        label: '주문 데이터',
        description: '주문 또는 거래 1건이 한 행인 시트',
        hints: ['주문', '매출', '판매', '거래', 'sales', 'order'],
        roles: [categoryRole, amountRole, quantityRole, { ...periodRole, description: '주문일·거래일. 연결하면 KPI 에 전월 대비 증감과 추이가 표시됩니다' }],
      },
    ],
    items: [
      { id: 'item-kpi-1', type: 'kpi', title: '총 매출', source: 'sales',
        bind: { value: [r('amount', 'sum')], date: [{ ...r('period'), grain: 'month' }] } },
      { id: 'item-kpi-2', type: 'kpi', title: '주문 건수', source: 'sales',
        bind: { value: [r('amount', 'count')], date: [{ ...r('period'), grain: 'month' }] } },
      { id: 'item-kpi-3', type: 'kpi', title: '평균 주문 금액', source: 'sales',
        bind: { value: [r('amount', 'avg')], date: [{ ...r('period'), grain: 'month' }] } },
      { id: 'item-progress-1', type: 'progress', title: '매출 목표 달성률', source: 'sales',
        bind: { actual: [r('amount', 'sum')] }, params: { target: 5_000_000 } },
      { id: 'item-line-1', type: 'line', title: '월별 매출 추이', source: 'sales',
        bind: { x: [{ ...r('period'), grain: 'month' }], values: [r('amount', 'sum')] } },
      { id: 'item-table-1', type: 'table', title: '카테고리별 매출 요약', source: 'sales',
        bind: { rows: [r('category')], values: [r('amount', 'sum'), r('quantity', 'sum')] } },
      { id: 'item-pie-1', type: 'pie', title: '카테고리 매출 비중', source: 'sales',
        bind: { category: [r('category')], value: [r('amount', 'sum')] } },
    ],
    layout: [
      { children: [
        { weight: 30, children: ['item-kpi-1', 'item-kpi-2', 'item-kpi-3', 'item-progress-1'] },
        { weight: 33, children: ['item-line-1'] },
        { weight: 37, children: ['item-table-1', 'item-pie-1'] },
      ] },
    ],
  },
  {
    id: 'sales-summary',
    name: '매출 요약',
    description: '카테고리·지역·기간별 매출을 한눈에 보는 기본 매출 대시보드',
    category: '매출',
    sources: [
      {
        key: 'sales',
        label: '매출 데이터',
        description: '거래 또는 품목 단위 매출 시트',
        hints: ['매출', '판매', 'sales', 'order', '주문'],
        roles: [categoryRole, amountRole, regionRole, periodRole],
      },
    ],
    items: [
      { id: 'item-line-1', type: 'line', title: '기간별 매출 추이', source: 'sales',
        bind: { x: [{ ...r('period'), grain: 'month' }], values: [r('amount', 'sum')] } },
      { id: 'item-bar-1', type: 'bar', title: '카테고리별 매출', source: 'sales',
        bind: { x: [r('category')], values: [r('amount', 'sum')] } },
      { id: 'item-pie-1', type: 'pie', title: '카테고리 매출 비중', source: 'sales',
        bind: { category: [r('category')], value: [r('amount', 'sum')] } },
      { id: 'item-bar-2', type: 'bar', title: '지역별 매출', source: 'sales',
        bind: { x: [r('region')], values: [r('amount', 'sum')] } },
    ],
    layout: [
      { children: [
        { weight: 45, children: ['item-line-1'] },
        { weight: 55, children: ['item-bar-1', 'item-pie-1', 'item-bar-2'] },
      ] },
    ],
  },
  {
    id: 'sales-performance',
    name: '판매 성과 분석',
    description: '카테고리별 매출과 판매 수량, 평균·최대 매출, 판매 건수를 비교',
    category: '매출',
    sources: [
      {
        key: 'sales',
        label: '판매 데이터',
        hints: ['매출', '판매', 'sales', 'order', '주문'],
        roles: [categoryRole, amountRole, { ...quantityRole, required: true }],
      },
    ],
    items: [
      // 매출(수십만)과 수량(수십)은 크기 차이가 커서 한 축에 그리면 수량이 보이지 않으므로 차트를 나눔
      { id: 'item-bar-1', type: 'bar', title: '카테고리별 매출', source: 'sales',
        bind: { x: [r('category')], values: [r('amount', 'sum')] } },
      { id: 'item-bar-2', type: 'bar', title: '카테고리별 판매 수량', source: 'sales',
        bind: { x: [r('category')], values: [r('quantity', 'sum')] } },
      { id: 'item-line-1', type: 'line', title: '카테고리별 평균 매출', source: 'sales',
        bind: { x: [r('category')], values: [r('amount', 'avg')] } },
      { id: 'item-scatter-1', type: 'scatter', title: '카테고리별 최대 매출', source: 'sales',
        bind: { x: [r('category')], values: [r('amount', 'max')] } },
      { id: 'item-pie-1', type: 'pie', title: '카테고리별 판매 건수', source: 'sales',
        bind: { category: [r('category')], value: [r('amount', 'count')] } },
    ],
    layout: [
      { children: [
        { children: ['item-bar-1', 'item-bar-2'] },
        { children: ['item-line-1', 'item-scatter-1', 'item-pie-1'] },
      ] },
    ],
  },
  {
    id: 'sales-customers',
    name: '영업 실적 & 고객 현황',
    description: '매출 시트와 고객 시트, 두 데이터셋을 함께 보는 통합 대시보드',
    category: '영업',
    sources: [
      {
        key: 'sales',
        label: '매출 데이터',
        hints: ['매출', '판매', 'sales', 'order', '주문'],
        roles: [categoryRole, amountRole],
      },
      {
        key: 'customers',
        label: '고객 데이터',
        hints: ['고객', '회원', 'customer', 'member', 'user'],
        roles: [
          {
            key: 'segment',
            label: '고객 구분',
            type: 'string',
            required: true,
            description: '등급, 유형, 연령대 등',
            hints: ['등급', '세그먼트', '유형', '구분', '연령', '성별', 'grade', 'segment', 'type', 'tier'],
            sample: { values: ['VIP', '골드', '실버', '일반'] },
          },
          {
            key: 'spend',
            label: '구매액',
            type: 'number',
            required: true,
            hints: ['구매', '결제', '매출', '금액', '포인트', 'spend', 'amount', 'purchase'],
            sample: { range: [10000, 500000], integer: true },
          },
          regionRole,
        ],
      },
    ],
    items: [
      { id: 'item-bar-1', type: 'bar', title: '카테고리별 매출', source: 'sales',
        bind: { x: [r('category')], values: [r('amount', 'sum')] } },
      { id: 'item-pie-1', type: 'pie', title: '고객 구분별 고객 수', source: 'customers',
        bind: { category: [r('segment')], value: [r('spend', 'count')] } },
      { id: 'item-bar-2', type: 'bar', title: '고객 구분별 평균 구매액', source: 'customers',
        bind: { x: [r('segment')], values: [r('spend', 'avg')] } },
      { id: 'item-line-1', type: 'line', title: '지역별 고객 구매액', source: 'customers',
        bind: { x: [r('region')], values: [r('spend', 'sum')] } },
    ],
    layout: [
      { children: ['item-bar-1', 'item-line-1'] },
      { children: ['item-pie-1', 'item-bar-2'] },
    ],
  },
];

export function getTemplate(id: string | undefined): DashboardTemplate | undefined {
  return TEMPLATES.find((t) => t.id === id);
}
