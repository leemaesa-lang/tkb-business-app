# DTO 매핑 및 HTTP 오류 테스트 코드

구현 테스트 전체는 [`tests/extendedHttpApi.test.ts`](../tests/extendedHttpApi.test.ts)에 있습니다. 아래는 확장 DTO 실제 wrapper/필드 매핑, 계약 밖 개인정보 필드 제거, HTTP 상태별 오류 분류, malformed DTO 차단을 검증하는 코드의 핵심 발췌입니다. 이 테스트들은 injected `fetchMock`을 사용하므로 live API를 호출하지 않습니다.

## 실제 DTO wrapper 및 필드 매핑

테스트 fixture는 서버 snake_case 필드, 실제 list/singular wrapper, 비어 있지 않은 `{messages:[...]}` 목록, nullable `role`, 응답에 섞여온 계약 밖 `private_phone_not_in_contract` 필드를 포함합니다.

```ts
const notification = {
  id: 41,
  owner_role: 'merchant',
  owner_ref: 'merchant-7',
  title: '알림 제목',
  body: '알림 내용',
  related_type: 'reservation',
  related_id: '12',
  created_at: '2026-12-30 12:04:00',
  read_at: null,
  private_phone_not_in_contract: 'must not pass through',
};
const member = {
  auth_id: 61,
  login_id: 'staff@example.test',
  merchant_ref: 'merchant-7',
  is_active: 1,
  role: null,
};

const fetchFn = vi.fn()
  .mockResolvedValueOnce(jsonResponse({ store }))
  .mockResolvedValueOnce(jsonResponse({ items: [campaign] }))
  // 중간 목록 DTO 응답 생략
  .mockResolvedValueOnce(jsonResponse({ items: [notification] }))
  .mockResolvedValueOnce(jsonResponse({ wallet }))
  .mockResolvedValueOnce(jsonResponse({ items: [member] }));
```

실제 파일은 모든 도메인의 fixture와 호출 순서를 전부 갖고 있습니다. 핵심 결과 assertion은 다음과 같습니다.

```ts
await expect(api.getMerchantStore()).resolves.toEqual(store);
await expect(api.listMerchantCampaigns()).resolves.toEqual([campaign]);
await expect(api.listMerchantNotifications()).resolves.toEqual([{
  id: notification.id,
  owner_role: notification.owner_role,
  owner_ref: notification.owner_ref,
  title: notification.title,
  body: notification.body,
  related_type: notification.related_type,
  related_id: notification.related_id,
  created_at: notification.created_at,
  read_at: notification.read_at,
}]);
await expect(api.getMerchantWallet()).resolves.toEqual(wallet);
await expect(api.listMerchantMembers()).resolves.toEqual([member]);
```

채팅/문의 메시지 fixture는 각각 `jsonResponse({ messages: [chatMessage] })`와 `jsonResponse({ messages: [supportMessage] })`를 사용합니다. 일반 목록은 `{items:[...]}`, 단건은 `{ticket}`, `{wallet}` 등 해당 도메인의 단수 wrapper를 확인합니다. notification에 추가된 사적 전화번호 필드가 파싱된 DTO로 전달되지 않는지도 검사합니다.

## HTTP 오류 응답과 malformed 성공 DTO

```ts
it.each([
  [401, 'UNAUTHORIZED'],
  [403, 'FORBIDDEN'],
  [404, 'NOT_FOUND'],
  [409, 'CONFLICT'],
  [503, 'SERVICE_UNAVAILABLE'],
] as const)('HTTP %i 응답에서 중첩 error.code/message와 상태 분류를 보존한다', async (status, code) => {
  const fetchFn = fetchMock(
    { error: { code: `QA_${status}`, message: `server message ${status}` } },
    status,
  );
  const api = new HttpMerchantExtensionsApi(
    await authenticatedStore(), BASE_URL, fetchFn as unknown as typeof fetch,
  );

  await expect(api.getMerchantWallet()).rejects.toMatchObject({
    status,
    code,
    serverCode: `QA_${status}`,
    message: `server message ${status}`,
  });
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

it('필수 DTO 필드나 허용된 enum이 틀린 성공 응답은 502로 거부한다', async () => {
  const fetchFn = fetchMock({ items: [{
    id: 12,
    consumer_ref: 'consumer-4',
    merchant_ref: 'merchant-7',
    appointment_at: '2026-12-31 10:00:00',
    party_size: 2,
    note: null,
    status: 'pending-ish',
    version: 1,
    created_at: '2026-12-30 12:00:00',
    updated_at: '2026-12-30 12:00:00',
  }] });
  const api = new HttpMerchantExtensionsApi(
    await authenticatedStore(), BASE_URL, fetchFn as unknown as typeof fetch,
  );

  await expect(api.listMerchantReservations()).rejects.toMatchObject({
    status: 502,
    code: 'UNKNOWN',
  });
});
```

## 요청 보안·중복 방지 검사

같은 테스트 파일은 로그인 토큰이 없을 때 fetch를 호출하지 않는지, Bearer 외의 추정 `X-Merchant-Ref` 헤더를 보내지 않는지 검사합니다. table-driven mutation matrix는 호출자가 키를 지정하지 않은 13개 필수 경로 모두에서 UUID `Idempotency-Key`와 HTTP method/path/body를 검증합니다.

| 경로 묶음 | 테스트 대상 |
|---|---|
| 캠페인 | create, patch, delete, publish, end, copy, ad-spend |
| 채팅 | 메시지 전송 |
| 예약 | 상태 변경 (`expected_version` 포함) |
| 공고·지원자 | opportunity create, application status, archive |
| 1:1 문의 | 메시지 전송 |

`chat read-state`, 매장 프로필 PUT, 알림 읽음, PIN 변경처럼 계약상 서버가 키를 요구하지 않는 변이는 임의 기본 키를 붙이지 않는 기존 테스트를 유지합니다. 명시 키를 받은 변이에 대해서는 caller-provided UUID 전달도 별도 확인합니다.

경계 테스트는 `{store:null}`을 정상 처리하고, 목록 alias는 `items` 키가 없을 때만 허용하며 `items`가 있으나 배열이 아니면 alias로 우회하지 않고 502로 거부합니다. 필수 DTO 필드 누락, primitive 타입 오류, enum 오류도 성공 응답으로 받아들이지 않습니다.

전체 실행 가능한 상세 코드와 모든 fixture는 [원본 테스트 파일](../tests/extendedHttpApi.test.ts)을 확인하세요. 현재 해당 파일은 33개 케이스이며, repository 전체는 109개 테스트를 통과했습니다. HTTP 오류 status table은 401/403/404/409/503 다섯 경우를 포함합니다. live API 호출은 없습니다.
