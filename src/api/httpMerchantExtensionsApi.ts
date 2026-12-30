import { API_BASE_URL } from '../config';
import type { MerchantExtensionsApi } from './merchantExtensionsApi';
import type {
  MerchantApplicationDto,
  MerchantApplicationStatus,
  MerchantCampaignAdSpendResult,
  MerchantCampaignCreateInput,
  MerchantCampaignDeleteResult,
  MerchantCampaignDto,
  MerchantCampaignPatchInput,
  MerchantCampaignStatus,
  MerchantChatMessageDto,
  MerchantConversationDto,
  MerchantConversationReadStateResult,
  MerchantMemberDto,
  MerchantNotificationDto,
  MerchantNotificationReadAllResult,
  MerchantNotificationReadResult,
  MerchantNotificationUnreadCountDto,
  MerchantOpportunityCreateInput,
  MerchantOpportunityDto,
  MerchantReservationDto,
  MerchantReservationStatus,
  MerchantStoreDto,
  MerchantStorePinChangeResult,
  MerchantStoreUpdateInput,
  MerchantSupportMessageDto,
  MerchantSupportTicketDto,
  MerchantSupportTicketStatus,
  MerchantWalletDto,
  MerchantWalletLedgerDto,
} from '../types';
import { createIdempotencyKey } from './idempotency';
import { ApiError, defaultMessage } from './errors';
import {
  parseMerchantApplication,
  parseMerchantApplicationList,
  parseMerchantCampaign,
  parseMerchantCampaignAdSpend,
  parseMerchantCampaignDelete,
  parseMerchantCampaignList,
  parseMerchantChatMessage,
  parseMerchantChatMessageList,
  parseMerchantConversation,
  parseMerchantConversationList,
  parseMerchantConversationReadState,
  parseMerchantMemberList,
  parseMerchantNotificationList,
  parseMerchantNotificationRead,
  parseMerchantNotificationReadAll,
  parseMerchantNotificationUnreadCount,
  parseMerchantOpportunity,
  parseMerchantOpportunityList,
  parseMerchantReservation,
  parseMerchantReservationList,
  parseMerchantStore,
  parseMerchantStorePinChange,
  parseMerchantSupportMessage,
  parseMerchantSupportMessageList,
  parseMerchantSupportTicket,
  parseMerchantSupportTicketList,
  parseMerchantWallet,
  parseMerchantWalletLedgerList,
} from './extendedParsers';
import { HttpClient } from './httpClient';
import { tokenStore as defaultTokenStore, type TokenStore } from './tokenStore';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
type QueryValue = string | number | boolean | undefined;

function queryString(values: Record<string, QueryValue>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined) params.set(key, String(value));
  }
  const encoded = params.toString();
  return encoded ? `?${encoded}` : '';
}

function positiveId(value: number, label: string): number {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new ApiError(400, 'UNKNOWN', `${label} must be a positive integer.`);
  }
  return value;
}

function idempotencyKey(value: string | undefined, required: boolean): string | undefined {
  const key = value ?? (required ? createIdempotencyKey() : undefined);
  if (key !== undefined && !UUID_PATTERN.test(key)) {
    throw new ApiError(400, 'UNKNOWN', 'Idempotency-Key must be a UUID.', 'INVALID_IDEMPOTENCY_KEY');
  }
  return key;
}

function withLimit(limit?: number): number | undefined {
  if (limit !== undefined && (!Number.isInteger(limit) || limit < 1 || limit > 100)) {
    throw new ApiError(400, 'UNKNOWN', 'limit must be an integer from 1 to 100.');
  }
  return limit;
}

/**
 * QA branch 11b1002 contract client. It returns server snake_case DTOs without
 * mapping them into legacy screen/mock models or adding inferred defaults.
 */
export class HttpMerchantExtensionsApi implements MerchantExtensionsApi {
  private readonly tokens: TokenStore;
  private readonly http: HttpClient;

