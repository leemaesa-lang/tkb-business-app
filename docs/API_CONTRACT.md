# 사업자 앱 API 계약 v1.1

- 앱 식별자: `kr.co.tinkerbell.mpjd`
- 기본 API 호스트: `biz.tkb.ai.kr` (`EXPO_PUBLIC_API_BASE_URL`로 설정)
- 이 문서는 **클라이언트가 구현하는 v1.1 형식**과 **서버에서 확인된 지원 범위**를 구분합니다. 클라이언트 테스트 통과는 운영 서버 구현 또는 E2E 성공을 뜻하지 않습니다.

## 지원 상태

현재 고정된 v1.1 요청은 로그인과 redemption 확인입니다. 기준 서버 코드에서 구현이 확인되지 않았으므로 서버 지원으로 간주하지 않습니다. 확장 기능은 별도 계약 초안 기반 HTTP 어댑터가 있으나, 그 경로도 서버 지원이 확인된 것은 아닙니다. 토큰 갱신 및 서버 로그아웃은 계약이 없어 호출하지 않습니다.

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

## 4. 확장 API 계약 초안 기반 클라이언트

`src/api/httpExtendedApi.ts`는 아래 초안 경로만 사용합니다. `API_MODE=http`를 명시했을 때만 선택되며, 기본값 `mock`은 변경하지 않았습니다. 초안은 서버 경로 등록·권한·DTO 지원의 증거가 아니며, 실제 운영 호출은 이 작업에서 수행하지 않았습니다. 모든 보호 요청은 공통 Bearer 인증을 사용하고, 클라이언트 변이 요청은 `Idempotency-Key`를 전달합니다. 401/403/404/409/503 및 `{ error: { code, message } }` 처리는 공통 HttpClient를 재사용합니다.

| 기능 | 초안 경로와 준비 범위 | 상태 |
|---|---|---|
| 예약 | `GET /api/v1/business/stores/{storePublicId}/reservations`; `POST .../reservations/{id}/status` 본문 `{status}` | 클라이언트 준비, 서버 미확인 |
| 캠페인 | `GET/POST .../stores/{storePublicId}/campaigns`; `POST .../campaigns/{id}/copy`; `DELETE .../campaigns/{id}` | 목록·생성·복사·삭제 준비. 업데이트는 PATCH 대상 ID 및 DTO가 불명확해 차단 |
| 지원자 | `GET .../stores/{storePublicId}/applicants?kind=EXPERIENCE` 또는 `kind=JOB` | 목록만 준비. 상태 변경·삭제 경로 미정으로 차단 |
| 지갑 | `GET .../stores/{storePublicId}/wallet`; `POST .../wallet/charge`; `GET .../wallet/ad-spend?month=YYYY-MM`; `GET .../wallet/partner-commissions` | 클라이언트 준비, 서버 미확인. 충전 DTO는 초안에 없어 `{amount}`는 현재 앱 모델 기반 준비 형태이며 미확정 |
| 알림 | `GET /api/v1/business/notifications` | 목록 준비. 읽음 처리 경로 미정으로 차단 |
| 매장 프로필 | `GET/PATCH .../stores/{storePublicId}/profile`; `POST /api/v1/business/stores` | 경로 준비, 요청·응답 DTO는 미확정 |
| 구성원 | `GET/POST .../stores/{storePublicId}/members` | 목록·생성 경로 준비. 생성 DTO 및 세부 수정·삭제 경로 미확정; PATCH/DELETE 차단 |
| 매장 쿠폰 PIN | `POST .../stores/{storePublicId}/coupon-pin`, `{currentPin,newPin}` | 경로·본문 준비, 서버 미확인 |
| 1:1 문의 | `GET/POST /api/v1/business/inquiries` | 경로 준비, 요청·응답 DTO는 미확정 |

기존 도메인 타입(`src/types.ts`)을 클라이언트 측 준비 DTO로 재사용합니다. 이는 서버 필드명이나 응답 스키마가 확정되었다는 뜻이 아닙니다. 파서는 JSON 객체/목록과 알려진 래퍼를 읽되 누락 필드를 채우지 않습니다. 명시적 래퍼와 배열 형태를 벗어나면 오류로 처리합니다.

## 5. 경로·DTO 미확정으로 HTTP 요청을 차단하는 범위

- 채팅: 계약 초안에 대화방·메시지·읽음 처리 경로와 DTO가 없습니다. `ChatScreen`/`chatStore`는 이 작업에서 변경하거나 HTTP로 연결하지 않았습니다.
- 캠페인 PATCH의 대상 ID 위치/본문 DTO, 지원자 상태 변경·삭제의 세부 경로, 알림 읽음 처리 경로.
- 구성원 PATCH/DELETE의 리소스 식별 경로 및 요청 DTO.
- 파트너 계좌, 매장 식별 번호/PIN 설정 여부 조회, 예치금 카드, 쿠폰 템플릿 목록, 쿠폰 사용 수·잔여 수량·수수료 통합 기록.
- refresh token/refresh endpoint 및 서버 logout.
- 위 표에서 경로는 있지만 DTO가 없는 생성·수정·충전 요청은 현 앱 타입을 준비 형태로 직렬화할 뿐입니다. 확정된 서버 DTO를 주장하지 않습니다.

## 검증 범위

`npm run typecheck`와 `npm test`는 타입 및 mock fetch 기반 로컬 단위 테스트만 검증합니다. 실제 인증, 권한, 경로 등록, DTO 호환성, 데이터 저장, redemption ID 발급/claim 연결, 중복 처리의 서버 동작은 운영 서버에 변경이나 호출 없이 검증 완료로 표시할 수 없습니다.
