import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { ApiError } from '../../api';
import { useSession } from '../../store/sessionStore';
import {
  Badge,
  Card,
  Chip,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingView,
  NoticeDialog,
  ScreenTitle,
  SecondaryButton,
  StatGrid,
  StatusBadge,
  WhiteButton,
  formatDate,
} from '../../ui/components';
import { COLORS } from '../../ui/theme';
import { COUPON_KIND_LABELS, couponTabKey, isCouponOperable } from '../../domain/couponPolicy';
import type { CouponCampaign, CouponKind } from '../../types';

type SubTab = 'issued' | 'experience' | 'job' | 'archive';

const SUBTABS: { key: SubTab; label: string }[] = [
  { key: 'issued', label: '발행 쿠폰' },
  { key: 'experience', label: '체험단' },
  { key: 'job', label: '알바 공고' },
  { key: 'archive', label: '쿠폰 보관함' },
];

const CREATE_LABEL: Record<SubTab, string> = {
  issued: '+ 쿠폰 만들기',
  experience: '+ 체험단 쿠폰 만들기',
  job: '+ 알바 공고 내기',
  archive: '+ 쿠폰 만들기',
};

const CREATE_KIND: Record<SubTab, CouponKind> = {
  issued: 'DISCOUNT',
  experience: 'EXPERIENCE',
  job: 'JOB',
  archive: 'DISCOUNT',
};

function statusLabel(c: CouponCampaign): string {
  if (c.status === 'ACTIVE') return '진행 중';
  if (c.status === 'OFF') return '일시 정지';
  if (c.status === 'ENDED') return '종료됨';
  return '초안';
}

