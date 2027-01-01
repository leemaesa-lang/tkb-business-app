/**
 * 사업자 앱 DTO 정의 (계약서: docs/API_CONTRACT.md 참조).
 * 서버 응답을 그대로 신뢰하지 않고, 화면에서 쓰는 필드만 골라 사용합니다.
 */
export interface TokenPair { accessToken: string; refreshToken?: string; expiresInSeconds: number; tokenType?: string; }
export interface BusinessLoginResponse { access_token: string; token_type: 'Bearer'; expires_in: number; }
/** The QA list returns a status string, but does not define its full enum. */
export type LegacyBusinessCouponStatus = string;
export interface LegacyBusinessCoupon {
  id: number;
  merchant_ref: string;
  title: string;
  status: LegacyBusinessCouponStatus;
  created_at: string;
}
export interface LegacyBusinessCouponCreateResponse { id: number; status: 'draft'; }
export interface LegacyBusinessCouponPublishResponse { status: 'published'; }
export interface BusinessRedemptionConfirmInput {
  redemptionId: string;
  idempotencyKey: string;
  /** 소비자 redemption-intent 응답에서 받은 8자리 확인 코드입니다. */
  verificationCode: string;
  /** 사업자 PIN은 4자리 숫자 문자열입니다. */
  storePin: string;
}
export interface BusinessRedemptionConfirmResponse {
  redemption: {
    id: string;
    consumer_coupon_id: number;
    status: 'redeemed';
    redeemed_at: string;
  };
}
export interface ApiErrorEnvelope { error: { code: string; message: string }; }
export interface Store { storePublicId: string; name: string; industry?: string; phone?: string; status?: string; }
export type CouponStatus = 'DRAFT' | 'PUBLISHED' | 'EXPIRED' | 'STOPPED' | string;
export interface Coupon {
  couponPublicId: string; storePublicId: string; title: string; status: CouponStatus;
  discountType?: string; discountValue?: number; expiresAt?: string | null;
  issuedCount?: number; claimedCount?: number;
}
export interface CouponCreateInput {
  title: string;
  discountType: string;
  discountValue: number;
  expiresAt: string;
  issuedCount: number;
  rulesJson: Record<string, unknown> | unknown[];
  targetRegionCodes: string[];
}
/** 청구 DTO — 개인정보 미노출 4필드 */
export interface CouponClaim { claimPublicId: string; status: string; claimedAt: string; redeemedAt: string | null; }
export interface RedeemResult { claimPublicId: string; couponPublicId: string; status: string; redeemedAt: string; }
export type LedgerKind = 'DEPOSIT_DEDUCTION' | 'NOTIFICATION_DEDUCTION' | string;
export interface LedgerEntry { entryPublicId: string; kind: LedgerKind; amount: number; balanceAfter?: number | null; memo?: string | null; occurredAt: string; }

