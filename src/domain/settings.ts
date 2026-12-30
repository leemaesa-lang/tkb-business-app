/**
 * 설정 메뉴 정책 (첨부 기준)
 * - 매장 공용 쿠폰 PIN은 4자, 영문·숫자만 입력할 수 있으며 영문은 대문자로 저장합니다.
 * - 매장정보 저장 시 상호명·대표자명·사업자등록번호·도로명 주소·행정동·업태·업종을 확인합니다.
 * - 도로명 주소는 검색 팝업에서 선택한 결과를 임시 입력값에 반영하고, 저장은 별도로 진행합니다.
 * - 1:1 문의는 실시간 대화가 아니라 접수·확인 중·처리 완료 상태를 표시합니다.
 * - 법인사업자정보는 고정 안내 정보이며 전화는 전화 앱으로 연결할 수 있습니다.
 * - 파트너 계좌는 기존 지갑 도메인의 검증·마스킹 규칙을 그대로 사용합니다.
 */

import { findRegionCode, hasOfficialRegionCode } from './regions';

export const STORE_PIN_LENGTH = 4;

/**
 * 표준 업종 분류 (소비자앱·사업자앱 공통 기준)
 * - 대분류를 먼저 고르고, 해당 대분류 아래의 소분류로 결과를 더 좁히는 구조입니다.
 * - '전체'는 제한 없는 대분류 필터이며, '기타'는 별도 대분류 버튼이 아닌 소분류입니다.
 * - 주류/유흥과 숙박 소분류 목록에는 '기타'가 없습니다.
 */
export const BUSINESS_CATEGORIES = [
  { major: '식당·맛집', minors: ['한식', '중식', '일식', '양식', '고기', '치킨', '피자', '분식', '주점', '반찬', '기타'] },
  { major: '카페·디저트', minors: ['카페', '베이커리', '디저트', '떡집', '아이스크림·빙수', '음료', '기타'] },
  { major: '골프', minors: ['스크린골프', '골프연습장', '골프레슨', '골프장 부킹', '기타'] },
  { major: '운동·헬스', minors: ['헬스/PT', '필라테스', '요가', '테니스', '수영', '크로스핏·복싱', '개인 레슨', '기타'] },
  { major: '뷰티·미용', minors: ['미용실', '네일', '피부관리실', '마사지', '속눈썹', '왁싱', '바버샵', '기타'] },
  { major: '생활·편의', minors: ['세탁소', '빨래방', '옷수선', '청소', '반려동물', '안경', '학원', '세차', '카센터·정비', '인테리어·열쇠', '기타'] },
  { major: '병원·약국', minors: ['피부과', '성형외과', '치과', '안과', '정형외과', '내과', '한의원', '동네 약국', '이비인후과', '산부인과', '소아과', '동물병원', '기타'] },
  { major: '주류/유흥', minors: ['호프/맥주펍', '이자카야', '요리주점/포차', '바(Bar)/와인', '감성주점/유흥'] },
  { major: '숙박', minors: ['호텔/리조트', '모텔', '펜션/풀빌라', '게스트하우스', '캠핑/글램핑'] },
] as const;

export const BUSINESS_TYPES = BUSINESS_CATEGORIES.map((c) => c.major);
export const BUSINESS_KINDS: Record<string, string[]> = Object.fromEntries(
  BUSINESS_CATEGORIES.map((c) => [c.major, [...c.minors]]),
);

/** 소분류 이름으로 대분류를 찾습니다. 없으면 빈 문자열을 반환합니다. */
export function businessMajorForKind(kind: string): string {
  const found = BUSINESS_CATEGORIES.find((c) => c.minors.includes(kind as never));
  return found?.major ?? '';
}

export const INQUIRY_TYPES = ['기타 문의', '예치금 충전', 'PIN 관리', '매장 주소 변경', '쿠폰 발행'] as const;
export const INQUIRY_TITLE_MIN = 2;
export const INQUIRY_BODY_MIN = 10;
export const INQUIRY_BODY_MAX = 5000;
export const INQUIRY_VISIBLE_MAX = 4;

export const PARTNER_BANK_OPTIONS = [
  'KB국민',
  '신한',
  '우리',
  '하나',
  'NH농협',
  '카카오뱅크',
  '토스뱅크',
  'IBK기업',
  '케이뱅크',
  '기타',
] as const;

