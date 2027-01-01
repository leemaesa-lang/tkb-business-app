import type {
  BusinessRedemptionConfirmInput,
  BusinessRedemptionConfirmResponse,
  Coupon,
  CouponCreateInput,
  CouponClaim,
  LedgerEntry,
  LegacyBusinessCoupon,
  LegacyBusinessCouponCreateResponse,
  LegacyBusinessCouponPublishResponse,
  RedeemResult,
  Store,
  TokenPair,
} from '../types';

/**
 * 사업자 API 서비스 계약.
 * 실API(HttpBusinessApi)와 목업(MockBusinessApi)이 모두 이 인터페이스를 구현합니다.
 * 화면 코드는 구현체를 몰라도 됩니다.
 */
export interface BusinessApi {
  /** 사업자 로그인 → 토큰 발급 */
  login(email: string, password: string): Promise<TokenPair>;
  /** 서버 로그아웃 계약이 확정되기 전까지 로컬 토큰만 삭제 */
  logout(): Promise<void>;

  /** 내 매장 목록 */
  listStores(): Promise<Store[]>;
  /** 특정 매장의 쿠폰 목록 */
  listCoupons(storePublicId: string): Promise<Coupon[]>;
  /** 특정 매장에 초안 쿠폰 생성 */
  createCoupon?(storePublicId: string, input: CouponCreateInput): Promise<Coupon>;
  /** 초안 쿠폰 게시 */
  publishCoupon?(storePublicId: string, couponPublicId: string, idempotencyKey: string): Promise<{ couponPublicId: string; status: string }>;
  /** 매장 공통 PIN을 서버에서 salted PBKDF2 해시로 저장 */
  setCouponPin?(storePublicId: string, pin: string): Promise<void>;

  /** QA 서버의 실제 legacy 계약: GET /api/coupons */
  listLegacyCoupons(): Promise<LegacyBusinessCoupon[]>;
  /** QA 서버의 실제 legacy 계약: POST /api/coupons { title } */
  createLegacyCoupon(title: string): Promise<LegacyBusinessCouponCreateResponse>;
  /** QA 서버의 실제 legacy 계약: POST /api/coupons/{numericId}/publish */
  publishLegacyCoupon(id: number): Promise<LegacyBusinessCouponPublishResponse>;

  /**
   * 쿠폰 청구 내역 (4필드 DTO, 개인정보 미노출)
   * GET /api/v1/business/stores/{storePublicId}/coupons/{couponPublicId}/claims
   */
  listClaims(storePublicId: string, couponPublicId: string): Promise<CouponClaim[]>;

  /**
   * 쿠폰 사용 처리 (PIN redeem). Idempotency-Key 필수.
   * POST /api/v1/business/stores/{storePublicId}/coupons/{couponPublicId}/claims/{claimPublicId}/redeem
   */
  redeemCoupon(input: {
    storePublicId: string;
    couponPublicId: string;
    claimPublicId: string;
    pin: string;
    idempotencyKey: string;
  }): Promise<RedeemResult>;

  /** v1.1 사업자 확인: POST /api/v1/business/redemptions/{id}/confirm */
  confirmRedemption?(input: BusinessRedemptionConfirmInput): Promise<BusinessRedemptionConfirmResponse>;

  /** 예치금·알림 차감 내역 (읽기 전용) */
  listLedger(storePublicId: string): Promise<LedgerEntry[]>;
}
