import { ApiError } from './errors';
import type { ExtendedApi } from './extendedApi';
import {
  mockAdSpend,
  mockCampaigns,
  mockCommissions,
  mockExperienceApplicants,
  mockInquiries,
  mockMembers,
  mockNotifications,
  mockReservations,
  mockStoreProfiles,
  mockWallet,
} from '../data/mockData';
import { copyAsDraft } from '../domain/couponMedia';
import { normalizeStorePin, validateStorePin } from '../domain/settings';
import { PIN_AD_FEE, applyCharge, deductCost, maskAccountNumber, maskHolderName, validateChargeAmount, validatePartnerAccount } from '../domain/wallet';
import { setCouponPin } from './couponPinStore';
import type {
  Applicant,
  ApplicantKind,
  CouponCampaign,
  DepositCard,
  Inquiry,
  Member,
  PartnerAccount,
  Reservation,
  ReservationStatus,
  StoreIdentifiers,
  StoreProfile,
  WalletSummary,
} from '../types';

const delay = (ms = 300) => new Promise<void>((r) => setTimeout(r, ms));
let seq = 1000;
const nextId = (p: string) => `${p}-${++seq}`;

/**
 * Mock Extended API.
 * 쿠폰·체험단 쿠폰·알바 공고는 같은 캠페인 저장소를 공유하고,
 * 지원자는 해당 캠페인에 연결되어 함께 갱신됩니다.
 * 쿠폰 사용 처리가 완료되면 사용 수·남은 수량과 지갑 광고비 내역에 함께 반영됩니다.
 */
export class MockExtendedApi implements ExtendedApi {
  applicantsLinked = true;

  private reservations: Reservation[] = mockReservations();
  private campaigns: CouponCampaign[] = mockCampaigns();
  private applicants: Applicant[] = mockExperienceApplicants();
  private walletsByStore = new Map<string, WalletSummary>();
  private adSpendByStoreMonth = new Map<string, ReturnType<typeof mockAdSpend>>();
  private notifications = mockNotifications();
  private profiles: StoreProfile[] = mockStoreProfiles();
  private members: Member[] = mockMembers();
  private inquiries: Inquiry[] = mockInquiries();
  private chargeKeys = new Set<string>();
  private couponPin = '1234';
  private campaignKeys = new Set<string>();
  private partnerAccount: PartnerAccount | null = null;
  private depositCards: DepositCard[] = [];
  private pinSetByStore = new Map<string, boolean>();

  private walletFor(storePublicId: string): WalletSummary {
    const existing = this.walletsByStore.get(storePublicId);
    if (existing) return existing;
    const created = mockWallet(storePublicId);
    this.walletsByStore.set(storePublicId, created);
    return created;
  }

  private adSpendFor(storePublicId: string, month: string): ReturnType<typeof mockAdSpend> {
    const key = `${storePublicId}:${month}`;
    const existing = this.adSpendByStoreMonth.get(key);
    if (existing) return existing;
    const created = mockAdSpend(month);
    this.adSpendByStoreMonth.set(key, created);
    return created;
  }

