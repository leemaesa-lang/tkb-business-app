import type { Applicant, ApplicantStatus } from '../types';

/**
 * 알바&체험단 지원자 화면 규칙 (미리보기형 목업 기준).
 * - 심사 대기 목록과 처리 완료 내역을 나눠 보여 줍니다.
 * - 대기자 더보기: 첫 카드만 먼저 보여 주고 나머지는 펼침/접기로 전환합니다.
 * - 전화: 동의가 있고 번호 형식이 맞을 때만 연결합니다. 알바는 번호 비공개입니다.
 * - 채팅: 선정·방문 완료 상태에서만 열 수 있고, 입력은 500자까지입니다.
 */

export const APPLICANT_STATUS_LABEL: Record<ApplicantStatus, string> = {
  PENDING: '심사 대기',
  SELECTED: '선정 완료',
  REJECTED: '반려 완료',
  VISITED: '방문 완료',
  CANCELLED: '선정 취소',
};

export const PROCESSING_STATUSES: ApplicantStatus[] = ['SELECTED', 'REJECTED', 'VISITED', 'CANCELLED'];

export function isProcessingDone(status: ApplicantStatus): boolean {
  return PROCESSING_STATUSES.includes(status);
}

export function splitApplicants(list: Applicant[]): { pending: Applicant[]; done: Applicant[] } {
  return {
    pending: list.filter((a) => a.status === 'PENDING'),
    done: list.filter((a) => isProcessingDone(a.status)),
  };
}

export function pendingSummaryText(list: Applicant[], goal: number): string {
  const pending = list.filter((a) => a.status === 'PENDING').length;
  return `심사 대기 ${pending}명 · 전체 ${list.length}명 지원 / ${goal}명 모집`;
}

export function doneSummary(list: Applicant[]): { total: number; selected: number; rejected: number } {
  const done = list.filter((a) => isProcessingDone(a.status));
  return {
    total: done.length,
    selected: done.filter((a) => a.status === 'SELECTED' || a.status === 'VISITED').length,
    rejected: done.filter((a) => a.status === 'REJECTED').length,
  };
}

/** 대기자 더보기: 접힘=첫 카드만, 펼침=전체. 대기자 1명이면 접힘 상태에서도 그 카드만 보입니다. */
export function visiblePending(pending: Applicant[], expanded: boolean): Applicant[] {
  if (expanded) return pending;
  return pending.slice(0, 1);
}

export function moreButtonLabel(totalPending: number, expanded: boolean): string | null {
  if (totalPending <= 1) return null;
  return expanded ? '지원자 접기' : `지원자 더보기 (총 ${totalPending}명)`;
}

/** 전화 연결 가능 여부: 체험단만, 동의·형식 확인. 알바는 항상 비공개. */
export function callablePhone(a: Applicant): string | null {
  if (a.kind === 'JOB') return null;
  if (!a.phoneConsent || !a.phone) return null;
  const digits = a.phone.replace(/[^0-9]/g, '');
  if (digits.length < 10) return null;
  if (a.phone.includes('*')) return null;
  return a.phone;
}

export function canOpenChat(a: Applicant): boolean {
  return a.status === 'SELECTED' || a.status === 'VISITED';
}

export const CHAT_MAX_LENGTH = 500;

export function validateChatDraft(text: string): { ok: boolean; text: string; reason?: string } {
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, text: trimmed, reason: '메시지를 입력해 주세요.' };
  if (trimmed.length > CHAT_MAX_LENGTH) {
    return { ok: false, text: trimmed.slice(0, CHAT_MAX_LENGTH), reason: '메시지는 500자까지 입력할 수 있습니다.' };
  }
  return { ok: true, text: trimmed };
}

/** 선정 취소 버튼 노출: 방문 완료는 숨깁니다. */
export function showCancelSelection(a: Applicant): boolean {
  return a.status === 'SELECTED';
}
