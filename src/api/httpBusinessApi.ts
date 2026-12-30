import { API_BASE_URL } from '../config';
import { HttpClient } from './httpClient';
import type { BusinessApi } from './businessApi';
import type {
  BusinessLoginResponse,
  BusinessRedemptionConfirmInput,
  BusinessRedemptionConfirmResponse,
  LegacyBusinessCoupon,
  LegacyBusinessCouponCreateResponse,
  LegacyBusinessCouponPublishResponse,
  LegacyBusinessCouponStatus,
  TokenPair,
} from '../types';
import { ApiError } from './errors';
import { parseBusinessLogin } from './parsers';
import { tokenStore as defaultTokenStore, type TokenStore } from './tokenStore';

function enc(v: string): string {
  return encodeURIComponent(v);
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
    typeof item.merchant_ref !== 'string' ||
    typeof item.title !== 'string' ||
    typeof item.status !== 'string' ||
    typeof item.created_at !== 'string'
  ) {
    throw new TypeError('Invalid legacy coupon response');
  }
  return {
    id: item.id as number,
    merchant_ref: item.merchant_ref,
    title: item.title,
    status: item.status as LegacyBusinessCouponStatus,
    created_at: item.created_at,
  };
}

/**
 * QA 서버에서 확인된 사업자 API만 전송합니다.
 * 미확정 store-scoped 경로와 claim 기반 redeem은 요청 전에 차단합니다.
 */
export class HttpBusinessApi implements BusinessApi {
  private readonly client: HttpClient;
  private readonly tokens: TokenStore;

  constructor(tokenStore: TokenStore = defaultTokenStore, baseUrl: string = API_BASE_URL) {
    this.tokens = tokenStore;
    this.client = new HttpClient({
      baseUrl,
      tokenStore,
      onRefreshToken: async () => {
        throw new Error('Token refresh endpoint is not defined by the QA API contract');
      },
    });
  }

  async login(email: string, password: string): Promise<TokenPair> {
    const raw = await this.client.request<BusinessLoginResponse>('/api/v1/business/auth/login', {
      method: 'POST',
      skipAuth: true,
      body: { login_id: email, password },
    });
    const pair = parseBusinessLogin(raw);
    await this.tokens.saveTokens(pair.accessToken, pair.refreshToken);
    return pair;
  }

  async logout(): Promise<void> {
    await this.tokens.clear();
  }

  async listLegacyCoupons(): Promise<LegacyBusinessCoupon[]> {
    const raw = asRecord(await this.client.request<unknown>('/api/coupons'), 'legacy coupon list');
    if (!Array.isArray(raw.coupons)) throw new TypeError('Invalid legacy coupon list response');
    return raw.coupons.map(parseLegacyCoupon);
  }

  async createLegacyCoupon(title: string): Promise<LegacyBusinessCouponCreateResponse> {
    const normalizedTitle = title.trim();
    if (!normalizedTitle || normalizedTitle.length > 120) {
      throw new TypeError('title must contain 1 to 120 characters');
    }
    const raw = asRecord(await this.client.request<unknown>('/api/coupons', {
      method: 'POST',
      body: { title: normalizedTitle },
    }), 'legacy coupon creation');
    if (!Number.isSafeInteger(raw.id) || (raw.id as number) <= 0 || raw.status !== 'draft') {
      throw new TypeError('Invalid legacy coupon creation response');
    }
    return { id: raw.id as number, status: 'draft' };
  }

  async publishLegacyCoupon(id: number): Promise<LegacyBusinessCouponPublishResponse> {
    if (!Number.isSafeInteger(id) || id <= 0) throw new TypeError('coupon id must be a positive integer');
    const raw = asRecord(await this.client.request<unknown>(`/api/coupons/${id}/publish`, {
      method: 'POST',
    }), 'legacy coupon publication');
    if (raw.status !== 'published') throw new TypeError('Invalid legacy coupon publication response');
    return { status: 'published' };
  }

  private unconfirmedEndpoint(): never {
    throw new ApiError(501, 'UNKNOWN', 'QA 서버에서 경로와 DTO가 확인되지 않아 요청을 보내지 않았습니다.');
  }

  async listStores() {
    return this.unconfirmedEndpoint();
  }

  async listCoupons(_storePublicId: string) {
    return this.unconfirmedEndpoint();
  }

  async listClaims(_storePublicId: string, _couponPublicId: string) {
    return this.unconfirmedEndpoint();
  }

  async redeemCoupon(_input: {
    storePublicId: string;
    couponPublicId: string;
    claimPublicId: string;
    pin: string;
    idempotencyKey: string;
  }): Promise<import('../types').RedeemResult> {
    return this.unconfirmedEndpoint();
  }

  async confirmRedemption(input: BusinessRedemptionConfirmInput): Promise<BusinessRedemptionConfirmResponse> {
    const redemptionId = input.redemptionId.trim();
    const verificationCode = input.verificationCode.trim();
    const idempotencyKey = input.idempotencyKey.trim();
    if (!redemptionId) throw new TypeError('redemptionId is required');
    if (!/^[A-Z2-7]{8}$/.test(verificationCode)) {
      throw new TypeError('verificationCode must contain eight base32 characters');
    }
    if (!/^\d{4}$/.test(input.storePin)) throw new TypeError('storePin must contain four digits');
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idempotencyKey)) {
      throw new TypeError('Idempotency-Key must be a UUID');
    }

    const raw = asRecord(await this.client.request<unknown>(
      `/api/v1/business/redemptions/${enc(redemptionId)}/confirm`,
      {
        method: 'POST',
        body: { verification_code: verificationCode, store_pin: input.storePin },
        idempotencyKey,
      },
    ), 'redemption confirmation');
    const redemption = asRecord(raw.redemption, 'redemption confirmation');
    if (
      redemption.id !== redemptionId ||
      !Number.isSafeInteger(redemption.consumer_coupon_id) ||
      redemption.status !== 'redeemed' ||
      typeof redemption.redeemed_at !== 'string'
    ) {
      throw new TypeError('Invalid redemption confirmation response');
    }
    return {
      redemption: {
        id: redemption.id,
        consumer_coupon_id: redemption.consumer_coupon_id as number,
        status: 'redeemed',
        redeemed_at: redemption.redeemed_at,
      },
    };
  }

  async listLedger(_storePublicId: string) {
    return this.unconfirmedEndpoint();
  }
}
