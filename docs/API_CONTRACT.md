# 사업자 앱 API 계약

- 앱 식별자: `kr.co.tinkerbell.mpjd`
- 기본 API 호스트: `biz.tkb.ai.kr` (`EXPO_PUBLIC_API_BASE_URL`로 설정)
- 서버 기준: `leemaesa-lang/tkb-v2-api`의 `qa-isolated-coupon-api-20261230`, 확인 시점 HEAD `d2d81db05de309c53ee694ff1b8ebee627f1d3f0`
- 이 문서는 QA 브랜치 소스 계약을 기록합니다. 운영 서버에 반영되었거나 실제 서비스에서 통신이 성공했다는 뜻은 아닙니다.

## 확인된 사업자 API

### 로그인

`POST /api/v1/business/auth/login`

요청 본문:

```json
{ "login_id": "사업자 로그인 ID", "password": "사용자 입력 비밀번호" }
```

성공 응답:

```json
{ "access_token": "<access token>", "token_type": "Bearer", "expires_in": 900 }
```

로그인 API는 HTTPS 프록시 조건을 확인합니다. 앱은 `Authorization: Bearer <access_token>`으로 인증합니다. refresh token·refresh 경로와 서버 logout 경로는 없습니다. 앱 로그아웃은 로컬 토큰만 지웁니다.

### 기존 쿠폰 목록

`GET /api/coupons`

Bearer 인증이 필요합니다. JWT의 `merchant_ref` 소유 범위만 반환하며 `X-Merchant-Ref`를 요구하지 않습니다.

```json
{
  "coupons": [
    { "id": 2, "merchant_ref": "merchant-ref", "title": "쿠폰 제목", "status": "draft", "created_at": "2026-12-30 12:00:00" }
  ]
}
```

이 legacy DTO의 `id`는 정수이며 `status`는 서버가 반환하는 원문 상태입니다. 공개 매장 ID나 할인·혜택·기간·수량 필드는 제공하지 않습니다.

### 쿠폰 초안 생성 및 게시

초안 생성:

```http
POST /api/coupons
Authorization: Bearer <access_token>
Content-Type: application/json
```

```json
{ "title": "1~120자 제목" }
```

성공 응답은 HTTP `201`과 `{ "id": 3, "status": "draft" }`입니다. 제목 외 확장 필드는 저장되지 않습니다.

게시:

```http
POST /api/coupons/{numericId}/publish
Authorization: Bearer <access_token>
```

성공 응답은 `{ "status": "published" }`입니다. 이미 게시된 항목은 같은 성공 응답을 돌려줍니다. 서버에는 쿠폰 `PATCH`, `PUT`, `DELETE` 경로가 없습니다.

### Redemption 확인

`POST /api/v1/business/redemptions/{redemptionId}/confirm`

```http
Authorization: Bearer <access_token>
Idempotency-Key: <표준 UUID>
Content-Type: application/json
```

```json
{ "verification_code": "8자리 코드", "store_pin": "4자리 숫자" }
```

성공 응답:

```json
{
  "redemption": {
    "id": "rdm_...",
    "consumer_coupon_id": 17,
    "status": "redeemed",
    "redeemed_at": "2026-12-30T12:00:00+09:00"
  }
}
```

확인 코드는 소비자 API `POST /api/consumer/me/coupons/{claimId}/redemption-intents` 응답의 `redemption.verification_code`에서 옵니다. 같은 응답의 `redemption.id`를 확인 경로에 사용합니다. 기존 claim ID를 redemption ID로 대신 사용하지 않습니다.

## 공통 오류 처리

로그인과 redemption 확인은 `{ "error": { "code": "...", "message": "..." } }` 형식을 사용합니다. legacy 쿠폰 경로는 `{ "error": "..." }` 형식입니다. HTTP 클라이언트는 두 형식에서 상태 코드와 서버 오류 코드를 보존하며, `401`, `403`, `404`, `409`, `503`을 앱 오류로 분류합니다.

## 현재 앱에서 차단하는 기능

QA 브랜치에는 다음 경로가 없습니다. HTTP 확장 어댑터는 인증 후에도 이 경로로 요청을 보내지 않고 `501`로 중단합니다.

- 매장 목록, 공개 매장 ID, 매장별 쿠폰·청구 조회
- claim ID 기반 사업자 redeem (`/api/merchant/coupon-claims/{id}/redeem`은 `410` 응답)
- 쿠폰 수정·중단·삭제, 혜택·할인·기간·수량 저장
- 캠페인·예약·지원자·지갑·알림·매장 프로필·구성원·PIN 변경·문의·채팅
- refresh token 갱신 및 서버 logout

따라서 현재 앱 화면에서 매장을 선택하거나 claim을 조회해 곧바로 redemption 확인으로 이어지는 흐름은 완성되지 않았습니다. 서버 응답에 없는 매장 ID·청구 DTO·redemption 연결값은 만들지 않습니다. 로그인 뒤 매장 목록 API가 없으면 토큰을 정리하고 로그인 화면에 제한 사유를 표시합니다.

`API_MODE` 기본값은 바꾸지 않았습니다. mock 모드 데이터는 이 변경에서 추가하거나 복구하지 않았습니다. 타입 검사와 단위 테스트는 HTTP 요청 DTO 및 차단 동작만 검증하며 QA 서버의 실행 상태를 증명하지 않습니다.
