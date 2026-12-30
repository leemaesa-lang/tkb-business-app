import type { Reservation, ReservationStatus } from '../types';

/**
 * 예약 상태 전이 (명세)
 * - 승인 대기(PENDING): 승인 / 거절
 * - 예약 확정(CONFIRMED): 방문 완료 / 노쇼 / 취소
 * - 최종 상태(COMPLETED·NO_SHOW·CANCELLED·REJECTED): 이력만 (버튼 없음)
 */
export const RESERVATION_ACTIONS: Record<ReservationStatus, { label: string; to: ReservationStatus }[]> = {
  PENDING: [
    { label: '승인', to: 'CONFIRMED' },
    { label: '거절', to: 'REJECTED' },
  ],
  CONFIRMED: [
    { label: '방문 완료', to: 'COMPLETED' },
    { label: '노쇼', to: 'NO_SHOW' },
    { label: '취소', to: 'CANCELLED' },
  ],
  COMPLETED: [],
  NO_SHOW: [],
  CANCELLED: [],
  REJECTED: [],
};

export const RESERVATION_STATUS_LABEL: Record<ReservationStatus, string> = {
  PENDING: '승인 대기',
  CONFIRMED: '예약 확정',
  COMPLETED: '방문 완료',
  NO_SHOW: '노쇼',
  CANCELLED: '취소됨',
  REJECTED: '거절됨',
};

export function isFinalStatus(s: ReservationStatus): boolean {
  return RESERVATION_ACTIONS[s].length === 0;
}

export type ReservationFilter = 'ALL' | 'TODAY' | 'TOMORROW' | 'DATE';

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function filterReservations(
  list: Reservation[],
  filter: ReservationFilter,
  dateIso?: string,
  now: Date = new Date(),
): Reservation[] {
  if (filter === 'ALL') return list;
  if (filter === 'TODAY') return list.filter((r) => sameDay(new Date(r.visitAt), now));
  if (filter === 'TOMORROW') {
    const t = new Date(now);
    t.setDate(t.getDate() + 1);
    return list.filter((r) => sameDay(new Date(r.visitAt), t));
  }
  if (!dateIso) return list;
  // 'YYYY-MM-DD' 문자열은 로컬 날짜로 해석 (타임존 경계로 인한 하루 밀림 방지)
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateIso);
  const target = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(dateIso);
  return list.filter((r) => sameDay(new Date(r.visitAt), target));
}

/** 24시간제 30분 단위 시간 옵션 */
export function timeOptions(): string[] {
  const out: string[] = [];
  for (let h = 0; h < 24; h++) {
    for (const m of [0, 30]) {
      out.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
    }
  }
  return out;
}

/** 연락처 표시 정책: 동의 시만 연결, 미동의 시 번호 비공개 */
export function visiblePhone(r: Reservation): string | null {
  return r.phoneConsent ? (r.phone ?? null) : null;
}