export const PARTNER_BENEFITS = [
  {
    title: '정기 구독 수당 20% 매월 지급',
    body: '내가 연결한 회원이 월 10,000원 정기 구독을 이용하는 동안 구독료의 20%를 매월 파트너 정산 계좌로 지급합니다. 회원이 구독을 해지하면 그 회원에 대한 수당 지급도 종료됩니다.',
  },
  {
    title: '월 10,000원 정기 구독 및 파트너 자격 유지',
    body: '정기 구독 이용 기간에는 파트너 자격과 제휴 혜택이 유지됩니다. 구독을 해지하면 파트너 권한과 혜택도 종료됩니다.',
  },
  {
    title: '로컬 파트너 전용 영업 지원',
    body: '가맹점 유치와 홍보를 위한 브로슈어와 파트너 전용 실시간 정산 관리 화면을 지원합니다.',
  },
] as const;

export const CORPORATE_INFO = {
  name: '명품제이디 주식회사',
  representative: '이동환',
  businessNumber: '369-86-03894',
  corporationNumber: '134111-0569183',
  address: '경기도 군포시 공단로 356-54, 127호 (산본동, 금정삼성쉐르빌)',
  supportPhone: '031-427-3234',
} as const;

export interface StoreBasicInfoInput {
  name: string;
  representative: string;
  businessNumber: string;
  referrerNumber: string;
  phone: string;
  ownerPhone: string;
  roadAddress: string;
  postalCode?: string;
  province?: string;
  district?: string;
  administrativeCode?: string;
  latitude?: number;
  longitude?: number;
  locationConfirmed?: boolean;
  extraAddress: string;
  administrativeDistrict: string;
  detailAddress: string;
  businessType: string;
  businessKind: string;
}

/** 주소 검색 결과 (위젯 선택 결과에서 읽는 항목) */
export interface RoadAddressSelection {
  roadAddress: string;
  postalCode: string;
  province: string;
  district: string;
  administrativeDistrict: string;
  administrativeCode?: string;
  latitude?: number;
  longitude?: number;
  locationConfirmed?: boolean;
  buildingName?: string;
}

export function validateRoadAddressSelection(sel: RoadAddressSelection | null | undefined): { ok: boolean; reason?: string } {
  if (!sel || !sel.roadAddress.trim()) {
    return { ok: false, reason: '선택한 주소에서 도로명 주소를 확인하지 못했습니다. 도로명이나 건물명으로 다시 검색해 주세요.' };
  }
  return { ok: true };
}

/** 선택한 주소의 행정구역 요약 문구 */
export function administrativeSummary(input: { province?: string; district?: string; administrativeDistrict?: string }): string {
  const parts = [input.province, input.district, input.administrativeDistrict].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : '주소에 맞는 행정동을 확인해 주세요.';
}

export interface StoreLocationInput {
  roadAddress?: string;
  province?: string;
  district?: string;
  administrativeDistrict?: string;
  administrativeCode?: string;
  latitude?: number;
  longitude?: number;
  locationConfirmed?: boolean;
}

function isValidCoordinate(latitude?: number, longitude?: number): boolean {
  return (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180 &&
    !(latitude === 0 && longitude === 0)
  );
}

function isValidAdministrativeCode(code?: string): boolean {
  return typeof code === 'string' && /^[0-9]{10}$/.test(code.trim());
}

/**
 * 공식 행정동 코드로 대조한 코드입니다.
 * 시·도·시·군·구·행정동이 공식 데이터와 맞으면 그 코드를 쓰고,
 * 경로가 맞지 않으면 전달된 코드가 공식 데이터에 실제로 있을 때만 인정합니다.
 * 둘 다 아니면 undefined(미확인)입니다.
 */
export function verifiedAdministrativeCode(input: StoreLocationInput): string | undefined {
  const official = findRegionCode(input.province, input.district, input.administrativeDistrict);
  if (official) return official;
  const provided = input.administrativeCode?.trim();
  if (provided && isValidAdministrativeCode(provided) && hasOfficialRegionCode(provided)) return provided;
  return undefined;
}

/**
 * 주소 검색 결과를 저장 가능한 형태로 정리합니다.
 * 행정동 코드는 공식 코드로 대조하고, 좌표는 실제로 확정된 경우에만 남깁니다(임의 좌표 생성 금지).
 */
export function resolveRoadAddressSelection(sel: RoadAddressSelection): RoadAddressSelection {
  const administrativeCode = verifiedAdministrativeCode({
    province: sel.province,
    district: sel.district,
    administrativeDistrict: sel.administrativeDistrict,
    administrativeCode: sel.administrativeCode,
  });
  const hasCoords = isValidCoordinate(sel.latitude, sel.longitude);
  return {
    ...sel,
    administrativeCode,
    latitude: hasCoords ? sel.latitude : undefined,
    longitude: hasCoords ? sel.longitude : undefined,
    locationConfirmed: hasCoords && sel.locationConfirmed === true,
  };
}

