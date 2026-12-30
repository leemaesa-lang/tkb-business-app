# 팅커벨 사업자 앱 API 계약서

- 앱: `kr.co.tinkerbell.mpjd` (Android package / iOS bundleIdentifier)
- 호스트 기준: `biz.tkb.ai.kr` (환경변수 `EXPO_PUBLIC_API_BASE_URL`로 주입, 코드 하드코딩 금지)
- 이 문서는 클라이언트(`src/api/*`)와 서버가 함께 맞춰야 할 계약입니다. 실서버 연동 전에는 Mock이 이 계약을 그대로 재현합니다.

## 1. 인증

모든 요청은 `Authorization: Bearer <accessToken>` 헤더를 붙입니다 (로그인/갱신 제외).

### 로그인
`POST /api/v1/business/auth/login`

요청:
```json
{ "email": "owner@example.com", "password": "********" }
```

응답 200:
```json
{ "accessToken": "...", "refreshToken": "...", "expiresInSeconds": 3600 }
```

### 토큰 갱신
`POST /api/v1/business/auth/refresh`

요청: `{ "refreshToken": "..." }` → 응답은 로그인과 동일.

앱 동작: 401 응답 시 refresh 1회 시도 후 원래 요청을 1회 재시도합니다. 갱신 실패 시 로그아웃 처리합니다.

### 로그아웃
`POST /api/v1/business/auth/logout` — 서버 세션 종료 후 클라이언트는 로컬 토큰을 제거합니다 (서버 실패와 무관하게 로컬 제거 우선).

토큰 저장: 네이티브는 `expo-secure-store` (iOS Keychain / Android Keystore), 웹 미리보기는 localStorage 폴백.

## 2. 매장 / 쿠폰

### 매장 목록
`GET /api/v1/business/stores`
응답: `[{ "storePublicId", "name", "industry", "phone", "status" }]`
(페이지네이션 래퍼 `{ items: [...] }`도 클라이언트가 수용합니다.)

### 매장 쿠폰 목록
`GET /api/v1/business/stores/{storePublicId}/coupons`
응답: `[{ "couponPublicId", "storePublicId", "title", "status", "discountType", "discountValue", "expiresAt", "issuedCount", "claimedCount" }]`

## 3. 쿠폰 청구 내역 (개인정보 미노출, 4필드 DTO)

`GET /api/v1/business/stores/{storePublicId}/coupons/{couponPublicId}/claims`

응답 필드는 정확히 4개만 사용합니다:
```json
[
  { "claimPublicId": "claim-1001", "status": "CLAIMED", "claimedAt": "2026-12-28T10:12:00+09:00", "redeemedAt": null }
]
```
이름·전화번호·이메일 등 개인정보는 이 DTO에 포함하지 않습니다. 클라이언트 파서(`parseClaim`)도 4필드만 남깁니다.

## 4. 쿠폰 사용 처리 (PIN redeem, Idempotency-Key 필수)

`POST /api/v1/business/stores/{storePublicId}/coupons/{couponPublicId}/claims/{claimPublicId}/redeem`

헤더: `Idempotency-Key: <uuid>` **필수**
요청: `{ "pin": "1234" }`
응답 200: `{ "claimPublicId", "couponPublicId", "status", "redeemedAt" }`

동작 규칙:
- 같은 Idempotency-Key 재요청은 같은 결과를 반환합니다 (중복 처리 없음).
- 이미 사용 완료된 청구를 새 키로 요청하면 `409 CONFLICT`.
- PIN 불일치는 `403 FORBIDDEN`.
- 없는 청구는 `404 NOT_FOUND`.

## 5. 예치금·알림 차감 내역 (읽기 전용)

`GET /api/v1/business/stores/{storePublicId}/ledger`
응답: `[{ "entryPublicId", "kind", "amount", "balanceAfter", "memo", "occurredAt" }]`
- `kind`: `DEPOSIT_DEDUCTION` (예치금 차감) | `NOTIFICATION_DEDUCTION` (알림 차감)

## 6. 확장 명세 API (홈·쿠폰 캠페인·알바&체험단·정산/지갑·설정)

