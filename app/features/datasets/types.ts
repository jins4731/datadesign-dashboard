/** 저장된 데이터의 컬럼 (ColumnNode 의 label·type 과 같음) */
export interface DatasetColumn {
  label: string;
  type: string;
}

/** 내 데이터 목록 한 줄 (행 데이터 제외). 앱 레이아웃 로더가 내려줌 */
export interface DatasetMeta {
  id: string;
  name: string;
  fileName: string | null;
  columns: DatasetColumn[];
  rowCount: number;
  /** 압축된 크기 */
  sizeBytes: number;
  createdAt: string;
  /** 마지막으로 새 엑셀로 바꾼 시각 (처음 저장이면 createdAt 과 같음) */
  updatedAt: string;
  /** 이 데이터를 쓰는 저장된 대시보드 */
  usedBy: { id: string; name: string }[];
}

/**
 * 데이터 하나의 최대 압축 크기 (3MB, 대략 20~30만 행).
 * Vercel 요청·응답 크기 제한(약 4.5MB) 안에 들어오도록 여유를 둠
 */
export const DATASET_MAX_BYTES = 3 * 1024 * 1024;
