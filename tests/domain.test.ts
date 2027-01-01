import { describe, expect, it } from 'vitest';
import {
  claimStage,
  ageBandForAge,
  canStartPremium,
  COMMON_COUPON_API_CONFIRMED,
  couponClaimRequirement,
  couponPublishGate,
  couponTabKey,
  hasClaimedThisMonth,
  isCouponOperable,
  isMinorVisibleCoupon,
  membershipRequirement,
  memberEligibility,
  verifiedAgeAt,
} from '../src/domain/couponPolicy';
import {
  MAX_PHOTOS,
  canAddPhoto,
  canAddVideo,
  clampQuantity,
  copyAsDraft,
  photoCounter,
  planPickedPhotos,
  planPickedVideo,
  videoCounter,
} from '../src/domain/couponMedia';
import {
  RESERVATION_ACTIONS,
  filterReservations,
  timeOptions,
  visiblePhone,
} from '../src/domain/reservations';
import {
  NATIONWIDE,
  REGION_TREE,
  districtWholeLabel,
  districtWholeSelected,
  districtPathsFor,
  flattenLeafRegions,
  leafLabel,
  removeRegion,
  regionChipLabel,
  regionCodesForSelection,
  regionSummary,
  resolveDefaultRegion,
  resolveRegionFromSelection,
  resolveRegionFromText,
  searchDongs,
  toggleDistrictWhole,
  toggleRegion,
} from '../src/domain/regions';
import {
  QUICK_CHARGE_AMOUNTS,
  addQuickCharge,
  adSpendPercent,
  applyCharge,
  canInstallment,
  deductCost,
  maskAccountNumber,
  maskHolderName,
  partnerMonthlyAmount,
  shiftMonth,
  subscriptionTotal,
  validateChargeAmount,
  validatePartnerAccount,
  validateSubscriptionMonths,
} from '../src/domain/wallet';
import {
  callablePhone,
  canOpenChat,
  doneSummary,
  moreButtonLabel,
  pendingSummaryText,
  showCancelSelection,
  splitApplicants,
  validateChatDraft,
  visiblePending,
} from '../src/domain/applicants';
import {
  administrativeSummary,
  businessKindOptions,
  formatBusinessNumber,
  isStoreLocationConfirmed,
  mapSearchLinks,
  normalizeStorePin,
  resolveRoadAddressSelection,
  spacedPin,
  storeLocationStatusLabel,
  validateInquiryDraft,
  validateRoadAddressSelection,
  validateStoreBasicInfo,
  validateStorePin,
  verifiedAdministrativeCode,
  visibleInquiries,
} from '../src/domain/settings';
import type { Applicant, Reservation } from '../src/types';

