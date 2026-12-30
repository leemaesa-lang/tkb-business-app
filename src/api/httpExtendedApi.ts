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
import { ApiError, defaultMessage } from './errors';
import { tokenStore as defaultTokenStore, type TokenStore } from './tokenStore';

/** Legacy screen model adapter. QA raw DTOs are exposed separately without guessed mapping. */
export class HttpExtendedApi implements ExtendedApi {
  readonly applicantsLinked = false;
  private readonly tokens: TokenStore;

  // Keep constructor compatibility for callers that inject a base URL and fetch spy.
  constructor(tokenStore: TokenStore = defaultTokenStore, _baseUrl?: string, _fetchFn?: typeof fetch) {
    this.tokens = tokenStore;
  }

  private async unavailable<T>(): Promise<T> {
    if (!await this.tokens.getAccessToken()) {
      throw new ApiError(401, 'UNAUTHORIZED', defaultMessage('UNAUTHORIZED'));
    }
    throw new ApiError(501, 'UNKNOWN', '기존 화면 DTO와 QA snake_case DTO를 임의 변환하지 않습니다. QA 계약용 raw client를 사용하세요.');
  }

  async listReservations(_storePublicId: string): Promise<Reservation[]> {
    return this.unavailable<Reservation[]>();
  }

  async updateReservationStatus(
    _id: string,
    _status: ReservationStatus,
    _storePublicId?: string,
    _idempotencyKey?: string,
  ): Promise<Reservation> {
    return this.unavailable<Reservation>();
  }

  async listCampaigns(_storePublicId: string): Promise<CouponCampaign[]> {
    return this.unavailable<CouponCampaign[]>();
  }

  async createCampaign(_input: Partial<CouponCampaign>): Promise<CouponCampaign> {
    return this.unavailable<CouponCampaign>();
  }

  async updateCampaign(
    _id: string,
    _patch: Partial<CouponCampaign>,
    _storePublicId?: string,
    _idempotencyKey?: string,
  ): Promise<CouponCampaign> {
    return this.unavailable<CouponCampaign>();
  }

  async deleteCampaign(_id: string, _storePublicId?: string, _idempotencyKey?: string): Promise<void> {
    return this.unavailable<void>();
  }

  async copyCampaignToDraft(
    _id: string,
    _storePublicId?: string,
    _idempotencyKey?: string,
  ): Promise<CouponCampaign> {
    return this.unavailable<CouponCampaign>();
  }

  async listTemplates(_storePublicId: string): Promise<CouponCampaign[]> {
    return this.unavailable<CouponCampaign[]>();
  }

  async recordCouponUse(_campaignId: string): Promise<CouponCampaign> {
    return this.unavailable<CouponCampaign>();
  }

  async listApplicants(_storePublicId: string, _kind?: ApplicantKind): Promise<Applicant[]> {
    return this.unavailable<Applicant[]>();
  }

  async updateApplicantStatus(
    _id: string,
    _status: Applicant['status'],
    _storePublicId?: string,
    _idempotencyKey?: string,
  ): Promise<Applicant> {
    return this.unavailable<Applicant>();
  }

  async deleteApplicant(_id: string, _storePublicId?: string, _idempotencyKey?: string): Promise<void> {
    return this.unavailable<void>();
  }

  async getWalletSummary(_storePublicId: string): Promise<WalletSummary> {
    return this.unavailable<WalletSummary>();
  }

  async listAdSpend(_storePublicId: string, _monthKey: string): Promise<AdSpendEntry[]> {
    return this.unavailable<AdSpendEntry[]>();
  }

  async listPartnerCommissions(_storePublicId: string): Promise<PartnerCommission[]> {
    return this.unavailable<PartnerCommission[]>();
  }

  async chargeWallet(_storePublicId: string, _amount: number, _idempotencyKey: string): Promise<WalletSummary> {
    return this.unavailable<WalletSummary>();
  }

  async getPartnerAccount(_storePublicId: string): Promise<PartnerAccount | null> {
    return this.unavailable<PartnerAccount | null>();
  }

  async savePartnerAccount(
    _storePublicId: string,
    _input: { bankName: string; accountNumber: string; holderName: string },
  ): Promise<PartnerAccount> {
    return this.unavailable<PartnerAccount>();
  }

  async listNotifications(): Promise<AppNotification[]> {
    return this.unavailable<AppNotification[]>();
  }

  async markNotificationRead(_id: string): Promise<void> {
    return this.unavailable<void>();
  }

  async getStoreProfile(_storePublicId: string): Promise<StoreProfile> {
    return this.unavailable<StoreProfile>();
  }

  async updateStoreProfile(
    _storePublicId: string,
    _patch: Partial<StoreProfile>,
    _idempotencyKey?: string,
  ): Promise<StoreProfile> {
    return this.unavailable<StoreProfile>();
  }

  async createStore(_input: Partial<StoreProfile>, _idempotencyKey?: string): Promise<StoreProfile> {
    return this.unavailable<StoreProfile>();
  }

  async listMembers(_storePublicId: string): Promise<Member[]> {
    return this.unavailable<Member[]>();
  }

  async addMember(_member: Omit<Member, 'id'>, _idempotencyKey?: string): Promise<Member> {
    return this.unavailable<Member>();
  }

  async updateMemberPermissions(
    _id: string,
    _permissions: string[],
    _storePublicId?: string,
    _idempotencyKey?: string,
  ): Promise<Member> {
    return this.unavailable<Member>();
  }

  async removeMember(_id: string, _storePublicId?: string, _idempotencyKey?: string): Promise<void> {
    return this.unavailable<void>();
  }

  async changeCouponPin(
    _storePublicId: string,
    _currentPin: string,
    _newPin: string,
    _idempotencyKey?: string,
  ): Promise<void> {
    return this.unavailable<void>();
  }

  async getStoreIdentifiers(_storePublicId: string): Promise<StoreIdentifiers> {
    return this.unavailable<StoreIdentifiers>();
  }

  async hasStorePin(_storePublicId: string): Promise<boolean> {
    return this.unavailable<boolean>();
  }

  async listDepositCards(): Promise<DepositCard[]> {
    return this.unavailable<DepositCard[]>();
  }

  async registerDepositCard(_issuer: string): Promise<DepositCard> {
    return this.unavailable<DepositCard>();
  }

  async setDefaultDepositCard(_id: string): Promise<DepositCard[]> {
    return this.unavailable<DepositCard[]>();
  }

  async removeDepositCard(_id: string): Promise<DepositCard[]> {
    return this.unavailable<DepositCard[]>();
  }

  async createInquiry(
    _input: { type: string; title: string; body: string; photoCount: number },
    _idempotencyKey?: string,
  ): Promise<Inquiry> {
    return this.unavailable<Inquiry>();
  }

  async listInquiries(): Promise<Inquiry[]> {
    return this.unavailable<Inquiry[]>();
  }
}

export { HttpMerchantExtensionsApi } from './httpMerchantExtensionsApi';
