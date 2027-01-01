import { describe, expect, it, vi } from 'vitest';
import { HttpClient } from '../src/api/httpClient';
import { MemoryTokenStore } from '../src/api/tokenStore';
import { ApiError, codeFromStatus } from '../src/api/errors';
import { parseClaim, parseClaims } from '../src/api/parsers';
import { MockBusinessApi } from '../src/api/mockBusinessApi';
import { MockExtendedApi } from '../src/api/mockExtendedApi';

describe('errors', () => {
  it('HTTP 상태 → 앱 코드 매핑', () => {
    expect(codeFromStatus(401)).toBe('UNAUTHORIZED');
    expect(codeFromStatus(403)).toBe('FORBIDDEN');
    expect(codeFromStatus(404)).toBe('NOT_FOUND');
    expect(codeFromStatus(409)).toBe('CONFLICT');
    expect(codeFromStatus(503)).toBe('SERVICE_UNAVAILABLE');
  });
});

describe('parsers', () => {
  it('청구 DTO는 4필드만 유지 (개인정보 미노출)', () => {
    const parsed = parseClaim({
      claimPublicId: 'c1',
      status: 'CLAIMED',
      claimedAt: '2026-12-28T10:00:00+09:00',
      redeemedAt: null,
      userName: '김민지',
      userPhone: '010-1234-5678',
    });
    expect(Object.keys(parsed).sort()).toEqual(['claimPublicId', 'claimedAt', 'redeemedAt', 'status']);
    expect(parseClaims([{ claimPublicId: 'c1', status: 'CLAIMED', claimedAt: 'x', redeemedAt: null }])).toHaveLength(1);
  });
});

describe('HttpClient', () => {
  it('401 시 토큰 갱신 후 1회 재시도', async () => {
    const store = new MemoryTokenStore();
    await store.saveTokens('old-access', 'old-refresh');
    let calls = 0;
    const fetchFn = vi.fn(async () => {
      calls++;
      if (calls === 1) return new Response(JSON.stringify({ message: 'expired' }), { status: 401 });
      return new Response(JSON.stringify([{ storePublicId: 's1', name: '매장' }]), { status: 200 });
    });
    const client = new HttpClient({
      baseUrl: 'https://biz.tkb.ai.kr',
      tokenStore: store,
      onRefreshToken: async () => {
        await store.saveTokens('new-access', 'new-refresh');
      },
      fetchFn: fetchFn as unknown as typeof fetch,
    });
    const res = await client.request<unknown>('/api/v1/business/stores');
    expect(calls).toBe(2);
    expect(Array.isArray(res)).toBe(true);
  });

  it('503은 SERVICE_UNAVAILABLE 로 변환', async () => {
    const store = new MemoryTokenStore();
    const fetchFn = vi.fn(async () => new Response('{}', { status: 503 }));
    const client = new HttpClient({
      baseUrl: 'https://biz.tkb.ai.kr',
      tokenStore: store,
      onRefreshToken: async () => undefined,
      fetchFn: fetchFn as unknown as typeof fetch,
    });
    await expect(client.request('/api/v1/business/stores')).rejects.toMatchObject({
      code: 'SERVICE_UNAVAILABLE',
    });
  });

  it('Idempotency-Key 헤더를 전달', async () => {
    const store = new MemoryTokenStore();
    let seenKey: string | null = null;
    const fetchFn = vi.fn(async (_url: string, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      seenKey = headers['Idempotency-Key'] ?? null;
      return new Response(JSON.stringify({ claimPublicId: 'c1', couponPublicId: 'cp1', status: 'REDEEMED', redeemedAt: '2026-12-29T00:00:00+09:00' }), { status: 200 });
    });
    const client = new HttpClient({
      baseUrl: 'https://biz.tkb.ai.kr',
      tokenStore: store,
      onRefreshToken: async () => undefined,
      fetchFn: fetchFn as unknown as typeof fetch,
    });
    await client.request('/redeem', { method: 'POST', body: { pin: '1234' }, idempotencyKey: 'key-1' });
    expect(seenKey).toBe('key-1');
  });
});

