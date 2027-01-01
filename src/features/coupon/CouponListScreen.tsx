import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { ApiError } from '../../api';
import { API_MODE } from '../../config';
import { useSession } from '../../store/sessionStore';
import {
  Badge,
  AppTextInput,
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
  formatDateTime,
} from '../../ui/components';
import { COLORS } from '../../ui/theme';
import { COUPON_KIND_LABELS, couponTabKey, isCouponOperable } from '../../domain/couponPolicy';
import { regionCodesForSelection } from '../../domain/regions';
import type { Coupon, CouponCampaign, CouponKind, MerchantCampaignDto } from '../../types';
import { CouponTargetRegionPicker } from './CouponTargetRegionPicker';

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
const publishKeys = new Map<string, string>();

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
  const { api, extApi, merchantApi, selectedStore, storeEpoch } = useSession();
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
  const [businessCoupons, setBusinessCoupons] = useState<Coupon[]>([]);
  const [httpLoading, setHttpLoading] = useState(true);
  const [legacyError, setLegacyError] = useState<string | null>(null);
  const [merchantCampaigns, setMerchantCampaigns] = useState<MerchantCampaignDto[]>([]);
  const [merchantCampaignError, setMerchantCampaignError] = useState<string | null>(null);
  const [legacyTitle, setLegacyTitle] = useState('');
  const [couponDiscountValue, setCouponDiscountValue] = useState('500');
  const [couponIssuedCount, setCouponIssuedCount] = useState('100');
  const [legacyTargetRegions, setLegacyTargetRegions] = useState<string[]>([]);
  const [couponExpiresAt, setCouponExpiresAt] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 30);
    return date.toISOString().slice(0, 10);
  });
  const [campaignTitle, setCampaignTitle] = useState('');
  const [campaignBody, setCampaignBody] = useState('');
  const [editingCampaign, setEditingCampaign] = useState<MerchantCampaignDto | null>(null);
  const [editCampaignTitle, setEditCampaignTitle] = useState('');
  const [editCampaignBody, setEditCampaignBody] = useState('');
  const [campaignDeleteTarget, setCampaignDeleteTarget] = useState<MerchantCampaignDto | null>(null);
  const [httpActionError, setHttpActionError] = useState<string | null>(null);

  const loadHttpData = useCallback(async () => {
    setHttpLoading(true);
    setLegacyError(null);
    setMerchantCampaignError(null);
    const couponsTask = selectedStore
      ? api.listCoupons(selectedStore.storePublicId).then(setBusinessCoupons)
        .catch((e) => setLegacyError(e instanceof ApiError ? e.message : '쿠폰 목록을 불러오지 못했습니다.'))
      : Promise.resolve(setLegacyError('매장을 선택해 주세요.'));
    const campaignTask = merchantApi
      ? merchantApi.listMerchantCampaigns().then(setMerchantCampaigns)
        .catch((e) => setMerchantCampaignError(e instanceof ApiError ? e.message : '캠페인 목록을 불러오지 못했습니다.'))
      : Promise.resolve(setMerchantCampaignError('캠페인 API를 사용할 수 없습니다.'));
    await Promise.all([couponsTask, campaignTask]);
    setHttpLoading(false);
  }, [api, merchantApi, selectedStore]);

  const load = useCallback(async () => {
    if (API_MODE === 'http') {
      await loadHttpData();
      return;
    }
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
  }, [extApi, loadHttpData, selectedStore]);

  useEffect(() => {
    load();
  }, [load, storeEpoch]);

  async function createLegacyCoupon() {
    const title = legacyTitle.trim();
    if (!title || title.length > 120 || busyId) return;
    setBusyId('legacy:create');
    setHttpActionError(null);
    try {
      if (!selectedStore || !api.createCoupon) throw new Error('매장 쿠폰 생성 API를 사용할 수 없습니다.');
      const targetRegionCodes = regionCodesForSelection(legacyTargetRegions);
      const discountValue = Number(couponDiscountValue);
      const issuedCount = Number(couponIssuedCount);
      if (!Number.isInteger(discountValue) || discountValue < 1 || !Number.isInteger(issuedCount) || issuedCount < 1 ||
          !/^\d{4}-\d{2}-\d{2}$/.test(couponExpiresAt)) throw new TypeError('할인 금액, 발행 수량, 만료일을 확인해 주세요.');
      await api.createCoupon(selectedStore.storePublicId, {
        title,
        discountType: 'AMOUNT',
        discountValue,
        expiresAt: `${couponExpiresAt}T23:59:59+09:00`,
        issuedCount,
        rulesJson: {},
        targetRegionCodes,
      });
      setLegacyTitle('');
      setCouponDiscountValue('500');
      setCouponIssuedCount('100');
      setLegacyTargetRegions([]);
      await loadHttpData();
      setNotice({ title: '쿠폰 초안 생성', message: '쿠폰 초안을 만들었습니다.' });
    } catch (e) {
      setHttpActionError(e instanceof ApiError || e instanceof TypeError ? e.message : '쿠폰 생성에 실패했습니다.');
    } finally {
      setBusyId(null);
    }
  }

  async function publishLegacyCoupon(coupon: Coupon) {
    if (busyId) return;
    if (!selectedStore || !api.publishCoupon) return;
    setBusyId(`legacy:${coupon.couponPublicId}`);
    setHttpActionError(null);
    try {
      const key = publishKeys.get(coupon.couponPublicId) ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      publishKeys.set(coupon.couponPublicId, key);
      await api.publishCoupon(selectedStore.storePublicId, coupon.couponPublicId, key);
      publishKeys.delete(coupon.couponPublicId);
      await loadHttpData();
      setNotice({ title: '게시 완료', message: '쿠폰을 게시했습니다.' });
    } catch (e) {
      setHttpActionError(e instanceof ApiError ? e.message : '쿠폰 게시에 실패했습니다.');
    } finally {
      setBusyId(null);
    }
  }

  async function createMerchantCampaign() {
    const title = campaignTitle.trim();
    const body = campaignBody.trim();
    if (!merchantApi || !title || !body || busyId) return;
    setBusyId('campaign:create');
    setHttpActionError(null);
    try {
      const created = await merchantApi.createMerchantCampaign({ title, body });
      setMerchantCampaigns((prev) => [created, ...prev]);
      setCampaignTitle('');
      setCampaignBody('');
      setNotice({ title: '캠페인 초안 생성', message: '새 캠페인 초안을 만들었습니다.' });
    } catch (e) {
      setHttpActionError(e instanceof ApiError ? e.message : '캠페인 생성에 실패했습니다.');
    } finally {
      setBusyId(null);
    }
  }

  async function beginCampaignEdit(campaign: MerchantCampaignDto) {
    if (!merchantApi || busyId) return;
    setBusyId(`campaign:${campaign.id}`);
    setHttpActionError(null);
    try {
      const latest = await merchantApi.getMerchantCampaign(campaign.id);
      if (latest.status !== 'draft') {
        setHttpActionError('최신 캠페인이 초안 상태가 아니어서 편집할 수 없습니다.');
        return;
      }
      setEditingCampaign(latest);
      setEditCampaignTitle(latest.title);
      setEditCampaignBody(latest.body);
    } catch (e) {
      setHttpActionError(e instanceof ApiError ? e.message : '캠페인을 불러오지 못했습니다.');
    } finally {
      setBusyId(null);
    }
  }

  async function saveCampaignEdit() {
    if (!merchantApi || !editingCampaign || busyId) return;
    const title = editCampaignTitle.trim();
    const body = editCampaignBody.trim();
    if (!title || !body) return;
    setBusyId(`campaign:${editingCampaign.id}`);
    setHttpActionError(null);
    try {
      const latest = await merchantApi.getMerchantCampaign(editingCampaign.id);
      if (latest.status !== 'draft') throw new Error('최신 캠페인이 초안 상태가 아니어서 편집할 수 없습니다.');
      const updated = await merchantApi.patchMerchantCampaign(latest.id, {
        title,
        body,
        expected_version: latest.version,
      });
      setMerchantCampaigns((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setEditingCampaign(null);
      setNotice({ title: '캠페인 수정 완료', message: '초안을 수정했습니다.' });
    } catch (e) {
      setHttpActionError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : '캠페인 수정에 실패했습니다.');
    } finally {
      setBusyId(null);
    }
  }

  async function publishMerchantCampaign(campaign: MerchantCampaignDto) {
    if (!merchantApi || busyId) return;
    setBusyId(`campaign:${campaign.id}`);
    setHttpActionError(null);
    try {
      const latest = await merchantApi.getMerchantCampaign(campaign.id);
      if (latest.status !== 'draft') throw new Error('최신 캠페인이 초안 상태가 아니어서 게시할 수 없습니다.');
      const updated = await merchantApi.publishMerchantCampaign(latest.id);
      setMerchantCampaigns((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setNotice({ title: '캠페인 게시 완료', message: '캠페인을 게시했습니다.' });
    } catch (e) {
      setHttpActionError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : '캠페인 게시에 실패했습니다.');
    } finally {
      setBusyId(null);
    }
  }

  async function endMerchantCampaign(campaign: MerchantCampaignDto) {
    if (!merchantApi || busyId) return;
    setBusyId(`campaign:${campaign.id}`);
    setHttpActionError(null);
    try {
      const latest = await merchantApi.getMerchantCampaign(campaign.id);
      if (latest.status !== 'published') throw new Error('최신 캠페인이 게시 상태가 아니어서 종료할 수 없습니다.');
      const updated = await merchantApi.endMerchantCampaign(latest.id);
      setMerchantCampaigns((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setNotice({ title: '캠페인 종료 완료', message: '게시된 캠페인을 종료했습니다.' });
    } catch (e) {
      setHttpActionError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : '캠페인 종료에 실패했습니다.');
    } finally {
      setBusyId(null);
    }
  }

  async function copyMerchantCampaign(campaign: MerchantCampaignDto) {
    if (!merchantApi || busyId) return;
    setBusyId(`campaign:${campaign.id}`);
    setHttpActionError(null);
    try {
      const copied = await merchantApi.copyMerchantCampaign(campaign.id);
      setMerchantCampaigns((prev) => [copied, ...prev]);
      setNotice({ title: '캠페인 복사 완료', message: '새 캠페인 초안을 만들었습니다.' });
    } catch (e) {
      setHttpActionError(e instanceof ApiError ? e.message : '캠페인 복사에 실패했습니다.');
    } finally {
      setBusyId(null);
    }
  }

  async function deleteMerchantCampaign() {
    if (!merchantApi || !campaignDeleteTarget || busyId) return;
    const campaign = campaignDeleteTarget;
    setBusyId(`campaign:${campaign.id}`);
    setHttpActionError(null);
    try {
      await merchantApi.deleteMerchantCampaign(campaign.id);
      setCampaignDeleteTarget(null);
      const latest = await merchantApi.listMerchantCampaigns();
      setMerchantCampaigns(latest);
      setNotice({ title: '캠페인 삭제 완료', message: '캠페인을 삭제했습니다.' });
    } catch (e) {
      setHttpActionError(e instanceof ApiError ? e.message : '캠페인 삭제에 실패했습니다.');
    } finally {
      setBusyId(null);
    }
  }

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

  if (API_MODE === 'http') {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <ScreenTitle title="쿠폰" subtitle="발행 쿠폰과 별도 캠페인을 관리합니다." />
        {httpActionError ? <Text style={{ color: COLORS.danger, fontSize: 13, marginTop: 8 }}>{httpActionError}</Text> : null}

        <Card style={{ marginTop: 12 }}>
          <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '800' as const }}>쿠폰</Text>
          <AppTextInput
            value={legacyTitle}
            onChangeText={setLegacyTitle}
            maxLength={120}
            accessibilityLabel="쿠폰 제목"
          />
          <AppTextInput value={couponDiscountValue} onChangeText={setCouponDiscountValue} keyboardType="number-pad" accessibilityLabel="할인 금액" />
          <AppTextInput value={couponIssuedCount} onChangeText={setCouponIssuedCount} keyboardType="number-pad" accessibilityLabel="발행 수량" />
          <AppTextInput value={couponExpiresAt} onChangeText={setCouponExpiresAt} accessibilityLabel="만료일 YYYY-MM-DD" />
          <View style={{ marginTop: 8, marginBottom: 12 }}>
            <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' as const, marginBottom: 6 }}>대상 지역</Text>
            <CouponTargetRegionPicker value={legacyTargetRegions} onChange={setLegacyTargetRegions} disabled={!!busyId} />
          </View>
          <SecondaryButton
            title={busyId === 'legacy:create' ? '처리 중…' : '쿠폰 초안 만들기'}
            onPress={() => void createLegacyCoupon()}
            disabled={!selectedStore || !api.createCoupon || !legacyTitle.trim() || legacyTitle.trim().length > 120 || !legacyTargetRegions.length || !!busyId}
          />
        </Card>

        {httpLoading ? <LoadingView /> : legacyError ? <ErrorState message={legacyError} onRetry={() => void loadHttpData()} /> : businessCoupons.length === 0 ? (
          <EmptyState icon="ticket" title="쿠폰이 없습니다" message="제목을 입력해 쿠폰 초안을 만들어 보세요." />
        ) : businessCoupons.map((coupon) => (
          <Card key={coupon.couponPublicId}>
            <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '700' as const }}>{coupon.title}</Text>
            <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 7 }}>ID · {coupon.couponPublicId}</Text>
            <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 3 }}>상태 · {coupon.status}</Text>
            <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 3 }}>발행 수량 · {coupon.issuedCount ?? 0} · 청구 · {coupon.claimedCount ?? 0}</Text>
            {coupon.status.toLowerCase() === 'draft' ? (
              <View style={{ marginTop: 10 }}>
                <SecondaryButton
                  title={busyId === `legacy:${coupon.couponPublicId}` ? '처리 중…' : '게시'}
                  onPress={() => void publishLegacyCoupon(coupon)}
                  disabled={!!busyId || !api.publishCoupon}
                />
              </View>
            ) : null}
          </Card>
        ))}

        <View style={{ marginTop: 14, marginBottom: 8 }}>
          <ScreenTitle title="캠페인" subtitle="쿠폰과 별개인 캠페인 리소스입니다." />
        </View>
        <Card>
          <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '700' as const }}>캠페인 초안 만들기</Text>
          <AppTextInput
            value={campaignTitle}
            onChangeText={setCampaignTitle}
            accessibilityLabel="캠페인 제목"
          />
          <AppTextInput
            value={campaignBody}
            onChangeText={setCampaignBody}
            multiline
            style={{ height: 96, textAlignVertical: 'top' }}
            accessibilityLabel="캠페인 내용"
          />
          <SecondaryButton
            title={busyId === 'campaign:create' ? '처리 중…' : '캠페인 초안 만들기'}
            onPress={() => void createMerchantCampaign()}
            disabled={!merchantApi || !campaignTitle.trim() || !campaignBody.trim() || !!busyId}
          />
        </Card>
        {editingCampaign ? (
          <Card>
            <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '700' as const }}>초안 편집 · {editingCampaign.id}</Text>
            <AppTextInput
              value={editCampaignTitle}
              onChangeText={setEditCampaignTitle}
              accessibilityLabel="편집할 캠페인 제목"
            />
            <AppTextInput
              value={editCampaignBody}
              onChangeText={setEditCampaignBody}
              multiline
              style={{ height: 96, textAlignVertical: 'top' }}
              accessibilityLabel="편집할 캠페인 내용"
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <SecondaryButton title="취소" onPress={() => setEditingCampaign(null)} disabled={!!busyId} />
              </View>
              <View style={{ flex: 1 }}>
                <SecondaryButton
                  title={busyId === `campaign:${editingCampaign.id}` ? '처리 중…' : '저장'}
                  onPress={() => void saveCampaignEdit()}
                  disabled={!editCampaignTitle.trim() || !editCampaignBody.trim() || !!busyId}
                />
              </View>
            </View>
          </Card>
        ) : null}
        {merchantCampaignError ? <ErrorState message={merchantCampaignError} onRetry={() => void loadHttpData()} /> : merchantCampaigns.length === 0 ? (
          <EmptyState icon="folder" title="캠페인이 없습니다" message="캠페인을 만들면 이곳에 표시됩니다." />
        ) : merchantCampaigns.map((campaign) => (
          <Card key={campaign.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '700' as const, flex: 1 }}>{campaign.title}</Text>
              <StatusBadge label={campaign.status} tone={campaign.status === 'published' ? 'success' : campaign.status === 'draft' ? 'warning' : 'neutral'} />
            </View>
            <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 19, marginTop: 8 }}>{campaign.body}</Text>
            <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 8 }}>ID · {campaign.id} · 연결 쿠폰 ID · {campaign.linked_coupon_id ?? '없음'}</Text>
            <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 3 }}>시작 · {formatDateTime(campaign.starts_at)} · 종료 · {formatDateTime(campaign.ends_at)}</Text>
            <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 3 }}>버전 · {campaign.version}</Text>
            <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 3 }}>생성 · {formatDateTime(campaign.created_at)} · 수정 · {formatDateTime(campaign.updated_at)}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              {campaign.status === 'draft' ? (
                <View style={{ flex: 1, minWidth: 0 }}>
                  <SecondaryButton title="초안 편집" onPress={() => void beginCampaignEdit(campaign)} disabled={!!busyId} />
                </View>
              ) : null}
              {campaign.status === 'draft' ? (
                <View style={{ flex: 1, minWidth: 0 }}>
                  <SecondaryButton title="게시" onPress={() => void publishMerchantCampaign(campaign)} disabled={!!busyId} />
                </View>
              ) : null}
              {campaign.status === 'published' ? (
                <View style={{ flex: 1, minWidth: 0 }}>
                  <SecondaryButton title="종료" onPress={() => void endMerchantCampaign(campaign)} disabled={!!busyId} />
                </View>
              ) : null}
              {campaign.status !== 'deleted' ? (
                <View style={{ flex: 1, minWidth: 0 }}>
                  <SecondaryButton title="복사" onPress={() => void copyMerchantCampaign(campaign)} disabled={!!busyId} />
                </View>
              ) : null}
              {campaign.status !== 'deleted' ? (
                <View style={{ flex: 1, minWidth: 0 }}>
                  <SecondaryButton title="삭제" onPress={() => { setHttpActionError(null); setCampaignDeleteTarget(campaign); }} disabled={!!busyId} />
                </View>
              ) : null}
            </View>
          </Card>
        ))}
        <Pressable onPress={() => void loadHttpData()} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 8 }}>
          <Text style={{ color: COLORS.accent, fontSize: 13, fontWeight: '600' as const }}>새로고침</Text>
        </Pressable>
        <ConfirmDialog
          visible={!!campaignDeleteTarget}
          title="캠페인을 삭제할까요?"
          message={campaignDeleteTarget ? `'${campaignDeleteTarget.title}' 캠페인을 삭제합니다.${httpActionError ? `\n${httpActionError}` : ''}` : ''}
          confirmLabel="삭제"
          danger
          busy={!!campaignDeleteTarget && busyId === `campaign:${campaignDeleteTarget.id}`}
          onCancel={() => { if (!busyId) setCampaignDeleteTarget(null); }}
          onConfirm={() => void deleteMerchantCampaign()}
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
