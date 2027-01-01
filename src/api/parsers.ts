import type { Coupon, CouponClaim, LedgerEntry, RedeemResult, Store, TokenPair } from '../types';

/**
 * 서버 응답(JSON) → 앱 DTO 변환.
 * 서버가 여분 필드를 보내도 화면에서는 필요한 필드만 사용합니다.
 * 특히 청구(claim)는 개인정보 미노출을 위해 4개 필드만 남깁니다.
 */

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
}

function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}

function optStr(v: unknown): string | undefined {
  return typeof v === 'string' && v.length > 0 ? v : undefined;
}

function num(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

export function parseTokenPair(v: unknown): TokenPair {
  const r = asRecord(v);
  return {
    accessToken: str(r.accessToken),
    refreshToken: str(r.refreshToken),
    expiresInSeconds: num(r.expiresInSeconds) ?? 0,
  };
}

export function parseBusinessLogin(v: unknown): TokenPair {
  const r = asRecord(v);
  const accessToken = str(r.accessToken ?? r.access_token);
  const tokenType = str(r.tokenType ?? r.token_type, 'Bearer');
  const expiresInSeconds = num(r.expiresInSeconds ?? r.expires_in);
  if (!accessToken || tokenType !== 'Bearer' || expiresInSeconds === undefined || expiresInSeconds <= 0) {
    throw new TypeError('Invalid business login response');
  }
  const refreshToken = optStr(r.refreshToken ?? r.refresh_token);
  return { accessToken, tokenType, expiresInSeconds, ...(refreshToken ? { refreshToken } : {}) };
}

export function parseStore(v: unknown): Store {
  const r = asRecord(v);
  return {
    storePublicId: str(r.storePublicId),
    name: str(r.name, '(매장명 없음)'),
    industry: optStr(r.industry),
    phone: optStr(r.phone),
    status: optStr(r.status),
  };
}

export function parseStores(v: unknown): Store[] {
  if (Array.isArray(v)) return v.map(parseStore);
  const r = asRecord(v);
  if (Array.isArray(r.items)) return r.items.map(parseStore);
  if (Array.isArray(r.stores)) return r.stores.map(parseStore);
  return [];
}

export function parseCoupon(v: unknown): Coupon {
  const r = asRecord(v);
  return {
    couponPublicId: str(r.couponPublicId),
    storePublicId: str(r.storePublicId),
    title: str(r.title, '(쿠폰명 없음)'),
    status: str(r.status, 'UNKNOWN'),
    discountType: optStr(r.discountType),
    discountValue: num(r.discountValue),
    expiresAt: typeof r.expiresAt === 'string' ? r.expiresAt : null,
    issuedCount: num(r.issuedCount),
    claimedCount: num(r.claimedCount),
  };
}

export function parseCoupons(v: unknown): Coupon[] {
  if (Array.isArray(v)) return v.map(parseCoupon);
  const r = asRecord(v);
  if (Array.isArray(r.items)) return r.items.map(parseCoupon);
  if (Array.isArray(r.coupons)) return r.coupons.map(parseCoupon);
  return [];
}

/** 청구 DTO — 4필드만 유지: claimPublicId, status, claimedAt, redeemedAt */
export function parseClaim(v: unknown): CouponClaim {
  const r = asRecord(v);
  return {
    claimPublicId: str(r.claimPublicId),
    status: str(r.status, 'UNKNOWN'),
    claimedAt: str(r.claimedAt),
    redeemedAt: typeof r.redeemedAt === 'string' ? r.redeemedAt : null,
  };
}

export function parseClaims(v: unknown): CouponClaim[] {
  if (Array.isArray(v)) return v.map(parseClaim);
  const r = asRecord(v);
  if (Array.isArray(r.items)) return r.items.map(parseClaim);
  if (Array.isArray(r.claims)) return r.claims.map(parseClaim);
  return [];
}

export function parseRedeemResult(v: unknown): RedeemResult {
  const r = asRecord(v);
  return {
    claimPublicId: str(r.claimPublicId),
    couponPublicId: str(r.couponPublicId),
    status: str(r.status, 'REDEEMED'),
    redeemedAt: str(r.redeemedAt),
  };
}

export function parseLedgerEntry(v: unknown): LedgerEntry {
  const r = asRecord(v);
  return {
    entryPublicId: str(r.entryPublicId),
    kind: str(r.kind, 'UNKNOWN'),
    amount: num(r.amount) ?? 0,
    balanceAfter: typeof r.balanceAfter === 'number' ? r.balanceAfter : null,
    memo: typeof r.memo === 'string' ? r.memo : null,
    occurredAt: str(r.occurredAt),
  };
}

export function parseLedger(v: unknown): LedgerEntry[] {
  if (Array.isArray(v)) return v.map(parseLedgerEntry);
  const r = asRecord(v);
  if (Array.isArray(r.items)) return r.items.map(parseLedgerEntry);
  if (Array.isArray(r.entries)) return r.entries.map(parseLedgerEntry);
  return [];
}
