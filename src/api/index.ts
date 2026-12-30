import { API_MODE } from '../config';
import type { BusinessApi } from './businessApi';
import { HttpBusinessApi } from './httpBusinessApi';
import { MockBusinessApi } from './mockBusinessApi';
import { tokenStore } from './tokenStore';

/** 환경변수(EXPO_PUBLIC_API_MODE)에 따라 실API/목업을 선택합니다. */
export function createBusinessApi(): BusinessApi {
  return API_MODE === 'mock' ? new MockBusinessApi() : new HttpBusinessApi(tokenStore);
}

export type { BusinessApi } from './businessApi';
export { ApiError, defaultMessage } from './errors';
export type { ApiErrorCode } from './errors';
