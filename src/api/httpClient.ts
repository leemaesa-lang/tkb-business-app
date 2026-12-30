import { ApiError, codeFromStatus, defaultMessage } from './errors';
import type { TokenStore } from './tokenStore';

export interface HttpClientOptions {
  baseUrl: string;
  tokenStore: TokenStore;
  /** 토큰 갱신 콜백. 실패하면 예외를 던져야 합니다. */
  onRefreshToken: () => Promise<void>;
  fetchFn?: typeof fetch;
}

interface RequestOpts {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Authorization 헤더를 붙이지 않음 (로그인/갱신 등) */
  skipAuth?: boolean;
  /** 멱등성 키 (redeem 등 중복 방지 필수 요청) */
  idempotencyKey?: string;
}

/**
 * 얇은 fetch 래퍼.
 * - Access 토큰 자동 첨부
 * - 401 시 refresh 1회 시도 후 재요청, 그래도 실패하면 UNAUTHORIZED
 * - 에러 응답은 ApiError(status/code)로 변환 (401/403/404/409/503 구분)
 */
export class HttpClient {
  private readonly baseUrl: string;
  private readonly tokenStore: TokenStore;
  private readonly onRefreshToken: () => Promise<void>;
  private readonly fetchFn: typeof fetch;

  constructor(opts: HttpClientOptions) {
    this.baseUrl = opts.baseUrl.replace(/\/+$/, '');
    this.tokenStore = opts.tokenStore;
    this.onRefreshToken = opts.onRefreshToken;
    this.fetchFn = opts.fetchFn ?? fetch;
  }

  async request<T>(path: string, opts: RequestOpts = {}): Promise<T> {
    try {
      return await this.doRequest<T>(path, opts);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'UNAUTHORIZED' && !opts.skipAuth) {
        // 토큰 갱신 후 1회 재시도
        try {
          await this.onRefreshToken();
        } catch {
          throw err;
        }
        return this.doRequest<T>(path, opts);
      }
      throw err;
    }
  }

  private async doRequest<T>(path: string, opts: RequestOpts): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (opts.idempotencyKey) headers['Idempotency-Key'] = opts.idempotencyKey;
    if (!opts.skipAuth) {
      const token = await this.tokenStore.getAccessToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }

    let res: Response;
    try {
      res = await this.fetchFn(`${this.baseUrl}${path}`, {
        method: opts.method ?? 'GET',
        headers,
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      });
    } catch {
      throw new ApiError(0, 'NETWORK_ERROR', defaultMessage('NETWORK_ERROR'));
    }

    if (res.status === 204) return undefined as T;

    const text = await res.text();
    let json: unknown = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
    }

    if (!res.ok) {
      const code = codeFromStatus(res.status);
      const root = json && typeof json === 'object' ? (json as Record<string, unknown>) : {};
      const nestedError = root.error && typeof root.error === 'object'
        ? (root.error as Record<string, unknown>)
        : {};
      const legacyError = typeof root.error === 'string' ? root.error : undefined;
      const codeValue = nestedError.code ?? root.code ?? legacyError;
      const messageValue = nestedError.message ?? root.message;
      const serverCode = typeof codeValue === 'string' ? codeValue : undefined;
      const serverMsg = typeof messageValue === 'string' ? messageValue : undefined;
      throw new ApiError(res.status, code, serverMsg ?? defaultMessage(code), serverCode);
    }

    return json as T;
  }
}
