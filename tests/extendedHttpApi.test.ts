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
});

describe('legacy ExtendedApi boundary', () => {
  it('기존 화면 모델로의 임의 변환은 계속 차단하고 신규 raw client는 별도 사용한다', async () => {
    const fetchFn = fetchMock({});
    const api = new HttpExtendedApi(await authenticatedStore(), BASE_URL, fetchFn as unknown as typeof fetch);

    await expect(api.listCampaigns('merchant-1')).rejects.toMatchObject({ status: 501 });
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