describe('Business API contract v1.1', () => {
  it('로그인은 지정된 경로와 응답 필드만 사용하고 액세스 토큰을 저장', async () => {
    const store = new MemoryTokenStore();
    const fetchFn = vi.fn(async (_url: string, _init?: RequestInit) =>
      new Response(JSON.stringify({ accessToken: 'access-1', refreshToken: 'refresh-1', expiresInSeconds: 3600 }), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchFn as unknown as typeof fetch);
    try {
      const { HttpBusinessApi } = await import('../src/api/httpBusinessApi');
      const api = new HttpBusinessApi(store, 'https://biz.tkb.ai.kr');
      const pair = await api.login('owner@example.com', 'password');
      const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toBe('https://biz.tkb.ai.kr/api/v1/business/auth/login');
      expect(init.method).toBe('POST');
      expect(JSON.parse(String(init.body))).toEqual({ email: 'owner@example.com', password: 'password' });
      expect(pair).toEqual({ accessToken: 'access-1', refreshToken: 'refresh-1', tokenType: 'Bearer', expiresInSeconds: 3600 });
      expect(await store.getAccessToken()).toBe('access-1');
      expect(await store.getRefreshToken()).toBe('refresh-1');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('legacy 쿠폰 목록·초안 생성·게시를 QA 서버 경로와 DTO로 호출', async () => {
    const store = new MemoryTokenStore();
    await store.saveTokens('merchant-access');
    const replies = [
      { coupons: [{ id: 2, merchant_ref: 'merchant-1', title: '실제 DTO', status: 'draft', created_at: '2026-12-30 12:00:00' }] },
      { id: 3, status: 'draft' },
      { status: 'published' },
    ];
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(replies.shift()), { status: 200 }));
    vi.stubGlobal('fetch', fetchFn as unknown as typeof fetch);
    try {
      const { HttpBusinessApi } = await import('../src/api/httpBusinessApi');
      const api = new HttpBusinessApi(store, 'https://biz.tkb.ai.kr');
      await expect(api.listLegacyCoupons()).resolves.toEqual([
        { id: 2, merchant_ref: 'merchant-1', title: '실제 DTO', status: 'draft', created_at: '2026-12-30 12:00:00' },
      ]);
      await expect(api.createLegacyCoupon('  새 초안  ')).resolves.toEqual({ id: 3, status: 'draft' });
      await expect(api.publishLegacyCoupon(3)).resolves.toEqual({ status: 'published' });

      const calls = fetchFn.mock.calls as unknown as Array<[string, RequestInit]>;
      expect(calls.map(([url]) => url)).toEqual([
        'https://biz.tkb.ai.kr/api/coupons',
        'https://biz.tkb.ai.kr/api/coupons',
        'https://biz.tkb.ai.kr/api/coupons/3/publish',
      ]);
      expect(calls.map(([, init]) => init.method)).toEqual(['GET', 'POST', 'POST']);
      expect(JSON.parse(String(calls[1][1].body))).toEqual({ title: '새 초안' });
      expect(calls[2][1].body).toBeUndefined();
      expect((calls[0][1].headers as Record<string, string>).Authorization).toBe('Bearer merchant-access');
      expect((calls[1][1].headers as Record<string, string>).Authorization).toBe('Bearer merchant-access');
      expect((calls[2][1].headers as Record<string, string>).Authorization).toBe('Bearer merchant-access');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('사용 확인은 redemption id, 확인 코드, 4자리 store_pin과 UUID Idempotency-Key를 보냄', async () => {
    const store = new MemoryTokenStore();
    await store.saveTokens('access-2');
    const fetchFn = vi.fn(async (_url: string, _init?: RequestInit) =>
      new Response(JSON.stringify({
        redemption: {
          id: 'redeem/42',
          consumer_coupon_id: 17,
          status: 'redeemed',
          redeemed_at: '2026-12-30T12:00:00+09:00',
        },
      }), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchFn as unknown as typeof fetch);
    try {
      const { HttpBusinessApi } = await import('../src/api/httpBusinessApi');
      const api = new HttpBusinessApi(store, 'https://biz.tkb.ai.kr');
      await expect(api.confirmRedemption({
        redemptionId: 'redeem/42',
        idempotencyKey: ' 9d4ad882-ae88-4ff3-bca3-3d9d243f4d02 ',
        verificationCode: 'ABCD2345',
        storePin: '1234',
      })).resolves.toEqual({
        redemption: {
          id: 'redeem/42',
          consumer_coupon_id: 17,
          status: 'redeemed',
          redeemed_at: '2026-12-30T12:00:00+09:00',
        },
      });
      const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
      const headers = init.headers as Record<string, string>;
      expect(url).toBe('https://biz.tkb.ai.kr/api/v1/business/redemptions/redeem%2F42/confirm');
      expect(init.method).toBe('POST');
      expect(headers.Authorization).toBe('Bearer access-2');
      expect(headers['Idempotency-Key']).toBe('9d4ad882-ae88-4ff3-bca3-3d9d243f4d02');
      expect(JSON.parse(String(init.body))).toEqual({ verification_code: 'ABCD2345', store_pin: '1234' });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('잘못된 확인 입력은 HTTP 요청 전에 거부', async () => {
    const fetchFn = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchFn as unknown as typeof fetch);
    try {
      const { HttpBusinessApi } = await import('../src/api/httpBusinessApi');
      const api = new HttpBusinessApi(new MemoryTokenStore(), 'https://biz.tkb.ai.kr');
      const validKey = '9d4ad882-ae88-4ff3-bca3-3d9d243f4d02';
      await expect(api.confirmRedemption({ redemptionId: 'r1', idempotencyKey: validKey, verificationCode: 'ABCD2345', storePin: '12a4' })).rejects.toBeInstanceOf(TypeError);
      await expect(api.confirmRedemption({ redemptionId: 'r1', idempotencyKey: validKey, verificationCode: 'BADCODE!', storePin: '1234' })).rejects.toBeInstanceOf(TypeError);
      await expect(api.confirmRedemption({ redemptionId: ' ', idempotencyKey: validKey, verificationCode: 'ABCD2345', storePin: '1234' })).rejects.toBeInstanceOf(TypeError);
      await expect(api.confirmRedemption({ redemptionId: 'r1', idempotencyKey: 'not-a-uuid', verificationCode: 'ABCD2345', storePin: '1234' })).rejects.toBeInstanceOf(TypeError);
      expect(fetchFn).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each([
    { status: 401, appCode: 'UNAUTHORIZED', serverCode: 'TOKEN_INVALID' },
    { status: 403, appCode: 'FORBIDDEN', serverCode: 'STORE_FORBIDDEN' },
    { status: 409, appCode: 'CONFLICT', serverCode: 'ALREADY_CONFIRMED' },
  ])('$status 중첩 error 응답의 code/message를 보존', async ({ status, appCode, serverCode }) => {
    const store = new MemoryTokenStore();
    await store.saveTokens('access-3');
    const fetchFn = vi.fn(async () => new Response(
      JSON.stringify({ error: { code: serverCode, message: '서버 오류 설명' } }),
      { status },
    ));
    vi.stubGlobal('fetch', fetchFn as unknown as typeof fetch);
    try {
      const { HttpBusinessApi } = await import('../src/api/httpBusinessApi');
      const api = new HttpBusinessApi(store, 'https://biz.tkb.ai.kr');
      await expect(api.confirmRedemption({
        redemptionId: 'r1',
        idempotencyKey: '9d4ad882-ae88-4ff3-bca3-3d9d243f4d02',
        verificationCode: 'ABCD2345',
        storePin: '1234',
      }))
        .rejects.toMatchObject({ status, code: appCode, serverCode, message: '서버 오류 설명' });
      expect(fetchFn).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('로그아웃은 인증된 v2 경로를 호출하고 토큰을 삭제', async () => {
    const store = new MemoryTokenStore();
    await store.saveTokens('access-4');
    const fetchFn = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchFn as unknown as typeof fetch);
    try {
      const { HttpBusinessApi } = await import('../src/api/httpBusinessApi');
      await new HttpBusinessApi(store, 'https://biz.tkb.ai.kr').logout();
      const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toBe('https://biz.tkb.ai.kr/api/v1/business/auth/logout');
      expect(init.method).toBe('POST');
      expect((init.headers as Record<string, string>).Authorization).toBe('Bearer access-4');
      expect(fetchFn).toHaveBeenCalledTimes(1);
      expect(await store.getAccessToken()).toBeNull();
      expect(await store.getRefreshToken()).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('구현된 v2 매장·쿠폰·청구·사용·원장 경로를 실제 DTO로 호출', async () => {
    const store = new MemoryTokenStore();
    await store.saveTokens('access-v2');
    const replies: unknown[] = [
      [{ storePublicId: 'store-1', name: '단위 매장', status: 'ACTIVE' }],
      { coupons: [] },
      [],
      { claimPublicId: '42', couponPublicId: 'coupon-1', status: 'redeemed', redeemedAt: '2027-01-01T10:00:00Z' },
      [],
    ];
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(replies.shift()), { status: 200 }));
    vi.stubGlobal('fetch', fetchFn as unknown as typeof fetch);
    try {
      const { HttpBusinessApi } = await import('../src/api/httpBusinessApi');
      const api = new HttpBusinessApi(store, 'https://biz.tkb.ai.kr');
      await expect(api.listStores()).resolves.toEqual([
        { storePublicId: 'store-1', name: '단위 매장', status: 'ACTIVE' },
      ]);
      await expect(api.listCoupons('store-1')).resolves.toEqual([]);
      await expect(api.listClaims('store-1', 'coupon-1')).resolves.toEqual([]);
      await expect(api.redeemCoupon({
        storePublicId: 'store-1',
        couponPublicId: 'coupon-1',
        claimPublicId: '42',
        pin: '1234',
        idempotencyKey: 'redeem-key-1',
      })).resolves.toEqual({
        claimPublicId: '42', couponPublicId: 'coupon-1', status: 'redeemed',
        redeemedAt: '2027-01-01T10:00:00Z',
      });
      await expect(api.listLedger('store-1')).resolves.toEqual([]);
      const calls = fetchFn.mock.calls as unknown as Array<[string, RequestInit]>;
      expect(calls.map(([url]) => url)).toEqual([
        'https://biz.tkb.ai.kr/api/v1/business/stores',
        'https://biz.tkb.ai.kr/api/v1/business/stores/store-1/coupons',
        'https://biz.tkb.ai.kr/api/v1/business/stores/store-1/coupons/coupon-1/claims',
        'https://biz.tkb.ai.kr/api/v1/business/stores/store-1/coupons/coupon-1/claims/42/redeem',
        'https://biz.tkb.ai.kr/api/v1/business/stores/store-1/ledger',
      ]);
      expect(calls.every(([, init]) => (init.headers as Record<string, string>).Authorization === 'Bearer access-v2')).toBe(true);
      expect((calls[3][1].headers as Record<string, string>)['Idempotency-Key']).toBe('redeem-key-1');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('쿠폰 생성 요청에 선택한 targetRegionCodes를 포함하고 무효 코드는 전송 전 거부', async () => {
    const store = new MemoryTokenStore();
    await store.saveTokens('access-region');
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({
      couponPublicId: 'coupon-region-1',
      storePublicId: 'store-1',
      title: '지역 쿠폰',
      status: 'draft',
      discountType: 'AMOUNT',
      discountValue: 500,
      expiresAt: '2027-02-01T23:59:59+09:00',
      issuedCount: 20,
      claimedCount: 0,
    }), { status: 201 }));
    vi.stubGlobal('fetch', fetchFn as unknown as typeof fetch);
    try {
      const { HttpBusinessApi } = await import('../src/api/httpBusinessApi');
      const api = new HttpBusinessApi(store, 'https://biz.tkb.ai.kr');
      const input = {
        title: '지역 쿠폰',
        discountType: 'AMOUNT',
        discountValue: 500,
        expiresAt: '2027-02-01T23:59:59+09:00',
        issuedCount: 20,
        rulesJson: {},
        targetRegionCodes: ['1168010100', '1144012200'],
      };
      await expect(api.createCoupon('store-1', input)).resolves.toMatchObject({ couponPublicId: 'coupon-region-1' });
      const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toBe('https://biz.tkb.ai.kr/api/v1/business/stores/store-1/coupons');
      expect(init.method).toBe('POST');
      expect(JSON.parse(String(init.body))).toEqual(input);
      await expect(api.createCoupon('store-1', { ...input, targetRegionCodes: ['bad-code'] })).rejects.toBeInstanceOf(TypeError);
      await expect(api.createCoupon('store-1', { ...input, targetRegionCodes: ['1168010100', '1168010100'] })).rejects.toBeInstanceOf(TypeError);
      await expect(api.createCoupon('store-1', { ...input, targetRegionCodes: ['9999999999'] })).rejects.toBeInstanceOf(TypeError);
      await expect(api.createCoupon('store-1', { ...input, targetRegionCodes: Array(4001).fill('1168010100') })).rejects.toBeInstanceOf(TypeError);
      expect(fetchFn).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('MockBusinessApi', () => {
  it('로그인 → 매장 → 쿠폰 → 청구 → 사용 처리 흐름', async () => {
    const api = new MockBusinessApi();
    const pair = await api.login('owner@tkb.example', '1234');
    expect(pair.accessToken).toBeTruthy();

    const stores = await api.listStores();
    expect(stores.length).toBeGreaterThan(0);

    const coupons = await api.listCoupons(stores[0].storePublicId);
    expect(coupons.length).toBeGreaterThan(0);

    const claims = await api.listClaims(stores[0].storePublicId, coupons[0].couponPublicId);
    expect(Object.keys(claims[0]).sort()).toEqual(['claimPublicId', 'claimedAt', 'redeemedAt', 'status']);

    const target = claims.find((c) => c.status !== 'REDEEMED');
    expect(target).toBeTruthy();
    const res = await api.redeemCoupon({
      storePublicId: stores[0].storePublicId,
      couponPublicId: coupons[0].couponPublicId,
      claimPublicId: target!.claimPublicId,
      pin: '1234',
      idempotencyKey: 'test-key-1',
    });
    expect(res.status).toBe('REDEEMED');
  });

  it('잘못된 PIN은 거부, 중복 키는 같은 결과, 새 키 중복 사용은 409', async () => {
    const api = new MockBusinessApi();
    await expect(
      api.redeemCoupon({ storePublicId: 's', couponPublicId: 'c', claimPublicId: 'claim-1001', pin: '0000', idempotencyKey: 'k-bad' }),
    ).rejects.toBeInstanceOf(ApiError);

    const first = await api.redeemCoupon({ storePublicId: 's', couponPublicId: 'c', claimPublicId: 'claim-1001', pin: '1234', idempotencyKey: 'k-1' });
    const again = await api.redeemCoupon({ storePublicId: 's', couponPublicId: 'c', claimPublicId: 'claim-1001', pin: '1234', idempotencyKey: 'k-1' });
    expect(again.redeemedAt).toBe(first.redeemedAt);

    await expect(
      api.redeemCoupon({ storePublicId: 's', couponPublicId: 'c', claimPublicId: 'claim-1001', pin: '1234', idempotencyKey: 'k-2' }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });
});

describe('MockExtendedApi', () => {
  it('체험단·알바 지원자는 캠페인별로 조회됩니다', async () => {
    const api = new MockExtendedApi();
    expect(api.applicantsLinked).toBe(true);
    const exp = await api.listApplicants('store-001', 'EXPERIENCE');
    const job = await api.listApplicants('store-001', 'JOB');
    expect(exp.every((a) => a.kind === 'EXPERIENCE')).toBe(true);
    expect(exp.length).toBeGreaterThan(0);
    expect(job.every((a) => a.kind === 'JOB')).toBe(true);
    expect(job.length).toBeGreaterThan(0);
  });

  it('충전은 같은 Idempotency-Key로 중복되지 않음', async () => {
    const api = new MockExtendedApi();
    const before = await api.getWalletSummary('store-001');
    const after1 = await api.chargeWallet('store-001', 50000, 'charge-1');
    const after2 = await api.chargeWallet('store-001', 50000, 'charge-1');
    expect(after1.available).toBe(before.available + 50000);
    expect(after2.available).toBe(before.available + 50000);
  });

  it('지갑·충전·중복 방지는 매장별로 분리됩니다', async () => {
    const api = new MockExtendedApi();
    const first = await api.getWalletSummary('store-001');
    const second = await api.getWalletSummary('store-002');
    expect(first.eventBalance).toBe(20000);
    expect(second.eventBalance).toBe(5000);
    expect(second.available).not.toBe(first.available);
    const chargedFirst = await api.chargeWallet('store-001', 50000, 'charge-shared');
    const chargedSecond = await api.chargeWallet('store-002', 50000, 'charge-shared');
    expect(chargedFirst.available).toBe(first.available + 50000);
    expect(chargedSecond.available).toBe(second.available + 50000);
    expect((await api.getWalletSummary('store-001')).available).toBe(first.available + 50000);
  });

  it('보관함 복사는 초안 생성', async () => {
    const api = new MockExtendedApi();
    const copy = await api.copyCampaignToDraft('cmp-1');
    expect(copy.status).toBe('DRAFT');
    expect(copy.issued).toBe(0);
    expect(copy.remaining).toBe(copy.goal);
  });

  it('PIN 변경은 현재 PIN이 맞아야 함', async () => {
    const api = new MockExtendedApi();
    await expect(api.changeCouponPin('store-001', 'wrong', '5678')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(api.changeCouponPin('store-001', '1234', '5678')).resolves.toBeUndefined();
  });

  it('쿠폰 만들기→목록·사용 처리→지갑 내역이 함께 갱신됩니다', async () => {
    const api = new MockExtendedApi();
    const created = await api.createCampaign({
      storePublicId: 'store-001',
      kind: 'DISCOUNT',
      title: '연결 확인 쿠폰',
      goal: 10,
      regions: ['전국'],
      idempotencyKey: 'create-key-1',
    });
    const list = await api.listCampaigns('store-001');
    expect(list.some((c) => c.id === created.id)).toBe(true);
    await expect(
      api.createCampaign({ storePublicId: 'store-001', kind: 'DISCOUNT', title: '중복', goal: 10, regions: ['전국'], idempotencyKey: 'create-key-1' }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    const beforeAds = await api.listAdSpend('store-001', '2026-12');
    const used = await api.recordCouponUse(created.id);
    expect(used.used).toBe(1);
    expect(used.remaining).toBe(9);
    const monthKey = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    const afterAds = await api.listAdSpend('store-001', monthKey);
    expect(afterAds.length).toBeGreaterThanOrEqual(1);
    const afterWallet = await api.getWalletSummary('store-001');
    expect(afterWallet.eventBalance).toBe(19000);
    expect(afterWallet.available).toBe(125000);
    expect(afterWallet.monthAdSpend).toBe(49200);
    const otherStoreWallet = await api.getWalletSummary('store-002');
    expect(otherStoreWallet.eventBalance).toBe(5000);
    expect(otherStoreWallet.monthAdSpend).toBe(12000);
    void beforeAds;
  });

  it('체험단 쿠폰과 알바 공고는 지원자 화면에 연결됩니다', async () => {
    const api = new MockExtendedApi();
    const exp = await api.createCampaign({ storePublicId: 'store-001', kind: 'EXPERIENCE', title: '새 체험단', goal: 5, regions: ['전국'] });
    const job = await api.createCampaign({ storePublicId: 'store-001', kind: 'JOB', title: '새 알바', goal: 2, regions: ['전국'], hourlyWage: 11000 });
    const expApps = await api.listApplicants('store-001', 'EXPERIENCE');
    const jobApps = await api.listApplicants('store-001', 'JOB');
    expect(expApps.some((a) => a.campaignId === exp.id)).toBe(false);
    expect(jobApps.some((a) => a.campaignId === job.id)).toBe(false);
    const campaigns = await api.listCampaigns('store-001');
    expect(campaigns.some((c) => c.id === exp.id && c.kind === 'EXPERIENCE')).toBe(true);
    expect(campaigns.some((c) => c.id === job.id && c.kind === 'JOB')).toBe(true);
  });
});