describe('couponPolicy', () => {
  it('1만 원 미만은 비회원 허용, 이상은 정회원 필요', () => {
    expect(membershipRequirement(9999, false)).toBe('GUEST_ALLOWED');
    expect(membershipRequirement(10000, false)).toBe('MEMBER_REQUIRED');
  });

  it('체험단은 금액과 무관하게 정회원 기준', () => {
    expect(membershipRequirement(100, true)).toBe('MEMBER_REQUIRED');
  });

  it('공통 쿠폰 API 확인 전에는 쿠폰 신규 발행만 막고 나머지는 유지한다', () => {
    expect(COMMON_COUPON_API_CONFIRMED).toBe(false);
    expect(couponPublishGate({ kind: 'DISCOUNT' }).open).toBe(false);
    expect(couponPublishGate({ kind: 'DISCOUNT' }).reason).toContain('공통 쿠폰 API 계약');
    expect(couponPublishGate({ kind: 'DISCOUNT', confirmed: true }).open).toBe(true);
    expect(couponPublishGate({ kind: 'JOB' }).open).toBe(true);
    expect(couponPublishGate({ kind: 'ALWAYS_AD' }).open).toBe(true);
    expect(couponPublishGate({ kind: 'DISCOUNT', isEdit: true }).open).toBe(true);
  });

  it('회원 등급과 본인확인 연령은 분리해서 판정한다', () => {
    const now = new Date('2026-12-29T12:00:00+09:00');
    expect(verifiedAgeAt('2007-12-29', now)).toBe(19);
    expect(ageBandForAge(13)).toBe('UNDER_14');
    expect(ageBandForAge(18)).toBe('14_TO_18');
    expect(ageBandForAge(29)).toBe('19_TO_29');
    expect(memberEligibility({ phoneVerified: true, verifiedBirthDate: '2008-01-01', grade: 'FREE' }, now).isMinor).toBe(true);
    expect(memberEligibility({ phoneVerified: false, verifiedBirthDate: '2000-01-01', grade: 'PREMIUM', subscriptionActive: true }, now).isAdult).toBe(false);
    expect(canStartPremium({ phoneVerified: true, verifiedBirthDate: '2000-01-01' }, now)).toBe(true);
    expect(canStartPremium({ phoneVerified: true, verifiedBirthDate: '2010-01-01' }, now)).toBe(false);
  });

  it('고액 쿠폰은 활성 정회원 또는 확인된 미성년자에게만 예외 발급한다', () => {
    const now = new Date('2026-12-29T12:00:00+09:00');
    const freeAdult = { phoneVerified: true, verifiedBirthDate: '2000-01-01', grade: 'FREE' as const };
    const premiumAdult = { phoneVerified: true, verifiedBirthDate: '2000-01-01', grade: 'PREMIUM' as const, subscriptionActive: true };
    const minor = { phoneVerified: true, verifiedBirthDate: '2010-01-01', grade: 'FREE' as const };
    expect(couponClaimRequirement({ benefitWon: 9999, identity: freeAdult, now })).toBe('ALLOWED');
    expect(couponClaimRequirement({ benefitWon: 10000, identity: freeAdult, now })).toBe('PREMIUM_OR_MINOR_REQUIRED');
    expect(couponClaimRequirement({ benefitWon: 10000, identity: premiumAdult, now })).toBe('ALLOWED');
    expect(couponClaimRequirement({ benefitWon: 10000, identity: minor, now })).toBe('ALLOWED');
    expect(couponClaimRequirement({ benefitWon: 10000, adultOnly: true, identity: minor, now })).toBe('ADULT_ONLY');
    expect(couponClaimRequirement({ benefitWon: 10000, adultOnly: true, identity: premiumAdult, now })).toBe('ALLOWED');
    expect(couponClaimRequirement({ benefitWon: 100, excludeMinor: true, identity: minor, now })).toBe('MINOR_EXCLUDED');
  });

  it('성인 제한 업종 쿠폰은 미성년자에게 노출하지 않는다', () => {
    expect(isMinorVisibleCoupon({ businessType: '주류/유흥', businessKind: '호프/맥주펍' })).toBe(false);
    expect(isMinorVisibleCoupon({ businessType: '카페·디저트', businessKind: '카페' })).toBe(true);
    expect(isMinorVisibleCoupon({ businessType: '카페·디저트', businessKind: '카페', adultOnly: true })).toBe(false);
  });

  it('같은 매장·같은 쿠폰 월 1회 수령 제한', () => {
    const now = new Date('2026-12-15T12:00:00+09:00');
    const history = [
      { storePublicId: 's1', couponPublicId: 'c1', claimedAt: '2026-12-02T10:00:00+09:00', userKey: 'u1' },
      { storePublicId: 's1', couponPublicId: 'c1', claimedAt: '2026-11-02T10:00:00+09:00', userKey: 'u1' },
    ];
    expect(hasClaimedThisMonth(history, 's1', 'c1', 'u1', now)).toBe(true);
    expect(hasClaimedThisMonth(history, 's1', 'c2', 'u1', now)).toBe(false);
    expect(hasClaimedThisMonth(history, 's1', 'c1', 'u2', now)).toBe(false);
  });

  it('PIN 사용 완료와 수령/예약 상태를 분리', () => {
    expect(claimStage({ claimedAt: '2026-12-01T00:00:00+09:00', redeemedAt: null })).toBe('CLAIMED');
    expect(
      claimStage({ claimedAt: '2026-12-01T00:00:00+09:00', redeemedAt: null, reservedAt: '2026-12-02T00:00:00+09:00' }),
    ).toBe('RESERVED');
    expect(
      claimStage({ claimedAt: '2026-12-01T00:00:00+07:00', redeemedAt: '2026-12-03T00:00:00+09:00' }),
    ).toBe('REDEEMED');
  });

  it('쿠폰 메뉴 탭 구분: 발행·체험단·알바', () => {
    expect(couponTabKey('DISCOUNT')).toBe('issued');
    expect(couponTabKey('FREE_SHIPPING')).toBe('issued');
    expect(couponTabKey('ALWAYS_AD')).toBe('issued');
    expect(couponTabKey('SAME_DAY')).toBe('issued');
    expect(couponTabKey('EXPERIENCE')).toBe('experience');
    expect(couponTabKey('JOB')).toBe('job');
  });

  it('종료됨·수량 마감·기간 만료는 조작 불가', () => {
    const now = new Date('2026-12-29T12:00:00+09:00');
    expect(isCouponOperable({ status: 'ACTIVE', remaining: 5, periodEnd: '2027-01-31' }, now)).toBe(true);
    expect(isCouponOperable({ status: 'ENDED', remaining: 5 }, now)).toBe(false);
    expect(isCouponOperable({ status: 'ACTIVE', remaining: 0 }, now)).toBe(false);
    expect(isCouponOperable({ status: 'ACTIVE', remaining: 5, periodEnd: '2026-12-28' }, now)).toBe(false);
  });
});

