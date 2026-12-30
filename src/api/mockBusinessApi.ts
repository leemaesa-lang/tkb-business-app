import { ApiError } from './errors';
import type { BusinessApi } from './businessApi';
import type { CouponClaim, RedeemResult, TokenPair } from '../types';
import { getCouponPin } from './couponPinStore';

const delay = (ms = 350) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * 로컬 개발/데모용 목업 구현 (EXPO_PUBLIC_API_MODE=mock 일 때 사용).
 * 실제 서버 없이 로그인·매장·쿠폰·청구·사용처리 흐름을 그대로 재현합니다.
 * - 로그인: 아무 이메일/비밀번호(4자 이상) 허용
 * - 사용 비밀번호: 기본 1234, 설정에서 변경하면 즉시 반영됩니다.
 */
export class MockBusinessApi implements BusinessApi {
  private redeemedKeys = new Set<string>();
  private claims: CouponClaim[] = [
    { claimPublicId: 'claim-1001', status: 'CLAIMED', claimedAt: '2026-12-28T10:12:00+09:00', redeemedAt: null },
    { claimPublicId: 'claim-1002', status: 'CLAIMED', claimedAt: '2026-12-28T11:03:00+09:00', redeemedAt: null },
    { claimPublicId: 'claim-1003', status: 'REDEEMED', claimedAt: '2026-12-27T15:40:00+09:00', redeemedAt: '2026-12-27T16:02:00+09:00' },
  ];

  async login(email: string, password: string): Promise<TokenPair> {
    await delay();
    if (!email.includes('@') || password.length < 4) {
      throw new ApiError(401, 'UNAUTHORIZED', '이메일 또는 비밀번호를 확인해 주세요.');
    }
    return { accessToken: 'mock-access-token', refreshToken: 'mock-refresh-token', expiresInSeconds: 3600 };
  }

  async refresh(): Promise<TokenPair> {
    await delay(150);
    return { accessToken: 'mock-access-token', refreshToken: 'mock-refresh-token', expiresInSeconds: 3600 };
  }

  async logout(): Promise<void> {
    await delay(100);
  }

  async listStores() {
    await delay();
    return [
      { storePublicId: 'store-001', name: '팅커벨 카페 본점', industry: '카페', phone: '02-1234-5678', status: 'ACTIVE' },
      { storePublicId: 'store-002', name: '팅커벨 브런치 지점', industry: '양식', phone: '02-2345-6789', status: 'ACTIVE' },
    ];
  }

  async listCoupons(storePublicId: string) {
    await delay();
    if (storePublicId === 'store-002') {
      return [
        {
          couponPublicId: 'coupon-201',
          storePublicId,
          title: '브런치 10% 할인',
          status: 'PUBLISHED',
          discountType: 'PERCENT',
          discountValue: 10,
          expiresAt: '2027-01-31T23:59:59+09:00',
          issuedCount: 120,
          claimedCount: 34,
        },
      ];
    }
    return [
      {
        couponPublicId: 'coupon-101',
        storePublicId,
        title: '아메리카노 1잔 무료',
        status: 'PUBLISHED',
        discountType: 'FREE_ITEM',
        discountValue: 1,
        expiresAt: '2027-01-15T23:59:59+09:00',
        issuedCount: 500,
        claimedCount: 87,
      },
      {
        couponPublicId: 'coupon-102',
        storePublicId,
        title: '케이크 2,000원 할인',
        status: 'PUBLISHED',
        discountType: 'AMOUNT',
        discountValue: 2000,
        expiresAt: '2027-02-01T23:59:59+09:00',
        issuedCount: 300,
        claimedCount: 41,
      },
      {
        couponPublicId: 'coupon-103',
        storePublicId,
        title: '연말 이벤트 쿠폰',
        status: 'EXPIRED',
        discountType: 'PERCENT',
        discountValue: 20,
        expiresAt: '2026-12-25T23:59:59+09:00',
        issuedCount: 200,
        claimedCount: 150,
      },
    ];
  }

  async listLegacyCoupons(): Promise<never> {
    throw new ApiError(501, 'UNKNOWN', 'QA 서버의 legacy 쿠폰 API는 HTTP 모드에서만 사용할 수 있습니다.');
  }

  async createLegacyCoupon(_title: string): Promise<never> {
    throw new ApiError(501, 'UNKNOWN', 'QA 서버의 legacy 쿠폰 API는 HTTP 모드에서만 사용할 수 있습니다.');
  }

  async publishLegacyCoupon(_id: number): Promise<never> {
    throw new ApiError(501, 'UNKNOWN', 'QA 서버의 legacy 쿠폰 API는 HTTP 모드에서만 사용할 수 있습니다.');
  }

  async listClaims(_storePublicId: string, _couponPublicId: string) {
    await delay();
    return [...this.claims];
  }

  async redeemCoupon(input: {
    storePublicId: string;
    couponPublicId: string;
    claimPublicId: string;
    pin: string;
    idempotencyKey: string;
  }): Promise<RedeemResult> {
    await delay();
    if (!input.idempotencyKey) {
      throw new ApiError(400, 'UNKNOWN', 'Idempotency-Key가 필요합니다.');
    }
    if (this.redeemedKeys.has(input.idempotencyKey)) {
      // 같은 키 재요청: 이미 처리된 것으로 간주하고 기존 결과를 반환
      const c = this.claims.find((x) => x.claimPublicId === input.claimPublicId);
      return {
        claimPublicId: input.claimPublicId,
        couponPublicId: input.couponPublicId,
        status: c?.status ?? 'REDEEMED',
        redeemedAt: c?.redeemedAt ?? new Date().toISOString(),
      };
    }
    const claim = this.claims.find((c) => c.claimPublicId === input.claimPublicId);
    if (!claim) throw new ApiError(404, 'NOT_FOUND', '찾을 수 없는 청구입니다.');
    if (claim.status === 'REDEEMED') {
      throw new ApiError(409, 'CONFLICT', '이미 사용 처리된 쿠폰입니다.');
    }
    if (input.pin !== getCouponPin()) {
      throw new ApiError(403, 'FORBIDDEN', '비밀번호가 일치하지 않습니다.');
    }
    claim.status = 'REDEEMED';
    claim.redeemedAt = new Date().toISOString();
    this.redeemedKeys.add(input.idempotencyKey);
    return {
      claimPublicId: claim.claimPublicId,
      couponPublicId: input.couponPublicId,
      status: 'REDEEMED',
      redeemedAt: claim.redeemedAt,
    };
  }

  async listLedger() {
    await delay();
    return [
      { entryPublicId: 'led-001', kind: 'NOTIFICATION_DEDUCTION', amount: -100, balanceAfter: 49900, memo: '쿠폰 발급 알림', occurredAt: '2026-12-28T10:12:00+09:00' },
      { entryPublicId: 'led-002', kind: 'DEPOSIT_DEDUCTION', amount: -5000, balanceAfter: 50000, memo: '쿠폰 사용 정산 차감', occurredAt: '2026-12-27T16:02:00+09:00' },
      { entryPublicId: 'led-003', kind: 'NOTIFICATION_DEDUCTION', amount: -100, balanceAfter: 55000, memo: '쿠폰 발급 알림', occurredAt: '2026-12-27T15:40:00+09:00' },
    ];
  }
}
