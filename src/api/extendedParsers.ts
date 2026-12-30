import type {
  MerchantApplicationDto,
  MerchantCampaignAdSpendResult,
  MerchantCampaignDeleteResult,
  MerchantCampaignDto,
  MerchantChatMessageDto,
  MerchantConversationDto,
  MerchantConversationReadStateResult,
  MerchantMemberDto,
  MerchantNotificationDto,
  MerchantNotificationReadAllResult,
  MerchantNotificationReadResult,
  MerchantNotificationUnreadCountDto,
  MerchantOpportunityDto,
  MerchantReservationDto,
  MerchantStoreDto,
  MerchantStorePinChangeResult,
  MerchantSupportMessageDto,
  MerchantSupportTicketDto,
  MerchantWalletDto,
  MerchantWalletLedgerDto,
} from '../types';
import { ApiError } from './errors';

type RecordValue = Record<string, unknown>;
type Parser<T> = (value: unknown) => T;

function invalidResponse(): ApiError {
  return new ApiError(502, 'UNKNOWN', '서버 응답 형식이 QA API 계약과 일치하지 않습니다.');
}

function record(value: unknown): RecordValue {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw invalidResponse();
  return value as RecordValue;
}

function stringField(value: RecordValue, key: string): string {
  const field = value[key];
  if (typeof field !== 'string') throw invalidResponse();
  return field;
}

function nullableStringField(value: RecordValue, key: string): string | null {
  const field = value[key];
  if (field !== null && typeof field !== 'string') throw invalidResponse();
  return field as string | null;
}

function integerField(value: RecordValue, key: string, minimum = 0): number {
  const field = value[key];
  if (typeof field !== 'number' || !Number.isSafeInteger(field) || field < minimum) throw invalidResponse();
  return field;
}

function nullableFiniteNumberField(value: RecordValue, key: string): number | null {
  const field = value[key];
  if (field === null) return null;
  if (typeof field !== 'number' || !Number.isFinite(field)) throw invalidResponse();
  return field;
}

function enumField<T extends string>(value: RecordValue, key: string, allowed: readonly T[]): T {
  const field = value[key];
  if (typeof field !== 'string' || !allowed.includes(field as T)) throw invalidResponse();
  return field as T;
}

function wrapped<T>(value: unknown, key: string, parse: Parser<T>): T {
  const root = record(value);
  if (!(key in root)) throw invalidResponse();
  return parse(root[key]);
}

function list<T>(value: unknown, alias: string, parse: Parser<T>): T[] {
  const root = record(value);
  const candidate = 'items' in root
    ? Array.isArray(root.items) ? root.items : undefined
    : root[alias];
  if (!Array.isArray(candidate)) throw invalidResponse();
  return candidate.map(parse);
}

function campaign(value: unknown): MerchantCampaignDto {
  const item = record(value);
  return {
    id: integerField(item, 'id', 1),
    title: stringField(item, 'title'),
    body: stringField(item, 'body'),
    linked_coupon_id: item.linked_coupon_id === null ? null : integerField(item, 'linked_coupon_id', 1),
    status: enumField(item, 'status', ['draft', 'published', 'ended', 'deleted'] as const),
    starts_at: nullableStringField(item, 'starts_at'),
    ends_at: nullableStringField(item, 'ends_at'),
    version: integerField(item, 'version', 1),
    created_at: stringField(item, 'created_at'),
    updated_at: stringField(item, 'updated_at'),
  };
}

function conversation(value: unknown): MerchantConversationDto {
  const item = record(value);
  return {
    id: integerField(item, 'id', 1),
    consumer_ref: stringField(item, 'consumer_ref'),
    merchant_ref: stringField(item, 'merchant_ref'),
    status: enumField(item, 'status', ['open', 'closed'] as const),
    last_message_at: nullableStringField(item, 'last_message_at'),
    created_at: stringField(item, 'created_at'),
    updated_at: stringField(item, 'updated_at'),
  };
}

function chatMessage(value: unknown): MerchantChatMessageDto {
  const item = record(value);
  return {
    id: integerField(item, 'id', 1),
    conversation_id: integerField(item, 'conversation_id', 1),
    sender_role: enumField(item, 'sender_role', ['consumer', 'merchant'] as const),
    sender_ref: stringField(item, 'sender_ref'),
    body: stringField(item, 'body'),
    created_at: stringField(item, 'created_at'),
  };
}

