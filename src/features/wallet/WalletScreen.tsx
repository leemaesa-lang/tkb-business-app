import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View, type ScrollViewInstance } from 'react-native';
import { ApiError } from '../../api';
import { IdempotencyAttempt } from '../../api/idempotency';
import { useSession } from '../../store/sessionStore';
import {
  AppTextInput,
  Badge,
  Card,
  Chip,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  ErrorBanner,
  FieldLabel,
  LoadingView,
  NoticeDialog,
  NoticeCard,
  PrimaryButton,
  ScreenTitle,
  SecondaryButton,
  StatNumber,
  formatDateTime,
  formatWon,
} from '../../ui/components';
import { COLORS } from '../../ui/theme';
import { LineIcon } from '../../ui/icons';
import type { MerchantExtensionsApi } from '../../api/merchantExtensionsApi';
import {
  QUICK_CHARGE_AMOUNTS,
  SUBSCRIPTION_MAX_MONTHS,
  addQuickCharge,
  adSpendPercent,
  canInstallment,
  monthKey,
  partnerMonthlyAmount,
  shiftMonth,
  subscriptionTotal,
  validateChargeAmount,
  validatePartnerAccount,
  validateSubscriptionMonths,
} from '../../domain/wallet';
import type {
  AdSpendEntry,
  MerchantWalletDto,
  MerchantWalletLedgerDto,
  PartnerAccount,
  PartnerCommission,
  WalletSummary,
} from '../../types';

type SubTab = 'ad' | 'partner';
type PayMethod = 'card' | 'phone' | 'transfer';

const PAY_METHOD_LABEL: Record<PayMethod, string> = {
  card: '신용·체크카드',
  phone: '휴대폰 결제',
  transfer: '이체',
};

const CARD_GROUPS: { title: string; issuers: string[] }[] = [
  { title: '주요 카드사', issuers: ['국민카드', '신한카드', '삼성카드', '현대카드', '롯데카드', '하나카드'] },
  { title: '기타 국내 카드사', issuers: ['우리카드', '농협카드', '씨티카드', '기업카드'] },
  { title: '은행·전문 카드', issuers: ['케이뱅크', '카카오뱅크'] },
];

const BANKS = ['국민은행', '신한은행', '우리은행', '하나은행', '농협은행', '카카오뱅크'];
const SUBSCRIPTION_MONTH_OPTIONS = [1, 3, 6, 12, 24, 36];

function adKindLabel(kind: string): string {
  if (kind === 'NOTIFICATION') return '알림';
  if (kind === 'REDEEM') return '쿠폰 사용';
  if (kind === 'AD_EXPOSURE') return '광고 노출';
  if (kind === 'CHARGE') return '충전';
  return '광고비';
}

function monthLabel(month: string): string {
  const parts = month.split('-');
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return month;
  return `${y}년 ${m}월`;
}

