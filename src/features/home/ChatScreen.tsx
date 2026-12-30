import React, { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View, type ScrollViewInstance } from 'react-native';
import { AppTextInput, PrimaryButton } from '../../ui/components';
import { COLORS } from '../../ui/theme';
import { LineIcon } from '../../ui/icons';
import { appendChatMessage, getChatMessages } from '../../api/chatStore';
import { CHAT_MAX_LENGTH, validateChatDraft } from '../../domain/applicants';
import { callablePhone } from '../../domain/applicants';
import type { Applicant, Reservation } from '../../types';

interface ChatMsg {
  id: string;
  from: 'me' | 'visitor';
  text: string;
}

interface ApplicantChatContext {
  applicant: Applicant;
  scheduleLabel: string;
  statusLabel: string;
  guideText: string;
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatVisit(iso?: string): string {
  if (!iso) return '방문 일정 미정';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${days[d.getDay()]}) ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * 예약·지원자 1:1 채팅 (목업: 로컬 저장소에만 유지).
 * 지원자 채팅은 선정·방문 완료 지원자만 열 수 있으며, 전송한 문장은 이 미리보기 안에만 저장됩니다.
 */
export function ChatScreen({
  reservation,
  applicant,
  onBack,
}: {
  reservation: Reservation;
  applicant?: Applicant;
  onBack: () => void;
}) {
  const chatKey = applicant ? `applicant:${applicant.id}` : `reservation:${reservation.id}`;
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const scrollRef = useRef<ScrollViewInstance | null>(null);

  useEffect(() => {
    const stored = getChatMessages(chatKey).map((m) => ({ id: m.id, from: m.from, text: m.text }));
    if (stored.length > 0) {
      setMessages(stored);
      return;
    }
    if (applicant) {
      const seed: ChatMsg[] = applicant.kind === 'EXPERIENCE'
        ? [
            { id: 'seed-1', from: 'visitor', text: `안녕하세요, ${applicant.campaignTitle}에 지원한 ${applicant.applicantName}입니다. 희망 방문 일정은 ${formatVisit(applicant.desiredVisitAt)}입니다.` },
            { id: 'seed-2', from: 'me', text: '안녕하세요. 지원해 주셔서 감사합니다. 방문 일정과 제공 혜택을 안내드릴게요.' },
          ]
        : [
            { id: 'seed-1', from: 'visitor', text: `안녕하세요, ${applicant.campaignTitle}에 지원한 ${applicant.applicantName}입니다. 근무 일정 조율이 가능할지 확인 부탁드립니다.` },
            { id: 'seed-2', from: 'me', text: '안녕하세요. 지원해 주셔서 감사합니다. 근무 시간과 시작 일정을 안내드릴게요.' },
          ];
      seed.forEach((m) => appendChatMessage(chatKey, m.from, m.text));
      setMessages(seed);
      return;
    }
    setMessages([
      { id: 'm1', from: 'visitor', text: `안녕하세요, ${formatTime(reservation.visitAt)} ${reservation.partySize}명 예약 문의드립니다.` },
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatKey]);

  const ctx: ApplicantChatContext | null = applicant
    ? {
        applicant,
        scheduleLabel: applicant.kind === 'EXPERIENCE' ? `희망 방문 일시 · ${formatVisit(applicant.desiredVisitAt)}` : `근무 일정 · ${applicant.workTime ?? '일정 조율 중'}${applicant.workPeriod ? ` · ${applicant.workPeriod}` : ''}`,
        statusLabel: applicant.kind === 'EXPERIENCE' ? '체험단 선정 완료' : '알바 선정 완료',
        guideText: '이 대화는 미리보기 목업에만 저장됩니다. 실제 지원자에게 전달되는 메시지가 아닙니다.',
      }
    : null;

  const phone = applicant ? callablePhone(applicant) : reservation.phoneConsent ? reservation.phone : undefined;

  function send() {
    const check = validateChatDraft(draft);
    if (!check.ok) {
      setDraftError(check.reason ?? '메시지를 확인해 주세요.');
      return;
    }
    if (sending) return;
    setDraftError(null);
    setSending(true);
    const saved = appendChatMessage(chatKey, 'me', check.text);
    setMessages((prev) => [...prev, { id: saved.id, from: 'me', text: saved.text }]);
    setDraft('');
    setTimeout(() => {
      setSending(false);
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 200);
  }

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: COLORS.cardBorder }}>
        <Pressable onPress={onBack} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }} accessibilityLabel="지원자 목록으로 돌아가기">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
            <LineIcon name="chevronLeft" size={16} color={COLORS.accent} />
            <Text style={{ color: COLORS.accent, fontSize: 16, fontWeight: '700' }}>뒤로</Text>
          </View>
        </Pressable>
        {applicant ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, minWidth: 0, marginLeft: 6 }}>
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.accentSoft, borderWidth: 1, borderColor: COLORS.cardBorder, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: COLORS.accent, fontSize: 14, fontWeight: '800' }}>{applicant.applicantName.slice(0, 1)}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0, marginLeft: 8 }}>
              <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700' }} numberOfLines={1}>{applicant.applicantName} 님과의 채팅</Text>
              <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 1 }} numberOfLines={1}>{applicant.campaignTitle} · {ctx?.statusLabel}</Text>
            </View>
          </View>
        ) : (
          <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '700', marginLeft: 8, flex: 1 }} numberOfLines={1}>
            {reservation.visitorName} 님과의 채팅
          </Text>
        )}
        <Pressable onPress={onBack} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="채팅 닫기">
          <LineIcon name="close" size={20} color={COLORS.sub} />
        </Pressable>
      </View>

      {ctx ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.cardBorder, backgroundColor: COLORS.bgElevated }}>
          <LineIcon name="calendar" size={18} color={COLORS.accent} />
          <Text style={{ color: COLORS.text, fontSize: 13, fontWeight: '600', flex: 1 }}>{ctx.scheduleLabel}</Text>
          {phone ? (
            <Pressable onPress={() => Linking.openURL(`tel:${phone.replace(/[^0-9+]/g, '')}`).catch(() => undefined)} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}>
              <Text style={{ color: COLORS.accent, fontSize: 13, fontWeight: '700' }}>전화하기</Text>
            </Pressable>
          ) : (
            <Text style={{ color: COLORS.faint, fontSize: 12 }}>전화번호 비공개</Text>
          )}
        </View>
      ) : null}

      <ScrollView ref={scrollRef} contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 24 }} onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}>
        {messages.length === 0 ? (
          <Text style={{ color: COLORS.sub, fontSize: 14, textAlign: 'center', paddingVertical: 24 }}>아직 주고받은 메시지가 없습니다.</Text>
        ) : (
          messages.map((m) => (
            <View key={m.id} style={{ alignSelf: m.from === 'me' ? 'flex-end' : 'flex-start', maxWidth: '82%' }}>
              <View
                style={{
                  backgroundColor: m.from === 'me' ? COLORS.accent : COLORS.card,
                  borderRadius: 14,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                }}
              >
                <Text style={{ color: m.from === 'me' ? '#fff' : COLORS.text, fontSize: 14, lineHeight: 20 }}>{m.text}</Text>
              </View>
            </View>
          ))
        )}
        {ctx ? <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 6 }}>{ctx.guideText}</Text> : null}
      </ScrollView>

      <View style={{ paddingHorizontal: 12, paddingTop: 8, paddingBottom: 12, borderTopWidth: 1, borderTopColor: COLORS.cardBorder }}>
        {draftError ? <Text style={{ color: COLORS.danger, fontSize: 12, marginBottom: 6 }}>{draftError}</Text> : null}
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <AppTextInput
              value={draft}
              onChangeText={(t) => { setDraft(t.slice(0, CHAT_MAX_LENGTH)); if (draftError) setDraftError(null); }}
              placeholder="메시지를 입력하세요"
              maxLength={CHAT_MAX_LENGTH}
              multiline
            />
            <Text style={{ color: COLORS.faint, fontSize: 12, marginTop: -8, marginBottom: 2 }}>{draft.length}/{CHAT_MAX_LENGTH}자</Text>
          </View>
          <View style={{ width: 96 }}>
            <PrimaryButton title="전송" onPress={send} loading={sending} busyLabel="전송 중…" disabled={!draft.trim()} />
          </View>
        </View>
      </View>
    </View>
  );
}
