import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * 토큰 저장소 추상화.
 * - 네이티브(Android/iOS): expo-secure-store (Keychain/Keystore)
 * - 웹 미리보기: localStorage (개발 편의용 폴백)
 */
export interface TokenStore {
  getAccessToken(): Promise<string | null>;
  getRefreshToken(): Promise<string | null>;
  saveTokens(accessToken: string, refreshToken?: string): Promise<void>;
  clear(): Promise<void>;
}

const ACCESS_KEY = 'tkb.accessToken';
const REFRESH_KEY = 'tkb.refreshToken';

class SecureTokenStore implements TokenStore {
  async getAccessToken() {
    return SecureStore.getItemAsync(ACCESS_KEY);
  }
  async getRefreshToken() {
    return SecureStore.getItemAsync(REFRESH_KEY);
  }
  async saveTokens(accessToken: string, refreshToken?: string) {
    await SecureStore.setItemAsync(ACCESS_KEY, accessToken);
    if (refreshToken) await SecureStore.setItemAsync(REFRESH_KEY, refreshToken);
    else await SecureStore.deleteItemAsync(REFRESH_KEY);
  }
  async clear() {
    await SecureStore.deleteItemAsync(ACCESS_KEY);
    await SecureStore.deleteItemAsync(REFRESH_KEY);
  }
}

class WebTokenStore implements TokenStore {
  async getAccessToken() {
    return globalThis.localStorage?.getItem(ACCESS_KEY) ?? null;
  }
  async getRefreshToken() {
    return globalThis.localStorage?.getItem(REFRESH_KEY) ?? null;
  }
  async saveTokens(accessToken: string, refreshToken?: string) {
    globalThis.localStorage?.setItem(ACCESS_KEY, accessToken);
    if (refreshToken) globalThis.localStorage?.setItem(REFRESH_KEY, refreshToken);
    else globalThis.localStorage?.removeItem(REFRESH_KEY);
  }
  async clear() {
    globalThis.localStorage?.removeItem(ACCESS_KEY);
    globalThis.localStorage?.removeItem(REFRESH_KEY);
  }
}

/** 메모리 저장소 (단위 테스트용) */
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

export const tokenStore: TokenStore =
  Platform.OS === 'web' ? new WebTokenStore() : new SecureTokenStore();