  private currentMonthKey(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  /* 홈/예약 */
  async listReservations(storePublicId: string) {
    await delay();
    return this.reservations.filter((r) => r.storePublicId === storePublicId);
  }
  async updateReservationStatus(id: string, status: ReservationStatus) {
    await delay(200);
    const r = this.reservations.find((x) => x.id === id);
    if (!r) throw new ApiError(404, 'NOT_FOUND', '예약을 찾을 수 없습니다.');
    r.status = status;
    return { ...r };
  }

  /* 쿠폰 캠페인 */
  async listCampaigns(storePublicId: string) {
    await delay();
    return this.campaigns.filter((c) => c.storePublicId === storePublicId && !c.isTemplate).map((c) => ({ ...c }));
  }
  async listTemplates(storePublicId: string) {
    await delay();
    return this.campaigns.filter((c) => c.storePublicId === storePublicId && c.isTemplate).map((c) => ({ ...c }));
  }
  async createCampaign(input: Partial<CouponCampaign>) {
    await delay();
    if (input.idempotencyKey) {
      if (this.campaignKeys.has(input.idempotencyKey)) {
        throw new ApiError(409, 'CONFLICT', '이미 등록된 쿠폰입니다. 목록이 새로고침되었습니다.');
      }
      this.campaignKeys.add(input.idempotencyKey);
    }
    const goal = input.goal ?? input.quantity ?? 100;
    const created: CouponCampaign = {
      id: nextId('cmp'),
      storePublicId: input.storePublicId ?? 'store-001',
      kind: input.kind ?? 'DISCOUNT',
      title: input.title ?? '(제목 없음)',
      benefit: input.benefit,
      radiusKm: input.radiusKm,
      status: 'ACTIVE',
      periodStart: input.periodStart,
      periodEnd: input.periodEnd,
      issued: 0,
      used: 0,
      goal,
      remaining: goal,
      regions: input.regions ?? [],
      photoCount: input.photoCount ?? 0,
      videoCount: input.videoCount ?? 0,
      gender: input.gender ?? 'ALL',
      ageMin: input.ageMin,
      ageMax: input.ageMax,
      excludeMinor: input.excludeMinor ?? false,
      quantity: input.quantity ?? 1,
      isTemplate: input.isTemplate ?? false,
      createdAt: new Date().toISOString(),
      description: input.description,
      normalPrice: input.normalPrice,
      discountAmount: input.discountAmount,
      discountRate: input.discountRate,
      discountType: input.discountType,
      serviceType: input.serviceType,
      reviewChannel: input.reviewChannel,
      reviewMission: input.reviewMission,
      usageType: input.usageType,
      reviewChannels: input.reviewChannels,
      ageBands: input.ageBands,
      alwaysExposure: input.alwaysExposure,
      closeDate: input.closeDate,
      closeTime: input.closeTime,
      shippingProduct: input.shippingProduct,
      hourlyWage: input.hourlyWage,
      alwaysHiring: input.alwaysHiring,
    };
    this.campaigns.unshift(created);
    return { ...created };
  }
  async updateCampaign(id: string, patch: Partial<CouponCampaign>) {
    await delay(200);
    const c = this.campaigns.find((x) => x.id === id);
    if (!c) throw new ApiError(404, 'NOT_FOUND', '쿠폰을 찾을 수 없습니다.');
    Object.assign(c, patch);
    return { ...c };
  }
  async deleteCampaign(id: string) {
    await delay(200);
    this.campaigns = this.campaigns.filter((c) => c.id !== id);
  }
  async copyCampaignToDraft(id: string) {
    await delay(200);
    const src = this.campaigns.find((c) => c.id === id);
    if (!src) throw new ApiError(404, 'NOT_FOUND', '쿠폰을 찾을 수 없습니다.');
    const draft = copyAsDraft(src);
    const created: CouponCampaign = {
      ...draft,
      id: nextId('cmp'),
      title: `${src.title} (복사본)`,
      isTemplate: false,
      archived: false,
      createdAt: new Date().toISOString(),
    };
    this.campaigns.unshift(created);
    return { ...created };
  }
  async recordCouponUse(campaignId: string) {
    await delay(150);
    const c = this.campaigns.find((x) => x.id === campaignId);
    if (!c) throw new ApiError(404, 'NOT_FOUND', '쿠폰을 찾을 수 없습니다.');
    if (c.remaining <= 0) throw new ApiError(409, 'CONFLICT', '남은 수량이 없어 사용 처리할 수 없습니다.');
    c.used += 1;
    c.remaining = Math.max(0, c.goal - c.used);
    if (c.remaining === 0) c.status = 'OFF';
    // 지갑 광고비 내역에도 PIN 사용 1건당 1,000원으로 함께 기록합니다(로컬 목업 기준).
    // 차감 순서: 1순위 이벤트 지급금액 → 2순위 사용 가능 충전금.
    const wallet = this.walletFor(c.storePublicId);
    const deducted = deductCost(wallet, PIN_AD_FEE);
    this.walletsByStore.set(c.storePublicId, {
      ...wallet,
      eventBalance: deducted.eventBalance,
      available: deducted.available,
      monthAdSpend: wallet.monthAdSpend + PIN_AD_FEE,
    });
    const month = this.currentMonthKey();
    this.adSpendFor(c.storePublicId, month).unshift({
      id: nextId('ad'),
      occurredAt: new Date().toISOString(),
      title: `${c.title} 사용 처리`,
      amount: -PIN_AD_FEE,
      kind: 'REDEEM',
    });
    return { ...c };
  }

  /* 알바&체험단 */
  async listApplicants(storePublicId: string, kind?: ApplicantKind) {
    await delay();
    return this.applicants
      .filter((a) => (a.storePublicId ?? 'store-001') === storePublicId)
      .filter((a) => !kind || a.kind === kind)
      .map((a) => ({ ...a }));
  }
  async updateApplicantStatus(id: string, status: Applicant['status']) {
    await delay(200);
    const a = this.applicants.find((x) => x.id === id);
    if (!a) throw new ApiError(404, 'NOT_FOUND', '지원자를 찾을 수 없습니다.');
    a.status = status;
    // 미리보기 내부 연동: 체험단 선정 시 희망 방문 일정으로 예약 1건을 만듭니다.
    if (a.kind === 'EXPERIENCE' && status === 'SELECTED') {
      a.consumerDisplay = '선정 완료';
      if (!a.linkedReservationId) {
        const visitAt = a.desiredVisitAt ?? new Date().toISOString();
        const reservation: Reservation = {
          id: nextId('rsv'),
          storePublicId: a.storePublicId ?? 'store-001',
          visitorName: a.applicantName,
          visitAt,
          partySize: 1,
          purpose: '체험단 선정 방문 예약',
          requestNote: a.campaignTitle,
          status: 'CONFIRMED',
          phoneConsent: a.phoneConsent,
          phone: a.phone,
          createdAt: new Date().toISOString(),
        };
        this.reservations.unshift(reservation);
        a.linkedReservationId = reservation.id;
      }
    }
    // 반려: 소비자 표시 목업을 마감 안내로 바꿉니다(로컬 표시 상태만).
    if (status === 'REJECTED') {
      a.consumerDisplay = '인원이 마감되었습니다';
    }
    // 선정 취소: 대기로 되돌리고 연결 예약을 제거합니다. 방문 완료는 취소 대상이 아닙니다.
    if (status === 'PENDING' && a.linkedReservationId) {
      this.reservations = this.reservations.filter((r) => r.id !== a.linkedReservationId);
      a.linkedReservationId = undefined;
      a.consumerDisplay = '심사 대기';
    }
    return { ...a };
  }
  async deleteApplicant(id: string) {
    await delay(200);
    const a = this.applicants.find((x) => x.id === id);
    if (a?.linkedReservationId) {
      this.reservations = this.reservations.filter((r) => r.id !== a.linkedReservationId);
    }
    this.applicants = this.applicants.filter((a) => a.id !== id);
  }

  /* 정산/지갑 */
  async getWalletSummary(storePublicId: string) {
    await delay();
    return { ...this.walletFor(storePublicId) };
  }
  async listAdSpend(storePublicId: string, monthKey: string) {
    await delay();
    return this.adSpendFor(storePublicId, monthKey).map((a) => ({ ...a }));
  }
  async listPartnerCommissions() {
    await delay();
    return mockCommissions().map((c) => ({ ...c }));
  }
  async chargeWallet(storePublicId: string, amount: number, idempotencyKey: string) {
    await delay();
    if (!idempotencyKey) throw new ApiError(400, 'UNKNOWN', 'Idempotency-Key가 필요합니다.');
    const check = validateChargeAmount(amount);
    if (!check.ok) throw new ApiError(400, 'UNKNOWN', check.reason ?? '금액을 확인해 주세요.');
    const scopedKey = `${storePublicId}:${idempotencyKey}`;
    const wallet = this.walletFor(storePublicId);
    if (this.chargeKeys.has(scopedKey)) {
      return { ...wallet }; // 중복 충전 방지: 같은 매장·같은 키 재요청 시 잔액 변동 없음
    }
    this.chargeKeys.add(scopedKey);
    const updated: WalletSummary = { ...wallet, available: applyCharge(wallet.available, amount, true) };
    this.walletsByStore.set(storePublicId, updated);
    // 충전 거래를 지갑 내역에 + 금액으로 함께 기록합니다.
    const month = this.currentMonthKey();
    this.adSpendFor(storePublicId, month).unshift({
      id: nextId('ad'),
      occurredAt: new Date().toISOString(),
      title: '충전금 충전',
      amount,
      kind: 'CHARGE',
    });
    return { ...updated };
  }
  async getPartnerAccount(_storePublicId: string) {
    await delay(200);
    return this.partnerAccount ? { ...this.partnerAccount } : null;
  }
  async savePartnerAccount(_storePublicId: string, input: { bankName: string; accountNumber: string; holderName: string }) {
    await delay(200);
    const check = validatePartnerAccount({ ...input, agreed: true });
    if (!check.ok) throw new ApiError(400, 'UNKNOWN', check.reason ?? '계좌 정보를 확인해 주세요.');
    // 목업: 원본 번호는 보관하지 않고 마스킹 값만 반환합니다. 저장 직후에는 미인증 상태입니다.
    this.partnerAccount = {
      bankName: input.bankName,
      maskedAccountNumber: maskAccountNumber(input.accountNumber),
      maskedHolderName: maskHolderName(input.holderName),
      verified: false,
    };
    return { ...this.partnerAccount };
  }

  /* 설정 */
  async listNotifications() {
    await delay(200);
    return this.notifications.map((n) => ({ ...n }));
  }
  async markNotificationRead(id: string) {
    await delay(100);
    const n = this.notifications.find((x) => x.id === id);
    if (n) n.read = true;
  }
  async getStoreProfile(storePublicId: string) {
    await delay();
    const p = this.profiles.find((x) => x.storePublicId === storePublicId);
    if (!p) throw new ApiError(404, 'NOT_FOUND', '매장 정보를 찾을 수 없습니다.');
    return { ...p };
  }
  async updateStoreProfile(storePublicId: string, patch: Partial<StoreProfile>) {
    await delay(200);
    const p = this.profiles.find((x) => x.storePublicId === storePublicId);
    if (!p) throw new ApiError(404, 'NOT_FOUND', '매장 정보를 찾을 수 없습니다.');
    Object.assign(p, patch);
    return { ...p };
  }
  async createStore(input: Partial<StoreProfile>) {
    await delay();
    const created: StoreProfile = {
      storePublicId: nextId('store') ?? 'store-new',
      name: input.name ?? '(매장명 없음)',
      industry: input.industry ?? '',
      bizNumber: input.bizNumber,
      certStatus: 'UNVERIFIED',
      phone: input.phone ?? '',
      ownerPhone: input.ownerPhone ?? '',
      roadAddress: input.roadAddress ?? '',
      detailAddress: input.detailAddress ?? '',
      region: input.region ?? '',
      postalCode: input.postalCode,
      province: input.province,
      district: input.district,
      administrativeDistrict: input.administrativeDistrict,
      administrativeCode: input.administrativeCode,
      latitude: input.latitude,
      longitude: input.longitude,
      locationConfirmed: input.locationConfirmed,
      photoCount: input.photoCount ?? 0,
      operating: true,
      couponPublishOn: true,
      couponExposureOn: true,
    };
    this.profiles.push(created);
    return { ...created };
  }
  async listMembers(storePublicId: string) {
    await delay();
    return this.members.filter((m) => m.storePublicId === storePublicId).map((m) => ({ ...m }));
  }
  async addMember(m: Omit<Member, 'id'>) {
    await delay();
    const created: Member = { ...m, id: nextId('mem') };
    this.members.push(created);
    return { ...created };
  }
  async updateMemberPermissions(id: string, permissions: string[]) {
    await delay(200);
    const mem = this.members.find((x) => x.id === id);
    if (!mem) throw new ApiError(404, 'NOT_FOUND', '구성원을 찾을 수 없습니다.');
    mem.permissions = permissions;
    return { ...mem };
  }
  async removeMember(id: string) {
    await delay(200);
    this.members = this.members.filter((m) => m.id !== id);
  }
  async changeCouponPin(_storePublicId: string, currentPin: string, newPin: string) {
    await delay();
    const hasPin = this.pinSetByStore.get(_storePublicId) ?? true;
    const pinCheck = validateStorePin(newPin);
    if (!pinCheck.ok) {
      throw new ApiError(400, 'UNKNOWN', pinCheck.reason ?? 'PIN을 확인해 주세요.');
    }
    if (hasPin && normalizeStorePin(currentPin) !== this.couponPin) {
      throw new ApiError(403, 'FORBIDDEN', '현재 PIN이 일치하지 않습니다.');
    }
    const normalized = normalizeStorePin(newPin);
    this.couponPin = normalized;
    this.pinSetByStore.set(_storePublicId, true);
    const profile = this.profiles.find((p) => p.storePublicId === _storePublicId);
    if (profile) profile.storePin = normalized;
    setCouponPin(normalized);
  }
  async getStoreIdentifiers(storePublicId: string) {
    await delay(150);
    const profile = this.profiles.find((p) => p.storePublicId === storePublicId);
    const pinSet = this.pinSetByStore.get(storePublicId) ?? Boolean(profile?.storePin) ?? true;
    const identifiers: StoreIdentifiers = {
      storePin: pinSet ? (profile?.storePin ?? this.couponPin) : null,
      partnerCode: profile?.partnerCode ?? null,
    };
    return identifiers;
  }
  async hasStorePin(storePublicId: string) {
    await delay(100);
    return this.pinSetByStore.get(storePublicId) ?? true;
  }
  async listDepositCards() {
    await delay(150);
    return this.depositCards.map((c) => ({ ...c }));
  }
  async registerDepositCard(issuer: string) {
    await delay(250);
    const created: DepositCard = {
      id: nextId('dcard'),
      issuer: issuer || '등록 카드',
      last4: '4242',
      registeredAt: new Date().toISOString(),
      isDefault: this.depositCards.length === 0,
    };
    this.depositCards.unshift(created);
    return { ...created };
  }
  async setDefaultDepositCard(id: string) {
    await delay(150);
    this.depositCards = this.depositCards.map((c) => ({ ...c, isDefault: c.id === id }));
    return this.depositCards.map((c) => ({ ...c }));
  }
  async removeDepositCard(id: string) {
    await delay(150);
    this.depositCards = this.depositCards.filter((c) => c.id !== id);
    if (this.depositCards.length > 0 && !this.depositCards.some((c) => c.isDefault)) {
      this.depositCards[0].isDefault = true;
    }
    return this.depositCards.map((c) => ({ ...c }));
  }
  async createInquiry(input: { type: string; title: string; body: string; photoCount: number }) {
    await delay();
    const created: Inquiry = {
      id: nextId('inq'),
      type: input.type,
      title: input.title,
      body: input.body,
      photoCount: input.photoCount,
      status: '접수 완료',
      createdAt: new Date().toISOString(),
    };
    this.inquiries.unshift(created);
    return { ...created };
  }
  async listInquiries() {
    await delay();
    return this.inquiries.map((i) => ({ ...i }));
  }
}
