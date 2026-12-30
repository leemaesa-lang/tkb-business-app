import { describe, expect, it, vi } from 'vitest';
import { HttpExtendedApi, HttpMerchantExtensionsApi } from '../src/api/httpExtendedApi';
import { MemoryTokenStore } from '../src/api/tokenStore';

const BASE_URL = 'https://biz.example.test';
const jsonResponse = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function fetchMock(body: unknown, status = 200) {
  return vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => jsonResponse(body, status));
}

async function authenticatedStore(token = 'qa-access-token') {
  const store = new MemoryTokenStore();
  await store.saveTokens(token);
  return store;
}

describe('HttpMerchantExtensionsApi QA contract 11b1002', () => {
  it('Bearer 없이는 네트워크 요청을 보내지 않는다', async () => {
    const fetchFn = fetchMock({ items: [] });
    const api = new HttpMerchantExtensionsApi(new MemoryTokenStore(), BASE_URL, fetchFn as unknown as typeof fetch);

    await expect(api.listMerchantCampaigns()).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('items wrapper를 우선 파싱하고 Authorization만 보내며 X-Merchant-Ref를 추측해 보내지 않는다', async () => {
    const campaign = {
      id: 7,
      title: 'QA campaign',
      body: 'exact server DTO',
      linked_coupon_id: null,
      status: 'draft',
      starts_at: null,
      ends_at: null,
      version: 1,
      created_at: '2026-12-30 12:00:00',
      updated_at: '2026-12-30 12:00:00',
    };
    const fetchFn = fetchMock({ items: [campaign], campaigns: [{ invalid_alias_should_not_win: true }] });
    const api = new HttpMerchantExtensionsApi(await authenticatedStore(), BASE_URL, fetchFn as unknown as typeof fetch);

    await expect(api.listMerchantCampaigns({ status: 'draft', limit: 20 })).resolves.toEqual([campaign]);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(`${BASE_URL}/api/merchant/campaigns?status=draft&limit=20`);
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer qa-access-token', Accept: 'application/json' });
    expect(init?.headers).not.toHaveProperty('X-Merchant-Ref');
  });

  it('필수 Idempotency-Key를 UUID로 생성하고 campaign create body와 singular wrapper를 보존한다', async () => {
    const campaign = {
      id: 8,
      title: 'Draft',
      body: '',
      linked_coupon_id: null,
      status: 'draft',
      starts_at: null,
      ends_at: null,
      version: 1,
      created_at: '2026-12-30 12:00:00',
      updated_at: '2026-12-30 12:00:00',
    };
    const fetchFn = fetchMock({ campaign }, 201);
    const api = new HttpMerchantExtensionsApi(await authenticatedStore(), BASE_URL, fetchFn as unknown as typeof fetch);

    await expect(api.createMerchantCampaign({ title: 'Draft', body: '' })).resolves.toEqual(campaign);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(`${BASE_URL}/api/merchant/campaigns`);
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe(JSON.stringify({ title: 'Draft', body: '' }));
    expect((init?.headers as Record<string, string>)['Idempotency-Key']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
  });

  it('reservation status 요청에 expected_version과 필수 키를 전송한다', async () => {
    const reservation = {
      id: 4,
      consumer_ref: 'consumer-1',
      merchant_ref: 'merchant-1',
      appointment_at: '2026-12-31 10:00:00',
      party_size: 2,
      note: null,
      status: 'approved',
      version: 2,
      created_at: '2026-12-30 12:00:00',
      updated_at: '2026-12-30 12:05:00',
    };
    const fetchFn = fetchMock({ reservation });
    const api = new HttpMerchantExtensionsApi(await authenticatedStore(), BASE_URL, fetchFn as unknown as typeof fetch);

    await expect(api.changeMerchantReservationStatus(4, 'approved', 1, '11111111-1111-4111-8111-111111111111')).resolves.toEqual(reservation);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(`${BASE_URL}/api/merchant/reservations/4/status`);
    expect(init?.method).toBe('PATCH');
    expect(init?.body).toBe(JSON.stringify({ status: 'approved', expected_version: 1 }));
    expect((init?.headers as Record<string, string>)['Idempotency-Key']).toBe('11111111-1111-4111-8111-111111111111');
  });

  it('server가 키를 요구하지 않는 chat read-state에는 기본 Idempotency-Key를 추가하지 않는다', async () => {
    const fetchFn = fetchMock({ conversation_id: 3, last_read_message_id: 19 });
    const api = new HttpMerchantExtensionsApi(await authenticatedStore(), BASE_URL, fetchFn as unknown as typeof fetch);

    await expect(api.markMerchantConversationRead(3, 19)).resolves.toEqual({ conversation_id: 3, last_read_message_id: 19 });
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(`${BASE_URL}/api/merchant/conversations/3/read-state`);
    expect(init?.body).toBe(JSON.stringify({ through_message_id: 19 }));
    expect(init?.headers).not.toHaveProperty('Idempotency-Key');
  });

  it('member role null과 실제 messages list wrapper를 유지한다', async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ items: [{ auth_id: 2, login_id: 'owner@example.test', merchant_ref: 'm1', is_active: 1, role: null }] }))
      .mockResolvedValueOnce(jsonResponse({ messages: [] }));
    const api = new HttpMerchantExtensionsApi(await authenticatedStore(), BASE_URL, fetchFn as unknown as typeof fetch);

    await expect(api.listMerchantMembers()).resolves.toEqual([
      { auth_id: 2, login_id: 'owner@example.test', merchant_ref: 'm1', is_active: 1, role: null },
    ]);
    await expect(api.listMerchantConversationMessages(9)).resolves.toEqual([]);
    expect(fetchFn.mock.calls[1][0]).toBe(`${BASE_URL}/api/merchant/conversations/9/messages`);
  });

  it('application DELETE를 archived DTO 응답으로 파싱하며 실제 삭제라고 변환하지 않는다', async () => {
    const application = {
      id: 14,
      opportunity_id: 5,
      merchant_ref: 'merchant-1',
      consumer_ref: 'consumer-1',
      answer: '',
      status: 'archived',
      created_at: '2026-12-30 12:00:00',
      updated_at: '2026-12-30 12:10:00',
      archived_at: '2026-12-30 12:10:00',
    };
    const fetchFn = fetchMock({ application });
    const api = new HttpMerchantExtensionsApi(await authenticatedStore(), BASE_URL, fetchFn as unknown as typeof fetch);

    await expect(api.archiveMerchantApplication(14, '22222222-2222-4222-8222-222222222222')).resolves.toEqual(application);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(`${BASE_URL}/api/merchant/applications/14`);
    expect(init?.method).toBe('DELETE');
    expect((init?.headers as Record<string, string>)['Idempotency-Key']).toBe('22222222-2222-4222-8222-222222222222');
  });

  it.each((() => {
    const timestamp = '2026-12-30 12:00:00';
    const campaign = (id: number, status: string = 'draft') => ({
      id, title: 'Campaign', body: 'Details', linked_coupon_id: null, status,
      starts_at: null, ends_at: null, version: 2, created_at: timestamp, updated_at: timestamp,
    });
    const application = (id: number, status: 'selected' | 'archived') => ({
      id, opportunity_id: 5, merchant_ref: 'merchant-1', consumer_ref: 'consumer-1', answer: 'Answer',
      status, created_at: timestamp, updated_at: timestamp, archived_at: status === 'archived' ? timestamp : null,
    });
    const reservation = {
      id: 4, consumer_ref: 'consumer-1', merchant_ref: 'merchant-1', appointment_at: timestamp,
      party_size: 2, note: null, status: 'approved', version: 2, created_at: timestamp, updated_at: timestamp,
    };
    const opportunity = {
      id: 5, merchant_ref: 'merchant-1', kind: 'trial', title: 'Trial', description: 'Brief',
      status: 'published', deadline_at: null, created_at: timestamp, updated_at: timestamp,
    };
    const message = (id: number, ticketId: number | null = null) => ticketId === null
      ? { id, conversation_id: 8, sender_role: 'merchant', sender_ref: 'merchant-1', body: 'Reply', created_at: timestamp }
      : { id, ticket_id: ticketId, sender_role: 'merchant', sender_ref: 'merchant-1', body: 'Reply', created_at: timestamp };
    return [
      { name: 'campaign create', path: '/api/merchant/campaigns', method: 'POST', body: { title: 'Draft', body: '' }, response: { campaign: campaign(8) }, invoke: (api: HttpMerchantExtensionsApi) => api.createMerchantCampaign({ title: 'Draft', body: '' }) },
      { name: 'campaign patch', path: '/api/merchant/campaigns/7', method: 'PATCH', body: { title: 'Edited', expected_version: 1 }, response: { campaign: campaign(7) }, invoke: (api: HttpMerchantExtensionsApi) => api.patchMerchantCampaign(7, { title: 'Edited', expected_version: 1 }) },
      { name: 'campaign delete', path: '/api/merchant/campaigns/8', method: 'DELETE', body: undefined, response: { id: 8, status: 'deleted', version: 2 }, invoke: (api: HttpMerchantExtensionsApi) => api.deleteMerchantCampaign(8) },
      { name: 'campaign publish', path: '/api/merchant/campaigns/9/publish', method: 'POST', body: {}, response: { campaign: campaign(9, 'published') }, invoke: (api: HttpMerchantExtensionsApi) => api.publishMerchantCampaign(9) },
      { name: 'campaign end', path: '/api/merchant/campaigns/9/end', method: 'POST', body: {}, response: { campaign: campaign(9, 'ended') }, invoke: (api: HttpMerchantExtensionsApi) => api.endMerchantCampaign(9) },
      { name: 'campaign copy', path: '/api/merchant/campaigns/9/copy', method: 'POST', body: { title: 'Copy' }, response: { campaign: campaign(10) }, invoke: (api: HttpMerchantExtensionsApi) => api.copyMerchantCampaign(9, { title: 'Copy' }) },
      { name: 'campaign ad spend', path: '/api/merchant/campaigns/9/ad-spend', method: 'POST', body: { amount: 100 }, response: { campaign_id: 9, amount: -100, wallet: { balance: 900 } }, invoke: (api: HttpMerchantExtensionsApi) => api.recordCampaignAdSpend(9, 100) },
      { name: 'chat message send', path: '/api/merchant/conversations/8/messages', method: 'POST', body: { body: 'Reply' }, response: { message: message(32) }, invoke: (api: HttpMerchantExtensionsApi) => api.sendMerchantConversationMessage(8, 'Reply') },
      { name: 'reservation status', path: '/api/merchant/reservations/4/status', method: 'PATCH', body: { status: 'approved', expected_version: 1 }, response: { reservation }, invoke: (api: HttpMerchantExtensionsApi) => api.changeMerchantReservationStatus(4, 'approved', 1) },
      { name: 'opportunity create', path: '/api/merchant/opportunities', method: 'POST', body: { kind: 'trial', title: 'Trial', description: 'Brief' }, response: { opportunity }, invoke: (api: HttpMerchantExtensionsApi) => api.createMerchantOpportunity({ kind: 'trial', title: 'Trial', description: 'Brief' }) },
      { name: 'application status', path: '/api/merchant/applications/14', method: 'PATCH', body: { status: 'selected' }, response: { application: application(14, 'selected') }, invoke: (api: HttpMerchantExtensionsApi) => api.updateMerchantApplication(14, 'selected') },
      { name: 'application archive', path: '/api/merchant/applications/15', method: 'DELETE', body: undefined, response: { application: application(15, 'archived') }, invoke: (api: HttpMerchantExtensionsApi) => api.archiveMerchantApplication(15) },
      { name: 'support message send', path: '/api/merchant/me/support-tickets/71/messages', method: 'POST', body: { body: 'Reply' }, response: { message: message(73, 71) }, invoke: (api: HttpMerchantExtensionsApi) => api.sendMerchantSupportTicketMessage(71, 'Reply') },
    ];
  })())('$name sends the contract-required idempotency header', async ({ path, method, body, response, invoke }) => {
    const fetchFn = fetchMock(response);
    const api = new HttpMerchantExtensionsApi(await authenticatedStore(), BASE_URL, fetchFn as unknown as typeof fetch);

    await invoke(api);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(`${BASE_URL}${path}`);
    expect(init?.method).toBe(method);
    expect(init?.body === undefined ? undefined : JSON.parse(String(init.body))).toEqual(body);
    expect((init?.headers as Record<string, string>)['Idempotency-Key']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
  });

  it('중첩 403 오류에서 STORE_ACCESS_DENIED와 서버 메시지를 보존한다', async () => {
    const fetchFn = fetchMock({ error: { code: 'STORE_ACCESS_DENIED', message: 'Merchant scope mismatch.' } }, 403);
    const api = new HttpMerchantExtensionsApi(await authenticatedStore(), BASE_URL, fetchFn as unknown as typeof fetch);

    await expect(api.getMerchantWallet()).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
      serverCode: 'STORE_ACCESS_DENIED',
      message: 'Merchant scope mismatch.',
    });
  });

  it('contract wrapper가 빠진 응답은 추정 fallback 없이 거부한다', async () => {
    const fetchFn = fetchMock({ campaign: { id: 1 } });
    const api = new HttpMerchantExtensionsApi(await authenticatedStore(), BASE_URL, fetchFn as unknown as typeof fetch);

    await expect(api.getMerchantCampaign(1)).rejects.toMatchObject({ status: 502 });
  });

  it('매장 프로필의 {store:null} 계약 경계를 성공으로 처리한다', async () => {
    const fetchFn = fetchMock({ store: null });
    const api = new HttpMerchantExtensionsApi(await authenticatedStore(), BASE_URL, fetchFn as unknown as typeof fetch);

    await expect(api.getMerchantStore()).resolves.toBeNull();
    expect(fetchFn.mock.calls[0][0]).toBe(`${BASE_URL}/api/merchant/me/store`);
  });

  it('items가 없을 때에만 목록 별칭을 허용하고 잘못된 items 타입은 거부한다', async () => {
    const campaign = {
      id: 7, title: 'QA campaign', body: 'exact server DTO', linked_coupon_id: null, status: 'draft',
      starts_at: null, ends_at: null, version: 1, created_at: '2026-12-30 12:00:00', updated_at: '2026-12-30 12:00:00',
    };
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ campaigns: [campaign] }))
      .mockResolvedValueOnce(jsonResponse({ items: { malformed: true }, campaigns: [campaign] }));
    const api = new HttpMerchantExtensionsApi(await authenticatedStore(), BASE_URL, fetchFn as unknown as typeof fetch);

    await expect(api.listMerchantCampaigns()).resolves.toEqual([campaign]);
    await expect(api.listMerchantCampaigns()).rejects.toMatchObject({ status: 502, code: 'UNKNOWN' });
  });

  it('필수 DTO 필드 누락과 primitive 타입 불일치를 성공 응답으로 받아들이지 않는다', async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ campaign: { id: 1, title: 'Missing fields' } }))
      .mockResolvedValueOnce(jsonResponse({ items: [{
        id: 12, consumer_ref: 'consumer-4', merchant_ref: 'merchant-7', appointment_at: '2026-12-31 10:00:00',
        party_size: '2', note: null, status: 'pending', version: 1,
        created_at: '2026-12-30 12:00:00', updated_at: '2026-12-30 12:00:00',
      }] }));
    const api = new HttpMerchantExtensionsApi(await authenticatedStore(), BASE_URL, fetchFn as unknown as typeof fetch);

    await expect(api.getMerchantCampaign(1)).rejects.toMatchObject({ status: 502, code: 'UNKNOWN' });
    await expect(api.listMerchantReservations()).rejects.toMatchObject({ status: 502, code: 'UNKNOWN' });
  });

  it('실제 확장 DTO 응답 wrapper와 snake_case 필드를 화면별로 그대로 매핑한다', async () => {
    const store = {
      merchant_ref: 'merchant-7', store_name: '테스트 매장', address: '서울시', phone: '02-000-0000',
      latitude: 37.5, longitude: 127.0, created_at: '2026-12-30 12:00:00', updated_at: '2026-12-30 12:01:00',
    };
    const campaign = {
      id: 17, title: '캠페인', body: '설명', linked_coupon_id: null, status: 'draft', starts_at: null, ends_at: null,
      version: 1, created_at: '2026-12-30 12:00:00', updated_at: '2026-12-30 12:01:00',
    };
    const conversation = {
      id: 8, consumer_ref: 'consumer-4', merchant_ref: 'merchant-7', status: 'open', last_message_at: null,
      created_at: '2026-12-30 12:00:00', updated_at: '2026-12-30 12:00:00',
    };
    const chatMessage = {
      id: 31, conversation_id: 8, sender_role: 'consumer', sender_ref: 'consumer-4', body: '문의 내용',
      created_at: '2026-12-30 12:02:00',
    };
    const reservation = {
      id: 12, consumer_ref: 'consumer-4', merchant_ref: 'merchant-7', appointment_at: '2026-12-31 10:00:00',
      party_size: 2, note: null, status: 'pending', version: 1,
      created_at: '2026-12-30 12:00:00', updated_at: '2026-12-30 12:00:00',
    };
    const opportunity = {
      id: 21, merchant_ref: 'merchant-7', kind: 'trial', title: '체험 공고', description: '공고 내용',
      status: 'published', deadline_at: null, created_at: '2026-12-30 12:00:00', updated_at: '2026-12-30 12:00:00',
    };
    const application = {
      id: 22, opportunity_id: 21, merchant_ref: 'merchant-7', consumer_ref: 'consumer-4', answer: '신청 답변',
      status: 'submitted', created_at: '2026-12-30 12:03:00', updated_at: '2026-12-30 12:03:00', archived_at: null,
    };
    const notification = {
      id: 41, owner_role: 'merchant', owner_ref: 'merchant-7', title: '알림 제목', body: '알림 내용',
      related_type: 'reservation', related_id: '12', created_at: '2026-12-30 12:04:00', read_at: null,
      private_phone_not_in_contract: 'must not pass through',
    };
    const wallet = { owner_role: 'merchant', owner_ref: 'merchant-7', currency: 'KRW', balance: 1200, updated_at: null };
    const ledger = {
      id: 51, owner_role: 'merchant', owner_ref: 'merchant-7', amount: -100, currency: 'KRW',
      entry_type: 'campaign_ad_spend', reference_id: '17', idempotency_key: 'key-1', created_at: '2026-12-30 12:05:00',
    };
    const member = { auth_id: 61, login_id: 'staff@example.test', merchant_ref: 'merchant-7', is_active: 1, role: null };
    const ticket = {
      id: 71, consumer_ref: 'consumer-4', merchant_ref: 'merchant-7', subject: '문의 제목', status: 'waiting_merchant',
      created_at: '2026-12-30 12:06:00', updated_at: '2026-12-30 12:07:00',
    };
    const supportMessage = {
      id: 72, ticket_id: 71, sender_role: 'consumer', sender_ref: 'consumer-4', body: '문의 메시지',
      created_at: '2026-12-30 12:08:00',
    };
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ store }))
      .mockResolvedValueOnce(jsonResponse({ items: [campaign] }))
      .mockResolvedValueOnce(jsonResponse({ items: [conversation] }))
      .mockResolvedValueOnce(jsonResponse({ messages: [chatMessage] }))
      .mockResolvedValueOnce(jsonResponse({ items: [reservation] }))
      .mockResolvedValueOnce(jsonResponse({ items: [opportunity] }))
      .mockResolvedValueOnce(jsonResponse({ items: [application] }))
      .mockResolvedValueOnce(jsonResponse({ items: [notification] }))
      .mockResolvedValueOnce(jsonResponse({ unread_count: 1 }))
      .mockResolvedValueOnce(jsonResponse({ wallet }))
      .mockResolvedValueOnce(jsonResponse({ items: [ledger] }))
      .mockResolvedValueOnce(jsonResponse({ items: [member] }))
      .mockResolvedValueOnce(jsonResponse({ items: [ticket] }))
      .mockResolvedValueOnce(jsonResponse({ ticket }))
      .mockResolvedValueOnce(jsonResponse({ messages: [supportMessage] }));
    const api = new HttpMerchantExtensionsApi(await authenticatedStore(), BASE_URL, fetchFn as unknown as typeof fetch);

    await expect(api.getMerchantStore()).resolves.toEqual(store);
    await expect(api.listMerchantCampaigns()).resolves.toEqual([campaign]);
    await expect(api.listMerchantConversations()).resolves.toEqual([conversation]);
    await expect(api.listMerchantConversationMessages(8)).resolves.toEqual([chatMessage]);
    await expect(api.listMerchantReservations()).resolves.toEqual([reservation]);
    await expect(api.listMerchantOpportunities()).resolves.toEqual([opportunity]);
    await expect(api.listMerchantOpportunityApplications(21)).resolves.toEqual([application]);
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
    await expect(api.getMerchantUnreadNotificationCount()).resolves.toEqual({ unread_count: 1 });
    await expect(api.getMerchantWallet()).resolves.toEqual(wallet);
    await expect(api.listMerchantWalletLedger()).resolves.toEqual([ledger]);
    await expect(api.listMerchantMembers()).resolves.toEqual([member]);
    await expect(api.listMerchantSupportTickets()).resolves.toEqual([ticket]);
    await expect(api.getMerchantSupportTicket(71)).resolves.toEqual(ticket);
    await expect(api.listMerchantSupportTicketMessages(71)).resolves.toEqual([supportMessage]);
    expect(fetchFn).toHaveBeenCalledTimes(15);
  });

  it.each([
    [401, 'UNAUTHORIZED'],
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [409, 'CONFLICT'],
    [503, 'SERVICE_UNAVAILABLE'],
  ] as const)('HTTP %i 응답에서 중첩 error.code/message와 상태 분류를 보존한다', async (status, code) => {
    const fetchFn = fetchMock({ error: { code: `QA_${status}`, message: `server message ${status}` } }, status);
    const api = new HttpMerchantExtensionsApi(await authenticatedStore(), BASE_URL, fetchFn as unknown as typeof fetch);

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
    const api = new HttpMerchantExtensionsApi(await authenticatedStore(), BASE_URL, fetchFn as unknown as typeof fetch);

    await expect(api.listMerchantReservations()).rejects.toMatchObject({ status: 502, code: 'UNKNOWN' });
  });
});

describe('legacy ExtendedApi boundary', () => {
  it('기존 화면 모델로의 임의 변환은 계속 차단하고 신규 raw client는 별도 사용한다', async () => {
    const fetchFn = fetchMock({});
    const api = new HttpExtendedApi(await authenticatedStore(), BASE_URL, fetchFn as unknown as typeof fetch);

    await expect(api.listCampaigns('merchant-1')).rejects.toMatchObject({ status: 501 });
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
