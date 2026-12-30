import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { ApiError } from '../../api';
import { IdempotencyAttempt } from '../../api/idempotency';
import { useSession } from '../../store/sessionStore';
import {
  AppTextInput,
  Badge,
  Card,
  EmptyView,
  ErrorBanner,
  FieldLabel,
  LoadingView,
  PrimaryButton,
  SecondaryButton,
  formatDateTime,
} from '../../ui/components';
import { COLORS } from '../../ui/theme';
import { LineIcon } from '../../ui/icons';
import type { CouponCampaign, CouponClaim } from '../../types';

/**
 * 쿠폰 사용 처리 (PIN redeem)
 * - 청구 목록에서 미사용 건 선택 → PIN 입력 → Idempotency-Key 로 중복 방지
 * - 이미 사용된 건은 409로 안내
 */
export function RedeemScreen({ coupon, onBack }: { coupon: CouponCampaign; onBack: () => void }) {
  const { api, extApi, selectedStore } = useSession();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [claims, setClaims] = useState<CouponClaim[]>([]);
  const [selectedClaimId, setSelectedClaimId] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [updatedCoupon, setUpdatedCoupon] = useState<CouponCampaign>(coupon);
  const attempt = useMemo(() => new IdempotencyAttempt(), []);

  const load = useCallback(async () => {
    if (!selectedStore) return;
    setLoading(true);
    setError(null);
    try {
      const list = await api.listClaims(selectedStore.storePublicId, coupon.id);
      setClaims(list);
      const first = list.find((c) => c.status !== 'REDEEMED');
      setSelectedClaimId(first?.claimPublicId ?? list[0]?.claimPublicId ?? null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '청구 내역을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [api, selectedStore, coupon.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function redeem() {
    if (busy) return;
    if (!selectedStore) return;
    if (!selectedClaimId) { setError('사용 처리할 청구를 선택해 주세요.'); return; }
    if (!pin.trim()) { setError('비밀번호를 입력해 주세요.'); return; }
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const res = await api.redeemCoupon({
        storePublicId: selectedStore.storePublicId,
        couponPublicId: coupon.id,
        claimPublicId: selectedClaimId,
        pin: pin.trim(),
        idempotencyKey: attempt.current(),
      });
      // 쿠폰 사용 수·남은 수량과 지갑 광고비 내역에 함께 반영합니다.
      const updated = await extApi.recordCouponUse(coupon.id).catch(() => null);
      if (updated) setUpdatedCoupon(updated);
      attempt.reset();
      setDone(`사용 완료: ${res.claimPublicId} (${formatDateTime(res.redeemedAt)})`);
      setPin('');
      await load();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'CONFLICT') {
        setError('이미 사용 처리된 쿠폰입니다. 목록이 새로고침되었습니다.');
        attempt.reset();
        await load();
      } else if (e instanceof ApiError) {
        setError(e.message);
      } else {
        setError('사용 처리에 실패했습니다. 네트워크를 확인해 주세요.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable onPress={onBack} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}><LineIcon name="chevronLeft" size={16} color={COLORS.accent} /><Text style={{ color: COLORS.accent, fontSize: 16, fontWeight: '700' }}>뒤로</Text></View>
        </Pressable>
        <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '700', marginLeft: 8 }}>쿠폰 사용 처리</Text>
      </View>
      <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 4 }}>{coupon.title}</Text>
      <Text style={{ color: COLORS.faint, fontSize: 12, marginTop: 2 }}>
        배포 {updatedCoupon.issued}건 · 사용 완료 {updatedCoupon.used}건 · 남은 수량 {updatedCoupon.remaining}건
      </Text>

      <View style={{ height: 14 }} />
      <ErrorBanner message={error} />
      {done ? (
        <View style={{ backgroundColor: COLORS.successBg, borderRadius: 10, padding: 12, marginBottom: 14 }}>
          <Text style={{ color: COLORS.text, fontSize: 14 }}>{done}</Text>
        </View>
      ) : null}

      {loading ? (
        <LoadingView />
      ) : claims.length === 0 ? (
        <EmptyView message="청구 내역이 없습니다." />
      ) : (
        claims.map((c) => {
          const selected = selectedClaimId === c.claimPublicId;
          const used = c.status === 'REDEEMED';
          return (
            <Pressable key={c.claimPublicId} onPress={() => !used && setSelectedClaimId(c.claimPublicId)}>
              <Card style={selected ? { borderColor: COLORS.accent, borderWidth: 2 } : undefined}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' }}>{c.claimPublicId}</Text>
                  <Badge label={used ? '사용 완료' : '미사용'} tone={used ? 'neutral' : 'success'} />
                </View>
                <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 4 }}>
                  청구 {formatDateTime(c.claimedAt)}{c.redeemedAt ? ` · 사용 ${formatDateTime(c.redeemedAt)}` : ''}
                </Text>
              </Card>
            </Pressable>
          );
        })
      )}

      <View style={{ height: 8 }} />
      <FieldLabel>매장 공통 쿠폰 비밀번호</FieldLabel>
      <AppTextInput
        value={pin}
        onChangeText={setPin}
        placeholder="비밀번호 입력"
        keyboardType="number-pad"
        secureTextEntry
      />
      <PrimaryButton title="사용 처리하기" onPress={redeem} loading={busy} busyLabel="처리 중… (중복 방지)" />
      <View style={{ height: 10 }} />
      <SecondaryButton title="청구 목록 새로고침" onPress={load} disabled={busy} />
      <Text style={{ color: COLORS.faint, fontSize: 12, marginTop: 10, textAlign: 'center' }}>
        비밀번호는 설정에서 바꾼 매장 공용 비밀번호를 입력합니다. 같은 요청은 한 번만 처리됩니다.
      </Text>
    </ScrollView>
  );
}