아래는 상세 명세 화면을 위한 계약 초안입니다. 현재 앱은 Mock으로 동작하며, 실서버 연동 시 경로만 확정하면 됩니다.

| 영역 | 메서드 · 경로 | 비고 |
|---|---|---|
| 예약 목록 | `GET /api/v1/business/stores/{storePublicId}/reservations` | 상태·방문일시·인원·목적·요청사항 |
| 예약 상태 변경 | `POST .../reservations/{id}/status` `{ "status" }` | PENDING→승인/거절, CONFIRMED→방문완료/노쇼/취소 |
| 쿠폰 캠페인 목록/생성/수정/종료 | `GET/POST/PATCH /api/v1/business/stores/{storePublicId}/campaigns` | 유형 6종, 지역, 사진/영상, 성별·연령 |
| 쿠폰 보관함 복사/삭제 | `POST .../campaigns/{id}/copy`, `DELETE .../campaigns/{id}` | 복사는 초안+통계 미복제 |
| 체험단 지원자 | `GET .../applicants?kind=EXPERIENCE` | 선정·반려·방문완료·삭제 |
| 알바 지원자 | `GET .../applicants?kind=JOB` | **미연동 — 클라이언트는 "지원자 연동 대기" 표시** |
| 지갑 요약 | `GET .../wallet` | 사용 가능/발행 락/이번 달 광고비 |
| 충전 | `POST .../wallet/charge` + `Idempotency-Key` | 성공 시에만 잔액 증가 |
| 광고비 내역 | `GET .../wallet/ad-spend?month=YYYY-MM` | 월 이동·필터·상세 |
| 파트너 수당 | `GET .../wallet/partner-commissions` | 예정액/입금 완료 구분 |
| 알림 목록 | `GET /api/v1/business/notifications` | 읽음 처리 포함 |
| 매장 프로필 | `GET/PATCH .../stores/{storePublicId}/profile` | 사업자 인증 상태 포함 |
| 신규 매장 등록 | `POST /api/v1/business/stores` | 가입 완료 후 추가 등록 전용 |
| 구성원·권한 | `GET/POST/PATCH/DELETE .../stores/{storePublicId}/members` | 매장별 권한 분리 |
| 쿠폰 PIN 변경 | `POST .../stores/{storePublicId}/coupon-pin` `{ "currentPin", "newPin" }` | 소비자 화면 비노출 |
| 1:1 문의 | `GET/POST /api/v1/business/inquiries` | 유형·제목·내용·사진 첨부 |

## 7. 에러 코드 처리

| HTTP | 앱 코드 | 화면 처리 |
|---|---|---|
| 401 | `UNAUTHORIZED` | 토큰 갱신 1회 시도 → 실패 시 로그인 화면 이동 |
| 403 | `FORBIDDEN` | 권한 없음 안내 (매장 권한 분리), PIN 불일치 안내 |
| 404 | `NOT_FOUND` | 찾을 수 없음 안내 |
| 409 | `CONFLICT` | 이미 처리됨 안내 + 목록 새로고침 |
| 503 | `SERVICE_UNAVAILABLE` | "서버가 일시적으로 불안정합니다. 잠시 후 다시 시도해 주세요." |
| 네트워크 실패 | `NETWORK_ERROR` | 연결 상태 확인 안내 |

에러 응답 형식(예상): `{ "code": "COUPON_ALREADY_REDEEMED", "message": "..." }` — 앱은 `code`/`message`가 있으면 사용하고, 없으면 HTTP 상태 기준 기본 문구를 사용합니다.

## 8. 정책 (클라이언트 도메인 로직)

- 1만 원 미만 쿠폰은 비회원 접근 허용, 1만 원 이상·체험단은 정회원 기준 (`src/domain/couponPolicy.ts`)
- 같은 매장·같은 쿠폰 월 1회 수령 제한
- PIN 사용 완료와 수령·예약 상태는 분리
- 사진 최대 5장(30초 이내 영상 최대 1개), 수량 스테퍼, 보관함 복사 시 통계 미복제
- 대상 지역 선택기는 매장 위치(주소·지도)와 완전 분리, '전국'은 단독 선택
- 충전은 최종 확인창 '결제하기'에서만 반영 (중복 결제 방지)
