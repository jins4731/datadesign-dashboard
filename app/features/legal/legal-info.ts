/**
 * 이용약관·개인정보처리방침에 들어가는 운영자 정보.
 * null 인 항목은 페이지에 노란색 "입력 필요" 로 표시되므로, 서비스 공개 전에 모두 채워야 합니다.
 * (개인정보 보호법상 개인정보 보호책임자 연락처 등은 반드시 공개해야 하는 항목입니다)
 */
export const LEGAL_INFO = {
  serviceName: "Sheetboard",
  /** 운영 주체 (회사명 또는 개인 운영자명) */
  operatorName: "진승연" as string | null,
  /** 대표자 성명 (사업자인 경우) */
  representative: null as string | null,
  /** 문의·권리 행사 요청을 받을 이메일 */
  contactEmail: "jins4731@gmail.com" as string | null,
  /** 개인정보 보호책임자 성명(또는 직책) */
  privacyOfficerName: null as string | null,
  /** 개인정보 보호책임자 연락처 (이메일 또는 전화) */
  privacyOfficerContact: null as string | null,
  /** 시행일 (예: "2026년 12월 1일") */
  effectiveDate: null as string | null,
};