/* ===== 확장 명세 타입 ===== */
export type ReservationStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'NO_SHOW' | 'CANCELLED' | 'REJECTED';
export interface Reservation {
  id: string; storePublicId: string; visitorName: string; visitAt: string; partySize: number;
  purpose: string; requestNote?: string; status: ReservationStatus; phoneConsent: boolean; phone?: string; createdAt: string;
}
export type CouponKind = 'DISCOUNT' | 'EXPERIENCE' | 'FREE_SHIPPING' | 'ALWAYS_AD' | 'SAME_DAY' | 'JOB';
export interface CouponCampaign {
  id: string; storePublicId: string; kind: CouponKind; title: string; benefit?: string;
  radiusKm?: number; status: 'ACTIVE' | 'OFF' | 'ENDED' | 'DRAFT';
  periodStart?: string; periodEnd?: string; issued: number; used: number; goal: number; remaining: number;
  regions: string[]; photoCount: number; videoCount: number;
  gender?: 'ALL' | 'MALE' | 'FEMALE'; ageMin?: number; ageMax?: number; excludeMinor: boolean; quantity: number;
  adultOnly?: boolean;
  isTemplate?: boolean; createdAt: string;
  description?: string;
  normalPrice?: number; discountAmount?: number; discountRate?: number;
  discountType?: 'AMOUNT' | 'PERCENT'; serviceType?: string;
  reviewChannel?: string; reviewMission?: string;
  usageType?: 'VISIT_TAKEOUT' | 'VISIT' | 'TAKEOUT';
  reviewChannels?: string[];
  ageBands?: string[];
  alwaysExposure?: boolean;
  closeDate?: string; closeTime?: string;
  shippingProduct?: string;
  hourlyWage?: number; alwaysHiring?: boolean;
  archived?: boolean;
  idempotencyKey?: string;
}
export type ApplicantKind = 'EXPERIENCE' | 'JOB';
export type ApplicantStatus = 'PENDING' | 'SELECTED' | 'REJECTED' | 'VISITED' | 'CANCELLED';
export interface Applicant {
  id: string; kind: ApplicantKind; campaignId: string; campaignTitle: string; applicantName: string; storePublicId?: string;
  status: ApplicantStatus; appliedAt: string; phoneConsent: boolean; phone?: string; memo?: string;
  reviewChannels?: string[];
  desiredVisitAt?: string;
  linkedReservationId?: string;
  consumerDisplay?: string;
  hourlyWage?: number;
  workTime?: string;
  workPeriod?: string;
}
export interface WalletSummary { available: number; locked: number; eventBalance: number; monthAdSpend: number; pinFeeGuide: string; }
export interface AdSpendEntry { id: string; occurredAt: string; title: string; amount: number; kind: string; }
export interface PartnerCommission { id: string; partnerName: string; expectedAmount: number; paidAmount: number; status: 'EXPECTED' | 'PAID'; occurredAt: string; }
/** 파트너 정산 계좌 (조회 시 마스킹 값만 반환) */
export interface PartnerAccount {
  bankName: string;
  maskedAccountNumber: string;
  maskedHolderName: string;
  verified: boolean;
}
export interface AppNotification { id: string; title: string; body: string; occurredAt: string; read: boolean; }
export type BizCertStatus = 'UNVERIFIED' | 'REVIEWING' | 'VERIFIED' | 'NEED_INFO' | 'REJECTED';
export interface StoreProfile {
  storePublicId: string; name: string; industry: string; bizNumber?: string; certStatus: BizCertStatus;
  phone: string; ownerPhone: string; roadAddress: string; detailAddress: string; region: string;
  photoCount: number; operating: boolean; couponPublishOn: boolean; couponExposureOn: boolean;
  representative?: string; referrerNumber?: string; extraAddress?: string;
  administrativeDistrict?: string; businessType?: string; businessKind?: string;
  postalCode?: string; province?: string; district?: string;
  administrativeCode?: string; latitude?: number; longitude?: number; locationConfirmed?: boolean;
  partnerCode?: string; storePin?: string;
}
export interface Member { id: string; name: string; email: string; role: string; storePublicId: string; permissions: string[]; }
export interface Inquiry { id: string; type: string; title: string; body: string; photoCount: number; status: string; createdAt: string; }
/** 예치금 충전 카드 (사업자 계정 단위, 마스킹 정보만 표시) */
export interface DepositCard {
  id: string; issuer: string; last4: string; registeredAt: string; isDefault: boolean;
}
/** 설정 화면의 매장 식별 번호 카드 */
export interface StoreIdentifiers {
  storePin: string | null;
  partnerCode: string | null;
}

/* ===== QA merchant extension API DTOs (11b1002) ===== */
export type MerchantCampaignStatus = 'draft' | 'published' | 'ended' | 'deleted';
export interface MerchantCampaignDto {
  id: number;
  title: string;
  body: string;
  linked_coupon_id: number | null;
  status: MerchantCampaignStatus;
  starts_at: string | null;
  ends_at: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}
export interface MerchantCampaignCreateInput {
  title: string;
  body: string;
  linked_coupon_id?: number | null;
  starts_at?: string | null;
  ends_at?: string | null;
}
export type MerchantCampaignPatchInput = Partial<Omit<MerchantCampaignCreateInput, 'title' | 'body'>> &
  Partial<Pick<MerchantCampaignCreateInput, 'title' | 'body'>> & { expected_version: number };
