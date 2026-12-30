import { API_BASE_URL } from '../config';
import type {
  AdSpendEntry,
  Applicant,
  ApplicantKind,
  AppNotification,
  CouponCampaign,
  DepositCard,
  Inquiry,
  Member,
  PartnerAccount,
  PartnerCommission,
  Reservation,
  ReservationStatus,
  StoreIdentifiers,
  StoreProfile,
  WalletSummary,
} from '../types';
import type { ExtendedApi } from './extendedApi';
import { createIdempotencyKey } from './idempotency';
import { HttpClient } from './httpClient';
import { ApiError, defaultMessage } from './errors';
import { parseExtendedEntity, parseExtendedList } from './extendedParsers';
import { tokenStore as defaultTokenStore, type TokenStore } from './tokenStore';

const BUSINESS = '/api/v1/business';

function enc(value: string): string {
  return encodeURIComponent(value);
}

function requiredId(value: string | undefined, label: string): string {
  if (!value?.trim()) {
    throw new ApiError(501, 'UNKNOWN', `${label}가 계약에 포함되지 않아 요청을 보내지 않았습니다.`);
  }
  return enc(value.trim());
}

function idem(value?: string): string {
  const key = value?.trim();
  return key || createIdempotencyKey();
}

/**
 * 확장 API 계약 초안의 경로를 호출하는 어댑터입니다.
 * 초안은 서버 구현 확인이나 DTO 확정이 아니며, 경로가 없는 기능은 fail-closed 처리합니다.
 */
export class HttpExtendedApi implements ExtendedApi {
  readonly applicantsLinked = false;
  private readonly client: HttpClient;
  private readonly tokens: TokenStore;

  constructor(tokenStore: TokenStore = defaultTokenStore, baseUrl: string = API_BASE_URL, fetchFn?: typeof fetch) {
    this.tokens = tokenStore;
    this.client = new HttpClient({
      baseUrl,
      tokenStore,
      onRefreshToken: async () => {
        throw new Error('Refresh-token endpoint is not defined by the current API contract');
      },
      fetchFn,
    });
  }

  private async request<T>(path: string, options: Parameters<HttpClient['request']>[1] = {}): Promise<T> {
    if (!await this.tokens.getAccessToken()) {
      throw new ApiError(401, 'UNAUTHORIZED', defaultMessage('UNAUTHORIZED'));
    }
    return this.client.request<T>(path, options);
  }

  private async list<T>(path: string, keys: string[]): Promise<T[]> {
    const raw = await this.request<unknown>(path);
    return parseExtendedList<T>(raw, keys);
  }

  private async write(path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown, key?: string): Promise<unknown> {
    return this.request<unknown>(path, {
      method,
      ...(body === undefined ? {} : { body }),
      idempotencyKey: idem(key),
    });
  }

  private noDraftRoute(feature: string): never {
    throw new ApiError(501, 'UNKNOWN', `${feature}의 서버 경로·DTO가 확정되지 않아 요청을 보내지 않았습니다.`);
  }

  async listReservations(storePublicId: string): Promise<Reservation[]> {
    const store = requiredId(storePublicId, 'storePublicId');
    return this.list(`${BUSINESS}/stores/${store}/reservations`, ['reservations']);
  }

  async updateReservationStatus(
    id: string,
    status: ReservationStatus,
    storePublicId?: string,
    idempotencyKey?: string,
  ): Promise<Reservation> {
    const store = requiredId(storePublicId, '예약 상태 변경에는 storePublicId가 필요합니다');
    const reservation = requiredId(id, 'reservation id');
    const raw = await this.write(`${BUSINESS}/stores/${store}/reservations/${reservation}/status`, 'POST', { status }, idempotencyKey);
    return parseExtendedEntity<Reservation>(raw, ['reservation']);
  }

  async listCampaigns(storePublicId: string): Promise<CouponCampaign[]> {
    const store = requiredId(storePublicId, 'storePublicId');
    return this.list(`${BUSINESS}/stores/${store}/campaigns`, ['campaigns']);
  }

  async createCampaign(input: Partial<CouponCampaign>): Promise<CouponCampaign> {
    const store = requiredId(input.storePublicId, 'campaign 생성에는 storePublicId가 필요합니다');
    const { idempotencyKey, ...body } = input;
    const raw = await this.write(`${BUSINESS}/stores/${store}/campaigns`, 'POST', body, idempotencyKey);
    return parseExtendedEntity<CouponCampaign>(raw, ['campaign']);
  }

