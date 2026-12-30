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

export interface ListOptions {
  limit?: number;
}

export interface MerchantExtensionsApi {
  getMerchantStore(): Promise<MerchantStoreDto | null>;
  updateMerchantStore(input: MerchantStoreUpdateInput, idempotencyKey?: string): Promise<MerchantStoreDto>;

  listMerchantCampaigns(options?: ListOptions & { status?: MerchantCampaignStatus }): Promise<MerchantCampaignDto[]>;
  getMerchantCampaign(campaignId: number): Promise<MerchantCampaignDto>;
  createMerchantCampaign(input: MerchantCampaignCreateInput, idempotencyKey?: string): Promise<MerchantCampaignDto>;
  patchMerchantCampaign(campaignId: number, input: MerchantCampaignPatchInput, idempotencyKey?: string): Promise<MerchantCampaignDto>;
  deleteMerchantCampaign(campaignId: number, idempotencyKey?: string): Promise<MerchantCampaignDeleteResult>;
  publishMerchantCampaign(campaignId: number, idempotencyKey?: string): Promise<MerchantCampaignDto>;
  endMerchantCampaign(campaignId: number, idempotencyKey?: string): Promise<MerchantCampaignDto>;
  copyMerchantCampaign(
    campaignId: number,
    overrides?: { title?: string; body?: string },
    idempotencyKey?: string,
  ): Promise<MerchantCampaignDto>;
  recordCampaignAdSpend(campaignId: number, amount: number, idempotencyKey?: string): Promise<MerchantCampaignAdSpendResult>;

  listMerchantConversations(options?: ListOptions): Promise<MerchantConversationDto[]>;
  getMerchantConversation(conversationId: number): Promise<MerchantConversationDto>;
  listMerchantConversationMessages(conversationId: number, options?: ListOptions): Promise<MerchantChatMessageDto[]>;
  sendMerchantConversationMessage(
    conversationId: number,
    body: string,
    idempotencyKey?: string,
  ): Promise<MerchantChatMessageDto>;
  markMerchantConversationRead(
    conversationId: number,
    throughMessageId: number,
    idempotencyKey?: string,
  ): Promise<MerchantConversationReadStateResult>;

  listMerchantReservations(options?: ListOptions & { status?: MerchantReservationStatus }): Promise<MerchantReservationDto[]>;
  changeMerchantReservationStatus(
    reservationId: number,
    status: MerchantReservationStatus,
    expectedVersion: number,
    idempotencyKey?: string,
  ): Promise<MerchantReservationDto>;

  listMerchantOpportunities(options?: ListOptions & { kind?: 'trial' | 'job' }): Promise<MerchantOpportunityDto[]>;
  createMerchantOpportunity(input: MerchantOpportunityCreateInput, idempotencyKey?: string): Promise<MerchantOpportunityDto>;
  listMerchantOpportunityApplications(
    opportunityId: number,
    options?: ListOptions & { status?: MerchantApplicationStatus },
  ): Promise<MerchantApplicationDto[]>;
  getMerchantApplication(applicationId: number): Promise<MerchantApplicationDto>;
  updateMerchantApplication(
    applicationId: number,
    status: 'selected' | 'rejected',
    idempotencyKey?: string,
  ): Promise<MerchantApplicationDto>;
  archiveMerchantApplication(applicationId: number, idempotencyKey?: string): Promise<MerchantApplicationDto>;

  listMerchantNotifications(options?: ListOptions & { unread_only?: boolean }): Promise<MerchantNotificationDto[]>;
  getMerchantUnreadNotificationCount(): Promise<MerchantNotificationUnreadCountDto>;
  markMerchantNotificationRead(notificationId: number, idempotencyKey?: string): Promise<MerchantNotificationReadResult>;
  markAllMerchantNotificationsRead(idempotencyKey?: string): Promise<MerchantNotificationReadAllResult>;

  getMerchantWallet(): Promise<MerchantWalletDto>;
  listMerchantWalletLedger(options?: ListOptions): Promise<MerchantWalletLedgerDto[]>;

  listMerchantMembers(options?: ListOptions): Promise<MerchantMemberDto[]>;
  changeMerchantStorePin(currentPin: string, newPin: string, idempotencyKey?: string): Promise<MerchantStorePinChangeResult>;

  listMerchantSupportTickets(options?: ListOptions): Promise<MerchantSupportTicketDto[]>;
  getMerchantSupportTicket(ticketId: number): Promise<MerchantSupportTicketDto>;
  listMerchantSupportTicketMessages(ticketId: number, options?: ListOptions): Promise<MerchantSupportMessageDto[]>;
  sendMerchantSupportTicketMessage(
    ticketId: number,
    body: string,
    idempotencyKey?: string,
  ): Promise<MerchantSupportMessageDto>;
  updateMerchantSupportTicket(
    ticketId: number,
    status: Extract<MerchantSupportTicketStatus, 'waiting_consumer' | 'closed'>,
    idempotencyKey?: string,
  ): Promise<MerchantSupportTicketDto>;
}