export function WalletScreen() {
  const { extApi, selectedStore, storeEpoch, merchantApi } = useSession() as ReturnType<typeof useSession> & {
    merchantApi: MerchantExtensionsApi | null;
  };
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const [openTab, setOpenTab] = useState<SubTab | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [adSpend, setAdSpend] = useState<AdSpendEntry[]>([]);
  const [commissions, setCommissions] = useState<PartnerCommission[]>([]);
  const [partnerAccount, setPartnerAccount] = useState<PartnerAccount | null>(null);
  const [month, setMonth] = useState(() => monthKey(new Date().toISOString()));
  const [adExpanded, setAdExpanded] = useState(false);
  const [partnerExpanded, setPartnerExpanded] = useState(false);
  const [adFilter, setAdFilter] = useState('ALL');

  const [chargeText, setChargeText] = useState('');
  const [payMethod, setPayMethod] = useState<PayMethod>('card');
  const [selectedIssuer, setSelectedIssuer] = useState('국민카드');
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [tempMethod, setTempMethod] = useState<PayMethod>('card');
  const [tempIssuer, setTempIssuer] = useState('국민카드');
  const [registeredCard, setRegisteredCard] = useState<string | null>(null);
  const [subscriptionMode, setSubscriptionMode] = useState(false);
  const [subscriptionMonths, setSubscriptionMonths] = useState(3);
  const [charging, setCharging] = useState(false);
  const [confirmChargeOpen, setConfirmChargeOpen] = useState(false);
  const [notice, setNotice] = useState<{ title: string; message: string } | null>(null);
  const attempt = useMemo(() => new IdempotencyAttempt(), []);

  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [holderName, setHolderName] = useState('');
  const [accountAgreed, setAccountAgreed] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [savingAccount, setSavingAccount] = useState(false);

  const load = useCallback(async () => {
    if (!selectedStore) return;
    setLoading(true);
    setError(null);
    try {
      const [w, ads, coms, acct] = await Promise.all([
        extApi.getWalletSummary(selectedStore.storePublicId),
        extApi.listAdSpend(selectedStore.storePublicId, month),
        extApi.listPartnerCommissions(selectedStore.storePublicId),
        extApi.getPartnerAccount(selectedStore.storePublicId).catch(() => null),
      ]);
      setWallet(w);
      setAdSpend(ads);
      setCommissions(coms);
      setPartnerAccount(acct);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '지갑 정보를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [extApi, selectedStore, month]);

  useEffect(() => {
    if (!merchantApi) load();
  }, [load, storeEpoch, merchantApi]);

  const chargeAmount = useMemo(() => parseInt(chargeText.replace(/[^0-9]/g, ''), 10) || 0, [chargeText]);
  const chargeCheck = validateChargeAmount(chargeAmount);
  const showChargeError = chargeAmount > 0 && !chargeCheck.ok;
  const filteredAds = adFilter === 'ALL' ? adSpend : adSpend.filter((a) => a.kind === adFilter);
  const visibleAds = adExpanded ? filteredAds : filteredAds.slice(0, 1);
  const adKinds = useMemo(() => ['ALL', ...Array.from(new Set(adSpend.map((a) => a.kind)))], [adSpend]);
  const spendPercent = adSpendPercent(wallet?.monthAdSpend ?? 0);
  const partnerExpected = commissions.filter((c) => c.status === 'EXPECTED').reduce((s, c) => s + c.expectedAmount, 0);
  const visibleCommissions = partnerExpanded ? commissions : commissions.slice(0, 2);

  /** 거래 후 잔액: 최신 거래의 잔액을 현재 잔액으로 보고 거슬러 계산합니다(목업 표시용). */
  const balanceAfterById = useMemo(() => {
    const map = new Map<string, number>();
    let bal = wallet?.available ?? 0;
    adSpend.forEach((a, idx) => {
      if (idx === 0) {
        map.set(a.id, bal);
      } else {
        bal = bal - adSpend[idx - 1].amount;
        map.set(a.id, bal);
      }
    });
    return map;
  }, [adSpend, wallet]);

  function toggleTab(tab: SubTab) {
    const next = openTab === tab ? null : tab;
    setOpenTab(next);
    if (next) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
    }
  }

  function openPayModal() {
    setTempMethod(payMethod);
    setTempIssuer(selectedIssuer);
    setSubscriptionMode(false);
    setPayModalOpen(true);
  }

  function confirmPayModal() {
    setPayMethod(tempMethod);
    setSelectedIssuer(tempIssuer);
    setPayModalOpen(false);
  }

  function payMethodSummary(): string {
    if (payMethod === 'card') return `신용·체크카드 · ${selectedIssuer}`;
    if (payMethod === 'phone') return '휴대폰 결제';
    return '이체 (계좌이체)';
  }

  function registerCard() {
    setRegisteredCard(`${tempIssuer} **** **** **** 4242`);
    setNotice({
      title: '카드 등록 안내',
      message: '카드 등록은 정기구독에 쓸 빌링키 방식의 카드를 등록하는 별도 동작입니다. 카드번호·유효기간·보안코드는 결제 보안 창에서 입력하며 앱에 저장하지 않습니다. 이 미리보기에서는 실제 등록을 하지 않습니다.',
    });
  }

  function paySubscription() {
    const check = validateSubscriptionMonths(subscriptionMonths);
    if (!check.ok) {
      setNotice({ title: '기간을 확인해 주세요', message: check.reason ?? '구독 기간을 확인해 주세요.' });
      return;
    }
    setPayModalOpen(false);
    setNotice({
      title: '정기 구독 선결제',
      message: `${subscriptionMonths}개월 · 총 ${formatWon(subscriptionTotal(subscriptionMonths))} 선결제가 접수되었습니다. 선택 기간을 한 번에 선결제하며 자동 재청구는 하지 않습니다. 이 미리보기에서는 실제 결제가 이뤄지지 않았습니다.`,
    });
  }

  function confirmCharge() {
    if (charging) return;
    if (!chargeCheck.ok) {
      setError(chargeCheck.reason ?? '금액을 확인해 주세요.');
      return;
    }
    setError(null);
    setConfirmChargeOpen(true);
  }

  async function doCharge() {
    if (!selectedStore || charging) return;
    setCharging(true);
    setError(null);
    try {
      const updated = await extApi.chargeWallet(selectedStore.storePublicId, chargeAmount, attempt.current());
      attempt.reset();
      setWallet(updated);
      setChargeText('');
      setConfirmChargeOpen(false);
      setNotice({
        title: '충전 완료',
        message: `${formatWon(chargeAmount)}이(가) 사용 가능 충전금에 반영되었습니다. 이 충전은 미리보기 목업 안에서만 처리되며 실제 결제는 이뤄지지 않았습니다.`,
      });
      const ads = await extApi.listAdSpend(selectedStore.storePublicId, month);
      setAdSpend(ads);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '충전에 실패했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setCharging(false);
    }
  }

  async function saveAccount() {
    if (!selectedStore || savingAccount) return;
    const check = validatePartnerAccount({ bankName, accountNumber, holderName, agreed: accountAgreed });
    if (!check.ok) {
      setAccountError(check.reason ?? '계좌 정보를 확인해 주세요.');
      return;
    }
    setAccountError(null);
    setSavingAccount(true);
    try {
      const saved = await extApi.savePartnerAccount(selectedStore.storePublicId, { bankName, accountNumber, holderName });
      setPartnerAccount(saved);
      setNotice({
        title: '파트너 정산 계좌 저장',
        message: '계좌가 저장되었습니다. 저장 직후에는 미인증 상태이며, 별도 계좌 검증 후 정산에 사용됩니다.',
      });
    } catch (e) {
      setAccountError(e instanceof ApiError ? e.message : '계좌 저장에 실패했습니다.');
    } finally {
      setSavingAccount(false);
    }
  }

  const chargeButtonTitle = payMethod === 'transfer' ? '계좌이체 결제창 열기' : '충전하기';

  if (merchantApi) return <MerchantWalletReadOnly merchantApi={merchantApi} />;

  return (
    <ScrollView ref={scrollRef} style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <ScreenTitle title="정산/지갑" subtitle="충전금·광고비·파트너 수당을 한눈에 확인하세요." />
      <View style={{ height: 12 }} />
      <ErrorBanner message={error} />

      {loading ? (
        <LoadingView />
      ) : !wallet ? (
        <View style={{ backgroundColor: COLORS.surface, borderRadius: 16, borderWidth: 1, borderColor: COLORS.cardBorder, padding: 16 }}>
          <Text style={{ color: COLORS.sub, fontSize: 12, fontWeight: '700' }}>사용 가능 충전금</Text>
          <Text style={{ color: COLORS.text, fontSize: 22, fontWeight: '800', marginTop: 6 }}>확인 불가</Text>
          <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 4 }}>실제 계정 잔액을 가져오지 못하면 금액 대신 확인 불가로 표시합니다.</Text>
          <View style={{ height: 1, backgroundColor: COLORS.divider, marginVertical: 12 }} />
          <Text style={{ color: COLORS.faint, fontSize: 12 }}>발행 잠금 충전금 · 확인 불가</Text>
          <View style={{ marginTop: 12 }}>
            <SecondaryButton title="새로고침" onPress={load} />
          </View>
        </View>
      ) : (
        <>
          {/* 잔액 카드 */}
          <View style={{ backgroundColor: COLORS.surface, borderRadius: 16, borderWidth: 1, borderColor: COLORS.accent, padding: 16, marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Text style={{ color: COLORS.sub, fontSize: 12, fontWeight: '700' }}>사용 가능 충전금</Text>
              <Badge label="즉시 사용 가능" tone="accent" />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 6 }}>
              <StatNumber value={wallet.available.toLocaleString('ko-KR')} size={30} color={COLORS.accent} />
              <Text style={{ color: COLORS.accent, fontSize: 16, fontWeight: '800' }}>원</Text>
            </View>
            <Text style={{ color: COLORS.faint, fontSize: 12, marginTop: 4, lineHeight: 18 }}>결제 충전금 중 지금 사용할 수 있는 금액입니다.</Text>
            <View style={{ height: 1, backgroundColor: COLORS.divider, marginVertical: 12 }} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: COLORS.faint, fontSize: 12 }} numberOfLines={1}>이벤트 지급금액</Text>
                <StatNumber value={formatWon(wallet.eventBalance)} size={15} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: COLORS.faint, fontSize: 12 }} numberOfLines={1}>발행 잠금 충전금</Text>
                <StatNumber value={formatWon(wallet.locked)} size={15} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: COLORS.faint, fontSize: 12 }} numberOfLines={1}>이번 달 광고비</Text>
                <StatNumber value={formatWon(wallet.monthAdSpend)} size={15} />
              </View>
            </View>
            <Text style={{ color: COLORS.faint, fontSize: 12, marginTop: 8, lineHeight: 18 }}>쿠폰 발행에 배정되어 잠긴 금액입니다.</Text>
            <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 4, lineHeight: 18 }}>이벤트 지급금액은 광고비·비용 발생 시 가장 먼저 차감됩니다.</Text>
            <Text style={{ color: COLORS.faint, fontSize: 12, marginTop: 10 }}>{wallet.pinFeeGuide}</Text>
            <Text style={{ color: COLORS.faint, fontSize: 12, marginTop: 4, lineHeight: 18 }}>잠긴 금액은 사용 가능 잔액에 합쳐서 표시하지 않습니다.</Text>
          </View>

          {/* 충전 */}
          <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '700', marginTop: 14, marginBottom: 8 }}>충전하기</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
            {QUICK_CHARGE_AMOUNTS.map((amt) => (
              <View key={amt} style={{ flex: 1, minWidth: 0 }}>
                <SecondaryButton
                  title={amt === 50000 ? '5만 원' : '10만 원'}
                  onPress={() => setChargeText(String(addQuickCharge(chargeAmount, amt)))}
                />
              </View>
            ))}
          </View>
          <FieldLabel>기타 금액 직접 입력</FieldLabel>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <AppTextInput
                value={chargeAmount > 0 ? chargeAmount.toLocaleString('ko-KR') : ''}
                onChangeText={(v) => setChargeText(v.replace(/[^0-9]/g, ''))}
                keyboardType="number-pad"
                placeholder="최소 50,000원부터 입력해 주세요"
              />
            </View>
            {chargeAmount > 0 ? (
              <Pressable onPress={() => setChargeText('')} style={{ minHeight: 50, minWidth: 64, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: COLORS.cardBorder, backgroundColor: COLORS.card, paddingHorizontal: 12 }}>
                <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' }}>초기화</Text>
              </Pressable>
            ) : null}
          </View>
          {showChargeError ? (
            <Text style={{ color: COLORS.danger, fontSize: 13, marginTop: -6, marginBottom: 10 }}>{chargeCheck.reason}</Text>
          ) : null}

          <FieldLabel>결제 수단</FieldLabel>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <View style={{ flex: 1, minWidth: 0, minHeight: 48, justifyContent: 'center', backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, paddingHorizontal: 14 }}>
              <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' }} numberOfLines={1}>{payMethodSummary()}</Text>
            </View>
            <Pressable onPress={openPayModal} style={{ minHeight: 48, minWidth: 64, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: COLORS.accent, backgroundColor: COLORS.accentSoft, paddingHorizontal: 14 }}>
              <Text style={{ color: COLORS.accent, fontSize: 14, fontWeight: '800' }}>변경</Text>
            </Pressable>
          </View>
          {chargeAmount > 0 && chargeCheck.ok ? (
            <Text style={{ color: COLORS.sub, fontSize: 13, marginBottom: 10 }}>
              충전 요약: {formatWon(chargeAmount)} · {payMethodSummary()}
            </Text>
          ) : null}
          <PrimaryButton title={chargeButtonTitle} onPress={confirmCharge} loading={charging} busyLabel="결제 처리 중… (중복 방지)" />
          <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 8 }}>
            결제 수단을 정한 뒤에는 관리 창을 닫고, 이 충전하기 버튼을 눌러야 충전이 시작됩니다. 이 미리보기에서는 실제 결제창이 열리지 않고 목업 안에서만 처리됩니다.
          </Text>

          {/* 접이식 탭 */}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 22, marginBottom: 12 }}>
            {(['ad', 'partner'] as SubTab[]).map((tab) => {
              const selected = openTab === tab;
              return (
                <Pressable
                  key={tab}
                  onPress={() => toggleTab(tab)}
                  style={{ flex: 1, minWidth: 0, minHeight: 52, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? COLORS.accentSoft : COLORS.card, borderColor: selected ? COLORS.accent : COLORS.cardBorder, paddingHorizontal: 8 }}
                >
                  <Text style={{ color: selected ? COLORS.accent : COLORS.sub, fontSize: 14, fontWeight: '800' }} numberOfLines={1}>
                    {tab === 'ad' ? '이번 달 광고비' : '파트너 영업수당'}
                  </Text>
                  {selected ? <View style={{ width: 36, height: 3, borderRadius: 2, backgroundColor: COLORS.accent, marginTop: 6 }} /> : null}
                </Pressable>
              );
            })}
          </View>

          {openTab === 'ad' ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <Pressable onPress={() => setMonth((m) => shiftMonth(m, -1))} style={monthBtn} accessibilityLabel="이전 달"><LineIcon name="chevronLeft" size={18} color={COLORS.text} /></Pressable>
                <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700' }}>{monthLabel(month)}</Text>
                <Pressable onPress={() => setMonth((m) => shiftMonth(m, 1))} style={monthBtn} accessibilityLabel="다음 달"><LineIcon name="chevronRight" size={18} color={COLORS.text} /></Pressable>
              </View>

              <Card>
                <View style={{ flexDirection: 'row' }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ color: COLORS.faint, fontSize: 12 }}>이번 달 광고비 총액</Text>
                    <StatNumber value={formatWon(wallet.monthAdSpend)} size={18} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ color: COLORS.faint, fontSize: 12 }}>사용 가능 충전금</Text>
                    <StatNumber value={formatWon(wallet.available)} size={18} />
                  </View>
                </View>
                <View style={{ marginTop: 14 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ color: COLORS.sub, fontSize: 13, fontWeight: '700' }}>광고비 소진율</Text>
                    <Text style={{ color: COLORS.accent, fontSize: 13, fontWeight: '800' }}>{spendPercent}%</Text>
                  </View>
                  <View style={{ height: 10, borderRadius: 5, backgroundColor: COLORS.bgElevated, borderWidth: 1, borderColor: COLORS.cardBorder, marginTop: 8, overflow: 'hidden' }}>
                    <View style={{ width: `${spendPercent}%`, height: '100%', backgroundColor: COLORS.accent }} />
                  </View>
                  <Text style={{ color: COLORS.faint, fontSize: 12, marginTop: 6 }}>기준 120,000원 대비 비율이며 100%를 넘으면 100%로 표시됩니다.</Text>
                </View>
              </Card>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                {adKinds.map((k) => (
                  <Chip key={k} label={k === 'ALL' ? '전체' : adKindLabel(k)} selected={adFilter === k} onPress={() => setAdFilter(k)} />
                ))}
              </View>

              <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '700', marginBottom: 8 }}>광고비 내역</Text>
              {filteredAds.length === 0 ? (
                <View style={{ backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 16, padding: 16, marginBottom: 10 }}>
                  <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700' }}>이번 달 광고비 내역이 없어요</Text>
                  <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 19, marginTop: 6 }}>핀 인증 사용 기록과 충전 기록이 이곳에 표시됩니다.</Text>
                </View>
              ) : (
                <>
                  {visibleAds.map((a) => (
                    <Card key={a.id}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '600', flex: 1 }} numberOfLines={2}>{a.title}</Text>
                        <Text style={{ color: a.amount < 0 ? COLORS.danger : COLORS.success, fontSize: 14, fontWeight: '700' }}>
                          {a.amount < 0 ? '-' : '+'}{formatWon(Math.abs(a.amount))}
                        </Text>
                      </View>
                      <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 4 }}>{formatDateTime(a.occurredAt)} · {adKindLabel(a.kind)}</Text>
                      <Text style={{ color: COLORS.faint, fontSize: 12, marginTop: 2 }}>
                        거래 후 잔액 {formatWon(balanceAfterById.get(a.id) ?? wallet.available)}
                      </Text>
                    </Card>
                  ))}
                  {filteredAds.length > 1 ? (
                    <Pressable onPress={() => setAdExpanded((v) => !v)} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ color: COLORS.accent, fontSize: 14, fontWeight: '700' }}>
                        {adExpanded ? '내역 접기' : `전체 내역 보기 (${filteredAds.length}건)`}
                      </Text>
                    </Pressable>
                  ) : null}
                </>
              )}
            </>
          ) : null}

          {openTab === 'partner' ? (
            <>
              <Card>
                <Text style={{ color: COLORS.faint, fontSize: 12 }}>이번 달 정산 예정 수당</Text>
                <StatNumber value={formatWon(partnerExpected)} size={24} color={COLORS.accent} />
                <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 6 }}>매월 10일 등록 계좌로 입금됩니다.</Text>
              </Card>

              <Card>
                <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700' }}>수당 산정 안내</Text>
                <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 20, marginTop: 6 }}>
                  내가 연결한 회원이 월 10,000원 정기구독을 이용하는 동안 구독료의 20%를 매월 지급합니다. 회원 한 명당 월 {formatWon(partnerMonthlyAmount(1))}이며, 다섯 명이 유지 중이면 월 {formatWon(partnerMonthlyAmount(5))}입니다. 회원이 구독을 해지하면 그 회원에 대한 수당 지급도 종료됩니다.
                </Text>
                <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 6 }}>이 안내는 제도 안내 문구이며, 실제 지급액 산정은 계정 연결 후 표시됩니다.</Text>
              </Card>

              <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '700', marginTop: 4, marginBottom: 8 }}>가맹점·회원 모집 수당 내역</Text>
              {commissions.length === 0 ? (
                <EmptyState icon="handshake" title="정산 내역이 없습니다" message="이번 달 정산 내역이 없습니다." />
              ) : (
                <>
                  {visibleCommissions.map((c) => (
                    <Card key={c.id}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700', flex: 1 }} numberOfLines={1}>{c.partnerName}</Text>
                        <Badge label={c.status === 'PAID' ? '입금 완료' : '예정'} tone={c.status === 'PAID' ? 'success' : 'warning'} />
                      </View>
                      <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 4 }}>
                        {c.status === 'PAID' ? `입금 완료 ${formatWon(c.paidAmount)}` : `예정액 ${formatWon(c.expectedAmount)}`}
                      </Text>
                      <Text style={{ color: COLORS.faint, fontSize: 12, marginTop: 2 }}>{formatDateTime(c.occurredAt)}</Text>
                    </Card>
                  ))}
                  {commissions.length > 2 ? (
                    <Pressable onPress={() => setPartnerExpanded((v) => !v)} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ color: COLORS.accent, fontSize: 14, fontWeight: '700' }}>
                        {partnerExpanded ? '내역 접기' : '전체 내역 보기'}
                      </Text>
                    </Pressable>
                  ) : null}
                </>
              )}

              <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '700', marginTop: 14, marginBottom: 8 }}>파트너 정산 계좌</Text>
              {partnerAccount ? (
                <Card>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700', flex: 1 }}>{partnerAccount.bankName} {partnerAccount.maskedAccountNumber}</Text>
                    <Badge label={partnerAccount.verified ? '인증됨' : '미인증'} tone={partnerAccount.verified ? 'success' : 'warning'} />
                  </View>
                  <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 6 }}>예금주 {partnerAccount.maskedHolderName}</Text>
                  <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 4 }}>저장 직후에는 미인증 상태입니다. 별도 계좌 검증 후 정산에 사용됩니다.</Text>
                </Card>
              ) : null}

              <FieldLabel>은행 선택</FieldLabel>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                {BANKS.map((b) => (
                  <Chip key={b} label={b} selected={bankName === b} onPress={() => setBankName(b)} />
                ))}
              </View>
              <FieldLabel>계좌번호</FieldLabel>
              <AppTextInput
                value={accountNumber}
                onChangeText={(v) => setAccountNumber(v.replace(/[^0-9]/g, '').slice(0, 20))}
                keyboardType="number-pad"
                placeholder="계좌번호 8~20자리"
              />
              <FieldLabel>예금주명</FieldLabel>
              <AppTextInput
                value={holderName}
                onChangeText={(v) => setHolderName(v.slice(0, 40))}
                placeholder="예금주명 2~40자"
              />
              <Pressable onPress={() => setAccountAgreed((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, marginBottom: 8 }}>
                <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 1, borderColor: accountAgreed ? COLORS.accent : COLORS.cardBorder, backgroundColor: accountAgreed ? COLORS.accent : COLORS.card, alignItems: 'center', justifyContent: 'center' }}>
                  {accountAgreed ? <LineIcon name="check" size={14} color="#fff" /> : null}
                </View>
                <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '600', flex: 1 }}>계좌 정보 저장에 동의합니다</Text>
              </Pressable>
              {accountError ? <Text style={{ color: COLORS.danger, fontSize: 13, marginBottom: 10 }}>{accountError}</Text> : null}
              <PrimaryButton title="파트너 정산 계좌 저장" onPress={() => void saveAccount()} loading={savingAccount} busyLabel="저장 중…" />
            </>
          ) : null}
        </>
      )}

      {/* 결제 수단 관리 창 */}
      <Modal visible={payModalOpen} transparent animationType="fade" onRequestClose={() => setPayModalOpen(false)}>
        <View style={{ flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 24 }}>
          <View style={{ backgroundColor: COLORS.surface, borderRadius: 20, borderWidth: 1, borderColor: COLORS.cardBorder, maxWidth: 430, width: '100%', alignSelf: 'center', maxHeight: '84%', overflow: 'hidden' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.cardBorder }}>
              <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '800', flex: 1 }}>결제 수단 관리</Text>
              <Pressable onPress={() => setPayModalOpen(false)} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="결제 수단 창 닫기">
                <LineIcon name="close" size={20} color={COLORS.sub} />
              </Pressable>
            </View>

            <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 14 }}>
              {(['card', 'phone', 'transfer'] as PayMethod[]).map((m) => {
                const selected = tempMethod === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => setTempMethod(m)}
                    style={{ flex: 1, minWidth: 0, minHeight: 48, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? COLORS.accentSoft : COLORS.card, borderColor: selected ? COLORS.accent : COLORS.cardBorder, paddingHorizontal: 6 }}
                  >
                    <Text style={{ color: selected ? COLORS.accent : COLORS.sub, fontSize: 14, fontWeight: '800' }} numberOfLines={1}>{PAY_METHOD_LABEL[m]}</Text>
                  </Pressable>
                );
              })}
            </View>

            <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 16 }}>
              {tempMethod === 'card' ? (
                <>
                  {CARD_GROUPS.map((group) => (
                    <View key={group.title} style={{ marginBottom: 14 }}>
                      <Text style={{ color: COLORS.faint, fontSize: 12, fontWeight: '700', marginBottom: 8 }}>{group.title}</Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        {group.issuers.map((issuer) => (
                          <Chip key={issuer} label={issuer} selected={tempIssuer === issuer} onPress={() => setTempIssuer(issuer)} />
                        ))}
                      </View>
                    </View>
                  ))}
                  <SecondaryButton title="카드 등록" onPress={registerCard} />
                  {registeredCard ? (
                    <View style={{ backgroundColor: COLORS.bgElevated, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, padding: 12, marginTop: 10 }}>
                      <Text style={{ color: COLORS.text, fontSize: 13, fontWeight: '700' }}>등록된 카드</Text>
                      <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 4 }}>{registeredCard}</Text>
                      <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 4 }}>정기구독용 카드 등록입니다. 일회 충전과는 별도 동작입니다.</Text>
                    </View>
                  ) : null}
                  <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 12 }}>
                    {canInstallment(chargeAmount)
                      ? '결제 총액이 50,000원 이상이라 할부 2~36개월을 선택할 수 있습니다. 실제 가능한 개월 수는 카드사에 따라 다를 수 있으며 결제 창에서 확인해 주세요.'
                      : '할부는 일시불이 기본입니다. 결제 총액이 50,000원 이상일 때 2~36개월 할부를 선택할 수 있습니다.'}
                  </Text>
                </>
              ) : null}

              {tempMethod === 'phone' ? (
                <View style={{ backgroundColor: COLORS.bgElevated, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, padding: 14 }}>
                  <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700' }}>휴대폰 결제로 충전합니다</Text>
                  <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 20, marginTop: 6 }}>충전 금액과 진행 상태는 결제 창에서 확인합니다. 이 미리보기에서는 실제 결제창이 열리지 않습니다.</Text>
                </View>
              ) : null}

              {tempMethod === 'transfer' ? (
                <View style={{ backgroundColor: COLORS.bgElevated, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, padding: 14 }}>
                  <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700' }}>계좌이체로 충전합니다</Text>
                  <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 20, marginTop: 6 }}>이체를 선택하면 지갑 화면의 충전 버튼이 계좌이체 결제창 열기로 바뀝니다.</Text>
                </View>
              ) : null}

              <View style={{ height: 1, backgroundColor: COLORS.divider, marginVertical: 18 }} />

              <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '800' }}>정기 구독 신청</Text>
              <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 20, marginTop: 6 }}>
                선택 기간을 한 번에 선결제하며 자동 재청구는 하지 않습니다. 카드 할부 개월 수와 구독 이용 기간은 별도로 선택합니다.
              </Text>
              <View style={{ marginTop: 12 }}>
                <SecondaryButton title={subscriptionMode ? '정기 구독 신청 선택됨' : '정기 구독 신청'} onPress={() => setSubscriptionMode(true)} />
              </View>
              {subscriptionMode ? (
                <View style={{ marginTop: 14 }}>
                  <Text style={{ color: COLORS.faint, fontSize: 12, fontWeight: '700', marginBottom: 8 }}>결제 기간 선택 (1~{SUBSCRIPTION_MAX_MONTHS}개월)</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {SUBSCRIPTION_MONTH_OPTIONS.map((m) => (
                      <Chip key={m} label={`${m}개월`} selected={subscriptionMonths === m} onPress={() => setSubscriptionMonths(m)} />
                    ))}
                  </View>
                  <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '800', marginTop: 14 }}>
                    총 {formatWon(subscriptionTotal(subscriptionMonths))}
                    <Text style={{ color: COLORS.sub, fontSize: 13, fontWeight: '600' }}> · 월 10,000원 × {subscriptionMonths}개월</Text>
                  </Text>
                </View>
              ) : null}
            </ScrollView>

            <View style={{ paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 1, borderTopColor: COLORS.cardBorder }}>
              {subscriptionMode ? (
                <PrimaryButton title="결제하기" onPress={paySubscription} />
              ) : (
                <PrimaryButton title="선택 완료" onPress={confirmPayModal} />
              )}
            </View>
          </View>
        </View>
      </Modal>

      <ConfirmDialog
        visible={confirmChargeOpen}
        title="충전 확인"
        message={`${formatWon(chargeAmount)}을(를) ${payMethodSummary()}으로 충전하시겠습니까? 공통 지갑 계약이 확인되지 않은 상태에서는 실제 결제 요청을 하지 않으며, 이 미리보기에서는 목업 잔액에만 반영됩니다.`}
        confirmLabel="결제하기"
        busy={charging}
        onCancel={() => { if (!charging) setConfirmChargeOpen(false); }}
        onConfirm={() => void doCharge()}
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

