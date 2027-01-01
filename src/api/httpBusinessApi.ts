import { API_BASE_URL } from '../config';
import { HttpClient } from './httpClient';
import type { BusinessApi } from './businessApi';
import type {
  BusinessLoginResponse,
  BusinessRedemptionConfirmInput,
  BusinessRedemptionConfirmResponse,
  CouponCreateInput,
  LegacyBusinessCoupon,
  LegacyBusinessCouponCreateResponse,
  LegacyBusinessCouponPublishResponse,
  LegacyBusinessCouponStatus,
  TokenPair,
} from '../types';
import { ApiError } from './errors';
import { parseBusinessLogin, parseClaims, parseCoupons, parseLedger, parseRedeemResult, parseStores } from './parsers';
import { tokenStore as defaultTokenStore, type TokenStore } from './tokenStore';
import { hasOfficialRegionCode } from '../domain/regions';

function enc(v: string): string {
  return encodeURIComponent(v);
}

function validateTargetRegionCodes(codes: unknown): asserts codes is string[] {
  if (!Array.isArray(codes) || codes.length === 0 || codes.length > 4000) {
    throw new TypeError('targetRegionCodes must contain 1 to 4000 official region codes');
  }
  const seen = new Set<string>();
  for (const code of codes) {
    if (typeof code !== 'string' || !/^[0-9]{10}$/.test(code) || !hasOfficialRegionCode(code) || seen.has(code)) {
      throw new TypeError('targetRegionCodes must contain unique official 10-digit region codes');
    }
    seen.add(code);
  }
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`Invalid ${label} response`);
  }
  return value as Record<string, unknown>;
}

function parseLegacyCoupon(value: unknown): LegacyBusinessCoupon {
  const item = asRecord(value, 'legacy coupon');
  if (
    !Number.isSafeInteger(item.id) || (item.id as number) <= 0 ||
    typeof item.merchant_ref !== 'string' || typeof item.title !== 'string' ||
    typeof item.status !== 'string' || typeof item.created_at !== 'string'
  ) throw new TypeError('Invalid legacy coupon response');
  return {
    id: item.id as number,
    merchant_ref: item.merchant_ref,
    title: item.title,
    status: item.status as LegacyBusinessCouponStatus,
    created_at: item.created_at,
  };
}

/** Authenticated adapter for the store-scoped v2 business API. */
export class HttpBusinessApi implements BusinessApi {
  private readonly client: HttpClient;
  private readonly tokens: TokenStore;

  constructor(tokenStore: TokenStore = defaultTokenStore, baseUrl: string = API_BASE_URL) {
    this.tokens = tokenStore;
    this.client = new HttpClient({
      baseUrl,
      tokenStore,
      onRefreshToken: async () => {
        const refreshToken = await this.tokens.getRefreshToken();
        if (!refreshToken) throw new Error('Refresh token unavailable');
        const raw = asRecord(await this.client.request<unknown>('/api/v1/business/auth/refresh', {
          method: 'POST', skipAuth: true, body: { refreshToken },
        }), 'token refresh');
        if (typeof raw.accessToken !== 'string' || typeof raw.refreshToken !== 'string') {
          throw new TypeError('Invalid token refresh response');
        }
        await this.tokens.saveTokens(raw.accessToken, raw.refreshToken);
      },
    });
  }

  async login(email: string, password: string): Promise<TokenPair> {
    const raw = await this.client.request<BusinessLoginResponse>('/api/v1/business/auth/login', {
      method: 'POST', skipAuth: true, body: { email, password },
    });
    const pair = parseBusinessLogin(raw);
    if (!pair.refreshToken) throw new TypeError('Invalid business login refresh token');
    await this.tokens.saveTokens(pair.accessToken, pair.refreshToken);
    return pair;
  }

  async logout(): Promise<void> {
    try {
      await this.client.request('/api/v1/business/auth/logout', { method: 'POST' });
    } finally {
      await this.tokens.clear();
    }
  }

  async listStores() {
    const raw = await this.client.request<unknown>('/api/v1/business/stores');
    if (!Array.isArray(raw)) throw new TypeError('Invalid store list response');
    return parseStores(raw);
  }

  async listCoupons(storePublicId: string) {
    const raw = asRecord(await this.client.request<unknown>(
      `/api/v1/business/stores/${enc(storePublicId)}/coupons`,
    ), 'coupon list');
    if (!Array.isArray(raw.coupons)) throw new TypeError('Invalid coupon list response');
    return parseCoupons(raw.coupons);
  }

  async createCoupon(storePublicId: string, input: CouponCreateInput) {
    validateTargetRegionCodes(input.targetRegionCodes);
    const raw = asRecord(await this.client.request<unknown>(
      `/api/v1/business/stores/${enc(storePublicId)}/coupons`, { method: 'POST', body: input },
    ), 'coupon creation');
    if (typeof raw.couponPublicId !== 'string' || raw.status !== 'draft') {
      throw new TypeError('Invalid coupon creation response');
    }
    const coupons = parseCoupons([raw]);
    if (coupons.length !== 1 || coupons[0].couponPublicId !== raw.couponPublicId) {
      throw new TypeError('Invalid coupon creation response');
    }
    return coupons[0];
  }

  async publishCoupon(storePublicId: string, couponPublicId: string, idempotencyKey: string) {
    if (!idempotencyKey.trim()) throw new TypeError('Idempotency-Key is required');
    const raw = asRecord(await this.client.request<unknown>(
      `/api/v1/business/stores/${enc(storePublicId)}/coupons/${enc(couponPublicId)}/publish`,
      { method: 'POST', idempotencyKey },
    ), 'coupon publication');
    if (raw.couponPublicId !== couponPublicId || raw.status !== 'published') {
      throw new TypeError('Invalid coupon publication response');
    }
    return { couponPublicId, status: 'published' };
  }