export interface MerchantCampaignDeleteResult { id: number; status: 'deleted'; version: number; }
export interface MerchantCampaignAdSpendResult {
  campaign_id: number;
  amount: number;
  wallet: { balance: number };
}

export interface MerchantStoreDto {
  merchant_ref: string;
  store_name: string;
  address: string;
  phone: string;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
  updated_at: string;
}
export interface MerchantStoreUpdateInput {
  store_name: string;
  address: string;
  phone: string;
  latitude: number | null;
  longitude: number | null;
}

export interface MerchantConversationDto {
  id: number;
  consumer_ref: string;
  merchant_ref: string;
  status: 'open' | 'closed';
  last_message_at: string | null;
  created_at: string;
  updated_at: string;
}
export interface MerchantChatMessageDto {
  id: number;
  conversation_id: number;
  sender_role: 'consumer' | 'merchant';
  sender_ref: string;
  body: string;
  created_at: string;
}
export interface MerchantConversationReadStateResult {
  conversation_id: number;
  last_read_message_id: number;
}

export type MerchantReservationStatus = 'pending' | 'approved' | 'rejected' | 'visited' | 'no_show' | 'cancelled';
export interface MerchantReservationDto {
  id: number;
  consumer_ref: string;
  merchant_ref: string;
  appointment_at: string;
  party_size: number;
  note: string | null;
  status: MerchantReservationStatus;
  version: number;
  created_at: string;
  updated_at: string;
}
export interface MerchantOpportunityDto {
  id: number;
  merchant_ref: string;
  kind: 'trial' | 'job';
  title: string;
  description: string;
  status: 'published' | 'closed';
  deadline_at: string | null;
  created_at: string;
  updated_at: string;
}
export interface MerchantOpportunityCreateInput {
  kind: 'trial' | 'job';
  title: string;
  description: string;
  deadline_at?: string | null;
}
export type MerchantApplicationStatus = 'submitted' | 'selected' | 'rejected' | 'cancelled' | 'archived';
export interface MerchantApplicationDto {
  id: number;
  opportunity_id: number;
  merchant_ref: string;
  consumer_ref: string;
  answer: string;
  status: MerchantApplicationStatus;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

export interface MerchantNotificationDto {
  id: number;
  owner_role: 'merchant';
  owner_ref: string;
  title: string;
  body: string;
  related_type: string | null;
  related_id: string | null;
  created_at: string;
  read_at: string | null;
}
export interface MerchantNotificationUnreadCountDto { unread_count: number; }
export interface MerchantNotificationReadResult { id: number; read: true; }
export interface MerchantNotificationReadAllResult { updated: number; }

export interface MerchantWalletDto {
  owner_role: 'merchant';
  owner_ref: string;
  currency: string;
  balance: number;
  updated_at: string | null;
}
export interface MerchantWalletLedgerDto {
  id: number;
  owner_role: 'merchant';
  owner_ref: string;
  amount: number;
  currency: string;
  entry_type: 'internal_credit' | 'campaign_ad_spend';
  reference_id: string;
  idempotency_key: string;
  created_at: string;
}
export interface MerchantMemberDto {
  auth_id: number;
  login_id: string;
  merchant_ref: string;
  is_active: number;
  role: 'owner' | 'admin' | 'staff' | null;
}
export interface MerchantStorePinChangeResult { updated: boolean; }

export type MerchantSupportTicketStatus = 'open' | 'waiting_consumer' | 'waiting_merchant' | 'closed';
export interface MerchantSupportTicketDto {
  id: number;
  consumer_ref: string;
  merchant_ref: string;
  subject: string;
  status: MerchantSupportTicketStatus;
  created_at: string;
  updated_at: string;
}
export interface MerchantSupportMessageDto {
  id: number;
  ticket_id: number;
  sender_role: 'consumer' | 'merchant';
  sender_ref: string;
  body: string;
  created_at: string;
}