  constructor(
    tokenStore: TokenStore = defaultTokenStore,
    baseUrl: string = API_BASE_URL,
    fetchFn?: typeof fetch,
  ) {
    this.tokens = tokenStore;
    this.http = new HttpClient({
      baseUrl,
      tokenStore,
      // The QA API exposes no refresh route; never send a guessed refresh request.
      onRefreshToken: async () => { throw new Error('Refresh token route is not defined by QA contract.'); },
      fetchFn,
    });
  }

  private async request<T>(
    method: HttpMethod,
    path: string,
    parse: (value: unknown) => T,
    options: { body?: unknown; key?: string; keyRequired?: boolean } = {},
  ): Promise<T> {
    const accessToken = await this.tokens.getAccessToken();
    if (!accessToken) throw new ApiError(401, 'UNAUTHORIZED', defaultMessage('UNAUTHORIZED'));
    const key = idempotencyKey(options.key, options.keyRequired === true);
    const value = await this.http.request<unknown>(path, {
      method,
      ...(options.body !== undefined ? { body: options.body } : {}),
      ...(key !== undefined ? { idempotencyKey: key } : {}),
    });
    return parse(value);
  }

  getMerchantStore(): Promise<MerchantStoreDto | null> {
    return this.request('GET', '/api/merchant/me/store', parseMerchantStore);
  }

  async updateMerchantStore(input: MerchantStoreUpdateInput, idempotencyKeyValue?: string): Promise<MerchantStoreDto> {
    const result = await this.request('PUT', '/api/merchant/me/store', parseMerchantStore, {
      body: input,
      key: idempotencyKeyValue,
    });
    if (result === null) throw new ApiError(502, 'UNKNOWN', 'PUT store 응답에 store 객체가 없습니다.');
    return result;
  }

  listMerchantCampaigns(options: { limit?: number; status?: MerchantCampaignStatus } = {}): Promise<MerchantCampaignDto[]> {
    return this.request('GET', `/api/merchant/campaigns${queryString({ status: options.status, limit: withLimit(options.limit) })}`, parseMerchantCampaignList);
  }

  getMerchantCampaign(campaignId: number): Promise<MerchantCampaignDto> {
    return this.request('GET', `/api/merchant/campaigns/${positiveId(campaignId, 'campaignId')}`, parseMerchantCampaign);
  }

  createMerchantCampaign(input: MerchantCampaignCreateInput, key?: string): Promise<MerchantCampaignDto> {
    return this.request('POST', '/api/merchant/campaigns', parseMerchantCampaign, { body: input, key, keyRequired: true });
  }

  patchMerchantCampaign(campaignId: number, input: MerchantCampaignPatchInput, key?: string): Promise<MerchantCampaignDto> {
    return this.request('PATCH', `/api/merchant/campaigns/${positiveId(campaignId, 'campaignId')}`, parseMerchantCampaign, { body: input, key, keyRequired: true });
  }

  deleteMerchantCampaign(campaignId: number, key?: string): Promise<MerchantCampaignDeleteResult> {
    return this.request('DELETE', `/api/merchant/campaigns/${positiveId(campaignId, 'campaignId')}`, parseMerchantCampaignDelete, { key, keyRequired: true });
  }

  publishMerchantCampaign(campaignId: number, key?: string): Promise<MerchantCampaignDto> {
    return this.request('POST', `/api/merchant/campaigns/${positiveId(campaignId, 'campaignId')}/publish`, parseMerchantCampaign, { body: {}, key, keyRequired: true });
  }

  endMerchantCampaign(campaignId: number, key?: string): Promise<MerchantCampaignDto> {
    return this.request('POST', `/api/merchant/campaigns/${positiveId(campaignId, 'campaignId')}/end`, parseMerchantCampaign, { body: {}, key, keyRequired: true });
  }

  copyMerchantCampaign(campaignId: number, overrides: { title?: string; body?: string } = {}, key?: string): Promise<MerchantCampaignDto> {
    return this.request('POST', `/api/merchant/campaigns/${positiveId(campaignId, 'campaignId')}/copy`, parseMerchantCampaign, { body: overrides, key, keyRequired: true });
  }