export function CouponListScreen({
  onCreate,
  onEdit,
  onOpenRedeem,
}: {
  onCreate: (kind: CouponKind) => void;
  onEdit: (c: CouponCampaign) => void;
  onOpenRedeem: (c: CouponCampaign) => void;
}) {
  const { extApi, selectedStore, storeEpoch } = useSession();
  const [sub, setSub] = useState<SubTab>('issued');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [campaigns, setCampaigns] = useState<CouponCampaign[]>([]);
  const [templates, setTemplates] = useState<CouponCampaign[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmEndTarget, setConfirmEndTarget] = useState<CouponCampaign | null>(null);
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<CouponCampaign | null>(null);
  const [notice, setNotice] = useState<{ title: string; message: string } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!selectedStore) return;
    setLoading(true);
    setError(null);
    try {
      const [list, tpl] = await Promise.all([
        extApi.listCampaigns(selectedStore.storePublicId),
        extApi.listTemplates(selectedStore.storePublicId),
      ]);
      setCampaigns(list);
      setTemplates(tpl);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '쿠폰 목록을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [extApi, selectedStore]);

  useEffect(() => {
    load();
  }, [load, storeEpoch]);

  async function toggleOnOff(c: CouponCampaign, v: boolean) {
    if (busyId) return;
    setBusyId(c.id);
    try {
      const updated = await extApi.updateCampaign(c.id, { status: v ? 'ACTIVE' : 'OFF' }, c.storePublicId);
      setCampaigns((prev) => prev.map((x) => (x.id === c.id ? updated : x)));
    } catch (e) {
      setNotice({ title: '처리 실패', message: e instanceof ApiError ? e.message : '상태 변경에 실패했습니다.' });
    } finally {
      setBusyId(null);
    }
  }

  async function doEnd(c: CouponCampaign) {
    if (busyId) return;
    setBusyId(c.id);
    setActionError(null);
    try {
      const updated = await extApi.updateCampaign(c.id, { status: 'ENDED', archived: true }, c.storePublicId);
      setCampaigns((prev) => prev.map((x) => (x.id === c.id ? updated : x)));
      setConfirmEndTarget(null);
      setNotice({ title: '종료 완료', message: '쿠폰이 종료되었습니다. 보관함에서 확인할 수 있습니다.' });
    } catch (e) {
      setActionError(e instanceof ApiError ? e.message : '종료 처리에 실패했습니다.');
    } finally {
      setBusyId(null);
    }
  }

  async function doDeleteTemplate(c: CouponCampaign) {
    if (busyId) return;
    setBusyId(c.id);
    setActionError(null);
    try {
      await extApi.deleteCampaign(c.id, c.storePublicId);
      setTemplates((prev) => prev.filter((x) => x.id !== c.id));
      setCampaigns((prev) => prev.filter((x) => x.id !== c.id));
      setConfirmDeleteTarget(null);
      setNotice({ title: '삭제 완료', message: '보관함에서 삭제되었습니다.' });
    } catch (e) {
      setActionError(e instanceof ApiError ? e.message : '삭제에 실패했습니다.');
    } finally {
      setBusyId(null);
    }
  }

  async function copyToDraft(c: CouponCampaign) {
    if (busyId) return;
    setBusyId(c.id);
    try {
      const created = await extApi.copyCampaignToDraft(c.id, c.storePublicId);
      setCampaigns((prev) => [created, ...prev]);
      setSub(couponTabKey(created.kind));
      setNotice({ title: '복사 완료', message: '새 초안이 만들어졌습니다. 수정해서 새 쿠폰으로 발행할 수 있습니다.' });
    } catch (e) {
      setNotice({ title: '처리 실패', message: e instanceof ApiError ? e.message : '복사에 실패했습니다.' });
    } finally {
      setBusyId(null);
    }
  }

  const filtered =
    sub === 'issued'
      ? campaigns.filter((c) => couponTabKey(c.kind) === 'issued')
      : sub === 'experience'
        ? campaigns.filter((c) => c.kind === 'EXPERIENCE')
        : sub === 'job'
          ? campaigns.filter((c) => c.kind === 'JOB')
          : [];

  const archivedCampaigns = campaigns.filter((c) => c.archived || c.status === 'ENDED' || c.status === 'OFF');

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <ScreenTitle title="쿠폰" subtitle="발행·체험단·알바 공고와 보관함을 관리하세요." />
      <View style={{ marginTop: 12 }}>
        <WhiteButton title={CREATE_LABEL[sub]} onPress={() => onCreate(CREATE_KIND[sub])} />
      </View>

      <View style={{ flexDirection: 'row', gap: 4, marginTop: 14 }}>
        {SUBTABS.map((t) => (
          <Chip
            key={t.key}
            label={t.label}
            selected={sub === t.key}
            onPress={() => setSub(t.key)}
            flex={1}
            textSize={13}
          />
        ))}
      </View>

      <View style={{ height: 12 }} />

      {loading ? (
        <LoadingView />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : sub === 'archive' ? (
        <>
          <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 19, marginBottom: 10 }}>
            발행한 쿠폰이 자동 보관됩니다. 보관함에서 삭제해도 발행·체험단 목록과 사용 내역은 유지됩니다. ({templates.length + archivedCampaigns.length}건)
          </Text>
          {templates.length === 0 && archivedCampaigns.length === 0 ? (
            <EmptyState
              icon="folder"
              title="보관함이 비어 있습니다"
              message="저장된 템플릿이 없습니다."
              actionLabel="발행 쿠폰 보기"
              onAction={() => setSub('issued')}
            />
          ) : (
            <>
              {templates.map((c) => (
                <Card key={c.id}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Badge label={COUPON_KIND_LABELS[c.kind] ?? '쿠폰'} tone="accent" />
                    <Badge label="템플릿" tone="neutral" />
                  </View>
                  <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '700' as const, marginTop: 8 }}>{c.title}</Text>
                  {c.benefit ? <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 2 }}>{c.benefit}</Text> : null}
                  <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 6 }}>
                    {c.periodStart && c.periodEnd ? `${formatDate(c.periodStart)} ~ ${formatDate(c.periodEnd)}` : '기간 미지정'} · 저장 {formatDate(c.createdAt)}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                    <View style={{ flex: 1 }}>
                      <SecondaryButton title={busyId === c.id ? '처리 중…' : '복사해 재사용'} onPress={() => copyToDraft(c)} disabled={busyId === c.id} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <SecondaryButton title="삭제" onPress={() => { setActionError(null); setConfirmDeleteTarget(c); }} disabled={busyId === c.id} />
                    </View>
                  </View>
                </Card>
              ))}
              {archivedCampaigns.map((c) => (
                <Card key={c.id}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Badge label={COUPON_KIND_LABELS[c.kind] ?? '쿠폰'} tone="accent" />
                    <StatusBadge label={statusLabel(c)} tone={c.status === 'ENDED' ? 'neutral' : 'warning'} />
                  </View>
                  <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '700' as const, marginTop: 8 }}>{c.title}</Text>
                  <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 6 }}>
                    {c.periodStart && c.periodEnd ? `${formatDate(c.periodStart)} ~ ${formatDate(c.periodEnd)}` : '기간 미지정'} · 남은 수량 {c.remaining}건
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                    <View style={{ flex: 1 }}>
                      <SecondaryButton title={busyId === c.id ? '처리 중…' : '복사해 재사용'} onPress={() => copyToDraft(c)} disabled={busyId === c.id} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <SecondaryButton title="삭제" onPress={() => { setActionError(null); setConfirmDeleteTarget(c); }} disabled={busyId === c.id} />
                    </View>
                  </View>
                </Card>
              ))}
            </>
          )}
        </>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="ticket"
          title={sub === 'job' ? '알바 공고가 없습니다' : sub === 'experience' ? '체험단 모집이 없습니다' : '발행된 쿠폰이 없습니다'}
          message={sub === 'job' ? '알바 공고를 내면 이곳에 표시됩니다.' : sub === 'experience' ? '체험단 쿠폰을 만들면 이곳에 표시됩니다.' : '새 쿠폰을 만들어 첫 쿠폰을 발행해 보세요.'}
          actionLabel={CREATE_LABEL[sub]}
          onAction={() => onCreate(CREATE_KIND[sub])}
        />
      ) : (
        <>
          {sub === 'experience' ? (
            <Text style={{ color: COLORS.sub, fontSize: 13, marginBottom: 10 }}>
              체험단 모집 쿠폰 {filtered.length}건 · 모집 중인 체험단 쿠폰을 확인하세요.
            </Text>
          ) : null}
          {filtered.map((c) => {
            const operable = isCouponOperable(c);
            return (
              <Card key={c.id}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexShrink: 1 }}>
                    <Badge label={COUPON_KIND_LABELS[c.kind] ?? '쿠폰'} tone="accent" />
                    {c.radiusKm ? <Text style={{ color: COLORS.sub, fontSize: 12 }}>반경 {c.radiusKm}킬로미터</Text> : null}
                  </View>
                  <Switch
                    value={c.status === 'ACTIVE'}
                    onValueChange={(v) => toggleOnOff(c, v)}
                    disabled={busyId === c.id || !operable}
                    trackColor={{ false: COLORS.cardBorder, true: COLORS.accent }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '700' as const, marginTop: 10, lineHeight: 22 }}>{c.title}</Text>
                {c.benefit ? <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 4, lineHeight: 19 }}>{c.benefit}</Text> : null}
                {c.description ? <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 2, lineHeight: 19 }}>{c.description}</Text> : null}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  <Text style={{ color: COLORS.sub, fontSize: 12 }}>
                    {c.periodStart || c.periodEnd ? `${formatDate(c.periodStart)} ~ ${formatDate(c.periodEnd)}` : '기간 미지정'}
                  </Text>
                  <StatusBadge
                    label={statusLabel(c)}
                    tone={c.status === 'ACTIVE' ? 'success' : c.status === 'OFF' ? 'warning' : 'neutral'}
                  />
                </View>
                {c.kind === 'EXPERIENCE' ? (
                  <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 6 }}>
                    모집 인원 {c.goal}명 · 리뷰 채널 {(c.reviewChannels && c.reviewChannels.length > 0 ? c.reviewChannels.join(', ') : c.reviewChannel) || '미지정'} · 남은 건수 {c.remaining}건
                  </Text>
                ) : c.kind === 'JOB' ? (
                  <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 6 }}>
                    {c.hourlyWage ? `시급 ${c.hourlyWage.toLocaleString('ko-KR')}원` : '시급 미지정'} · {c.alwaysHiring ? '상시 채용' : '모집 기간 중'}
                  </Text>
                ) : null}
                {c.kind !== 'EXPERIENCE' && c.kind !== 'JOB' ? (
                  <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 6 }}>
                    이용 방식 {c.usageType === 'VISIT' ? '매장 방문' : c.usageType === 'TAKEOUT' ? '포장 전용' : '방문·포장 전체'}
                    {c.ageBands && c.ageBands.length > 0 ? ` · 연령대 ${c.ageBands.join(', ')}` : ''}
                    {c.alwaysExposure ? ' · 상시 노출 중' : ''}
                  </Text>
                ) : null}
                <StatGrid
                  items={[
                    { label: '배포', value: c.issued },
                    { label: '사용 완료', value: c.used },
                    { label: '목표', value: c.goal },
                    { label: '남은 수량', value: c.remaining },
                  ]}
                />

                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <SecondaryButton title="수정" onPress={() => onEdit(c)} />
                  </View>
                  {c.kind !== 'JOB' ? (
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <SecondaryButton title="사용 처리" onPress={() => onOpenRedeem(c)} />
                    </View>
                  ) : null}
                  {c.status !== 'ENDED' ? (
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <SecondaryButton title="종료" onPress={() => { setActionError(null); setConfirmEndTarget(c); }} disabled={busyId === c.id || !operable} />
                    </View>
                  ) : null}
                </View>
                {!operable && c.status !== 'ENDED' ? (
                  <Text style={{ color: COLORS.faint, fontSize: 12, marginTop: 8 }}>수량 마감 또는 기간 만료로 조작할 수 없습니다.</Text>
                ) : null}
              </Card>
            );
          })}
        </>
      )}

      <Pressable onPress={load} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 8 }}>
        <Text style={{ color: COLORS.accent, fontSize: 13, fontWeight: '600' as const }}>새로고침</Text>
      </Pressable>

      <ConfirmDialog
        visible={!!confirmEndTarget}
        title="쿠폰을 완전히 종료할까요?"
        message={confirmEndTarget ? `'${confirmEndTarget.title}'을(를) 종료하면 소비자 화면에서 신규 노출과 쿠폰 받기가 중단됩니다. 일시 정지와 달리 다시 시작하려면 미사용분에 대한 별도 처리가 필요합니다.${actionError ? `\n${actionError}` : ''}` : ''}
        confirmLabel="완전 종료"
        danger
        busy={!!confirmEndTarget && busyId === confirmEndTarget.id}
        onCancel={() => { if (!busyId) { setConfirmEndTarget(null); setActionError(null); } }}
        onConfirm={() => { if (confirmEndTarget) void doEnd(confirmEndTarget); }}
      />
      <ConfirmDialog
        visible={!!confirmDeleteTarget}
        title="보관함에서 삭제할까요?"
        message={confirmDeleteTarget ? `'${confirmDeleteTarget.title}' 템플릿을 보관함에서 삭제합니다. 발행·체험단 목록과 기존 사용 내역은 그대로 유지됩니다.${actionError ? `\n${actionError}` : ''}` : ''}
        confirmLabel="보관함에서 삭제"
        danger
        busy={!!confirmDeleteTarget && busyId === confirmDeleteTarget.id}
        onCancel={() => { if (!busyId) { setConfirmDeleteTarget(null); setActionError(null); } }}
        onConfirm={() => { if (confirmDeleteTarget) void doDeleteTemplate(confirmDeleteTarget); }}
      />
      <NoticeDialog
        visible={!!notice}
        title={notice?.title ?? ''}
        message={notice?.message ?? ''}
        onClose={() => setNotice(null)}
      />
    </ScrollView>
  );
}