  async updateCampaign(
    _id: string,
    _patch: Partial<CouponCampaign>,
    _storePublicId?: string,
    _idempotencyKey?: string,
  ): Promise<CouponCampaign> {
    return this.noDraftRoute('캠페인 PATCH 대상 ID 및 요청 DTO');
  }

  async deleteCampaign(id: string, storePublicId?: string, idempotencyKey?: string): Promise<void> {
    const store = requiredId(storePublicId, 'campaign 삭제에는 storePublicId가 필요합니다');
    const campaign = requiredId(id, 'campaign id');
    await this.write(`${BUSINESS}/stores/${store}/campaigns/${campaign}`, 'DELETE', undefined, idempotencyKey);
  }

  async copyCampaignToDraft(id: string, storePublicId?: string, idempotencyKey?: string): Promise<CouponCampaign> {
    const store = requiredId(storePublicId, 'campaign 복사에는 storePublicId가 필요합니다');
    const campaign = requiredId(id, 'campaign id');
    const raw = await this.write(`${BUSINESS}/stores/${store}/campaigns/${campaign}/copy`, 'POST', undefined, idempotencyKey);
    return parseExtendedEntity<CouponCampaign>(raw, ['campaign']);
  }

  async listTemplates(_storePublicId: string): Promise<CouponCampaign[]> {
    return this.noDraftRoute('쿠폰 템플릿 목록');
  }

  async recordCouponUse(_campaignId: string): Promise<CouponCampaign> {
    return this.noDraftRoute('쿠폰 사용 수·잔여 수량·지갑 수수료 통합 기록');
  }

  async listApplicants(storePublicId: string, kind?: ApplicantKind): Promise<Applicant[]> {
    const store = requiredId(storePublicId, 'storePublicId');
    const query = kind ? `?kind=${encodeURIComponent(kind)}` : '';
    return this.list(`${BUSINESS}/stores/${store}/applicants${query}`, ['applicants']);
  }

  async updateApplicantStatus(
    _id: string,
    _status: Applicant['status'],
    _storePublicId?: string,
    _idempotencyKey?: string,
  ): Promise<Applicant> {
    return this.noDraftRoute('지원자 상태 변경');
  }

  async deleteApplicant(_id: string, _storePublicId?: string, _idempotencyKey?: string): Promise<void> {
    return this.noDraftRoute('지원자 삭제');
  }

  async getWalletSummary(storePublicId: string): Promise<WalletSummary> {
    const store = requiredId(storePublicId, 'storePublicId');
    const raw = await this.request<unknown>(`${BUSINESS}/stores/${store}/wallet`);
    return parseExtendedEntity<WalletSummary>(raw, ['wallet']);
  }

  async listAdSpend(storePublicId: string, monthKey: string): Promise<AdSpendEntry[]> {
    const store = requiredId(storePublicId, 'storePublicId');
    return this.list(`${BUSINESS}/stores/${store}/wallet/ad-spend?month=${encodeURIComponent(monthKey)}`, ['adSpend', 'ad_spend']);
  }

  async listPartnerCommissions(storePublicId: string): Promise<PartnerCommission[]> {
    const store = requiredId(storePublicId, 'storePublicId');
    return this.list(`${BUSINESS}/stores/${store}/wallet/partner-commissions`, ['partnerCommissions', 'partner_commissions']);
  }

  async chargeWallet(storePublicId: string, amount: number, idempotencyKey: string): Promise<WalletSummary> {
    const store = requiredId(storePublicId, 'storePublicId');
    if (!idempotencyKey.trim()) throw new TypeError('Idempotency-Key is required');
    const raw = await this.write(`${BUSINESS}/stores/${store}/wallet/charge`, 'POST', { amount }, idempotencyKey);
    return parseExtendedEntity<WalletSummary>(raw, ['wallet']);
  }

  async getPartnerAccount(_storePublicId: string): Promise<PartnerAccount | null> {
    return this.noDraftRoute('파트너 계좌 조회');
  }

  async savePartnerAccount(
    _storePublicId: string,
    _input: { bankName: string; accountNumber: string; holderName: string },
  ): Promise<PartnerAccount> {
    return this.noDraftRoute('파트너 계좌 저장');
  }