  recordCampaignAdSpend(campaignId: number, amount: number, key?: string): Promise<MerchantCampaignAdSpendResult> {
    if (!Number.isSafeInteger(amount) || amount < 1) throw new ApiError(400, 'UNKNOWN', 'amount must be a positive integer.');
    return this.request('POST', `/api/merchant/campaigns/${positiveId(campaignId, 'campaignId')}/ad-spend`, parseMerchantCampaignAdSpend, { body: { amount }, key, keyRequired: true });
  }

  listMerchantConversations(options: { limit?: number } = {}): Promise<MerchantConversationDto[]> {
    return this.request('GET', `/api/merchant/conversations${queryString({ limit: withLimit(options.limit) })}`, parseMerchantConversationList);
  }

  getMerchantConversation(conversationId: number): Promise<MerchantConversationDto> {
    return this.request('GET', `/api/merchant/conversations/${positiveId(conversationId, 'conversationId')}`, parseMerchantConversation);
  }

  listMerchantConversationMessages(conversationId: number, options: { limit?: number } = {}): Promise<MerchantChatMessageDto[]> {
    return this.request('GET', `/api/merchant/conversations/${positiveId(conversationId, 'conversationId')}/messages${queryString({ limit: withLimit(options.limit) })}`, parseMerchantChatMessageList);
  }

  sendMerchantConversationMessage(conversationId: number, body: string, key?: string): Promise<MerchantChatMessageDto> {
    return this.request('POST', `/api/merchant/conversations/${positiveId(conversationId, 'conversationId')}/messages`, parseMerchantChatMessage, { body: { body }, key, keyRequired: true });
  }

  markMerchantConversationRead(conversationId: number, throughMessageId: number, key?: string): Promise<MerchantConversationReadStateResult> {
    return this.request('POST', `/api/merchant/conversations/${positiveId(conversationId, 'conversationId')}/read-state`, parseMerchantConversationReadState, { body: { through_message_id: positiveId(throughMessageId, 'throughMessageId') }, key });
  }

  listMerchantReservations(options: { limit?: number; status?: MerchantReservationStatus } = {}): Promise<MerchantReservationDto[]> {
    return this.request('GET', `/api/merchant/reservations${queryString({ status: options.status, limit: withLimit(options.limit) })}`, parseMerchantReservationList);
  }

  changeMerchantReservationStatus(reservationId: number, status: MerchantReservationStatus, expectedVersion: number, key?: string): Promise<MerchantReservationDto> {
    positiveId(expectedVersion, 'expectedVersion');
    return this.request('PATCH', `/api/merchant/reservations/${positiveId(reservationId, 'reservationId')}/status`, parseMerchantReservation, {
      body: { status, expected_version: expectedVersion }, key, keyRequired: true,
    });
  }

  listMerchantOpportunities(options: { limit?: number; kind?: 'trial' | 'job' } = {}): Promise<MerchantOpportunityDto[]> {
    return this.request('GET', `/api/merchant/opportunities${queryString({ kind: options.kind, limit: withLimit(options.limit) })}`, parseMerchantOpportunityList);
  }

  createMerchantOpportunity(input: MerchantOpportunityCreateInput, key?: string): Promise<MerchantOpportunityDto> {
    return this.request('POST', '/api/merchant/opportunities', parseMerchantOpportunity, { body: input, key, keyRequired: true });
  }

  listMerchantOpportunityApplications(opportunityId: number, options: { limit?: number; status?: MerchantApplicationStatus } = {}): Promise<MerchantApplicationDto[]> {
    return this.request('GET', `/api/merchant/opportunities/${positiveId(opportunityId, 'opportunityId')}/applications${queryString({ status: options.status, limit: withLimit(options.limit) })}`, parseMerchantApplicationList);
  }

  getMerchantApplication(applicationId: number): Promise<MerchantApplicationDto> {
    return this.request('GET', `/api/merchant/applications/${positiveId(applicationId, 'applicationId')}`, parseMerchantApplication);
  }

  updateMerchantApplication(applicationId: number, status: 'selected' | 'rejected', key?: string): Promise<MerchantApplicationDto> {
    return this.request('PATCH', `/api/merchant/applications/${positiveId(applicationId, 'applicationId')}`, parseMerchantApplication, { body: { status }, key, keyRequired: true });
  }

