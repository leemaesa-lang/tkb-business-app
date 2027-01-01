export interface TokenStore {
  getAccessToken(): Promise<string | null>;
  getRefreshToken(): Promise<string | null>;
  saveTokens(accessToken: string, refreshToken?: string): Promise<void>;
  clear(): Promise<void>;
}

/** 토큰은 앱 실행 메모리에만 보관하며 새로고침 후 복원하지 않습니다. */
export class MemoryTokenStore implements TokenStore {
  private access: string | null = null;
  private refresh: string | null = null;

  async getAccessToken() {
    return this.access;
  }

  async getRefreshToken() {
    return this.refresh;
  }

  async saveTokens(accessToken: string, refreshToken?: string) {
    this.access = accessToken;
    this.refresh = refreshToken ?? null;
  }

  async clear() {
    this.access = null;
    this.refresh = null;
  }
}

export const tokenStore: TokenStore = new MemoryTokenStore();