describe('couponMedia', () => {
  it('사진 최대 5장', () => {
    expect(canAddPhoto(4)).toBe(true);
    expect(canAddPhoto(MAX_PHOTOS)).toBe(false);
    expect(photoCounter(2)).toBe('사진 2/5');
  });

  it('영상 최대 1개·30초 이내', () => {
    expect(canAddVideo(0, 30).ok).toBe(true);
    expect(canAddVideo(0, 31).ok).toBe(false);
    expect(canAddVideo(1, 10).ok).toBe(false);
    expect(videoCounter(1)).toBe('영상 1/1');
  });

  it('사진 보관함에서는 사진만 최대 5장까지 받는다', () => {
    const picked = [
      { uri: 'photo-1', type: 'image' as const, mimeType: 'image/jpeg' },
      { uri: 'photo-2', type: 'image' as const, mimeType: 'image/jpeg' },
      { uri: 'video-1', type: 'video' as const, mimeType: 'video/mp4' },
    ];
    expect(planPickedPhotos(4, picked).accepted.map((asset) => asset.uri)).toEqual(['photo-1']);
    expect(planPickedPhotos(4, picked).rejectedCount).toBe(1);
  });

  it('영상 보관함에서는 30초 이내 영상 1개만 받는다', () => {
    expect(planPickedVideo(0, { uri: 'video-1', type: 'video', duration: 30000 }).ok).toBe(true);
    expect(planPickedVideo(0, { uri: 'video-2', type: 'video', duration: 31000 }).ok).toBe(false);
    expect(planPickedVideo(0, { uri: 'photo-1', type: 'image', mimeType: 'image/jpeg' }).ok).toBe(false);
  });

  it('수량 스테퍼 clamp', () => {
    expect(clampQuantity(0)).toBe(1);
    expect(clampQuantity(5)).toBe(5);
  });

  it('보관함 복사는 초안으로 복사하고 통계를 미복제', () => {
    const src = { title: 'x', issued: 100, used: 40, remaining: 60, status: 'ACTIVE' as const };
    const draft = copyAsDraft(src);
    expect(draft.status).toBe('DRAFT');
    expect(draft.issued).toBe(0);
    expect(draft.used).toBe(0);
  });
});

describe('reservations', () => {
  const now = new Date('2026-12-29T12:00:00+09:00');
  const mk = (id: string, visitAt: string): Reservation => ({
    id,
    storePublicId: 's1',
    visitorName: '방문자',
    visitAt,
    partySize: 2,
    purpose: '예약',
    status: 'PENDING',
    phoneConsent: true,
    createdAt: visitAt,
  });

  it('상태별 버튼: 승인 대기/확정/최종 상태', () => {
    expect(RESERVATION_ACTIONS.PENDING.map((a) => a.label)).toEqual(['승인', '거절']);
    expect(RESERVATION_ACTIONS.CONFIRMED.map((a) => a.label)).toEqual(['방문 완료', '노쇼', '취소']);
    expect(RESERVATION_ACTIONS.COMPLETED).toEqual([]);
  });

  it('전체·오늘·내일·날짜 필터', () => {
    const list = [
      mk('1', '2026-12-29T14:00:00+09:00'),
      mk('2', '2026-12-30T12:00:00+09:00'),
      mk('3', '2027-01-05T12:00:00+09:00'),
    ];
    expect(filterReservations(list, 'ALL', undefined, now)).toHaveLength(3);
    expect(filterReservations(list, 'TODAY', undefined, now).map((r) => r.id)).toEqual(['1']);
    expect(filterReservations(list, 'TOMORROW', undefined, now).map((r) => r.id)).toEqual(['2']);
    expect(filterReservations(list, 'DATE', '2027-01-05T00:00:00+09:00', now).map((r) => r.id)).toEqual(['3']);
  });

  it('24시간제 30분 단위 시간 옵션', () => {
    const opts = timeOptions();
    expect(opts).toHaveLength(48);
    expect(opts[0]).toBe('00:00');
    expect(opts[25]).toBe('12:30');
  });

  it('전화는 동의 시에만 연결', () => {
    expect(visiblePhone({ ...mk('1', '2026-12-29T14:00:00+09:00'), phoneConsent: true, phone: '010-1' })).toBe('010-1');
    expect(visiblePhone({ ...mk('1', '2026-12-29T14:00:00+09:00'), phoneConsent: false, phone: '010-1' })).toBeNull();
  });
});

