import type {
  AdSpendEntry,
  Applicant,
  AppNotification,
  CouponCampaign,
  Inquiry,
  Member,
  PartnerCommission,
  Reservation,
  StoreProfile,
  WalletSummary,
} from '../types';

function daysFromNow(days: number, hour: number, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function mockReservations(): Reservation[] {
  return [
    { id: 'rsv-1', storePublicId: 'store-001', visitorName: '김민지', visitAt: daysFromNow(0, 14, 0), partySize: 4, purpose: '브런치 예약', requestNote: '창가 자리 요청', status: 'PENDING', phoneConsent: true, phone: '010-1234-5678', createdAt: daysFromNow(0, 10, 30) },
    { id: 'rsv-2', storePublicId: 'store-001', visitorName: '이준호', visitAt: daysFromNow(0, 18, 30), partySize: 2, purpose: '저녁 식사', status: 'CONFIRMED', phoneConsent: true, phone: '010-9876-5432', createdAt: daysFromNow(-1, 20, 0) },
    { id: 'rsv-3', storePublicId: 'store-001', visitorName: '박서연', visitAt: daysFromNow(1, 12, 0), partySize: 6, purpose: '단체 모임', requestNote: '케이크 준비 가능 여부 확인', status: 'PENDING', phoneConsent: false, createdAt: daysFromNow(0, 9, 15) },
    { id: 'rsv-4', storePublicId: 'store-001', visitorName: '최현우', visitAt: daysFromNow(1, 19, 0), partySize: 3, purpose: '생일 파티', status: 'CONFIRMED', phoneConsent: true, phone: '010-5555-6666', createdAt: daysFromNow(-1, 11, 0) },
    { id: 'rsv-5', storePublicId: 'store-001', visitorName: '정수아', visitAt: daysFromNow(-1, 13, 0), partySize: 2, purpose: '카페 이용', status: 'COMPLETED', phoneConsent: true, phone: '010-2222-3333', createdAt: daysFromNow(-2, 10, 0) },
    { id: 'rsv-6', storePublicId: 'store-001', visitorName: '한지훈', visitAt: daysFromNow(-1, 17, 30), partySize: 5, purpose: '회식', status: 'NO_SHOW', phoneConsent: false, createdAt: daysFromNow(-2, 15, 0) },
  ];
}

export function mockCampaigns(): CouponCampaign[] {
  return [
    { id: 'cmp-1', storePublicId: 'store-001', kind: 'DISCOUNT', title: '아메리카노 1잔 무료', benefit: '아메리카노 무료', radiusKm: 3, status: 'ACTIVE', periodStart: '2026-12-01', periodEnd: '2027-01-15', issued: 500, used: 87, goal: 500, remaining: 413, regions: ['서울특별시 강남구 역삼동'], photoCount: 2, videoCount: 0, gender: 'ALL', excludeMinor: false, quantity: 1, createdAt: '2026-12-01T09:00:00+09:00' },
    { id: 'cmp-2', storePublicId: 'store-001', kind: 'EXPERIENCE', title: '신메뉴 체험단 모집', benefit: '신메뉴 무료 체험', radiusKm: 5, status: 'ACTIVE', periodStart: '2026-12-20', periodEnd: '2027-01-10', issued: 30, used: 5, goal: 30, remaining: 25, regions: ['서울특별시 마포구 합정동'], photoCount: 3, videoCount: 1, gender: 'ALL', excludeMinor: true, quantity: 1, createdAt: '2026-12-20T09:00:00+09:00' },
    { id: 'cmp-3', storePublicId: 'store-001', kind: 'SAME_DAY', title: '당일 특가 케이크 30% 할인', benefit: '케이크 30% 할인', radiusKm: 2, status: 'ACTIVE', periodStart: '2026-12-28', periodEnd: '2026-12-29', issued: 100, used: 42, goal: 100, remaining: 58, regions: ['전국'], photoCount: 1, videoCount: 0, gender: 'FEMALE', excludeMinor: false, quantity: 2, createdAt: '2026-12-28T08:00:00+09:00' },
    { id: 'cmp-4', storePublicId: 'store-001', kind: 'JOB', title: '주말 카페 알바 모집', benefit: '시급 11,000원', radiusKm: 3, status: 'ACTIVE', periodStart: '2026-12-15', periodEnd: '2027-01-31', issued: 3, used: 0, goal: 3, remaining: 3, regions: ['서울특별시 강남구'], photoCount: 2, videoCount: 0, gender: 'ALL', excludeMinor: true, quantity: 1, createdAt: '2026-12-15T09:00:00+09:00' },
    { id: 'cmp-5', storePublicId: 'store-001', kind: 'DISCOUNT', title: '연말 이벤트 쿠폰', benefit: '20% 할인', radiusKm: 5, status: 'ENDED', periodStart: '2026-12-01', periodEnd: '2026-12-25', issued: 200, used: 150, goal: 200, remaining: 50, regions: ['경기도 성남시 분당구'], photoCount: 1, videoCount: 0, gender: 'ALL', excludeMinor: false, quantity: 1, createdAt: '2026-12-01T09:00:00+09:00' },
    { id: 'tpl-1', storePublicId: 'store-001', kind: 'DISCOUNT', title: '(보관) 신규 고객 환영 쿠폰', benefit: '첫 방문 10% 할인', radiusKm: 3, status: 'DRAFT', periodStart: '2027-01-01', periodEnd: '2027-03-31', issued: 0, used: 0, goal: 100, remaining: 100, regions: ['전국'], photoCount: 1, videoCount: 0, gender: 'ALL', excludeMinor: false, quantity: 1, isTemplate: true, createdAt: '2026-11-20T09:00:00+09:00' },
  ];
}

export function mockExperienceApplicants(): Applicant[] {
  return [
    { id: 'app-e1', kind: 'EXPERIENCE', storePublicId: 'store-001', campaignId: 'cmp-2', campaignTitle: '신메뉴 체험단 모집', applicantName: '김*지', status: 'PENDING', appliedAt: daysFromNow(-1, 14, 0), phoneConsent: true, phone: '010-1111-2222', memo: '새 메뉴를 솔직하게 리뷰하겠습니다. 방문 사진도 함께 올릴게요.', reviewChannels: ['인스타그램 피드', '네이버 블로그'], desiredVisitAt: daysFromNow(3, 12, 30), consumerDisplay: '심사 대기' },
    { id: 'app-e2', kind: 'EXPERIENCE', storePublicId: 'store-001', campaignId: 'cmp-2', campaignTitle: '신메뉴 체험단 모집', applicantName: '이*호', status: 'PENDING', appliedAt: daysFromNow(0, 9, 30), phoneConsent: false, memo: '주말 오전 방문이 가능하고 사진 촬영에 익숙합니다.', reviewChannels: ['유튜브'], desiredVisitAt: daysFromNow(5, 11, 0), consumerDisplay: '심사 대기' },
    { id: 'app-e3', kind: 'EXPERIENCE', storePublicId: 'store-001', campaignId: 'cmp-2', campaignTitle: '신메뉴 체험단 모집', applicantName: '박*연', status: 'SELECTED', appliedAt: daysFromNow(-2, 11, 0), phoneConsent: true, phone: '010-3333-4444', memo: '신메뉴를 맛보고 상세히 소개하겠습니다.', reviewChannels: ['인스타그램 피드', '틱톡'], desiredVisitAt: daysFromNow(1, 13, 0), linkedReservationId: 'rsv-4', consumerDisplay: '선정 완료' },
    { id: 'app-e4', kind: 'EXPERIENCE', storePublicId: 'store-001', campaignId: 'cmp-2', campaignTitle: '신메뉴 체험단 모집', applicantName: '최*우', status: 'VISITED', appliedAt: daysFromNow(-3, 16, 0), phoneConsent: true, phone: '010-5555-7777', memo: '방문 후 리뷰를 올렸습니다.', reviewChannels: ['네이버 블로그'], desiredVisitAt: daysFromNow(-1, 12, 0), consumerDisplay: '방문 완료' },
    { id: 'app-j1', kind: 'JOB', storePublicId: 'store-001', campaignId: 'cmp-4', campaignTitle: '주말 카페 알바 모집', applicantName: '정*아', status: 'PENDING', appliedAt: daysFromNow(-1, 10, 0), phoneConsent: true, phone: '010-7777-8888', memo: '토·일 근무 가능, 카페 경력 1년', hourlyWage: 11000, workTime: '토·일 10:00~15:00', workPeriod: '주말 단기', consumerDisplay: '심사 대기' },
    { id: 'app-j2', kind: 'JOB', storePublicId: 'store-001', campaignId: 'cmp-4', campaignTitle: '주말 카페 알바 모집', applicantName: '한*수', status: 'PENDING', appliedAt: daysFromNow(0, 8, 30), phoneConsent: false, memo: '오전 시간대 근무 희망', hourlyWage: 11000, workTime: '주중 09:00~13:00', workPeriod: '3개월 이상 가능', consumerDisplay: '심사 대기' },
    { id: 'app-j3', kind: 'JOB', storePublicId: 'store-001', campaignId: 'cmp-4', campaignTitle: '주말 카페 알바 모집', applicantName: '윤*서', status: 'SELECTED', appliedAt: daysFromNow(-2, 13, 0), phoneConsent: true, phone: '010-9999-0000', memo: '면접 일정 조율 완료', hourlyWage: 11000, workTime: '토·일 10:00~15:00', workPeriod: '주말 단기', consumerDisplay: '선정 완료' },
  ];
}

export function mockWallet(storePublicId = 'store-001'): WalletSummary {
  const pinFeeGuide = '매장에서 핀 인증 시 1,000원 삭감';
  if (storePublicId === 'store-002') {
    return { available: 80000, locked: 10000, eventBalance: 5000, monthAdSpend: 12000, pinFeeGuide };
  }
  if (storePublicId !== 'store-001') {
    return { available: 0, locked: 0, eventBalance: 0, monthAdSpend: 0, pinFeeGuide };
  }
  return { available: 125000, locked: 30000, eventBalance: 20000, monthAdSpend: 48200, pinFeeGuide };
}

export function mockAdSpend(monthKey: string): AdSpendEntry[] {
  const [y, m] = monthKey.split('-').map(Number);
  const mk = (day: number, hour: number) => new Date(y, m - 1, day, hour, 0).toISOString();
  return [
    { id: 'ad-1', occurredAt: mk(28, 10), title: '쿠폰 발급 알림 발송', amount: -5000, kind: 'NOTIFICATION' },
    { id: 'ad-2', occurredAt: mk(27, 16), title: '쿠폰 사용 정산', amount: -12000, kind: 'REDEEM' },
    { id: 'ad-3', occurredAt: mk(25, 12), title: '모임 상시 광고 노출', amount: -8000, kind: 'AD_EXPOSURE' },
    { id: 'ad-4', occurredAt: mk(20, 9), title: '쿠폰 발급 알림 발송', amount: -3000, kind: 'NOTIFICATION' },
    { id: 'ad-5', occurredAt: mk(15, 14), title: '체험단 모집 광고', amount: -20200, kind: 'AD_EXPOSURE' },
  ];
}

export function mockCommissions(): PartnerCommission[] {
  return [
    { id: 'com-1', partnerName: '파트너 A', expectedAmount: 45000, paidAmount: 0, status: 'EXPECTED', occurredAt: daysFromNow(-3, 10) },
    { id: 'com-2', partnerName: '파트너 B', expectedAmount: 0, paidAmount: 120000, status: 'PAID', occurredAt: daysFromNow(-10, 10) },
    { id: 'com-3', partnerName: '파트너 C', expectedAmount: 30000, paidAmount: 0, status: 'EXPECTED', occurredAt: daysFromNow(-5, 10) },
  ];
}

export function mockNotifications(): AppNotification[] {
  return [
    { id: 'ntf-1', title: '예약 승인 대기', body: '김민지 님의 오늘 14:00 예약이 승인 대기 중입니다.', occurredAt: daysFromNow(0, 10, 30), read: false },
    { id: 'ntf-2', title: '체험단 지원', body: '신메뉴 체험단에 새 지원자가 있습니다.', occurredAt: daysFromNow(0, 9, 30), read: false },
    { id: 'ntf-3', title: '충전금 안내', body: '보유 충전금이 50,000원 이하로 남았습니다.', occurredAt: daysFromNow(-1, 18, 0), read: true },
  ];
}

export function mockStoreProfiles(): StoreProfile[] {
  return [
    { storePublicId: 'store-001', name: '팅커벨 카페 본점', industry: '카페', bizNumber: '123-45-67890', certStatus: 'VERIFIED', phone: '02-1234-5678', ownerPhone: '010-1234-5678', roadAddress: '서울특별시 강남구 테헤란로 123', detailAddress: '1층', region: '서울특별시 강남구 역삼동', photoCount: 3, operating: true, couponPublishOn: true, couponExposureOn: true, representative: '김사장', referrerNumber: '', extraAddress: '', administrativeDistrict: '역삼동', administrativeCode: '1168010100', postalCode: '06132', province: '서울특별시', district: '강남구', locationConfirmed: false, businessType: '카페·디저트', businessKind: '카페', partnerCode: 'PTN-1001', storePin: '1234' },
    { storePublicId: 'store-002', name: '팅커벨 브런치 지점', industry: '양식', certStatus: 'REVIEWING', phone: '02-2345-6789', ownerPhone: '010-2345-6789', roadAddress: '서울특별시 마포구 양화로 45', detailAddress: '2층', region: '서울특별시 마포구 합정동', photoCount: 1, operating: true, couponPublishOn: true, couponExposureOn: false, representative: '김사장', referrerNumber: '', extraAddress: '', administrativeDistrict: '합정동', administrativeCode: '1144012200', postalCode: '04044', province: '서울특별시', district: '마포구', locationConfirmed: false, businessType: '식당·맛집', businessKind: '양식', partnerCode: 'PTN-1002', storePin: '1234' },
  ];
}

export function mockMembers(): Member[] {
  return [
    { id: 'mem-1', name: '김사장', email: 'owner@tkb.example', role: '대표', storePublicId: 'store-001', permissions: ['ALL'] },
    { id: 'mem-2', name: '이직원', email: 'staff@tkb.example', role: '매니저', storePublicId: 'store-001', permissions: ['COUPON_REDEEM', 'RESERVATION'] },
  ];
}

export function mockInquiries(): Inquiry[] {
  return [
    { id: 'inq-1', type: '기타 문의', title: '쿠폰 발행 방법 문의', body: '쿠폰 발행 시 사진은 필수인가요?', photoCount: 0, status: '접수 완료', createdAt: daysFromNow(-2, 15) },
  ];
}
