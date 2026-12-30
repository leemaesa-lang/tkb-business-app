/**
 * 매장 공용 쿠폰 비밀번호 공유 상태.
 * 설정에서 비밀번호를 바꾸면 쿠폰 사용 처리 화면에도 즉시 반영됩니다.
 * (실서버 연동 시에는 서버의 매장 비밀번호와 동기화됩니다.)
 */
let currentPin = '1234';

export function getCouponPin(): string {
  return currentPin;
}

export function setCouponPin(pin: string): void {
  currentPin = pin;
}
