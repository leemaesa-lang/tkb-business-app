import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { ApiError } from '../../api';
import { useSession } from '../../store/sessionStore';
import {
  Card,
  EmptyState,
  ErrorBanner,
  LoadingView,
  NoticeDialog,
  PrimaryButton,
  ScreenTitle,
  SecondaryButton,
  StatusBadge,
  formatDateTime,
} from '../../ui/components';
import { COLORS } from '../../ui/theme';
import { LineIcon } from '../../ui/icons';
import {
  APPLICANT_STATUS_LABEL,
  callablePhone,
  canOpenChat,
  doneSummary,
  moreButtonLabel,
  pendingSummaryText,
  showCancelSelection,
  splitApplicants,
  visiblePending,
} from '../../domain/applicants';
import type { Applicant, CouponCampaign } from '../../types';

type SubTab = 'experience' | 'job';

function formatVisit(iso?: string): string {
  if (!iso) return '희망 방문 일정 없음';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${days[d.getDay()]}) ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toneFor(a: Applicant) {
  if (a.status === 'PENDING') return 'warning' as const;
  if (a.status === 'SELECTED') return 'success' as const;
  if (a.status === 'VISITED') return 'info' as const;
  if (a.status === 'REJECTED') return 'danger' as const;
  return 'neutral' as const;
}