describe('regions', () => {
  it('전국은 단독 선택', () => {
    expect(toggleRegion(['서울특별시 강남구'], NATIONWIDE)).toEqual([NATIONWIDE]);
    expect(toggleRegion([NATIONWIDE], '서울특별시 강남구')).toEqual(['서울특별시 강남구']);
  });

  it('다중 선택·개별 제거', () => {
    const selected = toggleRegion(toggleRegion([], '서울특별시 강남구 역삼동'), '경기도 성남시 분당구');
    expect(selected).toHaveLength(2);
    expect(removeRegion(selected, '서울특별시 강남구 역삼동')).toEqual(['경기도 성남시 분당구']);
  });

  it('구 전체는 개별 동을 대체하고 다시 누르면 해제', () => {
    const withDongs = ['서울특별시 강남구 역삼1동', '서울특별시 강남구 삼성동', '서울특별시 마포구 합정동'];
    const whole = toggleDistrictWhole(withDongs, '서울특별시', '강남구');
    expect(whole).toEqual(['서울특별시 마포구 합정동', '서울특별시 강남구 전체']);
    expect(districtWholeSelected(whole, '서울특별시', '강남구')).toBe(true);
    expect(toggleDistrictWhole(whole, '서울특별시', '강남구')).toEqual(['서울특별시 마포구 합정동']);
    expect(districtWholeLabel('서울특별시', '강남구')).toBe('서울특별시 강남구 전체');
  });

  it('읍·면·동 검색은 현재 시·군·구 범위만 봅니다', () => {
    expect(searchDongs('역삼', '서울특별시', '강남구')).toContain('서울특별시 강남구 역삼동');
    expect(searchDongs('역삼', '서울특별시', '마포구')).toEqual([]);
    expect(searchDongs('', '서울특별시', '강남구').length).toBeGreaterThan(0);
  });

  it('전국 17개 시·도와 하위 행정구역이 누락 없이 연결됩니다', () => {
    expect(REGION_TREE).toHaveLength(17);
    expect(REGION_TREE.map((s) => s.name)).toContain('제주특별자치도');
    expect(REGION_TREE.map((s) => s.name)).toContain('세종특별자치시');
    const leaves = flattenLeafRegions();
    expect(leaves.length).toBeGreaterThan(10000);
    expect(leaves).toContain('경기도 군포시 산본동');
    expect(leaves).toContain('제주특별자치도 제주시 노형동');
    expect(leaves).toContain('서울특별시 강남구 역삼동');
    expect(districtPathsFor('경기도')).toContain('군포시');
    expect(districtPathsFor('경기도')).toContain('수원시 영통구');
    expect(districtPathsFor('제주특별자치도')).toEqual(expect.arrayContaining(['제주시', '서귀포시']));
    expect(leafLabel('경기도 김포시 통진읍 도사리', '경기도', '김포시')).toBe('통진읍 도사리');
  });

  it('기본 선택은 서울 고정이 아니라 매장 주소를 따릅니다', () => {
    expect(resolveDefaultRegion({
      region: '경기도 군포시 산본동',
      roadAddress: '경기도 군포시 산본로 123',
      administrativeDistrict: '산본동',
    })?.full).toBe('경기도 군포시 산본동');
    expect(resolveRegionFromText('제주특별자치도 제주시 노형동')?.sido).toBe('제주특별자치도');
    expect(resolveRegionFromText('제주특별자치도 제주시 노형동')?.gu).toBe('제주시');
    expect(resolveDefaultRegion({
      roadAddress: '서울특별시 강남구 테헤란로 123',
      region: '서울특별시 강남구 역삼동',
      administrativeDistrict: '역삼동',
    })?.full).toBe('서울특별시 강남구 역삼동');
    expect(resolveRegionFromSelection(['경기도 군포시 산본동'])?.gu).toBe('군포시');
    expect(resolveDefaultRegion({ roadAddress: '', region: '', administrativeDistrict: '' })).toBeNull();
  });

  it('지역 칩과 요약 표시 형식', () => {
    expect(regionChipLabel(NATIONWIDE)).toBe('전국 전체');
    expect(regionSummary([])).toBe('시·도·구·동 선택');
    expect(regionSummary(['서울특별시 강남구 역삼1동'])).toBe('서울특별시 강남구 역삼1동');
    expect(regionSummary(['서울특별시 강남구 전체'])).toBe('서울특별시 강남구 전체');
    expect(regionSummary(['서울특별시 강남구 역삼1동', '서울특별시 마포구 합정동', '경기도 수원시 영통구 영통동'])).toBe('서울특별시 강남구 역삼1동, 서울특별시 마포구 합정동 외 1곳');
  });

  it('선택한 동·구 전체를 공식 10자리 코드 배열로 변환', () => {
    expect(regionCodesForSelection(['서울특별시 강남구 역삼동'])).toEqual(['1168010100']);
    const gangnamCodes = regionCodesForSelection(['서울특별시 강남구 전체']);
    expect(gangnamCodes).toContain('1168010100');
    expect(gangnamCodes).toContain('1168010300');
    expect(gangnamCodes).not.toContain('1168000000');
    expect(gangnamCodes.length).toBeGreaterThan(1);
    expect(() => regionCodesForSelection([NATIONWIDE])).toThrow(/전국 범위를 공식 코드로 온전히/);
  });

  it('빈 지역·미매핑 지역·전국 혼합 선택은 거부', () => {
    expect(() => regionCodesForSelection([])).toThrow(TypeError);
    expect(() => regionCodesForSelection(['서울특별시 강남구 없는동'])).toThrow(/공식 지역 코드/);
    expect(() => regionCodesForSelection([NATIONWIDE, '서울특별시 강남구 역삼동'])).toThrow(/함께 선택/);
  });
});

