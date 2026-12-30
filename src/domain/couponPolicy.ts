import type { CouponKind } from '../types';

/**
 * 쿠폰·회원 정책 (첨부 기준)
 * - 회원 등급(FREE/PREMIUM)과 본인확인 연령은 서로 다른 축입니다.
 * - 정회원은 활성 멤버십 구독 상태이며, 미성년 여부는 서버가 확인한 연령 속성입니다.
 * - 혜택액 1만 원 이상은 활성 정회원 또는 서버 확인 미성년자에게 발급 예외가 있습니다.
 * - 성인 전용 쿠폰·성인 제한 업종은 정회원 여부와 무관하게 만 19세 이상 본인확인이 필요합니다.
 * - 같은 매장·같은 쿠폰 월 1회 수령 제한과 PIN 사용 완료/수령 상태 분리는 유지합니다.
 */

export const MEMBER_THRESHOLD_WON = 10000;
export const ADULT_AGE = 19;
export const PREMIUM_MONTHLY_WON = 10000;

export type MemberGrade = 'FREE' | 'PREMIUM';
export type AgeBandKey = 'UNDER_14' | '14_TO_18' | '19_TO_29' | '30_TO_39' | '40_TO_49' | '50_TO_59' | '60_PLUS';

export interface VerifiedMemberIdentity {
  phoneVerified: boolean;
  /** 서버가 본인확인 제공자 결과로 확인한 생년월일만 넣습니다. 화면 선택값은 넣지 않습니다. */
  verifiedBirthDate?: string | null;
  grade?: MemberGrade;
  subscriptionActive?: boolean;
}

export interface MemberEligibility {
  grade: MemberGrade;
  isPremium: boolean;
  isMinor: boolean;
  isAdult: boolean;
  ageBand?: AgeBandKey;
  age?: number;
  verified: boolean;
}

