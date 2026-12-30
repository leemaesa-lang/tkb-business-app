import { API_MODE } from '../config';
import type { ExtendedApi } from './extendedApi';
import { HttpExtendedApi } from './httpExtendedApi';
import { HttpMerchantExtensionsApi } from './httpMerchantExtensionsApi';
import { MockExtendedApi } from './mockExtendedApi';
import type { MerchantExtensionsApi } from './merchantExtensionsApi';
import { ApiError } from './errors';

/**
 * 기존 화면 DTO를 위한 selector. 기본 API_MODE와 MockExtendedApi 동작은 유지합니다.
 */
export function createExtendedApi(): ExtendedApi {
  return API_MODE === 'http' ? new HttpExtendedApi() : new MockExtendedApi();
}

/**
 * 확정된 QA 확장 계약의 snake_case DTO 전용 factory.
 * mock 모드에서는 목업으로 대체하지 않고 명시적으로 fail-closed 처리합니다.
 */
export function createMerchantExtensionsApi(): MerchantExtensionsApi {
  if (API_MODE !== 'http') {
    throw new ApiError(501, 'UNKNOWN', '확정 QA API 사용에는 EXPO_PUBLIC_API_MODE=http 설정이 필요합니다.');
  }
  return new HttpMerchantExtensionsApi();
}
