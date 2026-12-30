# 사업자 앱 API 계약

- 앱 식별자: `kr.co.tinkerbell.mpjd`
- 기본 API 호스트: `biz.tkb.ai.kr` (`EXPO_PUBLIC_API_BASE_URL`로 설정)
- 확장 API 기준 소스: `leemaesa-lang/tkb-v2-api`, branch `qa-isolated-coupon-api-20261230`, commit `11b1002f08ba72e9a7b81fe9f3c7be96483c7076`
- 계약 확인은 위 QA 소스와 격리 E2E를 기준으로 합니다. 운영 서버 반영 또는 운영 환경 통신 성공을 뜻하지 않습니다.

## 인증·테넌트·오류

모든 `/api/merchant/...` 확장 요청은 `Authorization: Bearer <access_token>` 인증이 필요합니다. 서버는 JWT의 `merchant_ref`로 테넌트를 결정합니다. 요청에 `X-Merchant-Ref` 또는 body의 `merchant_ref`가 포함되어 JWT와 다르면 HTTP `403`과 `STORE_ACCESS_DENIED`를 반환합니다. 이 클라이언트는 잘못된 매장 범위를 만들지 않도록 `X-Merchant-Ref`를 보내지 않습니다.

확장 API의 오류 envelope는 `{ "error": { "code": "...", "message": "..." } }`입니다. 클라이언트는 HTTP 상태, 서버 `error.code`, `error.message`를 보존합니다. 401은 인증 필요, 403은 매장 접근 거부, 404는 리소스 없음, 409는 상태·버전·멱등성 충돌, 503은 서비스 이용 불가로 처리합니다. 성공 응답도 contract parser가 필수 키·타입을 검증하며 누락·불일치 DTO를 임의 기본값으로 바꾸지 않습니다.

일반 목록은 `{items:[...]}`을 기본 wrapper로 사용합니다. 일부 route의 호환 별칭은 `items` 키가 없을 때만 사용하며, `items` 키가 있으나 배열이 아니면 잘못된 DTO로 거부합니다. 채팅 메시지와 문의 메시지 목록은 실제 응답 키가 `{messages:[...]}`입니다. 단건 객체는 `{campaign}`, `{conversation}`, `{message}`, `{reservation}`, `{opportunity}`, `{application}`, `{ticket}`, `{store}`, `{wallet}` 등 도메인 단수 키로 감쌉니다. 매장 프로필 GET은 `{store:null}`일 수 있습니다.

### Idempotency-Key

서버가 UUID 형식 `Idempotency-Key`를 필수 확인하는 변이는 다음과 같습니다.

- 캠페인 생성·수정·삭제·게시·종료·복사·광고비 차감
- 채팅 메시지 전송
- 예약 상태 변경
- 공고 생성
- 지원자 상태 변경·보관(archive)
- 1:1 문의 메시지 전송

typed client는 이 메서드에 호출자가 키를 주지 않으면 UUID를 생성합니다. 재시도까지 같은 멱등성 시도를 유지하려면 호출자가 처음 생성한 키를 재사용해 전달해야 합니다. 매장 프로필 PUT, 채팅 읽음 상태, 알림 읽음/전체 읽음, 지갑·구성원 조회, PIN 변경, 문의 ticket PATCH는 QA source에서 UUID를 필수 검증하지 않으며 클라이언트도 기본으로 키를 생성하지 않습니다. 이 메서드에 명시적으로 키를 전달하면 UUID 형식을 확인해 헤더에 실을 수 있지만 서버 중복 방지 계약으로 간주하지 않습니다.

## 확장 API

### 매장 프로필

- `GET /api/merchant/me/store` → `{store: StoreDto | null}`
- `PUT /api/merchant/me/store` body 필수 키: `{store_name, address, phone, latitude, longitude}` → `{store: StoreDto}`
- `StoreDto`: `merchant_ref`, `store_name`, `address`, `phone`, `latitude`, `longitude`, `created_at`, `updated_at`
- 좌표는 숫자 두 개 또는 `null` 두 개여야 하며 한쪽만 null이면 `400 INVALID_REQUEST`입니다.

### 캠페인