function reservation(value: unknown): MerchantReservationDto {
  const item = record(value);
  return {
    id: integerField(item, 'id', 1),
    consumer_ref: stringField(item, 'consumer_ref'),
    merchant_ref: stringField(item, 'merchant_ref'),
    appointment_at: stringField(item, 'appointment_at'),
    party_size: integerField(item, 'party_size', 1),
    note: nullableStringField(item, 'note'),
    status: enumField(item, 'status', ['pending', 'approved', 'rejected', 'visited', 'no_show', 'cancelled'] as const),
    version: integerField(item, 'version', 1),
    created_at: stringField(item, 'created_at'),
    updated_at: stringField(item, 'updated_at'),
  };
}

function opportunity(value: unknown): MerchantOpportunityDto {
  const item = record(value);
  return {
    id: integerField(item, 'id', 1),
    merchant_ref: stringField(item, 'merchant_ref'),
    kind: enumField(item, 'kind', ['trial', 'job'] as const),
    title: stringField(item, 'title'),
    description: stringField(item, 'description'),
    status: enumField(item, 'status', ['published', 'closed'] as const),
    deadline_at: nullableStringField(item, 'deadline_at'),
    created_at: stringField(item, 'created_at'),
    updated_at: stringField(item, 'updated_at'),
  };
}

function application(value: unknown): MerchantApplicationDto {
  const item = record(value);
  return {
    id: integerField(item, 'id', 1),
    opportunity_id: integerField(item, 'opportunity_id', 1),
    merchant_ref: stringField(item, 'merchant_ref'),
    consumer_ref: stringField(item, 'consumer_ref'),
    answer: stringField(item, 'answer'),
    status: enumField(item, 'status', ['submitted', 'selected', 'rejected', 'cancelled', 'archived'] as const),
    created_at: stringField(item, 'created_at'),
    updated_at: stringField(item, 'updated_at'),
    archived_at: nullableStringField(item, 'archived_at'),
  };
}

function notification(value: unknown): MerchantNotificationDto {
  const item = record(value);
  return {
    id: integerField(item, 'id', 1),
    owner_role: enumField(item, 'owner_role', ['merchant'] as const),
    owner_ref: stringField(item, 'owner_ref'),
    title: stringField(item, 'title'),
    body: stringField(item, 'body'),
    related_type: nullableStringField(item, 'related_type'),
    related_id: nullableStringField(item, 'related_id'),
    created_at: stringField(item, 'created_at'),
    read_at: nullableStringField(item, 'read_at'),
  };
}

function wallet(value: unknown): MerchantWalletDto {
  const item = record(value);
  return {
    owner_role: enumField(item, 'owner_role', ['merchant'] as const),
    owner_ref: stringField(item, 'owner_ref'),
    currency: stringField(item, 'currency'),
    balance: integerField(item, 'balance'),
    updated_at: nullableStringField(item, 'updated_at'),
  };
}

function ledgerEntry(value: unknown): MerchantWalletLedgerDto {
  const item = record(value);
  return {
    id: integerField(item, 'id', 1),
    owner_role: enumField(item, 'owner_role', ['merchant'] as const),
    owner_ref: stringField(item, 'owner_ref'),
    amount: integerField(item, 'amount', Number.MIN_SAFE_INTEGER),
    currency: stringField(item, 'currency'),
    entry_type: enumField(item, 'entry_type', ['internal_credit', 'campaign_ad_spend'] as const),
    reference_id: stringField(item, 'reference_id'),
    idempotency_key: stringField(item, 'idempotency_key'),
    created_at: stringField(item, 'created_at'),
  };
}

function store(value: unknown): MerchantStoreDto {
  const item = record(value);
  return {
    merchant_ref: stringField(item, 'merchant_ref'),
    store_name: stringField(item, 'store_name'),
    address: stringField(item, 'address'),
    phone: stringField(item, 'phone'),
    latitude: nullableFiniteNumberField(item, 'latitude'),
    longitude: nullableFiniteNumberField(item, 'longitude'),
    created_at: stringField(item, 'created_at'),
    updated_at: stringField(item, 'updated_at'),
  };
}

function member(value: unknown): MerchantMemberDto {
  const item = record(value);
  return {
    auth_id: integerField(item, 'auth_id', 1),
    login_id: stringField(item, 'login_id'),
    merchant_ref: stringField(item, 'merchant_ref'),
    is_active: integerField(item, 'is_active'),
    role: item.role === null ? null : enumField(item, 'role', ['owner', 'admin', 'staff'] as const),
  };
}

function supportTicket(value: unknown): MerchantSupportTicketDto {
  const item = record(value);
  return {
    id: integerField(item, 'id', 1),
    consumer_ref: stringField(item, 'consumer_ref'),
    merchant_ref: stringField(item, 'merchant_ref'),
    subject: stringField(item, 'subject'),
    status: enumField(item, 'status', ['open', 'waiting_consumer', 'waiting_merchant', 'closed'] as const),
    created_at: stringField(item, 'created_at'),
    updated_at: stringField(item, 'updated_at'),
  };
}