function parseDateOnly(value: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (!Number.isInteger(y) || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { y, m, d };
}

/** 서버 확인 생년월일 기준 만 나이입니다. 생일 당일부터 나이가 올라갑니다. */
export function verifiedAgeAt(verifiedBirthDate: string | null | undefined, now: Date = new Date()): number | undefined {
  if (!verifiedBirthDate) return undefined;
  const birth = parseDateOnly(verifiedBirthDate);
  if (!birth) return undefined;
  let age = now.getFullYear() - birth.y;
  const beforeBirthday = now.getMonth() + 1 < birth.m || (now.getMonth() + 1 === birth.m && now.getDate() < birth.d);
  if (beforeBirthday) age -= 1;
  return age >= 0 ? age : undefined;
}

export function ageBandForAge(age?: number): AgeBandKey | undefined {
  if (age === undefined || !Number.isFinite(age) || age < 0) return undefined;
  if (age < 14) return 'UNDER_14';
  if (age <= 18) return '14_TO_18';
  if (age <= 29) return '19_TO_29';
  if (age <= 39) return '30_TO_39';
  if (age <= 49) return '40_TO_49';
  if (age <= 59) return '50_TO_59';
  return '60_PLUS';
}

/**
 * 회원 자격을 등급과 연령으로 분리해 판정합니다.
 * 본인확인 전이거나 서버 확인 생년월일이 없으면 성인도 미성년 예외도 인정하지 않습니다.
 */
export function memberEligibility(identity: VerifiedMemberIdentity, now: Date = new Date()): MemberEligibility {
  const age = identity.phoneVerified ? verifiedAgeAt(identity.verifiedBirthDate, now) : undefined;
  const verified = identity.phoneVerified && age !== undefined;
  const grade: MemberGrade = identity.subscriptionActive && identity.grade !== 'FREE' ? 'PREMIUM' : identity.grade === 'PREMIUM' && identity.subscriptionActive ? 'PREMIUM' : 'FREE';
  return {
    grade,
    isPremium: grade === 'PREMIUM',
    isMinor: verified && age !== undefined && age < ADULT_AGE,
    isAdult: verified && age !== undefined && age >= ADULT_AGE,
    ageBand: ageBandForAge(age),
    age,
    verified,
  };
}

/** 구독 시작 가능 여부는 성인 본인확인 완료만으로 판단합니다. */
export function canStartPremium(identity: VerifiedMemberIdentity, now: Date = new Date()): boolean {
  return memberEligibility(identity, now).isAdult;
}

export type CouponClaimRequirement =
  | 'ALLOWED'
  | 'PREMIUM_OR_MINOR_REQUIRED'
  | 'ADULT_VERIFICATION_REQUIRED'
  | 'ADULT_ONLY'
  | 'MINOR_EXCLUDED';

export interface CouponEligibilityInput {
  benefitWon: number;
  isExperience?: boolean;
  adultOnly?: boolean;
  excludeMinor?: boolean;
  identity: VerifiedMemberIdentity;
  now?: Date;
}

/**
 * 소비자 쿠폰 발급 자격을 서버 판정 기준으로 정리합니다.
 * 성인 전용은 정회원 여부보다 먼저 보며, 미성년 고액 예외는 성인 전용 제한을 풀지 않습니다.
 */
export function couponClaimRequirement(input: CouponEligibilityInput): CouponClaimRequirement {
  const eligibility = memberEligibility(input.identity, input.now);
  if (input.adultOnly) {
    return eligibility.isAdult ? 'ALLOWED' : 'ADULT_ONLY';
  }
  if (input.excludeMinor && eligibility.isMinor) return 'MINOR_EXCLUDED';
  if (input.isExperience) {
    return eligibility.isPremium || eligibility.isMinor ? 'ALLOWED' : 'PREMIUM_OR_MINOR_REQUIRED';
  }
  if (input.benefitWon < MEMBER_THRESHOLD_WON) return 'ALLOWED';
  return eligibility.isPremium || eligibility.isMinor ? 'ALLOWED' : 'PREMIUM_OR_MINOR_REQUIRED';
}

export type MembershipRequirement = 'GUEST_ALLOWED' | 'MEMBER_REQUIRED';

/** 기존 호출부 호환용: 혜택액 기준만 봅니다. 연령 예외는 couponClaimRequirement를 사용합니다. */
export function membershipRequirement(amountWon: number, isExperience: boolean): MembershipRequirement {
  if (isExperience) return 'MEMBER_REQUIRED';
  return amountWon < MEMBER_THRESHOLD_WON ? 'GUEST_ALLOWED' : 'MEMBER_REQUIRED';
}

/** 공통 쿠폰 API 계약이 확인되기 전에는 실제 쿠폰 발행 요청을 보내지 않습니다. */
export const COMMON_COUPON_API_CONFIRMED = false;

export const COMMON_COUPON_API_BLOCKED_MESSAGE = '공통 쿠폰 API 계약이 아직 확인되지 않아 쿠폰을 발행할 수 없습니다. 확인이 완료되면 다시 시도해 주세요.';

/**
 * 공통 쿠폰 API 계약이 확인되기 전에는 쿠폰 신규 발행만 차단합니다.
 * 알바 공고·모임 상시 광고·기존 쿠폰 수정 저장은 이 게이트의 적용 대상이 아닙니다.
 */
export function couponPublishGate(input?: {
  kind?: CouponKind;
  isEdit?: boolean;
  confirmed?: boolean;
}): { open: boolean; reason?: string } {
  const confirmed = input?.confirmed ?? COMMON_COUPON_API_CONFIRMED;
  const isPublish = !input?.isEdit && input?.kind !== 'JOB' && input?.kind !== 'ALWAYS_AD';
  if (confirmed || !isPublish) return { open: true };
  return { open: false, reason: COMMON_COUPON_API_BLOCKED_MESSAGE };
}

/** 성인 제한 업종 여부입니다. 주류/유흥은 성인 전용으로 보고, 숙박은 별도 정책 전까지 성인 전용으로 보지 않습니다. */
export function isAdultRestrictedBusiness(input: { businessType?: string; businessKind?: string; industry?: string }): boolean {
  const values = [input.businessType, input.businessKind, input.industry].filter(Boolean).join(' ');
  return values.includes('주류/유흥') || values.includes('감성주점/유흥') || values.includes('유흥');
}

/** 유해·성인 제한 사업자의 쿠폰·체험단·알바는 미성년자에게 노출하지 않습니다. */
export function isMinorVisibleCoupon(input: {
  businessType?: string;
  businessKind?: string;
  industry?: string;
  adultOnly?: boolean;
  excludeMinor?: boolean;
}): boolean {
  if (input.adultOnly || input.excludeMinor) return false;
  return !isAdultRestrictedBusiness(input);
}

export interface ClaimHistoryRecord {
  storePublicId: string;
  couponPublicId: string;
  claimedAt: string; // ISO
  userKey: string;
}

/** 같은 매장·같은 쿠폰을 같은 달에 이미 수령했는지 */
export function hasClaimedThisMonth(
  history: ClaimHistoryRecord[],
  storePublicId: string,
  couponPublicId: string,
  userKey: string,
  now: Date = new Date(),
): boolean {
  const y = now.getFullYear();
  const m = now.getMonth();
  return history.some((h) => {
    if (h.storePublicId !== storePublicId || h.couponPublicId !== couponPublicId || h.userKey !== userKey) {
      return false;
    }
    const d = new Date(h.claimedAt);
    return d.getFullYear() === y && d.getMonth() === m;
  });
}

/**
 * PIN 사용 완료(redeemed)와 수령(claimed)/예약 상태는 분리됩니다.
 * - PIN 사용 완료 ≠ 수령 완료로 간주하지 않음
 */
export type ClaimStage = 'CLAIMED' | 'RESERVED' | 'REDEEMED' | 'EXPIRED';

export function claimStage(input: {
  claimedAt: string;
  redeemedAt: string | null;
  reservedAt?: string | null;
  expiresAt?: string | null;
  now?: Date;
}): ClaimStage {
  const now = input.now ?? new Date();
  if (input.expiresAt && new Date(input.expiresAt) < now) return 'EXPIRED';
  if (input.redeemedAt) return 'REDEEMED';
  if (input.reservedAt) return 'RESERVED';
  return 'CLAIMED';
}

/** 쿠폰 유형 라벨 (작성 6가지) */
export const COUPON_KIND_LABELS: Record<string, string> = {
  DISCOUNT: '할인 쿠폰',
  EXPERIENCE: '체험단 모집',
  FREE_SHIPPING: '무료 발송',
  ALWAYS_AD: '모임 상시 광고',
  SAME_DAY: '당일 특가',
  JOB: '알바 공고',
};

/** 쿠폰 메뉴 하위 탭 구분: 발행 쿠폰 / 체험단 쿠폰 / 알바 공고 */
export type CouponTabKey = 'issued' | 'experience' | 'job';

export function couponTabKey(kind: CouponKind): CouponTabKey {
  if (kind === 'EXPERIENCE') return 'experience';
  if (kind === 'JOB') return 'job';
  return 'issued';
}

/** 켜기/끄기·종료 등 상태 조작이 가능한지 (종료됨·수량 마감·기간 만료는 조작 불가) */
export function isCouponOperable(
  c: { status: string; remaining: number; periodEnd?: string },
  now: Date = new Date(),
): boolean {
  if (c.status === 'ENDED') return false;
  if (c.remaining <= 0) return false;
  if (c.periodEnd && new Date(`${c.periodEnd}T23:59:59`) < now) return false;
  return true;
}