function MerchantWalletReadOnly({ merchantApi }: { merchantApi: MerchantExtensionsApi }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wallet, setWallet] = useState<MerchantWalletDto | null>(null);
  const [ledger, setLedger] = useState<MerchantWalletLedgerDto[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextWallet, nextLedger] = await Promise.all([
        merchantApi.getMerchantWallet(),
        merchantApi.listMerchantWalletLedger(),
      ]);
      setWallet(nextWallet);
      setLedger(nextLedger);
    } catch (e) {
      setError(e instanceof Error ? e.message : '지갑 정보를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [merchantApi]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <ScreenTitle title="정산/지갑" subtitle="서버 지갑과 원장 내역을 조회합니다." />
      <NoticeCard
        icon="wallet"
        title="읽기 전용"
        body="이 화면은 지갑 정보를 조회만 합니다. 충전·결제·PortOne 및 파트너 수당·지급 기능은 제공되지 않습니다."
      />

      {loading ? <LoadingView label="지갑과 원장 내역을 불러오는 중…" /> : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : wallet ? (
        <>
          <Card>
            <Text style={{ color: COLORS.faint, fontSize: 12, fontWeight: '700' }}>잔액</Text>
            <StatNumber value={String(wallet.balance)} size={30} color={COLORS.accent} />
            <RawField label="owner_role" value={wallet.owner_role} />
            <RawField label="owner_ref" value={wallet.owner_ref} />
            <RawField label="currency" value={wallet.currency} />
            <RawField label="updated_at" value={wallet.updated_at} />
          </Card>

          <Text style={{ color: COLORS.text, fontSize: 17, fontWeight: '800', marginTop: 8, marginBottom: 8 }}>
            원장 내역
          </Text>
          {ledger.length === 0 ? (
            <EmptyState title="원장 내역이 없습니다" message="서버에서 반환한 지갑 원장 항목이 없습니다." />
          ) : ledger.map((entry) => (
            <Card key={entry.id}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '800' }}>id {String(entry.id)}</Text>
                <Badge label={entry.entry_type} tone="info" />
              </View>
              <RawField label="amount" value={String(entry.amount)} />
              <RawField label="currency" value={entry.currency} />
              <RawField label="entry_type" value={entry.entry_type} />
              <RawField label="reference_id" value={entry.reference_id} />
              <RawField label="idempotency_key" value={entry.idempotency_key} />
              <RawField label="created_at" value={entry.created_at} />
              <RawField label="owner_role" value={entry.owner_role} />
              <RawField label="owner_ref" value={entry.owner_ref} />
            </Card>
          ))}
        </>
      ) : (
        <EmptyState title="지갑 정보를 확인할 수 없습니다" message="응답에 지갑 정보가 없습니다. 다시 조회해 주세요." actionLabel="다시 조회" onAction={() => void load()} />
      )}
    </ScrollView>
  );
}

function RawField({ label, value }: { label: string; value: string | number | null }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 6 }}>
      <Text style={{ width: 122, color: COLORS.faint, fontSize: 12, fontWeight: '700' }}>{label}</Text>
      <Text selectable style={{ flex: 1, color: COLORS.sub, fontSize: 13, lineHeight: 19 }}>{value === null ? 'null' : String(value)}</Text>
    </View>
  );
}

const monthBtn: import('react-native').ViewStyle = {
  width: 44,
  height: 44,
  borderRadius: 10,
  borderWidth: 1,
  borderColor: COLORS.cardBorder,
  backgroundColor: COLORS.card,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
};
