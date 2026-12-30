/**
 * 앱 환경 설정.
 *
 * 비밀키·서버 경로는 코드에 하드코딩하지 않고 환경변수(.env)로만 주입합니다.
 * - EXPO_PUBLIC_API_MODE      : 'http' (실제 API) | 'mock' (앱 내부 목업)
 * - EXPO_PUBLIC_API_BASE_URL  : API 호스트 (기본값 biz.tkb.ai.kr)
 */
export type ApiMode = 'http' | 'mock';

const rawMode = process.env.EXPO_PUBLIC_API_MODE;
// 내부 배포(미리보기·게시)는 목업이 기본값입니다. 실제 API는 명시적으로 http를 지정할 때만 사용합니다.
export const API_MODE: ApiMode = rawMode === 'http' ? 'http' : 'mock';
export const IS_MOCK_MODE = API_MODE === 'mock';

export const API_BASE_URL: string =
  process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://biz.tkb.ai.kr';

/** 브랜드/호스트 기준 (문서·표시용) */
export const BRAND_HOST = 'biz.tkb.ai.kr';
export const PACKAGE_ID = 'kr.co.tinkerbell.mpjd';
