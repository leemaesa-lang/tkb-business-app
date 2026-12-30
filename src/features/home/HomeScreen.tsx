import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { ApiError } from '../../api';
import { API_MODE } from '../../config';
import type { MerchantExtensionsApi } from '../../api/merchantExtensionsApi';
import { useSession } from '../../store/sessionStore';
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingView,
  NoticeDialog,
  PrimaryButton,
  ScreenTitle,
  SecondaryButton,
  StatusBadge,
  elapsedLabel,
} from '../../ui/components';
import { COLORS } from '../../ui/theme';
import { LineIcon } from '../../ui/icons';
import {
  RESERVATION_ACTIONS,
  RESERVATION_STATUS_LABEL,
  isFinalStatus,
  visiblePhone,
} from '../../domain/reservations';
import type { MerchantConversationDto, MerchantReservationDto, MerchantReservationStatus, Reservation } from '../../types';

const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];

function dateKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function timeText(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
}

function dayLabel(d: Date, index: number): string {
  if (index === 0) return '오늘';
  if (index === 1) return '내일';
  if (index === 2) return '모레';
  return `${WEEKDAY[d.getDay()]}요일`;
}

function fullDateLabel(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEKDAY[d.getDay()]}요일`;
}

function toneOf(s: Reservation['status']): 'warning' | 'success' | 'danger' | 'neutral' {
  if (s === 'PENDING') return 'warning';
  if (s === 'CONFIRMED') return 'success';
  if (s === 'NO_SHOW' || s === 'REJECTED') return 'danger';
  return 'neutral';
}

interface HomeScreenProps {
  onOpenChat: (reservation: Reservation) => void;
  onOpenConversation?: (conversationId: number) => void;
}

export function HomeScreen({ onOpenChat, onOpenConversation }: HomeScreenProps) {
  if (API_MODE === 'http') return <HttpHomeScreen onOpenConversation={onOpenConversation} />;
  return <LegacyHomeScreen onOpenChat={onOpenChat} />;
}

function LegacyHomeScreen({ onOpenChat }: { onOpenChat: (reservation: Reservation) => void }) {
  const { extApi, selectedStore, storeEpoch } = useSession();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [selectedDay, setSelectedDay] = useState<string>('ALL');
  const [expanded, setExpanded] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ title: string; message: string } | null>(null);

  const load = useCallback(async () => {
    if (!selectedStore) return;
    setLoading(true);
    setError(null);
    try {
      const list = await extApi.listReservations(selectedStore.storePublicId);
      setReservations(list);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '예약 목록을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [extApi, selectedStore]);

  useEffect(() => {
    load();
  }, [load, storeEpoch]);

  async function act(r: Reservation, to: Reservation['status'], label: string) {
    if (busyId) return;
    setBusyId(r.id);
    try {
      const updated = await extApi.updateReservationStatus(r.id, to, r.storePublicId ?? selectedStore?.storePublicId);
      setReservations((prev) => prev.map((x) => (x.id === r.id ? updated : x)));
    } catch (e) {
      setNotice({ title: '처리 실패', message: e instanceof ApiError ? e.message : `${label} 처리에 실패했습니다.` });
    } finally {
      setBusyId(null);
    }
  }

  function callPhone(r: Reservation) {
    const phone = visiblePhone(r);
    if (!phone) {
      setNotice({ title: '번호 비공개', message: '방문자가 전화 연결에 동의하지 않아 번호가 비공개입니다.' });
      return;
    }
    Linking.openURL(`tel:${phone.replace(/[^0-9+]/g, '')}`).catch(() => undefined);
  }

  const pendingCount = reservations.filter((r) => r.status === 'PENDING').length;
  const sorted = [...reservations].sort((a, b) => new Date(a.visitAt).getTime() - new Date(b.visitAt).getTime());
  const filtered = selectedDay === 'ALL' ? sorted : sorted.filter((r) => dateKey(new Date(r.visitAt)) === selectedDay);
  const visible = expanded ? filtered : filtered.slice(0, 3);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return d;
  });
  const selectedLabel =
    selectedDay === 'ALL'
      ? '전체'
      : (() => {
          const idx = days.findIndex((d) => dateKey(d) === selectedDay);
          const d = idx >= 0 ? days[idx] : new Date(`${selectedDay}T00:00:00`);
          return `${dayLabel(d, idx >= 0 ? idx : 3)} · ${d.getMonth() + 1}월 ${d.getDate()}일`;
        })();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <ScreenTitle
        title="방문 예약"
        subtitle="선택한 매장의 방문 일정을 확인하고 응답하세요."
      />
      {!loading && pendingCount > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.warningBg, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, marginTop: 10 }}>
          <LineIcon name="clock" size={18} color={COLORS.warning} />
          <Text style={{ color: COLORS.text, fontSize: 14, flex: 1, lineHeight: 20 }}>
            확인 대기 <Text style={{ color: COLORS.warning, fontWeight: '800' as const, fontVariant: ['tabular-nums'] }}>{pendingCount}</Text>건이 있습니다. 먼저 처리해 주세요.
          </Text>
        </View>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14, marginBottom: 6 }} contentContainerStyle={{ gap: 8, paddingRight: 4 }}>
        <Pressable
          onPress={() => { setSelectedDay('ALL'); setExpanded(false); }}
          style={[styles.dayBtn, selectedDay === 'ALL' ? styles.dayBtnOn : styles.dayBtnOff]}
        >
          <Text style={[styles.dayTop, selectedDay === 'ALL' ? styles.dayTopOn : styles.dayTopOff]}>전체</Text>
          <Text style={[styles.dayBottom, selectedDay === 'ALL' ? styles.dayBottomOn : styles.dayBottomOff, { fontVariant: ['tabular-nums'] }]}>예약</Text>
        </Pressable>
        {days.map((d, i) => {
          const key = dateKey(d);
          const on = selectedDay === key;
          return (
            <Pressable
              key={key}
              onPress={() => { setSelectedDay(key); setExpanded(false); }}
              style={[styles.dayBtn, on ? styles.dayBtnOn : styles.dayBtnOff]}
            >
              <Text style={[styles.dayTop, on ? styles.dayTopOn : styles.dayTopOff]}>{dayLabel(d, i)}</Text>
              <Text style={[styles.dayBottom, on ? styles.dayBottomOn : styles.dayBottomOff, { fontVariant: ['tabular-nums'] }]}>{d.getDate()}일</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {loading ? (
        <LoadingView />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState icon="calendar" title={selectedDay === 'ALL' ? '예약이 없습니다' : '선택한 날짜에 예약이 없어요'} message="다른 날짜를 눌러 보세요." actionLabel="새로고침" onAction={load} />
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, marginBottom: 4 }}>
            <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '800' as const }}>{selectedLabel} 예약 타임라인</Text>
            <Text style={{ color: COLORS.sub, fontSize: 13, fontVariant: ['tabular-nums'] }}>{filtered.length}건</Text>
          </View>
          {visible.map((r) => (
            <Card key={r.id}>
              <ReservationCard
                r={r}
                showDate={selectedDay === 'ALL'}
                busy={busyId === r.id}
                onAct={(to, label) => act(r, to, label)}
                onCall={() => callPhone(r)}
                onChat={() => onOpenChat(r)}
              />
            </Card>
          ))}

          {filtered.length > 3 ? (
            <Pressable
              onPress={() => setExpanded((v) => !v)}
              style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ color: COLORS.accent, fontSize: 14, fontWeight: '700' as const }}>
                {expanded ? '예약 내역 접기' : `예약 내역 더보기 (총 ${filtered.length}건)`}
              </Text>
            </Pressable>
          ) : null}
        </>
      )}

      <NoticeDialog
        visible={!!notice}
        title={notice?.title ?? ''}
        message={notice?.message ?? ''}
        onClose={() => setNotice(null)}
      />
    </ScrollView>
  );
}

const MERCHANT_RESERVATION_ACTIONS: Record<MerchantReservationStatus, { status: MerchantReservationStatus; label: string }[]> = {
  pending: [
    { status: 'approved', label: '승인' },
    { status: 'rejected', label: '거절' },
    { status: 'cancelled', label: '취소' },
  ],
  approved: [
    { status: 'visited', label: '방문 완료' },
    { status: 'no_show', label: '노쇼' },
    { status: 'cancelled', label: '취소' },
  ],
  rejected: [],
  visited: [],
  no_show: [],
  cancelled: [],
};

const MERCHANT_RESERVATION_LABELS: Record<MerchantReservationStatus, string> = {
  pending: '승인 대기',
  approved: '예약 승인',
  rejected: '거절됨',
  visited: '방문 완료',
  no_show: '노쇼',
  cancelled: '취소됨',
};

function merchantReservationTone(status: MerchantReservationStatus): 'warning' | 'success' | 'danger' | 'neutral' {
  if (status === 'pending') return 'warning';
  if (status === 'approved' || status === 'visited') return 'success';
  if (status === 'rejected' || status === 'no_show') return 'danger';
  return 'neutral';
}

function merchantDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEKDAY[d.getDay()]}요일 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function merchantApiError(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

function HttpHomeScreen({ onOpenConversation }: { onOpenConversation?: (conversationId: number) => void }) {
  const { merchantApi } = useSession() as ReturnType<typeof useSession> & { merchantApi: MerchantExtensionsApi | null };
  const [reservations, setReservations] = useState<MerchantReservationDto[]>([]);
  const [conversations, setConversations] = useState<MerchantConversationDto[]>([]);
  const [reservationLoading, setReservationLoading] = useState(true);
  const [conversationLoading, setConversationLoading] = useState(true);
  const [reservationError, setReservationError] = useState<string | null>(null);
  const [conversationError, setConversationError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ title: string; message: string } | null>(null);

  const loadReservations = useCallback(async () => {
    if (!merchantApi) {
      setReservationLoading(false);
      setReservationError('QA 예약 API를 사용할 수 없습니다. 세션을 확인해 주세요.');
      return;
    }
    setReservationLoading(true);
    setReservationError(null);
    try {
      setReservations(await merchantApi.listMerchantReservations({ limit: 100 }));
    } catch (error) {
      setReservationError(merchantApiError(error, '예약 목록을 불러오지 못했습니다.'));
    } finally {
      setReservationLoading(false);
    }
  }, [merchantApi]);

  const loadConversations = useCallback(async () => {
    if (!merchantApi) {
      setConversationLoading(false);
      setConversationError('QA 대화 API를 사용할 수 없습니다. 세션을 확인해 주세요.');
      return;
    }
    setConversationLoading(true);
    setConversationError(null);
    try {
      setConversations(await merchantApi.listMerchantConversations({ limit: 100 }));
    } catch (error) {
      setConversationError(merchantApiError(error, '대화 목록을 불러오지 못했습니다.'));
    } finally {
      setConversationLoading(false);
    }
  }, [merchantApi]);

  useEffect(() => {
    void loadReservations();
  }, [loadReservations]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  async function changeStatus(reservation: MerchantReservationDto, status: MerchantReservationStatus, label: string) {
    if (!merchantApi || busyId !== null) return;
    setBusyId(reservation.id);
    try {
      const updated = await merchantApi.changeMerchantReservationStatus(reservation.id, status, reservation.version);
      setReservations((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (error) {
      setNotice({ title: '처리 실패', message: merchantApiError(error, `${label} 처리에 실패했습니다.`) });
      if (error instanceof ApiError && error.code === 'CONFLICT') void loadReservations();
    } finally {
      setBusyId(null);
    }
  }

  const orderedReservations = [...reservations].sort(
    (a, b) => new Date(a.appointment_at).getTime() - new Date(b.appointment_at).getTime(),
  );
  const orderedConversations = [...conversations].sort(
    (a, b) => (b.last_message_at ?? '').localeCompare(a.last_message_at ?? ''),
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <ScreenTitle title="방문 예약" subtitle="예약 정보를 확인하고 허용된 상태 변경을 처리하세요." />
      {reservationLoading ? <LoadingView label="예약 목록을 불러오는 중…" /> : reservationError ? (
        <ErrorState message={reservationError} onRetry={() => void loadReservations()} />
      ) : orderedReservations.length === 0 ? (
        <EmptyState icon="calendar" title="예약이 없습니다" message="현재 확인할 예약이 없습니다." actionLabel="새로고침" onAction={() => void loadReservations()} />
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, marginBottom: 4 }}>
            <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '800' as const }}>예약 일정</Text>
            <Text style={{ color: COLORS.sub, fontSize: 13 }}>{orderedReservations.length}건</Text>
          </View>
          {orderedReservations.map((reservation) => (
            <Card key={reservation.id}>
              <View style={{ gap: 6 }}>
                <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700' as const }}>{merchantDateTime(reservation.appointment_at)}</Text>
                <Text style={{ color: COLORS.sub, fontSize: 13 }}>소비자 참조: {reservation.consumer_ref}</Text>
                <Text style={{ color: COLORS.sub, fontSize: 13 }}>인원: {reservation.party_size}명</Text>
                <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 19 }}>요청사항: {reservation.note ?? '없음'}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}>
                  <StatusBadge label={MERCHANT_RESERVATION_LABELS[reservation.status]} tone={merchantReservationTone(reservation.status)} />
                  <Text style={{ color: COLORS.faint, fontSize: 12 }}>버전 {reservation.version}</Text>
                </View>
              </View>
              {MERCHANT_RESERVATION_ACTIONS[reservation.status].length > 0 ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                  {MERCHANT_RESERVATION_ACTIONS[reservation.status].map((action) => (
                    <View key={action.status} style={{ flex: 1, minWidth: 90 }}>
                      {action.status === 'approved' ? (
                        <PrimaryButton title={busyId === reservation.id ? '처리 중…' : action.label} onPress={() => void changeStatus(reservation, action.status, action.label)} loading={busyId === reservation.id} disabled={busyId !== null && busyId !== reservation.id} busyLabel="처리 중…" />
                      ) : (
                        <SecondaryButton title={busyId === reservation.id ? '처리 중…' : action.label} onPress={() => void changeStatus(reservation, action.status, action.label)} disabled={busyId !== null} />
                      )}
                    </View>
                  ))}
                </View>
              ) : null}
            </Card>
          ))}
        </>
      )}

      <View style={{ marginTop: 14, marginBottom: 4 }}>
        <ScreenTitle title="1:1 대화" subtitle="예약·지원자와 연결을 추정하지 않고 서버 대화를 표시합니다." />
      </View>
      {conversationLoading ? <LoadingView label="대화 목록을 불러오는 중…" /> : conversationError ? (
        <ErrorState message={conversationError} onRetry={() => void loadConversations()} />
      ) : orderedConversations.length === 0 ? (
        <EmptyState icon="folder" title="대화가 없습니다" message="현재 표시할 대화가 없습니다." actionLabel="새로고침" onAction={() => void loadConversations()} />
      ) : orderedConversations.map((conversation) => (
        <Card key={conversation.id}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' as const, flex: 1 }} numberOfLines={1}>
              소비자 참조: {conversation.consumer_ref}
            </Text>
            <StatusBadge label={conversation.status === 'open' ? '열림' : '닫힘'} tone={conversation.status === 'open' ? 'success' : 'neutral'} />
          </View>
          <Text style={{ color: COLORS.faint, fontSize: 12, marginTop: 6 }}>
            마지막 메시지: {conversation.last_message_at ? merchantDateTime(conversation.last_message_at) : '없음'}
          </Text>
          {onOpenConversation ? (
            <View style={{ marginTop: 10 }}>
              <SecondaryButton title="대화 열기" onPress={() => onOpenConversation(conversation.id)} />
            </View>
          ) : null}
        </Card>
      ))}
      <NoticeDialog visible={!!notice} title={notice?.title ?? ''} message={notice?.message ?? ''} onClose={() => setNotice(null)} />
    </ScrollView>
  );
}

function ReservationCard({
  r,
  showDate,
  busy,
  onAct,
  onCall,
  onChat,
}: {
  r: Reservation;
  showDate: boolean;
  busy: boolean;
  onAct: (to: Reservation['status'], label: string) => void;
  onCall: () => void;
  onChat: () => void;
}) {
  const phone = visiblePhone(r);
  const closedChat = r.status === 'CANCELLED' || r.status === 'REJECTED';
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
        <View style={styles.timeBox}>
          <Text style={styles.timeText}>{timeText(r.visitAt)}</Text>
          <Text style={styles.timeSub}>{showDate ? `${new Date(r.visitAt).getMonth() + 1}월\n${new Date(r.visitAt).getDate()}일` : '방문'}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '700' as const, flexShrink: 1 }}>
              {r.visitorName} · {r.partySize}명
            </Text>
            <StatusBadge label={RESERVATION_STATUS_LABEL[r.status]} tone={toneOf(r.status)} />
          </View>
          <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 4, lineHeight: 19 }}>
            {showDate ? `${fullDateLabel(r.visitAt)} · ` : ''}{r.purpose}
          </Text>
          <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 2, lineHeight: 19 }}>
            요청사항: {r.requestNote ? r.requestNote : '요청사항 없음'}
          </Text>
          <Text style={{ color: COLORS.faint, fontSize: 12, marginTop: 2 }}>{elapsedLabel(r.createdAt)} 접수</Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <Pressable onPress={onCall} disabled={!phone} style={[styles.contactBtn, !phone ? styles.contactBtnOff : null]}>
          <Text style={[styles.contactText, !phone ? styles.contactTextOff : null]}>{phone ? '전화하기' : '번호 비공개'}</Text>
        </Pressable>
        <Pressable onPress={onChat} disabled={closedChat} style={[styles.contactBtn, closedChat ? styles.contactBtnOff : null]}>
          <Text style={[styles.contactText, closedChat ? styles.contactTextOff : null]}>1:1 채팅</Text>
        </Pressable>
      </View>
      {phone ? (
        <Text style={{ color: COLORS.faint, fontSize: 12, marginTop: 8, lineHeight: 17 }}>
          예약 방문과 일정 조율 목적으로만 사용해 주세요.
        </Text>
      ) : null}

      {!isFinalStatus(r.status) ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          {RESERVATION_ACTIONS[r.status].map((a) =>
            a.label === '승인' ? (
              <View key={a.label} style={{ flex: 1.4, minWidth: 120 }}>
                <PrimaryButton
                  title={busy ? '처리 중…' : '예약 승인'}
                  onPress={() => onAct(a.to, a.label)}
                  loading={busy}
                  busyLabel="처리 중…"
                />
              </View>
            ) : (
              <View key={a.label} style={{ flex: 1, minWidth: 90 }}>
                <SecondaryButton
                  title={busy ? '처리 중…' : a.label}
                  onPress={() => onAct(a.to, a.label)}
                  disabled={busy}
                />
              </View>
            ),
          )}
        </View>
      ) : (
        <Text style={{ color: COLORS.faint, fontSize: 12, marginTop: 10, lineHeight: 18 }}>최종 상태 — 이력만 표시됩니다.</Text>
      )}
    </View>
  );
}

const styles = {
  dayBtn: {
    minWidth: 62,
    height: 52,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  dayBtnOn: { backgroundColor: COLORS.accentSoft, borderColor: COLORS.accent },
  dayBtnOff: { backgroundColor: COLORS.card, borderColor: COLORS.cardBorder },
  dayTop: { fontSize: 13, fontWeight: '700' as const, lineHeight: 17 },
  dayTopOn: { color: COLORS.accent },
  dayTopOff: { color: COLORS.text },
  dayBottom: { fontSize: 13, fontWeight: '600' as const, lineHeight: 17, marginTop: 1 },
  dayBottomOn: { color: COLORS.accent },
  dayBottomOff: { color: COLORS.sub },
  timeBox: {
    width: 62,
    minHeight: 58,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: COLORS.bgElevated,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  timeText: { color: COLORS.text, fontSize: 16, fontWeight: '800' as const, fontVariant: ['tabular-nums'] as const },
  timeSub: { color: COLORS.faint, fontSize: 12, marginTop: 2, textAlign: 'center' as const },
  contactBtn: {
    flex: 1,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: COLORS.bgElevated,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  contactBtnOff: { opacity: 0.45 },
  contactText: { color: COLORS.text, fontSize: 14, fontWeight: '600' as const },
  contactTextOff: { color: COLORS.faint },
};
