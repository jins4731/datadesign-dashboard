import type { DashboardTemplate, TemplateField } from "../types";

// ─── 공통 역할 정의 ──────────────────────────────────────────────
const categoryField: TemplateField = {
  key: 'category',
  label: '카테고리',
  type: 'string',
  required: true,
  description: '상품·품목·분류 등 묶어서 볼 기준',
  hints: ['카테고리', '분류', '품목', '상품', '제품', 'category', 'product', 'item'],
};

const regionField: TemplateField = {
  key: 'region',
  label: '지역 / 채널',
  type: 'string',
  required: false,
  description: '지역, 지점, 판매 채널',
  hints: ['지역', '채널', '지점', '매장', '시도', 'region', 'channel', 'store', 'branch'],
};

const periodField: TemplateField = {
  key: 'period',
  label: '기간',
  type: 'string',
  required: false,
  description: '월·분기 등 텍스트 형식 기간 (예: 2025-01)',
  hints: ['월', '기간', '일자', '날짜', '연도', '분기', 'month', 'date', 'period', 'year', 'quarter'],
};

const amountField: TemplateField = {
  key: 'amount',
  label: '매출액',
  type: 'number',
  required: true,
  hints: ['매출', '금액', '판매액', '매출액', 'sales', 'amount', 'revenue', 'price'],
};

const quantityField: TemplateField = {
  key: 'quantity',
  label: '수량',
  type: 'number',
  required: false,
  hints: ['수량', '판매량', '개수', 'qty', 'quantity', 'count'],
};

// ─── 템플릿 목록 ────────────────────────────────────────────────
export const TEMPLATES: DashboardTemplate[] = [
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
        fields: [categoryField, amountField, regionField, periodField],
      },
    ],
    items: [
      { id: 'item-line-1', type: 'line', title: '기간별 매출 추이', source: 'sales',
        dimensions: ['period'], measures: [{ field: 'amount', agg: 'sum' }] },
      { id: 'item-bar-1', type: 'bar', title: '카테고리별 매출', source: 'sales',
        dimensions: ['category'], measures: [{ field: 'amount', agg: 'sum' }] },
      { id: 'item-pie-1', type: 'pie', title: '카테고리 매출 비중', source: 'sales',
        dimensions: ['category'], measures: [{ field: 'amount', agg: 'sum' }] },
      { id: 'item-bar-2', type: 'bar', title: '지역별 매출', source: 'sales',
        dimensions: ['region'], measures: [{ field: 'amount', agg: 'sum' }] },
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
    description: '카테고리별 매출·수량, 평균·최대 매출과 판매 건수를 비교',
    category: '매출',
    sources: [
      {
        key: 'sales',
        label: '판매 데이터',
        hints: ['매출', '판매', 'sales', 'order', '주문'],
        fields: [categoryField, amountField, { ...quantityField, required: true }],
      },
    ],
    items: [
      { id: 'item-bar-1', type: 'bar', title: '카테고리별 매출 · 수량', source: 'sales',
        dimensions: ['category'],
        measures: [{ field: 'amount', agg: 'sum' }, { field: 'quantity', agg: 'sum' }] },
      { id: 'item-line-1', type: 'line', title: '카테고리별 평균 매출', source: 'sales',
        dimensions: ['category'], measures: [{ field: 'amount', agg: 'avg' }] },
      { id: 'item-scatter-1', type: 'scatter', title: '카테고리별 최대 매출', source: 'sales',
        dimensions: ['category'], measures: [{ field: 'amount', agg: 'max' }] },
      { id: 'item-pie-1', type: 'pie', title: '카테고리별 판매 건수', source: 'sales',
        dimensions: ['category'], measures: [{ field: 'amount', agg: 'count' }] },
    ],
    layout: [
      { children: ['item-bar-1', 'item-scatter-1'] },
      { children: ['item-line-1', 'item-pie-1'] },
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
        fields: [categoryField, amountField],
      },
      {
        key: 'customers',
        label: '고객 데이터',
        hints: ['고객', '회원', 'customer', 'member', 'user'],
        fields: [
          {
            key: 'segment',
            label: '고객 구분',
            type: 'string',
            required: true,
            description: '등급, 유형, 연령대 등',
            hints: ['등급', '세그먼트', '유형', '구분', '연령', '성별', 'grade', 'segment', 'type', 'tier'],
          },
          {
            key: 'spend',
            label: '구매액',
            type: 'number',
            required: true,
            hints: ['구매', '결제', '매출', '금액', '포인트', 'spend', 'amount', 'purchase'],
          },
          regionField,
        ],
      },
    ],
    items: [
      { id: 'item-bar-1', type: 'bar', title: '카테고리별 매출', source: 'sales',
        dimensions: ['category'], measures: [{ field: 'amount', agg: 'sum' }] },
      { id: 'item-pie-1', type: 'pie', title: '고객 구분별 고객 수', source: 'customers',
        dimensions: ['segment'], measures: [{ field: 'spend', agg: 'count' }] },
      { id: 'item-bar-2', type: 'bar', title: '고객 구분별 평균 구매액', source: 'customers',
        dimensions: ['segment'], measures: [{ field: 'spend', agg: 'avg' }] },
      { id: 'item-line-1', type: 'line', title: '지역별 고객 구매액', source: 'customers',
        dimensions: ['region'], measures: [{ field: 'spend', agg: 'sum' }] },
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