- `GET /api/merchant/campaigns?status=&limit=` → `{items: CampaignDto[]}`. status 필터: `draft|published|ended|deleted`.
- `GET /api/merchant/campaigns/{campaign_id}` → `{campaign: CampaignDto}`
- `POST /api/merchant/campaigns` body `{title, body, linked_coupon_id?, starts_at?, ends_at?}` → `{campaign}`; 새 캠페인은 draft입니다.
- `PATCH /api/merchant/campaigns/{campaign_id}` body는 수정 필드 하나 이상과 필수 `expected_version`을 포함해야 합니다. 수정 필드는 `title`, `body`, `linked_coupon_id`, `starts_at`, `ends_at`입니다. 응답 `{campaign}`.
- `DELETE /api/merchant/campaigns/{campaign_id}` → `{id, status:"deleted", version}`. 삭제는 상태 변경입니다.
- `POST /api/merchant/campaigns/{campaign_id}/publish` 및 `/end`, 빈 `{}` body → `{campaign}`.
- `POST /api/merchant/campaigns/{campaign_id}/copy` body `{}` 또는 `{title?, body?}` → `{campaign}`(새 draft).
- `POST /api/merchant/campaigns/{campaign_id}/ad-spend` body `{amount: positive integer}` → `{campaign_id, amount: negative integer, wallet:{balance}}`.
- `CampaignDto`: `id`, `title`, `body`, `linked_coupon_id`, `status`(`draft|published|ended|deleted`), `starts_at`, `ends_at`, `version`, `created_at`, `updated_at`.

### 채팅

- `GET /api/merchant/conversations?limit=` → `{items: ConversationDto[]}`
- `GET /api/merchant/conversations/{id}` → `{conversation: ConversationDto}`
- `GET /api/merchant/conversations/{id}/messages?limit=` → `{messages: ChatMessageDto[]}`
- `POST /api/merchant/conversations/{id}/messages` body `{body}` → `{message}`; UUID `Idempotency-Key` 필수.
- `POST /api/merchant/conversations/{id}/read-state` body `{through_message_id: positive integer}` → `{conversation_id, last_read_message_id}`. 이 route는 서버에서 Idempotency-Key를 필수화하지 않습니다.
- `ConversationDto`: `id`, `consumer_ref`, `merchant_ref`, `status`(`open|closed`), `last_message_at`, `created_at`, `updated_at`.
- `ChatMessageDto`: `id`, `conversation_id`, `sender_role`(`consumer|merchant`), `sender_ref`, `body`, `created_at`.

### 예약

- `GET /api/merchant/reservations?status=&limit=` → `{items: ReservationDto[]}`. 상태: `pending|approved|rejected|visited|no_show|cancelled`.
- `PATCH /api/merchant/reservations/{id}/status` body `{status, expected_version}` → `{reservation}`; UUID `Idempotency-Key` 필수.
- `ReservationDto`: `id`, `consumer_ref`, `merchant_ref`, `appointment_at`, `party_size`, `note`, `status`, `version`, `created_at`, `updated_at`.
- 허용되지 않은 상태 전이 또는 버전 충돌은 `409`입니다. 예약 시간 중복 방지는 이 계약에 포함되지 않습니다.

### 공고·지원자

- `GET /api/merchant/opportunities?kind=trial|job&limit=` → `{items: OpportunityDto[]}`
- `POST /api/merchant/opportunities` body `{kind, title, description, deadline_at?}` → `{opportunity}`; UUID `Idempotency-Key` 필수.
- `GET /api/merchant/opportunities/{id}/applications?status=&limit=` → `{items: ApplicationDto[]}`
- `GET /api/merchant/applications/{id}` → `{application}`
- `PATCH /api/merchant/applications/{id}` body `{status:"selected"|"rejected"}` → `{application}`; UUID `Idempotency-Key` 필수.
- `DELETE /api/merchant/applications/{id}` → `{application}`; 실제 row 삭제가 아니라 `status:"archived"` 전환이며 UUID `Idempotency-Key`가 필수입니다.
- `OpportunityDto`: `id`, `merchant_ref`, `kind`(`trial|job`), `title`, `description`, `status`(`published|closed`), `deadline_at`, `created_at`, `updated_at`.
- `ApplicationDto`: `id`, `opportunity_id`, `merchant_ref`, `consumer_ref`, `answer`, `status`(`submitted|selected|rejected|cancelled|archived`), `created_at`, `updated_at`, `archived_at`.

### 알림

- `GET /api/merchant/me/notifications?unread_only=true|false&limit=` → `{items: NotificationDto[]}`
- `GET /api/merchant/me/notifications/unread-count` → `{unread_count}`
- `PATCH /api/merchant/me/notifications/{id}/read` → `{id, read:true}`
- `POST /api/merchant/me/notifications/read-all` body `{}` → `{updated}`
- `NotificationDto`: `id`, `owner_role`, `owner_ref`, `title`, `body`, `related_type`, `related_id`, `created_at`, `read_at`.
- 알림 읽음 및 전체 읽음은 서버에서 Idempotency-Key를 요구하지 않습니다.

### 지갑

