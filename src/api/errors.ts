/** API 에러 분류. 화면은 status/code 로 분기하고, 서버 원문은 그대로 노출하지 않습니다. */
export type ApiErrorCode =
  | 'UNAUTHORIZED' // 401 — 토큰 만료/미인증 → 재로그인 안내
  | 'FORBIDDEN' // 403 — 해당 매장 접근 권한 없음
  | 'NOT_FOUND' // 404 — 쿠폰/청구를 찾을 수 없음
  | 'CONFLICT' // 409 — 이미 사용 처리됨 등 중복 요청
  | 'SERVICE_UNAVAILABLE' // 503 — 서버 점검/일시 장애 → 잠시 후 재시도
  | 'NETWORK_ERROR' // 통신 실패
  | 'UNKNOWN';

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly serverCode?: string;

  constructor(status: number, code: ApiErrorCode, message: string, serverCode?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.serverCode = serverCode;
  }
}

export function codeFromStatus(status: number): ApiErrorCode {
  switch (status) {
    case 401:
      return 'UNAUTHORIZED';
    case 403:
      return 'FORBIDDEN';
    case 404:
      return 'NOT_FOUND';
    case 409:
      return 'CONFLICT';
    case 503:
      return 'SERVICE_UNAVAILABLE';
    default:
      return 'UNKNOWN';
  }
}

/** 화면 표시용 기본 문구 (status 기준) */
export function defaultMessage(code: ApiErrorCode): string {
  switch (code) {
    case 'UNAUTHORIZED':
      return '로그인이 만료되었습니다. 다시 로그인해 주세요.';
    case 'FORBIDDEN':
      return '해당 매장에 접근할 권한이 없습니다.';
    case 'NOT_FOUND':
      return '찾을 수 없는 쿠폰이거나 이미 종료된 항목입니다.';
    case 'CONFLICT':
      return '이미 처리된 요청입니다.';
    case 'SERVICE_UNAVAILABLE':
      return '서버가 일시적으로 불안정합니다. 잠시 후 다시 시도해 주세요.';
    case 'NETWORK_ERROR':
      return '네트워크에 연결할 수 없습니다. 연결 상태를 확인해 주세요.';
    default:
      return '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.';
  }
}
