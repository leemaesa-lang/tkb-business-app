import { describe, expect, it, vi } from 'vitest';
import { HttpExtendedApi } from '../src/api/httpExtendedApi';
import { MemoryTokenStore } from '../src/api/tokenStore';

describe('HttpExtendedApi QA allowlist', () => {
  it('확장 경로가 없는 QA 브랜치에서는 조회·생성·충전·PIN 변경을 네트워크 전에 차단한다', async () => {
    const fetchFn = vi.fn(async () => new Response('{}', { status: 200 }));
    const store = new MemoryTokenStore();
    await store.saveTokens('access-1');
    const api = new HttpExtendedApi(store, 'https://biz.example.test', fetchFn as unknown as typeof fetch);

    await expect(api.listReservations('store-1')).rejects.toMatchObject({ status: 501 });
    await expect(api.createCampaign({ storePublicId: 'store-1', title: '확인용' })).rejects.toMatchObject({ status: 501 });
    await expect(api.chargeWallet('store-1', 1000, 'charge-key')).rejects.toMatchObject({ status: 501 });
    await expect(api.changeCouponPin('store-1', '1234', '5678')).rejects.toMatchObject({ status: 501 });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('세부 동작 경로가 미확정인 지원자·알림·구성원 변이는 fail-closed 처리한다', async () => {
    const fetchFn = vi.fn(async () => new Response('{}', { status: 200 }));
    const store = new MemoryTokenStore();
    await store.saveTokens('access-2');
    const api = new HttpExtendedApi(store, 'https://biz.example.test', fetchFn as unknown as typeof fetch);

    await expect(api.updateCampaign('c1', { status: 'OFF' }, 'store-1')).rejects.toMatchObject({ status: 501 });
    await expect(api.updateApplicantStatus('a1', 'SELECTED', 'store-1')).rejects.toMatchObject({ status: 501 });
    await expect(api.deleteApplicant('a1', 'store-1')).rejects.toMatchObject({ status: 501 });
    await expect(api.markNotificationRead('n1')).rejects.toMatchObject({ status: 501 });
    await expect(api.updateMemberPermissions('m1', [], 'store-1')).rejects.toMatchObject({ status: 501 });
    await expect(api.removeMember('m1', 'store-1')).rejects.toMatchObject({ status: 501 });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('토큰이 없어도 서버에 요청하지 않고 401로 거부한다', async () => {
    const fetchFn = vi.fn(async () => new Response('{}', { status: 200 }));
    const api = new HttpExtendedApi(new MemoryTokenStore(), 'https://biz.example.test', fetchFn as unknown as typeof fetch);

    await expect(api.listCampaigns('store-1')).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