export function PeopleScreen({ onOpenChat }: { onOpenChat: (a: Applicant) => void }) {
  const { extApi, selectedStore, storeEpoch } = useSession();
  const [sub, setSub] = useState<SubTab>('experience');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [campaigns, setCampaigns] = useState<CouponCampaign[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [doneExpanded, setDoneExpanded] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ title: string; message: string } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!selectedStore) return;
    setLoading(true);
    setError(null);
    try {
      const kind = sub === 'job' ? 'JOB' : 'EXPERIENCE';
      const [apps, cmps] = await Promise.all([
        extApi.listApplicants(selectedStore.storePublicId, kind),
        extApi.listCampaigns(selectedStore.storePublicId),
      ]);
      setApplicants(apps);
      setCampaigns(cmps);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '지원자 목록을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [extApi, selectedStore, sub]);

  useEffect(() => {
    load();
  }, [load, storeEpoch]);

  const kindCampaigns = useMemo(
    () => campaigns.filter((c) => (sub === 'job' ? c.kind === 'JOB' : c.kind === 'EXPERIENCE')),
    [campaigns, sub],
  );
  const goal = kindCampaigns.reduce((s, c) => s + c.goal, 0);
  const { pending, done } = useMemo(() => splitApplicants(applicants), [applicants]);
  const visible = visiblePending(pending, expanded);
  const moreLabel = moreButtonLabel(pending.length, expanded);
  const summary = doneSummary(applicants);

  async function act(a: Applicant, status: Applicant['status']) {
    if (busyId || deletingId) return;
    setBusyId(a.id);
    try {
      const updated = await extApi.updateApplicantStatus(a.id, status, a.storePublicId ?? selectedStore?.storePublicId);
      setApplicants((prev) => prev.map((x) => (x.id === a.id ? updated : x)));
      if (status === 'SELECTED' && a.kind === 'EXPERIENCE') {
        setNotice({ title: '체험단 선정 완료', message: '지원자가 처리 완료 내역으로 이동했고, 홈 예약 목록에 선정 방문 예약이 추가되었습니다. 이 변화는 미리보기 목업 안에서만 확인됩니다.' });
      } else if (status === 'REJECTED') {
        setNotice({ title: '반려 완료', message: '지원자가 처리 완료 내역으로 이동했습니다. 소비자 표시 목업은 인원이 마감되었습니다로 바뀌었습니다.' });
      } else if (status === 'PENDING') {
        setNotice({ title: '선정 취소 완료', message: '지원자가 다시 심사 대기로 돌아왔고, 연결된 모의 예약이 제거되었습니다.' });
      }
    } catch (e) {
      setNotice({ title: '처리 실패', message: e instanceof ApiError ? e.message : '처리에 실패했습니다. 다시 시도해 주세요.' });
    } finally {
      setBusyId(null);
    }
  }

  async function doDelete(a: Applicant) {
    if (busyId || deletingId) return;
    setDeletingId(a.id);
    try {
      await extApi.deleteApplicant(a.id, a.storePublicId ?? selectedStore?.storePublicId);
      // 미리보기 삭제 연출: 알림을 먼저 보여 주고 카드가 축소된 뒤 목록에서 제거합니다.
      setNotice({ title: '삭제 완료', message: '지원 기록이 삭제되었습니다. 연결된 미리보기 예약도 함께 제거되었습니다.' });
      await new Promise<void>((r) => setTimeout(r, 180));
      setApplicants((prev) => prev.filter((x) => x.id !== a.id));
    } catch (e) {
      setNotice({ title: '삭제 실패', message: e instanceof ApiError ? e.message : '삭제에 실패했습니다.' });
    } finally {
      setDeletingId(null);
    }
  }

  function callPhone(a: Applicant) {
    const phone = callablePhone(a);
    if (!phone) {
      setNotice({ title: '전화번호 비공개', message: '전화번호가 없거나 공개 동의가 없어 전화 연결을 할 수 없습니다.' });
      return;
    }
    Linking.openURL(`tel:${phone.replace(/[^0-9+]/g, '')}`).catch(() => undefined);
  }

  function switchSub(next: SubTab) {
    setSub(next);
    setExpanded(false);
    setDoneExpanded(false);
  }

  function renderExperienceCard(a: Applicant) {
    const busy = busyId === a.id;
    const deleting = deletingId === a.id;
    const phone = callablePhone(a);
    const showContact = a.status === 'SELECTED' || a.status === 'VISITED';
    return (
      <Card key={a.id} style={deleting ? { opacity: 0.35, transform: [{ scale: 0.98 }] } : undefined}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.accentSoft, borderWidth: 1, borderColor: COLORS.cardBorder, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: COLORS.accent, fontSize: 15, fontWeight: '800' }}>{a.applicantName.slice(0, 1)}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '800' }}>{a.applicantName}</Text>
            <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 2, lineHeight: 18 }}>{a.campaignTitle} · {formatDateTime(a.appliedAt)}</Text>
          </View>
          <StatusBadge label={APPLICANT_STATUS_LABEL[a.status]} tone={toneFor(a)} />
          {a.status === 'PENDING' ? (
            <Pressable onPress={() => void doDelete(a)} disabled={busy || deleting} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="지원자 삭제">
              <Text style={{ color: COLORS.danger, fontSize: 13, fontWeight: '700' }}>{deleting ? '삭제 중…' : '삭제'}</Text>
            </Pressable>
          ) : null}
        </View>

        {a.reviewChannels && a.reviewChannels.length > 0 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
            {a.reviewChannels.map((ch) => (
              <View key={ch} style={{ backgroundColor: COLORS.bgElevated, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}>
                <Text style={{ color: COLORS.sub, fontSize: 12, fontWeight: '600' }}>{ch}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 10 }}>
          <LineIcon name="calendar" size={17} color={COLORS.accent} />
          <Text style={{ color: COLORS.text, fontSize: 13, fontWeight: '600', flex: 1 }}>희망 방문 {formatVisit(a.desiredVisitAt)}</Text>
        </View>

        {a.memo ? (
          <View style={{ flexDirection: 'row', gap: 7, marginTop: 8 }}>
            <Text style={{ color: COLORS.accent, fontSize: 13, fontWeight: '800' }}>지원 동기</Text>
            <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 19, flex: 1 }}>{a.memo}</Text>
          </View>
        ) : null}

        {a.status === 'PENDING' ? (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <SecondaryButton title={busy ? '처리 중…' : '반려'} onPress={() => void act(a, 'REJECTED')} disabled={busy || deleting} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <PrimaryButton title={busy ? '처리 중…' : '체험단 선정'} onPress={() => void act(a, 'SELECTED')} loading={busy} busyLabel="처리 중…" disabled={deleting} />
            </View>
          </View>
        ) : null}

        {showContact ? (
          <View style={{ marginTop: 14 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {phone ? (
                <View style={{ flex: 1, minWidth: 0 }}>
                  <SecondaryButton title="전화하기" onPress={() => callPhone(a)} />
                </View>
              ) : (
                <View style={{ flex: 1, minWidth: 0, opacity: 0.55 }}>
                  <SecondaryButton title="전화번호 비공개" onPress={() => callPhone(a)} disabled />
                </View>
              )}
              <View style={{ flex: 1, minWidth: 0 }}>
                <SecondaryButton title="1:1 채팅" onPress={() => onOpenChat(a)} />
              </View>
            </View>
            <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 8 }}>
              전화번호는 체험단 방문·일정 조율 목적으로만 사용해 주세요. 광고·마케팅이나 제3자 제공에는 사용하지 마세요.
            </Text>
            {showCancelSelection(a) ? (
              <View style={{ marginTop: 10 }}>
                <SecondaryButton title="선정 취소" onPress={() => void act(a, 'PENDING')} disabled={busy} />
              </View>
            ) : null}
          </View>
        ) : null}
      </Card>
    );
  }

  function renderJobCard(a: Applicant) {
    const busy = busyId === a.id;
    const showContact = a.status === 'SELECTED' || a.status === 'VISITED';
    return (
      <Card key={a.id}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.accentSoft, borderWidth: 1, borderColor: COLORS.cardBorder, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: COLORS.accent, fontSize: 15, fontWeight: '800' }}>{a.applicantName.slice(0, 1)}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '800' }}>{a.applicantName}</Text>
              <View style={{ backgroundColor: COLORS.accentSoft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
                <Text style={{ color: COLORS.accent, fontSize: 12, fontWeight: '700' }}>로컬 샘플</Text>
              </View>
            </View>
            <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 2, lineHeight: 18 }}>{a.campaignTitle} · {formatDateTime(a.appliedAt)}</Text>
          </View>
          <StatusBadge label={APPLICANT_STATUS_LABEL[a.status]} tone={toneFor(a)} />
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, backgroundColor: COLORS.bgElevated, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, padding: 12 }}>
          <View style={{ width: '50%', paddingVertical: 4 }}>
            <Text style={{ color: COLORS.faint, fontSize: 12 }}>공고명</Text>
            <Text style={{ color: COLORS.text, fontSize: 13, fontWeight: '600', marginTop: 2 }}>{a.campaignTitle}</Text>
          </View>
          <View style={{ width: '50%', paddingVertical: 4 }}>
            <Text style={{ color: COLORS.faint, fontSize: 12 }}>시급</Text>
            <Text style={{ color: COLORS.text, fontSize: 13, fontWeight: '600', marginTop: 2 }}>{a.hourlyWage ? `${a.hourlyWage.toLocaleString('ko-KR')}원` : '시급 확인 중'}</Text>
          </View>
          <View style={{ width: '50%', paddingVertical: 4 }}>
            <Text style={{ color: COLORS.faint, fontSize: 12 }}>근무 시간</Text>
            <Text style={{ color: COLORS.text, fontSize: 13, fontWeight: '600', marginTop: 2 }}>{a.workTime ?? '근무 시간 확인 중'}</Text>
          </View>
          <View style={{ width: '50%', paddingVertical: 4 }}>
            <Text style={{ color: COLORS.faint, fontSize: 12 }}>공고 기간</Text>
            <Text style={{ color: COLORS.text, fontSize: 13, fontWeight: '600', marginTop: 2 }}>{a.workPeriod ?? '기간 확인 중'}</Text>
          </View>
        </View>

        {a.memo ? (
          <View style={{ flexDirection: 'row', gap: 7, marginTop: 10 }}>
            <Text style={{ color: COLORS.accent, fontSize: 13, fontWeight: '800' }}>지원 메시지</Text>
            <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 19, flex: 1 }}>{a.memo}</Text>
          </View>
        ) : null}

        {a.status === 'PENDING' ? (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <SecondaryButton title={busy ? '처리 중…' : '반려'} onPress={() => void act(a, 'REJECTED')} disabled={busy} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <PrimaryButton title={busy ? '처리 중…' : '알바 선정'} onPress={() => void act(a, 'SELECTED')} loading={busy} busyLabel="처리 중…" />
            </View>
          </View>
        ) : null}

        {showContact ? (
          <View style={{ marginTop: 14 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1, minWidth: 0, opacity: 0.55 }}>
                <SecondaryButton title="전화번호 비공개" onPress={() => undefined} disabled />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <SecondaryButton title="1:1 채팅" onPress={() => onOpenChat(a)} />
              </View>
            </View>
            <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 8 }}>전화번호 대신 채팅으로 연락해 주세요.</Text>
            {showCancelSelection(a) ? (
              <View style={{ marginTop: 10 }}>
                <SecondaryButton title="선정 취소" onPress={() => void act(a, 'PENDING')} disabled={busy} />
              </View>
            ) : null}
          </View>
        ) : null}

        {a.status === 'REJECTED' ? (
          <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 10 }}>반려된 지원서입니다. 이 미리보기에서는 지원자에게 결과가 표시되는 목업 상태로만 남습니다.</Text>
        ) : null}
      </Card>
    );
  }

  const renderCard = sub === 'job' ? renderJobCard : renderExperienceCard;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <ScreenTitle title="알바&체험단 지원자" subtitle={sub === 'job' ? '알바 지원자를 확인하고 처리하세요.' : '체험단 지원자를 심사하고 선정하세요.'} />

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        <Pressable onPress={() => switchSub('experience')} style={{ flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6, backgroundColor: sub === 'experience' ? COLORS.accentSoft : COLORS.card, borderColor: sub === 'experience' ? COLORS.accent : COLORS.cardBorder }}>
          <Text style={{ color: sub === 'experience' ? COLORS.accent : COLORS.sub, fontSize: 14, fontWeight: '800' }}>체험단 지원자</Text>
          {sub === 'experience' ? (
            <View style={{ backgroundColor: COLORS.accent, borderRadius: 999, minWidth: 22, height: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}>
              <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>{applicants.length}</Text>
            </View>
          ) : null}
        </Pressable>
        <Pressable onPress={() => switchSub('job')} style={{ flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: sub === 'job' ? COLORS.accentSoft : COLORS.card, borderColor: sub === 'job' ? COLORS.accent : COLORS.cardBorder }}>
          <Text style={{ color: sub === 'job' ? COLORS.accent : COLORS.sub, fontSize: 14, fontWeight: '800' }}>알바 지원자</Text>
        </Pressable>
      </View>

      <View style={{ height: 12 }} />
      <ErrorBanner message={error} />

      {loading ? (
        <LoadingView />
      ) : kindCampaigns.length === 0 ? (
        <EmptyState
          icon="people"
          title={sub === 'job' ? '알바 공고가 없습니다' : '체험단 모집이 없습니다'}
          message={sub === 'job' ? '쿠폰 메뉴의 알바 공고 탭에서 공고를 내면 지원자가 이곳에 표시됩니다.' : '쿠폰 메뉴의 체험단 탭에서 체험단 쿠폰을 만들면 지원자가 이곳에 표시됩니다.'}
          actionLabel="새로고침"
          onAction={load}
        />
      ) : (
        <>
          <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '800' }}>신청한 지원자 목록</Text>
          <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 4, lineHeight: 19 }}>{pendingSummaryText(applicants, goal)}</Text>

          <View style={{ height: 12 }} />

          {pending.length === 0 ? (
            <EmptyState icon="people" title="심사 대기 지원자가 없습니다" message="새 지원자가 접수되면 이곳에 표시됩니다. 처리 완료 내역은 아래에서 확인할 수 있습니다." actionLabel="새로고침" onAction={load} />
          ) : (
            <>
              {visible.map((a) => renderCard(a))}
              {moreLabel ? (
                <Pressable onPress={() => setExpanded((v) => !v)} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}>
                  <Text style={{ color: COLORS.accent, fontSize: 14, fontWeight: '800' }}>{moreLabel}</Text>
                  <LineIcon name={expanded ? 'chevronUp' : 'chevronDown'} size={16} color={COLORS.accent} />
                </Pressable>
              ) : null}
            </>
          )}

          <View style={{ marginTop: 8 }}>
            <Pressable onPress={() => setDoneExpanded((v) => !v)} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, paddingHorizontal: 14 }}>
              <View>
                <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '800' }}>처리 완료 내역</Text>
                <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 2 }}>전체 {summary.total}건 · 선정 {summary.selected}명 · 반려 {summary.rejected}명</Text>
              </View>
              <LineIcon name={doneExpanded ? 'chevronUp' : 'chevronDown'} size={18} color={COLORS.sub} />
            </Pressable>
            {doneExpanded ? (
              <View style={{ marginTop: 10 }}>
                {done.length === 0 ? (
                  <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 19 }}>아직 처리 완료된 지원자가 없습니다.</Text>
                ) : (
                  done.map((a) => renderCard(a))
                )}
              </View>
            ) : null}
          </View>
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