  async listNotifications(): Promise<AppNotification[]> {
    return this.list(`${BUSINESS}/notifications`, ['notifications']);
  }

  async markNotificationRead(_id: string): Promise<void> {
    return this.noDraftRoute('알림 읽음 처리');
  }

  async getStoreProfile(storePublicId: string): Promise<StoreProfile> {
    const store = requiredId(storePublicId, 'storePublicId');
    const raw = await this.request<unknown>(`${BUSINESS}/stores/${store}/profile`);
    return parseExtendedEntity<StoreProfile>(raw, ['profile', 'storeProfile', 'store_profile']);
  }

  async updateStoreProfile(storePublicId: string, patch: Partial<StoreProfile>, idempotencyKey?: string): Promise<StoreProfile> {
    const store = requiredId(storePublicId, 'storePublicId');
    const raw = await this.write(`${BUSINESS}/stores/${store}/profile`, 'PATCH', patch, idempotencyKey);
    return parseExtendedEntity<StoreProfile>(raw, ['profile', 'storeProfile', 'store_profile']);
  }

  async createStore(input: Partial<StoreProfile>, idempotencyKey?: string): Promise<StoreProfile> {
    const raw = await this.write(`${BUSINESS}/stores`, 'POST', input, idempotencyKey);
    return parseExtendedEntity<StoreProfile>(raw, ['store', 'profile', 'storeProfile', 'store_profile']);
  }

  async listMembers(storePublicId: string): Promise<Member[]> {
    const store = requiredId(storePublicId, 'storePublicId');
    return this.list(`${BUSINESS}/stores/${store}/members`, ['members']);
  }

  async addMember(member: Omit<Member, 'id'>, idempotencyKey?: string): Promise<Member> {
    const store = requiredId(member.storePublicId, '구성원 생성에는 storePublicId가 필요합니다');
    const raw = await this.write(`${BUSINESS}/stores/${store}/members`, 'POST', member, idempotencyKey);
    return parseExtendedEntity<Member>(raw, ['member']);
  }

  async updateMemberPermissions(
    _id: string,
    _permissions: string[],
    _storePublicId?: string,
    _idempotencyKey?: string,
  ): Promise<Member> {
    return this.noDraftRoute('구성원 수정 대상 ID 및 요청 DTO');
  }

  async removeMember(_id: string, _storePublicId?: string, _idempotencyKey?: string): Promise<void> {
    return this.noDraftRoute('구성원 삭제 대상 ID 및 요청 DTO');
  }

  async changeCouponPin(storePublicId: string, currentPin: string, newPin: string, idempotencyKey?: string): Promise<void> {
    const store = requiredId(storePublicId, 'storePublicId');
    await this.write(`${BUSINESS}/stores/${store}/coupon-pin`, 'POST', { currentPin, newPin }, idempotencyKey);
  }

  async getStoreIdentifiers(_storePublicId: string): Promise<StoreIdentifiers> {
    return this.noDraftRoute('매장 식별 번호 및 PIN 설정 여부 조회');
  }

  async hasStorePin(_storePublicId: string): Promise<boolean> {
    return this.noDraftRoute('매장 PIN 설정 여부 조회');
  }

  async listDepositCards(): Promise<DepositCard[]> {
    return this.noDraftRoute('예치금 충전 카드 목록');
  }

  async registerDepositCard(_issuer: string): Promise<DepositCard> {
    return this.noDraftRoute('예치금 충전 카드 등록');
  }

  async setDefaultDepositCard(_id: string): Promise<DepositCard[]> {
    return this.noDraftRoute('기본 충전 카드 지정');
  }

  async removeDepositCard(_id: string): Promise<DepositCard[]> {
    return this.noDraftRoute('예치금 충전 카드 삭제');
  }

  async createInquiry(
    input: { type: string; title: string; body: string; photoCount: number },
    idempotencyKey?: string,
  ): Promise<Inquiry> {
    const raw = await this.write(`${BUSINESS}/inquiries`, 'POST', input, idempotencyKey);
    return parseExtendedEntity<Inquiry>(raw, ['inquiry']);
  }

  async listInquiries(): Promise<Inquiry[]> {
    return this.list(`${BUSINESS}/inquiries`, ['inquiries']);
  }
}