describe('wallet', () => {
  it('빠른 금액 버튼 5만원/10만원', () => {
    expect(QUICK_CHARGE_AMOUNTS).toEqual([50000, 100000]);
  });

  it('충전 금액 검증', () => {
    expect(validateChargeAmount(50000).ok).toBe(true);
    expect(validateChargeAmount(0).ok).toBe(false);
    expect(validateChargeAmount(100.5).ok).toBe(false);
    expect(validateChargeAmount(49999).ok).toBe(false);
    expect(validateChargeAmount(49999).reason).toBe('최소 50,000원부터 가능합니다');
    expect(validateChargeAmount(100000).ok).toBe(true);
  });

  it('빠른 충전 버튼은 입력값에 더하기', () => {
    expect(addQuickCharge(50000, 50000)).toBe(100000);
    expect(addQuickCharge(0, 50000)).toBe(50000);
    expect(addQuickCharge(30000, 100000)).toBe(130000);
  });

  it('광고비 소진율은 120,000원 기준 최대 100%', () => {
    expect(adSpendPercent(0)).toBe(0);
    expect(adSpendPercent(60000)).toBe(50);
    expect(adSpendPercent(120000)).toBe(100);
    expect(adSpendPercent(240000)).toBe(100);
    expect(adSpendPercent(48200)).toBe(40);
  });

  it('구독 선결제 개월·총액 계산', () => {
    expect(validateSubscriptionMonths(1).ok).toBe(true);
    expect(validateSubscriptionMonths(36).ok).toBe(true);
    expect(validateSubscriptionMonths(0).ok).toBe(false);
    expect(validateSubscriptionMonths(37).ok).toBe(false);
    expect(subscriptionTotal(3)).toBe(30000);
    expect(subscriptionTotal(12)).toBe(120000);
    expect(subscriptionTotal(36)).toBe(360000);
  });

  it('파트너 수당 안내 계산과 할부 조건', () => {
    expect(partnerMonthlyAmount(1)).toBe(2000);
    expect(partnerMonthlyAmount(5)).toBe(10000);
    expect(partnerMonthlyAmount(0)).toBe(0);
    expect(canInstallment(49999)).toBe(false);
    expect(canInstallment(50000)).toBe(true);
  });

  it('파트너 계좌 검증과 마스킹', () => {
    const ok = { bankName: '국민은행', accountNumber: '123456789012', holderName: '홍길동', agreed: true };
    expect(validatePartnerAccount(ok).ok).toBe(true);
    expect(validatePartnerAccount({ ...ok, bankName: '' }).ok).toBe(false);
    expect(validatePartnerAccount({ ...ok, accountNumber: '1234567' }).ok).toBe(false);
    expect(validatePartnerAccount({ ...ok, accountNumber: '1'.repeat(21) }).ok).toBe(false);
    expect(validatePartnerAccount({ ...ok, holderName: '홍' }).ok).toBe(false);
    expect(validatePartnerAccount({ ...ok, agreed: false }).ok).toBe(false);
    expect(maskAccountNumber('123456789012')).toBe('****9012');
    expect(maskHolderName('홍길동')).toBe('홍**');
  });

  it('성공 시에만 잔액 증가', () => {
    expect(applyCharge(1000, 50000, true)).toBe(51000);
    expect(applyCharge(1000, 50000, false)).toBe(1000);
  });

  it('비용은 이벤트 지급금액을 먼저, 그다음 사용 가능 충전금을 차감', () => {
    expect(deductCost({ eventBalance: 20000, available: 125000 }, 1000)).toEqual({
      eventBalance: 19000,
      available: 125000,
      eventUsed: 1000,
      availableUsed: 0,
      remainingUnpaid: 0,
    });
    expect(deductCost({ eventBalance: 500, available: 125000 }, 1000)).toEqual({
      eventBalance: 0,
      available: 124500,
      eventUsed: 500,
      availableUsed: 500,
      remainingUnpaid: 0,
    });
    expect(deductCost({ eventBalance: 0, available: 300 }, 1000).remainingUnpaid).toBe(700);
  });

  it('월 이동', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  });
});