/**
 * 매장 위치 확정 여부.
 * 도로명 주소와 10자리 행정동 코드, 실제 지오코딩으로 확정된 좌표가 모두 있어야
 * 소비자 앱의 지도·거리·반경 판정에 사용할 수 있습니다. 좌표가 없으면 확정으로 보지 않습니다.
 */
export function isStoreLocationConfirmed(input: StoreLocationInput): boolean {
  return Boolean(
    input.roadAddress?.trim() &&
      verifiedAdministrativeCode(input) &&
      isValidCoordinate(input.latitude, input.longitude) &&
      input.locationConfirmed === true,
  );
}

export function storeLocationStatusLabel(input: StoreLocationInput): string {
  return isStoreLocationConfirmed(input) ? '위치 확정됨' : '위치 확인 필요';
}

export const STORE_LOCATION_GUIDE =
  '좌표가 확정되지 않아 위치 확인이 필요합니다. 좌표가 확정되면 소비자 앱의 지도·거리·반경 판정에 사용됩니다. 도로명 주소를 다시 선택하거나 관리자가 좌표를 확인한 뒤 다시 저장해 주세요.';

/** 지도 검색 링크 (저장된 주소 기준, 직접 좌표 입력 없음) */
export function mapSearchLinks(roadAddress: string, detailAddress: string): { naver: string; google: string } {
  const q = encodeURIComponent([roadAddress.trim(), detailAddress.trim()].filter(Boolean).join(' '));
  return {
    naver: `https://map.naver.com/p/search/${q}`,
    google: `https://www.google.com/maps/search/?api=1&query=${q}`,
  };
}

export const DEFAULT_SEARCH_RADIUS_KM = 5;

export function normalizeStorePin(pin: string): string {
  return pin.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, STORE_PIN_LENGTH);
}

export function validateStorePin(pin: string): { ok: boolean; reason?: string } {
  const normalized = normalizeStorePin(pin);
  if (normalized.length !== STORE_PIN_LENGTH) {
    return { ok: false, reason: 'PIN은 영문과 숫자 조합 4자로 입력해 주세요.' };
  }
  return { ok: true };
}

/** 현재 PIN 표시: 각 글자 사이에 공백을 넣습니다(첨부 기준). */
export function spacedPin(pin: string): string {
  return normalizeStorePin(pin).split('').join(' ');
}

export function formatBusinessNumber(value: string): string {
  const digits = value.replace(/[^0-9]/g, '').slice(0, 10);
  if (digits.length <= 3) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 5)}-${digits.slice(5)}`;
}

export function businessKindOptions(businessType: string): string[] {
  return BUSINESS_KINDS[businessType] ?? [];
}

export function validateStoreBasicInfo(input: StoreBasicInfoInput): { ok: boolean; reason?: string } {
  if (!input.name.trim()) return { ok: false, reason: '상호명을 입력해 주세요.' };
  if (!input.representative.trim()) return { ok: false, reason: '대표자명을 입력해 주세요.' };
  const digits = input.businessNumber.replace(/[^0-9]/g, '');
  if (digits.length !== 10) return { ok: false, reason: '사업자등록번호 10자리를 입력해 주세요.' };
  if (!input.roadAddress.trim()) return { ok: false, reason: '도로명 주소를 입력해 주세요.' };
  if (!input.administrativeDistrict.trim()) return { ok: false, reason: '행정동을 확인하거나 직접 선택해 주세요.' };
  // 좌표 미확정은 저장을 막지 않고 화면에서 '위치 확인 필요'로 안내·표시합니다(임의 좌표 생성 금지).
  if (!input.businessType.trim() || !input.businessKind.trim()) return { ok: false, reason: '업태와 업종을 선택해 주세요.' };
  if (!BUSINESS_KINDS[input.businessType]?.includes(input.businessKind)) return { ok: false, reason: '선택한 업태에 맞는 업종을 다시 선택해 주세요.' };
  return { ok: true };
}

export function validateInquiryDraft(title: string, body: string): { ok: boolean; reason?: string } {
  if (title.trim().length < INQUIRY_TITLE_MIN) return { ok: false, reason: '문의 제목을 2자 이상 입력해 주세요.' };
  if (body.trim().length < INQUIRY_BODY_MIN) return { ok: false, reason: `문의 내용을 ${INQUIRY_BODY_MIN}자 이상 입력해 주세요.` };
  if (body.trim().length > INQUIRY_BODY_MAX) return { ok: false, reason: `문의 내용은 ${INQUIRY_BODY_MAX}자까지 입력할 수 있습니다.` };
  return { ok: true };
}

export function visibleInquiries<T>(items: T[]): T[] {
  return items.slice(0, INQUIRY_VISIBLE_MAX);
}

export function partnerBenefitLabel(index: number): string {
  return `주요 혜택 ${index + 1}/${PARTNER_BENEFITS.length}`;
}
