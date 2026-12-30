import { API_BASE_URL } from '../config';
import { HttpClient } from './httpClient';
import type { BusinessApi } from './businessApi';
import type { BusinessLoginResponse, BusinessRedemptionConfirmInput } from '../types';
import {
  parseClaims,
  parseCoupons,
  parseLedger,
  parseBusinessLogin,
  parseRedeemResult,
  parseStores,
  parseTokenPair,
} from './parsers';
import { tokenStore as defaultTokenStore, type TokenStore } from './tokenStore';
import type { TokenPair } from '../types';

function enc(v: string): string {
  return encodeURIComponent(v);
}

/**
 * 실제 서버(biz.tkb.ai.kr) 연동 구현.
 * 경로는 docs/API_CONTRACT.md 의 계약을 따릅니다.
 * - 로그인/갱신은 인증 헤더 없이 호출하고, 이후 요청은 Bearer 토큰을 붙입니다.
 * - 401 발생 시 refresh 토큰으로 1회 갱신 후 재시도합니다 (HttpClient).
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
        const rt = await this.tokens.getRefreshToken();
        if (!rt) throw new Error('no refresh token');
        const pair = await this.refresh(rt);
        await this.tokens.saveTokens(pair.accessToken, pair.refreshToken);
      },
    });
  }

  async login(email: string, password: string): Promise<TokenPair> {
    const raw = await this.client.request<BusinessLoginResponse>('/api/v1/business/auth/login', {
      method: 'POST',
      skipAuth: true,
      body: { email, password },
    });
    const pair = parseBusinessLogin(raw);
    await this.tokens.saveTokens(pair.accessToken, pair.refreshToken);
    return pair;
  }

  async refresh(refreshToken: string): Promise<TokenPair> {
    const raw = await this.client.request<unknown>('/api/v1/business/auth/refresh', {
      method: 'POST',
      skipAuth: true,
      body: { refreshToken },
    });
    return parseTokenPair(raw);
  }

  async logout(): Promise<void> {
    try {
      await this.client.request('/api/v1/business/auth/logout', { method: 'POST' });
    } catch {
      // 서버 로그아웃 실패는 무시 — 로컬 토큰 제거가 우선
    } finally {
      await this.tokens.clear();
    }
  }

  async listStores() {
    const raw = await this.client.request<unknown>('/api/v1/business/stores');
    return parseStores(raw);
  }

  async listCoupons(storePublicId: string) {
    const raw = await this.client.request<unknown>(
      `/api/v1/business/stores/${enc(storePublicId)}/coupons`,
    );
    return parseCoupons(raw);
  }

  async listClaims(storePublicId: string, couponPublicId: string) {
    const raw = await this.client.request<unknown>(
      `/api/v1/business/stores/${enc(storePublicId)}/coupons/${enc(couponPublicId)}/claims`,
    );
    return parseClaims(raw);
  }

  async redeemCoupon(input: {
    storePublicId: string;
    couponPublicId: string;
    claimPublicId: string;
    pin: string;
    idempotencyKey: string;
  }): Promise<import('../types').RedeemResult> {
    const raw = await this.client.request<unknown>(
      `/api/v1/business/stores/${enc(input.storePublicId)}/coupons/${enc(input.couponPublicId)}/claims/${enc(input.claimPublicId)}/redeem`,
      {
        method: 'POST',
        body: { pin: input.pin },
        idempotencyKey: input.idempotencyKey,
      },
    );
    return parseRedeemResult(raw);
  }

  async confirmRedemption(input: BusinessRedemptionConfirmInput): Promise<unknown> {
    if (!input.redemptionId.trim()) throw new TypeError('redemptionId is required');
    if (!/^\d{4}$/.test(input.storePin)) throw new TypeError('storePin must contain four digits');
    if (!input.idempotencyKey.trim()) throw new TypeError('Idempotency-Key is required');

    return this.client.request<unknown>(
      `/api/v1/business/redemptions/${enc(input.redemptionId)}/confirm`,
      {
        method: 'POST',
        body: { store_pin: input.storePin },
        idempotencyKey: input.idempotencyKey.trim(),
      },
    );
  }

  async listLedger(storePublicId: string) {
    const raw = await this.client.request<unknown>(
      `/api/v1/business/stores/${enc(storePublicId)}/ledger`,
    );
    return parseLedger(raw);
  }
}
