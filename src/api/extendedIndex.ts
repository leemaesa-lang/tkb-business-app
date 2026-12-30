import { API_MODE } from '../config';
import type { ExtendedApi } from './extendedApi';
import { HttpExtendedApi } from './httpExtendedApi';
import { MockExtendedApi } from './mockExtendedApi';

/**
 * 확장 API 선택.
 * HTTP 모드는 계약 초안에 명시된 경로만 사용하며, 기본 API_MODE는 config.ts에 유지합니다.
 */
export function createExtendedApi(): ExtendedApi {
  return API_MODE === 'http' ? new HttpExtendedApi() : new MockExtendedApi();
}