function supportMessage(value: unknown): MerchantSupportMessageDto {
  const item = record(value);
  return {
    id: integerField(item, 'id', 1),
    ticket_id: integerField(item, 'ticket_id', 1),
    sender_role: enumField(item, 'sender_role', ['consumer', 'merchant'] as const),
    sender_ref: stringField(item, 'sender_ref'),
    body: stringField(item, 'body'),
    created_at: stringField(item, 'created_at'),
  };
}

export const parseMerchantCampaignList = (value: unknown) => list(value, 'campaigns', campaign);
export const parseMerchantCampaign = (value: unknown) => wrapped(value, 'campaign', campaign);
export function parseMerchantCampaignDelete(value: unknown): MerchantCampaignDeleteResult {
  const item = record(value);
  return {
    id: integerField(item, 'id', 1),
    status: enumField(item, 'status', ['deleted'] as const),
    version: integerField(item, 'version', 1),
  };
}
export function parseMerchantCampaignAdSpend(value: unknown): MerchantCampaignAdSpendResult {
  const item = record(value);
  const walletValue = record(item.wallet);
  const amount = integerField(item, 'amount', Number.MIN_SAFE_INTEGER);
  if (amount >= 0) throw invalidResponse();
  return {
    campaign_id: integerField(item, 'campaign_id', 1),
    amount,
    wallet: { balance: integerField(walletValue, 'balance') },
  };
}
export function parseMerchantStore(value: unknown): MerchantStoreDto | null {
  const root = record(value);
  return root.store === null ? null : store(root.store);
}
export const parseMerchantConversationList = (value: unknown) => list(value, 'conversations', conversation);
export const parseMerchantConversation = (value: unknown) => wrapped(value, 'conversation', conversation);
export const parseMerchantChatMessageList = (value: unknown) => list(value, 'messages', chatMessage);
export const parseMerchantChatMessage = (value: unknown) => wrapped(value, 'message', chatMessage);
export function parseMerchantConversationReadState(value: unknown): MerchantConversationReadStateResult {
  const item = record(value);
  return {
    conversation_id: integerField(item, 'conversation_id', 1),
    last_read_message_id: integerField(item, 'last_read_message_id', 1),
  };
}
export const parseMerchantReservationList = (value: unknown) => list(value, 'reservations', reservation);
export const parseMerchantReservation = (value: unknown) => wrapped(value, 'reservation', reservation);
export const parseMerchantOpportunityList = (value: unknown) => list(value, 'opportunities', opportunity);
export const parseMerchantOpportunity = (value: unknown) => wrapped(value, 'opportunity', opportunity);
export const parseMerchantApplicationList = (value: unknown) => list(value, 'applications', application);
export const parseMerchantApplication = (value: unknown) => wrapped(value, 'application', application);
export const parseMerchantNotificationList = (value: unknown) => list(value, 'notifications', notification);
export function parseMerchantNotificationUnreadCount(value: unknown): MerchantNotificationUnreadCountDto {
  const item = record(value);
  return { unread_count: integerField(item, 'unread_count') };
}
export function parseMerchantNotificationRead(value: unknown): MerchantNotificationReadResult {
  const item = record(value);
  if (item.read !== true) throw invalidResponse();
  return { id: integerField(item, 'id', 1), read: true };
}
export function parseMerchantNotificationReadAll(value: unknown): MerchantNotificationReadAllResult {
  const item = record(value);
  return { updated: integerField(item, 'updated') };
}
export const parseMerchantWallet = (value: unknown) => wrapped(value, 'wallet', wallet);
export const parseMerchantWalletLedgerList = (value: unknown) => list(value, 'ledger', ledgerEntry);
export const parseMerchantMemberList = (value: unknown) => list(value, 'members', member);
export function parseMerchantStorePinChange(value: unknown): MerchantStorePinChangeResult {
  const item = record(value);
  if (item.updated !== true) throw invalidResponse();
  return { updated: true };
}
export const parseMerchantSupportTicketList = (value: unknown) => list(value, 'tickets', supportTicket);
export const parseMerchantSupportTicket = (value: unknown) => wrapped(value, 'ticket', supportTicket);
export const parseMerchantSupportMessageList = (value: unknown) => list(value, 'messages', supportMessage);
export const parseMerchantSupportMessage = (value: unknown) => wrapped(value, 'message', supportMessage);