  archiveMerchantApplication(applicationId: number, key?: string): Promise<MerchantApplicationDto> {
    return this.request('DELETE', `/api/merchant/applications/${positiveId(applicationId, 'applicationId')}`, parseMerchantApplication, { key, keyRequired: true });
  }

  listMerchantNotifications(options: { limit?: number; unread_only?: boolean } = {}): Promise<MerchantNotificationDto[]> {
    return this.request('GET', `/api/merchant/me/notifications${queryString({ unread_only: options.unread_only, limit: withLimit(options.limit) })}`, parseMerchantNotificationList);
  }

  getMerchantUnreadNotificationCount(): Promise<MerchantNotificationUnreadCountDto> {
    return this.request('GET', '/api/merchant/me/notifications/unread-count', parseMerchantNotificationUnreadCount);
  }

  markMerchantNotificationRead(notificationId: number, key?: string): Promise<MerchantNotificationReadResult> {
    return this.request('PATCH', `/api/merchant/me/notifications/${positiveId(notificationId, 'notificationId')}/read`, parseMerchantNotificationRead, { key });
  }

  markAllMerchantNotificationsRead(key?: string): Promise<MerchantNotificationReadAllResult> {
    return this.request('POST', '/api/merchant/me/notifications/read-all', parseMerchantNotificationReadAll, { body: {}, key });
  }

  getMerchantWallet(): Promise<MerchantWalletDto> {
    return this.request('GET', '/api/merchant/me/wallet', parseMerchantWallet);
  }

  listMerchantWalletLedger(options: { limit?: number } = {}): Promise<MerchantWalletLedgerDto[]> {
    return this.request('GET', `/api/merchant/me/wallet/ledger${queryString({ limit: withLimit(options.limit) })}`, parseMerchantWalletLedgerList);
  }

  listMerchantMembers(options: { limit?: number } = {}): Promise<MerchantMemberDto[]> {
    return this.request('GET', `/api/merchant/members${queryString({ limit: withLimit(options.limit) })}`, parseMerchantMemberList);
  }

  changeMerchantStorePin(currentPin: string, newPin: string, key?: string): Promise<MerchantStorePinChangeResult> {
    return this.request('POST', '/api/merchant/me/store-pin/change', parseMerchantStorePinChange, { body: { current_pin: currentPin, new_pin: newPin }, key });
  }

  listMerchantSupportTickets(options: { limit?: number } = {}): Promise<MerchantSupportTicketDto[]> {
    return this.request('GET', `/api/merchant/me/support-tickets${queryString({ limit: withLimit(options.limit) })}`, parseMerchantSupportTicketList);
  }

  getMerchantSupportTicket(ticketId: number): Promise<MerchantSupportTicketDto> {
    return this.request('GET', `/api/merchant/me/support-tickets/${positiveId(ticketId, 'ticketId')}`, parseMerchantSupportTicket);
  }

  listMerchantSupportTicketMessages(ticketId: number, options: { limit?: number } = {}): Promise<MerchantSupportMessageDto[]> {
    return this.request('GET', `/api/merchant/me/support-tickets/${positiveId(ticketId, 'ticketId')}/messages${queryString({ limit: withLimit(options.limit) })}`, parseMerchantSupportMessageList);
  }

  sendMerchantSupportTicketMessage(ticketId: number, body: string, key?: string): Promise<MerchantSupportMessageDto> {
    return this.request('POST', `/api/merchant/me/support-tickets/${positiveId(ticketId, 'ticketId')}/messages`, parseMerchantSupportMessage, { body: { body }, key, keyRequired: true });
  }

  updateMerchantSupportTicket(ticketId: number, status: Extract<MerchantSupportTicketStatus, 'waiting_consumer' | 'closed'>, key?: string): Promise<MerchantSupportTicketDto> {
    return this.request('PATCH', `/api/merchant/me/support-tickets/${positiveId(ticketId, 'ticketId')}`, parseMerchantSupportTicket, { body: { status }, key });
  }
}
