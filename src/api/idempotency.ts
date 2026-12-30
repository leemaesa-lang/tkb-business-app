import * as Crypto from 'expo-crypto';

/**
 * Idempotency-Key 생성.
 * 쿠폰 사용 처리(redeem)처럼 중복 실행이 치명적인 요청에 사용합니다.
 * 같은 "시도"에 대해서는 같은 키를 재사용하고, 새 시도에는 새 키를 만듭니다.
 */
export function createIdempotencyKey(): string {
  return Crypto.randomUUID();
}

/** 재시도 가능한 형태로 키를 묶는 헬퍼 (버튼 연타·네트워크 재시도 시 동일 키 유지) */
export class IdempotencyAttempt {
  private key: string | null = null;

  /** 아직 키가 없으면 만들고, 있으면 그대로 반환 */
  current(): string {
    if (!this.key) this.key = createIdempotencyKey();
    return this.key;
  }

  /** 성공/취소 후 다음 시도를 위해 초기화 */
  reset(): void {
    this.key = null;
  }
}
