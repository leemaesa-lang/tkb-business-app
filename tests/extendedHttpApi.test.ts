import { describe, expect, it, vi } from 'vitest';
import { HttpExtendedApi } from '../src/api/httpExtendedApi';
import { MemoryTokenStore } from '../src/api/tokenStore';

type Call = { url: string; init: RequestInit };

function setup(reply: unknown, status = 200) {
  const calls: Call[] = [];
  const fetchFn = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    calls.push({ url: String(input), init });
    return new Response(reply === undefined ? '' : JSON.stringify(reply), { status });
  });
  const store = new MemoryTokenStore();
  const api = new HttpExtendedApi(store, 'https://biz.example.test', fetchFn as unknown as typeof fetch);
  return { api, calls, store };
}

function headers(call: Call): Record<string, string> {
  return call.init.headers as Record<string, string>;
}

describe('HttpExtendedApi draft contract adapter', () => {
  it('예약 목록은 매장 범위 경로, Bearer 인증, 응답 래퍼를 사용한다', async () => {
    const { api, calls, store } = setup({ reservations: [{ id: 'r1', storePublicId: 's /1' }] });
    await store.saveTokens('access-1');

    const result = await api.listReservations('s /1');

    expect(result).toEqual([{ id: 'r1', storePublicId: 's /1' }]);
    expect(calls[0].url).toBe('https://biz.example.test/api/v1/business/stores/s%20%2F1/reservations');
    expect(calls[0].init.method).toBe('GET');
    expect(headers(calls[0]).Authorization).toBe('Bearer access-1');
  });

  it('지원자 목록은 kind를 인코딩해 목록 경로로 보낸다', async () => {
    const { api, calls, store } = setup({ items: [{ id: 'a1', kind: 'EXPERIENCE' }] });
    await store.saveTokens('access-2');

    const result = await api.listApplicants('store-2', 'EXPERIENCE');

    expect(result).toEqual([{ id: 'a1', kind: 'EXPERIENCE' }]);
    expect(calls[0].url).toBe('https://biz.example.test/api/v1/business/stores/store-2/applicants?kind=EXPERIENCE');
    expect(headers(calls[0]).Authorization).toBe('Bearer access-2');
  });

  it('예약 상태 변경은 draft 경로·본문과 Idempotency-Key를 전달한다', async () => {
    const { api, calls, store } = setup({ reservation: { id: 'r1', status: 'CONFIRMED' } });
    await store.saveTokens('access-3');

    await api.updateReservationStatus('r1', 'CONFIRMED', 'store-3', 'reserve-key-1');

    expect(calls[0].url).toBe('https://biz.example.test/api/v1/business/stores/store-3/reservations/r1/status');
    expect(calls[0].init.method).toBe('POST');
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ status: 'CONFIRMED' });
    expect(headers(calls[0]).Authorization).toBe('Bearer access-3');
    expect(headers(calls[0])['Idempotency-Key']).toBe('reserve-key-1');
  });

  it('캠페인 생성은 초안 컬렉션 경로를 쓰고 멱등 키를 본문에서 제외한다', async () => {
    const { api, calls, store } = setup({ campaign: { id: 'c1', storePublicId: 'store-4', title: '확인용' } });
    await store.saveTokens('access-4');

    await api.createCampaign({ storePublicId: 'store-4', title: '확인용', idempotencyKey: 'campaign-key-1' });

    expect(calls[0].url).toBe('https://biz.example.test/api/v1/business/stores/store-4/campaigns');
    expect(calls[0].init.method).toBe('POST');
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ storePublicId: 'store-4', title: '확인용' });
    expect(headers(calls[0])['Idempotency-Key']).toBe('campaign-key-1');
  });

  it('지갑 충전 요청은 전달된 멱등 키와 amount 준비 DTO를 전송한다', async () => {
    const { api, calls, store } = setup({ wallet: { available: 2000 } });
    await store.saveTokens('access-5');

    await api.chargeWallet('store-5', 2000, 'charge-key-1');

    expect(calls[0].url).toBe('https://biz.example.test/api/v1/business/stores/store-5/wallet/charge');
    expect(calls[0].init.method).toBe('POST');
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ amount: 2000 });
    expect(headers(calls[0])['Idempotency-Key']).toBe('charge-key-1');
  });

  it('중첩 오류 응답은 HTTP 코드와 서버 code/message를 보존한다', async () => {
    const { api, store } = setup({ error: { code: 'WALLET_CONFLICT', message: '충전 상태 충돌' } }, 409);
    await store.saveTokens('access-6');

    await expect(api.chargeWallet('store-6', 1000, 'charge-key-2')).rejects.toMatchObject({
      status: 409,
      code: 'CONFLICT',
      serverCode: 'WALLET_CONFLICT',
      message: '충전 상태 충돌',
    });
  });

  it.each([
    { status: 401, code: 'UNAUTHORIZED' },
    { status: 403, code: 'FORBIDDEN' },
  ])('중첩 인증 오류 HTTP $status를 $code로 분류한다', async ({ status, code }) => {
    const { api, store, calls } = setup({ error: { code: 'AUTH_DENIED', message: '접근 거부' } }, status);
    await store.saveTokens('access-auth');

    await expect(api.listReservations('store-auth')).rejects.toMatchObject({
      status,
      code,
      serverCode: 'AUTH_DENIED',
      message: '접근 거부',
    });
    expect(calls).toHaveLength(1);
  });

  it('쿠폰 PIN 변경은 초안의 본문 키와 Idempotency-Key를 전달한다', async () => {
    const { api, calls, store } = setup(undefined);
    await store.saveTokens('access-pin');

    await api.changeCouponPin('store-pin', '1234', '5678', 'pin-key-1');

    expect(calls[0].url).toBe('https://biz.example.test/api/v1/business/stores/store-pin/coupon-pin');
    expect(calls[0].init.method).toBe('POST');
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ currentPin: '1234', newPin: '5678' });
    expect(headers(calls[0]).Authorization).toBe('Bearer access-pin');
    expect(headers(calls[0])['Idempotency-Key']).toBe('pin-key-1');
  });

  it('호출자가 키를 생략한 변이 요청에도 비어 있지 않은 Idempotency-Key를 만든다', async () => {
    const { api, calls, store } = setup(undefined);
    await store.saveTokens('access-generated-key');

    await api.changeCouponPin('store-pin', '1234', '5678');

    expect(headers(calls[0])['Idempotency-Key']).toBeTruthy();
  });

  it('토큰이 없으면 HTTP를 보내지 않고 401로 거부한다', async () => {
    const { api, calls } = setup({ reservations: [] });

    await expect(api.listReservations('store-7')).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
    expect(calls).toHaveLength(0);
  });

  it('세부 경로가 미확정인 요청은 네트워크 호출 전에 차단한다', async () => {
    const { api, calls, store } = setup({});
    await store.saveTokens('access-7');

    await expect(api.updateCampaign('c1', { status: 'OFF' }, 'store-7')).rejects.toMatchObject({ status: 501 });
    await expect(api.updateApplicantStatus('a1', 'SELECTED', 'store-7')).rejects.toMatchObject({ status: 501 });
    await expect(api.markNotificationRead('n1')).rejects.toMatchObject({ status: 501 });
    await expect(api.updateMemberPermissions('m1', [], 'store-7')).rejects.toMatchObject({ status: 501 });
    expect(calls).toHaveLength(0);
  });

  it('목록 응답이 계약 래퍼/배열이 아니면 임의 빈 목록 대신 502로 처리한다', async () => {
    const { api, store } = setup({ unexpected: true });
    await store.saveTokens('access-8');

    await expect(api.listReservations('store-8')).rejects.toMatchObject({ status: 502, code: 'UNKNOWN' });
  });
});