describe('applicants', () => {
  const mk = (id: string, status: Applicant['status'], extra: Partial<Applicant> = {}): Applicant => ({
    id,
    kind: 'EXPERIENCE',
    campaignId: 'cmp-2',
    campaignTitle: '신메뉴 체험단 모집',
    applicantName: '지원자',
    status,
    appliedAt: '2026-12-29T10:00:00+09:00',
    phoneConsent: true,
    phone: '010-1111-2222',
    ...extra,
  });

  it('대기 목록과 처리 완료 내역 분리', () => {
    const list = [mk('1', 'PENDING'), mk('2', 'SELECTED'), mk('3', 'REJECTED'), mk('4', 'VISITED')];
    const { pending, done } = splitApplicants(list);
    expect(pending.map((a) => a.id)).toEqual(['1']);
    expect(done.map((a) => a.id)).toEqual(['2', '3', '4']);
    expect(doneSummary(list)).toEqual({ total: 3, selected: 2, rejected: 1 });
  });

  it('대기 요약 문구', () => {
    expect(pendingSummaryText([mk('1', 'PENDING'), mk('2', 'PENDING'), mk('3', 'SELECTED')], 5)).toBe('심사 대기 2명 · 전체 3명 지원 / 5명 모집');
  });

  it('더보기: 첫 카드만 먼저, 펼치면 전체', () => {
    const pending = [mk('1', 'PENDING'), mk('2', 'PENDING'), mk('3', 'PENDING')];
    expect(visiblePending(pending, false).map((a) => a.id)).toEqual(['1']);
    expect(visiblePending(pending, true)).toHaveLength(3);
    expect(moreButtonLabel(3, false)).toBe('지원자 더보기 (총 3명)');
    expect(moreButtonLabel(3, true)).toBe('지원자 접기');
    expect(moreButtonLabel(1, false)).toBeNull();
  });

  it('전화는 체험단 동의·형식일 때만, 알바는 비공개', () => {
    expect(callablePhone(mk('1', 'SELECTED'))).toBe('010-1111-2222');
    expect(callablePhone(mk('1', 'SELECTED', { phoneConsent: false }))).toBeNull();
    expect(callablePhone(mk('1', 'SELECTED', { phone: '010-****-2222' }))).toBeNull();
    expect(callablePhone(mk('1', 'SELECTED', { kind: 'JOB' }))).toBeNull();
  });

  it('채팅은 선정·방문 완료만, 500자 제한', () => {
    expect(canOpenChat(mk('1', 'PENDING'))).toBe(false);
    expect(canOpenChat(mk('1', 'SELECTED'))).toBe(true);
    expect(canOpenChat(mk('1', 'VISITED'))).toBe(true);
    expect(validateChatDraft('   ').ok).toBe(false);
    expect(validateChatDraft('안녕하세요').ok).toBe(true);
    expect(validateChatDraft('가'.repeat(501)).ok).toBe(false);
  });

  it('선정 취소는 방문 완료에서 숨김', () => {
    expect(showCancelSelection(mk('1', 'SELECTED'))).toBe(true);
    expect(showCancelSelection(mk('1', 'VISITED'))).toBe(false);
  });
});