  async setCouponPin(storePublicId: string, pin: string): Promise<void> {
    if (!/^\d{4}$/.test(pin)) throw new TypeError('PIN must contain four digits');
    const raw = asRecord(await this.client.request<unknown>(
      `/api/v1/business/stores/${enc(storePublicId)}/coupon-pin`, { method: 'POST', body: { pin } },
    ), 'coupon PIN update');
    if (raw.updated !== true) throw new TypeError('Coupon PIN update was not confirmed');
  }

  async listClaims(storePublicId: string, couponPublicId: string) {
    const raw = await this.client.request<unknown>(
      `/api/v1/business/stores/${enc(storePublicId)}/coupons/${enc(couponPublicId)}/claims`,
    );
    if (!Array.isArray(raw)) throw new TypeError('Invalid coupon claims response');
    return parseClaims(raw);
  }

  async redeemCoupon(input: {
    storePublicId: string;
    couponPublicId: string;
    claimPublicId: string;
    pin: string;
    idempotencyKey: string;
  }): Promise<import('../types').RedeemResult> {
    if (!/^\d+$/.test(input.claimPublicId)) throw new TypeError('claimPublicId must be numeric');
    if (!/^\d{4}$/.test(input.pin)) throw new TypeError('PIN must contain four digits');
    const raw = await this.client.request<unknown>(
      `/api/v1/business/stores/${enc(input.storePublicId)}/coupons/${enc(input.couponPublicId)}/claims/${enc(input.claimPublicId)}/redeem`,
      { method: 'POST', body: { pin: input.pin }, idempotencyKey: input.idempotencyKey },
    );
    const result = parseRedeemResult(raw);
    if (result.claimPublicId !== input.claimPublicId || result.couponPublicId !== input.couponPublicId ||
        result.status !== 'redeemed' || !result.redeemedAt) {
      throw new TypeError('Invalid coupon redemption response');
    }
    return result;
  }

  async listLegacyCoupons(): Promise<LegacyBusinessCoupon[]> {
    const raw = asRecord(await this.client.request<unknown>('/api/coupons'), 'legacy coupon list');
    if (!Array.isArray(raw.coupons)) throw new TypeError('Invalid legacy coupon list response');
    return raw.coupons.map(parseLegacyCoupon);
  }

  async createLegacyCoupon(title: string): Promise<LegacyBusinessCouponCreateResponse> {
    const normalizedTitle = title.trim();
    if (!normalizedTitle || normalizedTitle.length > 120) throw new TypeError('title must contain 1 to 120 characters');
    const raw = asRecord(await this.client.request<unknown>('/api/coupons', {
      method: 'POST', body: { title: normalizedTitle },
    }), 'legacy coupon creation');
    if (!Number.isSafeInteger(raw.id) || (raw.id as number) <= 0 || raw.status !== 'draft') {
      throw new TypeError('Invalid legacy coupon creation response');
    }
    return { id: raw.id as number, status: 'draft' };
  }

  async publishLegacyCoupon(id: number): Promise<LegacyBusinessCouponPublishResponse> {
    if (!Number.isSafeInteger(id) || id <= 0) throw new TypeError('coupon id must be a positive integer');
    const raw = asRecord(await this.client.request<unknown>(`/api/coupons/${id}/publish`, { method: 'POST' }), 'legacy coupon publication');
    if (raw.status !== 'published') throw new TypeError('Invalid legacy coupon publication response');
    return { status: 'published' };
  }

  async confirmRedemption(input: BusinessRedemptionConfirmInput): Promise<BusinessRedemptionConfirmResponse> {
    const redemptionId = input.redemptionId.trim();
    const verificationCode = input.verificationCode.trim();
    const idempotencyKey = input.idempotencyKey.trim();
    if (!redemptionId) throw new TypeError('redemptionId is required');
    if (!/^[A-Z2-7]{8}$/.test(verificationCode)) throw new TypeError('verificationCode must contain eight base32 characters');
    if (!/^\d{4}$/.test(input.storePin)) throw new TypeError('storePin must contain four digits');
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idempotencyKey)) {
      throw new TypeError('Idempotency-Key must be a UUID');
    }
    const raw = asRecord(await this.client.request<unknown>(
      `/api/v1/business/redemptions/${enc(redemptionId)}/confirm`, {
        method: 'POST', body: { verification_code: verificationCode, store_pin: input.storePin }, idempotencyKey,
      },
    ), 'redemption confirmation');
    const redemption = asRecord(raw.redemption, 'redemption confirmation');
    if (redemption.id !== redemptionId || !Number.isSafeInteger(redemption.consumer_coupon_id) ||
        redemption.status !== 'redeemed' || typeof redemption.redeemed_at !== 'string') {
      throw new TypeError('Invalid redemption confirmation response');
    }
    return { redemption: {
      id: redemption.id, consumer_coupon_id: redemption.consumer_coupon_id as number,
      status: 'redeemed', redeemed_at: redemption.redeemed_at,
    } };
  }

  async listLedger(storePublicId: string) {
    const raw = await this.client.request<unknown>(`/api/v1/business/stores/${enc(storePublicId)}/ledger`);
    if (!Array.isArray(raw)) throw new TypeError('Invalid ledger response');
    return parseLedger(raw);
  }
}