- `GET /api/merchant/me/wallet` → `{wallet: WalletDto}`
- `GET /api/merchant/me/wallet/ledger?limit=` → `{items: WalletLedgerDto[]}`
- `WalletDto`: `owner_role`, `owner_ref`, `currency`, `balance`, `updated_at`. 계정이 아직 없으면 잔액 `0`, `updated_at:null`을 반환합니다.
- `WalletLedgerDto`: `id`, `owner_role`, `owner_ref`, `amount`, `currency`, `entry_type`(`internal_credit|campaign_ad_spend`), `reference_id`, `idempotency_key`, `created_at`.
- 이 API 범위에는 충전, 실결제, 파트너 수당 또는 지급 route가 없습니다.

### 구성원·PIN

- `GET /api/merchant/members?limit=` → `{items: MemberDto[]}`
- `MemberDto`: `auth_id`, `login_id`, `merchant_ref`, `is_active`, `role`; LEFT JOIN 결과에 따라 `role`은 `null`일 수 있습니다.
- `POST /api/merchant/me/store-pin/change` body `{current_pin, new_pin}`; 두 값 모두 4자리 문자열 → `{updated:true}`.
- 구성원 초대와 역할 변경 route는 없습니다. PIN 변경은 서버에서 Idempotency-Key를 필수화하지 않습니다.

### 1:1 문의

- `GET /api/merchant/me/support-tickets?limit=` → `{items: TicketDto[]}`
- `GET /api/merchant/me/support-tickets/{id}` → `{ticket: TicketDto}`
- `GET /api/merchant/me/support-tickets/{id}/messages?limit=` → `{messages: SupportMessageDto[]}`
- `POST /api/merchant/me/support-tickets/{id}/messages` body `{body}` → `{message}`; UUID `Idempotency-Key` 필수.
- `PATCH /api/merchant/me/support-tickets/{id}` body `{status:"waiting_consumer"|"closed"}` → `{ticket}`. 이 route는 서버에서 Idempotency-Key를 필수화하지 않습니다.
- `TicketDto`: `id`, `consumer_ref`, `merchant_ref`, `subject`, `status`(`open|waiting_consumer|waiting_merchant|closed`), `created_at`, `updated_at`.
- `SupportMessageDto`: `id`, `ticket_id`, `sender_role`(`consumer|merchant`), `sender_ref`, `body`, `created_at`.

## 기존 쿠폰 API v1.1 (유지)

### 로그인

`POST /api/v1/business/auth/login` body `{login_id, password}`. 성공 응답 `{access_token, token_type:"Bearer", expires_in}`. 로그인 API는 HTTPS 프록시 조건을 확인합니다. 서버 refresh/logout route는 없습니다. 로그아웃은 로컬 토큰만 지웁니다.

### 쿠폰 목록·초안 생성·게시

- `GET /api/coupons`는 Bearer 인증을 사용하고 JWT의 `merchant_ref` 범위에서 `{coupons:[{id, merchant_ref, title, status, created_at}]}`를 반환합니다. legacy coupon `id`는 정수이며 서버 원문 상태를 씁니다.
- `POST /api/coupons` body `{title}` → HTTP `201`, `{id, status:"draft"}`.
- `POST /api/coupons/{numericId}/publish` → `{status:"published"}`.
- 제목 외 혜택·할인·기간·수량 필드 저장과 쿠폰 `PATCH|PUT|DELETE`는 v1.1 계약에 없습니다.

### Redemption 확인

`POST /api/v1/business/redemptions/{redemptionId}/confirm`는 Bearer와 UUID `Idempotency-Key`를 요구하며 body는 `{verification_code: "8자리 코드", store_pin: "4자리 숫자"}`입니다. 성공 응답은 `{redemption:{id, consumer_coupon_id, status:"redeemed", redeemed_at}}`입니다. `redemptionId`와 확인 코드는 소비자 redemption-intent API 응답의 대응 필드를 사용하며 claim ID를 대신 사용하지 않습니다.

legacy `POST /api/merchant/coupon-claims/{id}/redeem`는 `410 LEGACY_REDEMPTION_DISABLED`로 차단된 상태입니다.

## 제외 범위·앱 통합 경계

제외: 파트너 수당·지급, 구성원 초대·역할 변경, 실결제/PortOne, 문의 첨부파일, 예약 시간 중복 방지. QA 확장 API에 매장별 추가 리소스 생성/선택 API는 없습니다.

`src/api/extendedIndex.ts`의 기존 `createExtendedApi()`는 기존 화면용 camelCase/mock domain 타입을 유지합니다. QA 응답을 그 모델로 추정 변환하지 않으며, QA snake_case DTO는 별도 `createMerchantExtensionsApi()`/`HttpMerchantExtensionsApi`를 통해 접근합니다. 이 factory는 `EXPO_PUBLIC_API_MODE=http`에서만 동작하고 mock 모드에서는 fail-closed입니다. `API_MODE` 기본값, 기존 mock 동작·데이터, 화면은 변경하지 않았습니다.
