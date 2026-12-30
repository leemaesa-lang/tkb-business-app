import type {
  AdSpendEntry,
  ApplicantKind,
  AppNotification,
  Applicant,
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

/**
 * 확장 명세(홈·쿠폰캠페인·알바&체험단·정산/지갑·설정) API 계약.
 * 실서버 연동 전에는 Mock 구현으로 동작합니다.
 * 체험단 지원자와 알바 지원자는 쿠폰 메뉴의 체험단 쿠폰·알바 공고와
 * 같은 캠페인 기록에 연결되어 목록·상태가 함께 갱신됩니다.
 */
export interface ExtendedApi {
  /* 홈/예약 */
  listReservations(storePublicId: string): Promise<Reservation[]>;
  updateReservationStatus(id: string, status: ReservationStatus): Promise<Reservation>;
  /* 쿠폰 캠페인 */
  listCampaigns(storePublicId: string): Promise<CouponCampaign[]>;
  createCampaign(input: Partial<CouponCampaign>): Promise<CouponCampaign>;
  updateCampaign(id: string, patch: Partial<CouponCampaign>): Promise<CouponCampaign>;
  deleteCampaign(id: string): Promise<void>;
  copyCampaignToDraft(id: string): Promise<CouponCampaign>;
  listTemplates(storePublicId: string): Promise<CouponCampaign[]>;
  /** 쿠폰 사용 완료 기록: 사용 수·남은 수량과 지갑 수수료를 함께 반영 */
  recordCouponUse(campaignId: string): Promise<CouponCampaign>;
  /* 알바&체험단 */
  applicantsLinked: boolean;
  listApplicants(storePublicId: string, kind?: ApplicantKind): Promise<Applicant[]>;
  updateApplicantStatus(id: string, status: Applicant['status']): Promise<Applicant>;
  deleteApplicant(id: string): Promise<void>;
  /* 정산/지갑 */
  getWalletSummary(storePublicId: string): Promise<WalletSummary>;
  listAdSpend(storePublicId: string, monthKey: string): Promise<AdSpendEntry[]>;
  listPartnerCommissions(storePublicId: string): Promise<PartnerCommission[]>;
  chargeWallet(storePublicId: string, amount: number, idempotencyKey: string): Promise<WalletSummary>;
  getPartnerAccount(storePublicId: string): Promise<PartnerAccount | null>;
  savePartnerAccount(storePublicId: string, input: { bankName: string; accountNumber: string; holderName: string }): Promise<PartnerAccount>;
  /* 설정 */
  listNotifications(): Promise<AppNotification[]>;
  markNotificationRead(id: string): Promise<void>;
  getStoreProfile(storePublicId: string): Promise<StoreProfile>;
  updateStoreProfile(storePublicId: string, patch: Partial<StoreProfile>): Promise<StoreProfile>;
  createStore(input: Partial<StoreProfile>): Promise<StoreProfile>;
  listMembers(storePublicId: string): Promise<Member[]>;
  addMember(m: Omit<Member, 'id'>): Promise<Member>;
  updateMemberPermissions(id: string, permissions: string[]): Promise<Member>;
  removeMember(id: string): Promise<void>;
  changeCouponPin(storePublicId: string, currentPin: string, newPin: string): Promise<void>;
  /** 매장 식별 번호 카드: 매장 PIN 설정 여부와 파트너 고유 번호 */
  getStoreIdentifiers(storePublicId: string): Promise<StoreIdentifiers>;
  /** 매장 공용 PIN 설정 여부 (삭제·초기화 기능 없음) */
  hasStorePin(storePublicId: string): Promise<boolean>;
  /** 예치금 충전 카드 (미리보기 목업: 카드 API 호출 없이 안내 상태 반환) */
  listDepositCards(): Promise<DepositCard[]>;
  registerDepositCard(issuer: string): Promise<DepositCard>;
  setDefaultDepositCard(id: string): Promise<DepositCard[]>;
  removeDepositCard(id: string): Promise<DepositCard[]>;
  createInquiry(input: { type: string; title: string; body: string; photoCount: number }): Promise<Inquiry>;
  listInquiries(): Promise<Inquiry[]>;
}
