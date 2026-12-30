import { API_MODE } from '../config';
import type { ExtendedApi } from './extendedApi';
import { MockExtendedApi } from './mockExtendedApi';

/**
 * 확장 API 선택.
 * 현재는 Mock만 구현되어 있습니다. 실서버 연동 시 HttpExtendedApi를 만들고
 * 여기서 API_MODE에 따라 분기합니다 (화면 코드는 변경 없음).
 */
export function createExtendedApi(): ExtendedApi {
  void API_MODE;
  return new MockExtendedApi();
}
