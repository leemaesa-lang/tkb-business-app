/**
 * 정산/지갑 정책 (첨부 기준)
 * - 빠른 금액 버튼(5만 원·10만 원)은 입력 금액에 더합니다.
 * - 직접 입력 충전은 50,000원 이상입니다.
 * - 광고비 소진율은 120,000원 기준, 100%에서 멈춥니다.
 * - 정기 구독 선결제는 월 10,000원 × 선택 개월(1~36개월), 자동 재청구 없음.
 * - 파트너 수당은 구독료의 20%(회원 1명당 월 2,000원) 안내 기준입니다.
 * - PIN 사용 1건은 광고비 1,000원으로 기록합니다(로컬 목업 기준).
 */

export const QUICK_CHARGE_AMOUNTS = [50000, 100000] as const;
export const MIN_CHARGE_AMOUNT = 50000;
export const AD_SPEND_BASE = 120000;
export const SUBSCRIPTION_MONTHLY = 10000;
export const SUBSCRIPTION_MIN_MONTHS = 1;
export const SUBSCRIPTION_MAX_MONTHS = 36;
export const PARTNER_RATE = 0.2;
export const PIN_AD_FEE = 1000;

/** 빠른 금액 버튼: 현재 입력값에 더합니다. */
export function addQuickCharge(current: number, quick: number): number {
  const base = Number.isFinite(current) && current > 0 ? Math.floor(current) : 0;
  return base + quick;
}

export function validateChargeAmount(v: number): { ok: boolean; reason?: string } {
  if (!Number.isFinite(v) || v <= 0) return { ok: false, reason: '충전 금액을 입력해 주세요.' };
  if (Math.floor(v) !== v) return { ok: false, reason: '금액은 원 단위로 입력해 주세요.' };
  if (v < MIN_CHARGE_AMOUNT) return { ok: false, reason: '최소 50,000원부터 가능합니다' };
  return { ok: true };
}

/** 성공 시에만 잔액 증가 (실패 시 원본 유지) */
export function applyCharge(balance: number, amount: number, success: boolean): number {
  return success ? balance + amount : balance;
}

export interface WalletDeductionInput {
  eventBalance: number;
  available: number;
}

export interface WalletDeductionResult {
  eventBalance: number;
  available: number;
  eventUsed: number;
  availableUsed: number;
  remainingUnpaid: number;
}

function toNonNegativeWon(value: number): number {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

/** 광고비·비용 차감 순서: 1순위 이벤트 지급금액, 2순위 사용 가능 충전금 */
export function deductCost(input: WalletDeductionInput, cost: number): WalletDeductionResult {
  const totalCost = toNonNegativeWon(cost);
  const eventBalance = toNonNegativeWon(input.eventBalance);
  const available = toNonNegativeWon(input.available);
  const eventUsed = Math.min(eventBalance, totalCost);
  const afterEvent = totalCost - eventUsed;
  const availableUsed = Math.min(available, afterEvent);
  return {
    eventBalance: eventBalance - eventUsed,
    available: available - availableUsed,
    eventUsed,
    availableUsed,
    remainingUnpaid: afterEvent - availableUsed,
  };
}

/** 광고비 소진율(%), 기준 120,000원, 최대 100% */
export function adSpendPercent(spend: number, base: number = AD_SPEND_BASE): number {
  if (!Number.isFinite(spend) || spend <= 0 || base <= 0) return 0;
  return Math.min(100, Math.round((spend / base) * 100));
}

export function validateSubscriptionMonths(months: number): { ok: boolean; reason?: string } {
  if (!Number.isFinite(months) || Math.floor(months) !== months) return { ok: false, reason: '구독 기간을 선택해 주세요.' };
  if (months < SUBSCRIPTION_MIN_MONTHS || months > SUBSCRIPTION_MAX_MONTHS) {
    return { ok: false, reason: '구독 기간은 1개월부터 36개월까지 선택할 수 있습니다.' };
  }
  return { ok: true };
}

/** 구독 선결제 총액: 월 10,000원 × 개월 */
export function subscriptionTotal(months: number): number {
  return SUBSCRIPTION_MONTHLY * months;
}

/** 파트너 수당 안내 계산: 유효 구독 회원 수 × 월 2,000원 */
export function partnerMonthlyAmount(activeMembers: number): number {
  if (!Number.isFinite(activeMembers) || activeMembers <= 0) return 0;
  return Math.floor(activeMembers) * Math.round(SUBSCRIPTION_MONTHLY * PARTNER_RATE);
}

/** 카드 할부 선택 가능 여부: 일시불 기본, 50,000원 이상일 때만 2~36개월 */
export function canInstallment(amount: number): boolean {
  return Number.isFinite(amount) && amount >= MIN_CHARGE_AMOUNT;
}

export interface PartnerAccountInput {
  bankName: string;
  accountNumber: string;
  holderName: string;
  agreed: boolean;
}

/** 파트너 정산 계좌 검증: 계좌번호 8~20자리, 예금주 2~40자, 동의 필수 */
export function validatePartnerAccount(input: PartnerAccountInput): { ok: boolean; reason?: string } {
  if (!input.bankName.trim()) return { ok: false, reason: '은행을 선택해 주세요.' };
  const digits = input.accountNumber.replace(/[^0-9]/g, '');
  if (digits.length < 8 || digits.length > 20) return { ok: false, reason: '계좌번호는 8~20자리로 입력해 주세요.' };
  const holder = input.holderName.trim();
  if (holder.length < 2 || holder.length > 40) return { ok: false, reason: '예금주명은 2~40자로 입력해 주세요.' };
  if (!input.agreed) return { ok: false, reason: '정보 저장에 동의해 주세요.' };
  return { ok: true };
}

/** 계좌번호 마스킹: 끝 4자리만 남깁니다. */
export function maskAccountNumber(accountNumber: string): string {
  const digits = accountNumber.replace(/[^0-9]/g, '');
  if (digits.length <= 4) return digits;
  return `****${digits.slice(-4)}`;
}

/** 예금주명 마스킹: 첫 글자만 남깁니다. */
export function maskHolderName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '';
  if (trimmed.length === 1) return trimmed;
  return `${trimmed.slice(0, 1)}${'*'.repeat(Math.max(1, trimmed.length - 1))}`;
}

export function monthKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, (m - 1) + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
