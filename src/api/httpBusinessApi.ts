import { API_BASE_URL } from '../config';
import { HttpClient } from './httpClient';
import type { BusinessApi } from './businessApi';
import type { BusinessLoginResponse, BusinessRedemptionConfirmInput } from '../types';
import { ApiError } from './errors';
import { parseBusinessLogin } from './parsers';
import { tokenStore as defaultTokenStore, type TokenStore } from './tokenStore';
import type { TokenPair } from '../types';

function enc(v: string): string {
  return encodeURIComponent(v);
}

/**
 * 사업자 API 계약 v1.1 HTTP 클라이언트.
 * 이 클라이언트의 단위 테스트는 서버 endpoint 등록이나 실연동을 증명하지 않습니다.
 * - 계약에 지정된 로그인·redemption 확인 요청만 전송합니다.
 * - refresh endpoint가 계약에 없어 401 후 자동 갱신은 시도하지 않습니다.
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
        throw new Error('Token refresh endpoint is not defined by API contract v1.1');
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

  async logout(): Promise<void> {
    await this.tokens.clear();
  }

  private unconfirmedEndpoint(): never {
    throw new ApiError(501, 'UNKNOWN', '서버 API 계약이 확인되지 않아 요청을 보내지 않았습니다.');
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

  async listLedger(_storePublicId: string) {
    return this.unconfirmedEndpoint();
  }
}