describe('settings', () => {
  it('매장 공용 PIN은 4자 영문·숫자, 영문 대문자 저장', () => {
    expect(normalizeStorePin('a1b2')).toBe('A1B2');
    expect(normalizeStorePin('a1-2')).toBe('A12');
    expect(validateStorePin('A1B2').ok).toBe(true);
    expect(validateStorePin('123').ok).toBe(false);
    expect(validateStorePin('12345').ok).toBe(true);
    expect(spacedPin('a1b2')).toBe('A 1 B 2');
  });

  it('사업자등록번호 표시 형식 정리', () => {
    expect(formatBusinessNumber('1234567890')).toBe('123-45-67890');
    expect(formatBusinessNumber('123-45-67890')).toBe('123-45-67890');
    expect(formatBusinessNumber('123')).toBe('123');
  });

  it('표준 대분류에 따라 소분류 목록이 달라짐', () => {
    expect(businessKindOptions('식당·맛집')).toContain('한식');
    expect(businessKindOptions('식당·맛집')).toHaveLength(11);
    expect(businessKindOptions('카페·디저트')).toContain('베이커리');
    expect(businessKindOptions('병원·약국')).toHaveLength(13);
    expect(businessKindOptions('주류/유흥')).not.toContain('기타');
    expect(businessKindOptions('숙박')).not.toContain('기타');
    expect(businessKindOptions('없는 업태')).toEqual([]);
  });

  it('매장 기본 정보 검증', () => {
    const ok = {
      name: '팅커벨 카페 본점',
      representative: '김사장',
      businessNumber: '123-45-67890',
      referrerNumber: '',
      phone: '02-1234-5678',
      ownerPhone: '010-1234-5678',
      roadAddress: '서울특별시 강남구 테헤란로 123',
      extraAddress: '',
      administrativeDistrict: '역삼동',
      detailAddress: '1층',
      businessType: '카페·디저트',
      businessKind: '카페',
    };
    expect(validateStoreBasicInfo(ok).ok).toBe(true);
    expect(validateStoreBasicInfo({ ...ok, name: '' }).ok).toBe(false);
    expect(validateStoreBasicInfo({ ...ok, representative: '' }).ok).toBe(false);
    expect(validateStoreBasicInfo({ ...ok, businessNumber: '123-45' }).ok).toBe(false);
    expect(validateStoreBasicInfo({ ...ok, roadAddress: '' }).ok).toBe(false);
    expect(validateStoreBasicInfo({ ...ok, administrativeDistrict: '' }).ok).toBe(false);
    expect(validateStoreBasicInfo({ ...ok, businessKind: '' }).ok).toBe(false);
    expect(validateStoreBasicInfo({ ...ok, businessType: '식당·맛집', businessKind: '카페' }).ok).toBe(false);
  });

  it('문의 제목·내용 길이 검증과 최근 4건 표시', () => {
    expect(validateInquiryDraft('문의 제목', '문의 내용을 입력합니다').ok).toBe(true);
    expect(validateInquiryDraft('a', '문의 내용을 입력합니다').ok).toBe(false);
    expect(validateInquiryDraft('문의 제목', '짧음').ok).toBe(false);
    expect(validateInquiryDraft('문의 제목', '가'.repeat(5001)).ok).toBe(false);
    expect(visibleInquiries([1, 2, 3, 4, 5, 6])).toEqual([1, 2, 3, 4]);
  });

  it('도로명 주소 선택 결과 검증과 행정구역 요약', () => {
    expect(validateRoadAddressSelection(null).ok).toBe(false);
    expect(validateRoadAddressSelection({ roadAddress: ' ', postalCode: '', province: '', district: '', administrativeDistrict: '' }).ok).toBe(false);
    expect(validateRoadAddressSelection({ roadAddress: '서울특별시 강남구 테헤란로 123', postalCode: '06132', province: '서울특별시', district: '강남구', administrativeDistrict: '역삼동' }).ok).toBe(true);
    expect(administrativeSummary({ province: '서울특별시', district: '강남구', administrativeDistrict: '역삼동' })).toBe('서울특별시 · 강남구 · 역삼동');
    expect(administrativeSummary({})).toBe('주소에 맞는 행정동을 확인해 주세요.');
  });

  it('지도 검색 링크는 도로명 주소와 상세 주소로 만듭니다', () => {
    const links = mapSearchLinks('서울특별시 강남구 테헤란로 123', '1층');
    expect(links.naver).toContain('map.naver.com');
    expect(links.google).toContain('google.com/maps');
    expect(decodeURIComponent(links.naver)).toContain('1층');
  });

  it('좌표가 없으면 위치 확인 필요로 표시하고 저장은 막지 않습니다', () => {
    const base = {
      roadAddress: '서울특별시 강남구 테헤란로 123',
      province: '서울특별시',
      district: '강남구',
      administrativeDistrict: '역삼동',
      administrativeCode: '1168010100',
    };
    expect(isStoreLocationConfirmed(base)).toBe(false);
    expect(storeLocationStatusLabel(base)).toBe('위치 확인 필요');
    expect(isStoreLocationConfirmed({ ...base, latitude: 37.5, longitude: 127.0 })).toBe(false);
    expect(isStoreLocationConfirmed({ ...base, latitude: 37.5, longitude: 127.0, locationConfirmed: true })).toBe(true);
    expect(storeLocationStatusLabel({ ...base, latitude: 37.5, longitude: 127.0, locationConfirmed: true })).toBe('위치 확정됨');
    const ok = {
      name: '팅커벨 카페 본점',
      representative: '김사장',
      businessNumber: '123-45-67890',
      referrerNumber: '',
      phone: '02-1234-5678',
      ownerPhone: '010-1234-5678',
      roadAddress: '서울특별시 강남구 테헤란로 123',
      province: '서울특별시',
      district: '강남구',
      administrativeDistrict: '역삼동',
      extraAddress: '',
      detailAddress: '1층',
      businessType: '카페·디저트',
      businessKind: '카페',
    };
    expect(validateStoreBasicInfo(ok).ok).toBe(true);
  });

  it('행정동 코드는 공식 데이터로 대조하고 잘못된 코드는 버립니다', () => {
    expect(verifiedAdministrativeCode({ province: '서울특별시', district: '강남구', administrativeDistrict: '역삼동' })).toBe('1168010100');
    expect(verifiedAdministrativeCode({ province: '서울특별시', district: '마포구', administrativeDistrict: '합정동' })).toBe('1144012200');
    expect(verifiedAdministrativeCode({ province: '경기도', district: '군포시', administrativeDistrict: '산본동' })).toBe('4141010400');
    expect(verifiedAdministrativeCode({ province: '서울특별시', district: '마포구', administrativeDistrict: '합정동', administrativeCode: '1144010200' })).toBe('1144012200');
    expect(verifiedAdministrativeCode({ administrativeCode: '1144010200' })).toBe('1144010200');
    expect(verifiedAdministrativeCode({ administrativeCode: '9999999999' })).toBeUndefined();
    expect(verifiedAdministrativeCode({ province: '서울특별시', district: '강남구', administrativeDistrict: '없는동' })).toBeUndefined();
  });

  it('주소 선택 결과는 공식 코드로 정리하고 좌표 없이는 확정하지 않습니다', () => {
    const resolved = resolveRoadAddressSelection({
      roadAddress: '서울특별시 마포구 양화로 45',
      postalCode: '04044',
      province: '서울특별시',
      district: '마포구',
      administrativeDistrict: '합정동',
      administrativeCode: '1144010200',
    });
    expect(resolved.administrativeCode).toBe('1144012200');
    expect(resolved.latitude).toBeUndefined();
    expect(resolved.longitude).toBeUndefined();
    expect(resolved.locationConfirmed).toBe(false);
    expect(isStoreLocationConfirmed(resolved)).toBe(false);
    const withCoords = resolveRoadAddressSelection({
      roadAddress: '서울특별시 강남구 테헤란로 123',
      postalCode: '06132',
      province: '서울특별시',
      district: '강남구',
      administrativeDistrict: '역삼동',
      latitude: 37.5,
      longitude: 127.0,
      locationConfirmed: true,
    });
    expect(withCoords.administrativeCode).toBe('1168010100');
    expect(withCoords.locationConfirmed).toBe(true);
    expect(isStoreLocationConfirmed(withCoords)).toBe(true);
  });
});
