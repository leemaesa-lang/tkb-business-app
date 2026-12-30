# 사업자 앱 API 계약 v1.1

- 앱 식별자: `kr.co.tinkerbell.mpjd`
- 기본 API 호스트: `biz.tkb.ai.kr` (`EXPO_PUBLIC_API_BASE_URL`로 설정)
- 이 문서는 **클라이언트가 구현하는 v1.1 형식**과 **서버에서 확인된 지원 범위**를 구분합니다. 클라이언트 테스트 통과는 운영 서버 구현 또는 E2E 성공을 뜻하지 않습니다.

## 지원 상태

현재 확인 대상으로 고정된 v1.1 요청은 로그인과 redemption 확인입니다. 기준 서버 코드에서는 두 경로의 구현이 확인되지 않았으므로, 이 계약을 운영 서버가 지원한다고 간주하지 않습니다. 로그인·redemption 확인 외 경로, 토큰 갱신, 서버 로그아웃은 계약이 확인될 때까지 클라이언트에서 호출하지 않습니다.

특히 기존 claim ID와 v1.1 redemption ID의 관계는 정의되어 있지 않습니다. 기존 claim 기반 redeem 화면을 v1.1 redemption 확인과 연결하거나 ID를 서로 바꾸어 넣지 않습니다.

## 1. 사업자 로그인

`POST /api/v1/business/auth/login`

클라이언트 요청 본문:

```json
{ "email": "사업자 로그인 이메일", "password": "사용자 입력 비밀번호" }
```

성공 응답:

```json
{ "access_token": "<access token>", "token_type": "Bearer", "expires_in": 900 }
```

클라이언트는 `access_token`, `token_type`, `expires_in`을 검증하며, 보호된 요청에는 `Authorization: Bearer <access_token>`을 붙입니다. 비밀번호는 요청 본문에만 포함합니다.

v1.1에 refresh token 및 refresh 경로가 정의되어 있지 않습니다. 따라서 자동 갱신 요청을 보내지 않습니다. 로그아웃은 현재 로컬 토큰만 삭제하며 서버 로그아웃 요청은 보내지 않습니다.

## 2. Redemption 확인

`POST /api/v1/business/redemptions/{redemptionId}/confirm`

헤더:

```http
Authorization: Bearer <access_token>
Idempotency-Key: <필수, 비어 있지 않은 값>
Content-Type: application/json
```

본문:

```json
{ "store_pin": "1234" }
```

`store_pin`은 숫자 4자리 문자열이어야 합니다. 앱은 redemption ID를 URL 인코딩하고, 요청 전 필수 ID·PIN·멱등성 키를 검사합니다. 서버가 실제로 이 경로와 입력을 지원하는지는 별도로 확인해야 합니다.

## 3. 오류 응답

HTTP `401`, `403`, `409` 오류는 다음 중첩 형식으로 파싱합니다.

```json
{ "error": { "code": "ERROR_CODE", "message": "오류 설명" } }
```

HTTP 상태는 앱 코드(`UNAUTHORIZED`, `FORBIDDEN`, `CONFLICT`)로 분류하고, `error.code`는 서버 코드로 보존하며, `error.message`는 사용자 표시 메시지로 사용합니다. 추가로 `404`는 `NOT_FOUND`, `503`은 `SERVICE_UNAVAILABLE`, 통신 실패는 `NETWORK_ERROR`로 구분합니다.

## 4. 아직 확인되지 않은 앱 기능 경로

아래 기능 경로와 데이터 계약은 이 문서에서 서버 지원을 보증하지 않습니다. 서버 계약이 확인되기 전에는 운영 호출·화면 연결 완료로 취급하지 않습니다.

- 매장 목록, 쿠폰 목록 및 쿠폰 상세
- 청구 목록 및 claim 기반 redeem
- 예치금·알림 차감 원장
- 예약, 쿠폰 캠페인 생성·수정·게시·중단, 지원자, 지갑, 매장 설정, 구성원, 문의
- token refresh 및 서버 logout

## 검증 범위

`npm run typecheck`와 `npm test`는 타입 및 로컬 단위 테스트만 검증합니다. 실제 인증, 권한, 경로 등록, 데이터 저장, redemption ID 발급/claim 연결, 중복 처리의 서버 동작은 운영 서버에 변경이나 호출 없이 검증 완료로 표시할 수 없습니다.
