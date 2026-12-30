import React, { useMemo, useRef, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ApiError } from '../../api';
import { IdempotencyAttempt } from '../../api/idempotency';
import { useSession } from '../../store/sessionStore';
import {
  AppTextInput,
  Badge,
  Chip,
  ErrorBanner,
  FieldLabel,
  NoticeDialog,
  PrimaryButton,
  SecondaryButton,
  formatDate,
} from '../../ui/components';
import { COLORS, NUMERIC } from '../../ui/theme';
import { LineIcon } from '../../ui/icons';
import { COUPON_KIND_LABELS, couponPublishGate, couponTabKey, isAdultRestrictedBusiness, isMinorVisibleCoupon } from '../../domain/couponPolicy';
import {
  MAX_PHOTOS,
  photoCounter,
  videoCounter,
  canAddPhoto,
  canAddVideo,
  clampQuantity,
  planPickedPhotos,
  planPickedVideo,
} from '../../domain/couponMedia';
import {
  NATIONWIDE,
  NATIONWIDE_LABEL,
  REGION_TREE,
  districtWholeLabel,
  districtWholeSelected,
  districtPathsFor,
  leafLabel,
  regionChipLabel,
  regionSummary,
  removeRegion,
  resolveDefaultRegion,
  resolveRegionFromSelection,
  searchDongs,
  toggleDistrictWhole,
  toggleRegion,
} from '../../domain/regions';
import { timeOptions } from '../../domain/reservations';
import {
  AGE_BAND_OPTIONS,
  DESCRIPTION_MAX,
  REVIEW_CHANNEL_OPTIONS,
  TITLE_MAX,
  USAGE_TYPES,
  WEEKDAY_LABELS,
  ageBandsFromRange,
  ageBandsToRange,
  buildCalendar,
  calcDiscount,
  dateKeyOf,
  formatKoreanDate,
  polishDescription,
  suggestDescription,
  toggleAgeBand,
  toggleReviewChannel,
  validateDiscount,
  type UsageType,
} from '../../domain/couponForm';
import type { CouponCampaign, CouponKind } from '../../types';

const KINDS: CouponKind[] = ['DISCOUNT', 'EXPERIENCE', 'FREE_SHIPPING', 'ALWAYS_AD', 'SAME_DAY', 'JOB'];
const RADII = [1, 5, 10, 15];
const ALWAYS_AD_MONTHLY = 10000;

interface PhotoItem { id: string; uri: string; isRepresentative: boolean; }

function todayKey(offset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return dateKeyOf(d);
}

function won(n: number): string {
  return `${n.toLocaleString('ko-KR')}원`;
}

export function CouponFormScreen({
  initial,
  initialKind,
  onBack,
  onSaved,
}: {
  initial?: CouponCampaign | null;
  initialKind?: CouponKind;
  onBack: () => void;
  onSaved: () => void;
}) {
  const { extApi, selectedStore } = useSession();
  const isEdit = !!initial;
  const startKind: CouponKind = initial?.kind ?? initialKind ?? 'DISCOUNT';

  const [kind, setKind] = useState<CouponKind>(startKind);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [benefit, setBenefit] = useState(initial?.benefit ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [periodStart, setPeriodStart] = useState(initial?.periodStart ?? todayKey(0));
  const [periodEnd, setPeriodEnd] = useState(initial?.periodEnd ?? todayKey(30));
  const [quantity, setQuantity] = useState(initial?.quantity ?? 1);
  const [goalText, setGoalText] = useState(String(initial?.goal ?? 100));
  const [gender, setGender] = useState<'ALL' | 'MALE' | 'FEMALE'>(initial?.gender ?? 'ALL');
  const [ageBands, setAgeBands] = useState<string[]>(initial?.ageBands ?? ageBandsFromRange(initial?.ageMin, initial?.ageMax));
  const [excludeMinor, setExcludeMinor] = useState(initial?.excludeMinor ?? false);
  const [regions, setRegions] = useState<string[]>(initial?.regions ?? []);
  const [regionQuery, setRegionQuery] = useState('');
  const [regionSheetOpen, setRegionSheetOpen] = useState(false);
  const [regionSido, setRegionSido] = useState(REGION_TREE[0]?.name ?? '서울특별시');
  const [regionGu, setRegionGu] = useState(() => districtPathsFor(REGION_TREE[0]?.name ?? '서울특별시')[0] ?? '');
  const [storeProfileForRegion, setStoreProfileForRegion] = useState<import('../../types').StoreProfile | null>(null);
  const [regionDefaultLabel, setRegionDefaultLabel] = useState('');
  const [regionPickerOpen, setRegionPickerOpen] = useState<'SIDO' | 'GU' | null>(null);
  const [radiusKm, setRadiusKm] = useState(initial?.radiusKm ?? 3);
  const [normalPriceText, setNormalPriceText] = useState(initial?.normalPrice ? String(initial.normalPrice) : '');
  const [discountType, setDiscountType] = useState<'AMOUNT' | 'PERCENT'>(initial?.discountType ?? 'AMOUNT');
  const [discountValueText, setDiscountValueText] = useState(
    initial?.discountType === 'PERCENT' ? String(initial.discountRate ?? '') : String(initial?.discountAmount ?? ''),
  );
  const [serviceType, setServiceType] = useState(initial?.serviceType ?? '');
  const [reviewChannels, setReviewChannels] = useState<string[]>(
    initial?.reviewChannels ?? (initial?.reviewChannel ? [initial.reviewChannel] : []),
  );
  const [reviewChannelCustomOn, setReviewChannelCustomOn] = useState(false);
  const [reviewChannelCustom, setReviewChannelCustom] = useState('');
  const [reviewMission, setReviewMission] = useState(initial?.reviewMission ?? '');
  const [closeChoice, setCloseChoice] = useState<'TODAY' | 'TOMORROW'>(
    initial?.closeDate === todayKey(1) ? 'TOMORROW' : 'TODAY',
  );
  const [closeTime, setCloseTime] = useState(initial?.closeTime ?? '23:30');
  const [closeTimeOpen, setCloseTimeOpen] = useState(false);
  const [shippingProduct, setShippingProduct] = useState(initial?.shippingProduct ?? '');
  const [hourlyWageText, setHourlyWageText] = useState(initial?.hourlyWage ? String(initial.hourlyWage) : '');
  const [alwaysHiring, setAlwaysHiring] = useState(initial?.alwaysHiring ?? false);
  const [usageType, setUsageType] = useState<UsageType>(initial?.usageType ?? 'VISIT_TAKEOUT');
  const [alwaysExposure, setAlwaysExposure] = useState(initial?.alwaysExposure ?? false);
  const [alwaysGateOpen, setAlwaysGateOpen] = useState(false);
  const [photos, setPhotos] = useState<PhotoItem[]>(
    initial ? Array.from({ length: initial.photoCount }, (_, i) => ({ id: `p-${i}`, uri: `mock-photo-${i}`, isRepresentative: i === 0 })) : [],
  );
  const [videoCount, setVideoCount] = useState(initial?.videoCount ?? 0);
  const [videoUri, setVideoUri] = useState<string | null>(null);
  const [mediaPicking, setMediaPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ title: string; message: string } | null>(null);
  const [calendarTarget, setCalendarTarget] = useState<'START' | 'END' | 'JOB_END' | null>(null);
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth() + 1);
  const attempt = useMemo(() => new IdempotencyAttempt(), []);

  const times = useMemo(() => timeOptions(), []);

  const normalPrice = parseInt(normalPriceText.replace(/[^0-9]/g, ''), 10) || 0;
  const discountValue = parseInt(discountValueText.replace(/[^0-9]/g, ''), 10) || 0;
  const calc = calcDiscount(normalPrice, discountType, discountValue);
  const goal = clampQuantity(parseInt(goalText.replace(/[^0-9]/g, ''), 10) || 0);

  const isJob = kind === 'JOB';
  const isAlwaysAd = kind === 'ALWAYS_AD';
  const isSameDay = kind === 'SAME_DAY';
  const isExperience = kind === 'EXPERIENCE';
  const isFreeShipping = kind === 'FREE_SHIPPING';
  const showUsage = !isExperience && !isJob;
  const showRegion = !isSameDay;
  const showCalendarDates = !isSameDay && !isAlwaysAd;
  const showDiscountInput = kind === 'DISCOUNT' || (isAlwaysAd && serviceType === '할인 혜택');
  const showSameDayDiscount = isSameDay;
  const tabKey = couponTabKey(kind);
  const kindLabel = COUPON_KIND_LABELS[kind];
  const titleLabel = isJob ? '공고 제목' : isAlwaysAd ? '혜택 제목' : '쿠폰 제목';
  const descriptionLabel = isAlwaysAd ? '혜택 설명' : '쿠폰 설명';
  const quantityLabel = isJob ? '모집 인원' : isExperience ? '모집 수량' : isFreeShipping ? '발송 수량' : '쿠폰 발행 수량';

  const publishGate = couponPublishGate({ kind, isEdit });
  const submitLabel = isEdit
    ? isAlwaysAd ? '모임 상시 혜택 저장하기' : '변경 사항 저장'
    : isJob
      ? '알바 공고 내기'
      : isAlwaysAd
        ? '모임 상시 혜택 등록하기'
        : publishGate.open ? '쿠폰 발행하기' : '공통 API 확인 필요';

  const repPhoto = photos.find((p) => p.isRepresentative) ?? photos[0];
  const calendarCells = useMemo(() => buildCalendar(calYear, calMonth), [calYear, calMonth]);
  const calendarValue = calendarTarget === 'START' ? periodStart : periodEnd;
  const calendarTitle = calendarTarget === 'START' ? '사용 시작일' : isJob ? '모집 종료일' : '사용 종료일';

  function openCalendar(target: 'START' | 'END' | 'JOB_END') {
    const value = target === 'START' ? periodStart : periodEnd;
    const base = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date();
    setCalYear(base.getFullYear());
    setCalMonth(base.getMonth() + 1);
    setCalendarTarget(target);
  }

  function shiftCalendarMonth(delta: number) {
    const d = new Date(calYear, calMonth - 1 + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth() + 1);
  }

  function pickCalendarDate(dateKey: string) {
    if (!calendarTarget) return;
    if ((calendarTarget === 'END' || calendarTarget === 'JOB_END') && periodStart && dateKey < periodStart) {
      setNotice({ title: '날짜를 확인해 주세요', message: '종료일은 시작일보다 앞선 날짜를 선택할 수 없습니다.' });
      return;
    }
    if (calendarTarget === 'START') setPeriodStart(dateKey);
    else setPeriodEnd(dateKey);
    setCalendarTarget(null);
  }

  async function openMediaLibrary(mediaTypes: ImagePicker.MediaType[]): Promise<boolean> {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setNotice({
          title: '사진 보관함 권한이 필요합니다',
          message: '사진과 영상을 선택하려면 휴대폰 설정에서 사진 보관함 접근을 허용해 주세요.',
        });
        return false;
      }
      return true;
    } catch {
      setNotice({
        title: '보관함을 열 수 없습니다',
        message: '사진 보관함을 열지 못했습니다. 잠시 후 다시 시도해 주세요.',
      });
      return false;
    }
  }

  async function addPhoto() {
    if (mediaPicking) return;
    if (!canAddPhoto(photos.length)) { setNotice({ title: '사진 개수 초과', message: `사진은 최대 ${MAX_PHOTOS}장까지 등록할 수 있습니다.` }); return; }
    if (!(await openMediaLibrary(['images']))) return;
    setMediaPicking(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: MAX_PHOTOS - photos.length,
        quality: 0.8,
      });
      if (result.canceled || !result.assets?.length) return;
      const plan = planPickedPhotos(photos.length, result.assets);
      if (plan.accepted.length === 0) {
        setNotice({ title: '사진을 선택해 주세요', message: '사진 보관함에서 사진만 선택할 수 있습니다.' });
        return;
      }
      const stamp = Date.now();
      setPhotos((prev) => {
        const next = [
          ...prev,
          ...plan.accepted.map((asset, index) => ({
            id: `p-${stamp}-${index}`,
            uri: asset.uri,
            isRepresentative: prev.length === 0 && index === 0,
          })),
        ];
        if (next.length > 0 && !next.some((p) => p.isRepresentative)) {
          next[0] = { ...next[0], isRepresentative: true };
        }
        return next.slice(0, MAX_PHOTOS);
      });
      if (plan.rejectedCount > 0) {
        setNotice({ title: '사진 개수 초과', message: `사진은 최대 ${MAX_PHOTOS}장까지 등록할 수 있습니다.` });
      }
    } catch {
      setNotice({
        title: '사진을 가져오지 못했습니다',
        message: '선택한 사진을 불러오지 못했습니다. 다시 시도해 주세요.',
      });
    } finally {
      setMediaPicking(false);
    }
  }
  function removePhoto(id: string) {
    setPhotos((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (next.length > 0 && !next.some((p) => p.isRepresentative)) next[0] = { ...next[0], isRepresentative: true };
      return next;
    });
  }
  function setRepresentative(id: string) {
    setPhotos((prev) => prev.map((p) => ({ ...p, isRepresentative: p.id === id })));
  }
  function movePhoto(id: string, dir: -1 | 1) {
    setPhotos((prev) => {
      const idx = prev.findIndex((p) => p.id === id);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  }
  async function addVideo() {
    if (mediaPicking) return;
    const currentCheck = canAddVideo(videoCount);
    if (!currentCheck.ok) { setNotice({ title: '영상 등록 불가', message: currentCheck.reason ?? '' }); return; }
    if (!(await openMediaLibrary(['videos']))) return;
    setMediaPicking(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        allowsMultipleSelection: false,
        quality: 0.8,
      });
      if (result.canceled || !result.assets?.length) return;
      const plan = planPickedVideo(videoCount, result.assets[0]);
      if (!plan.ok) {
        setNotice({ title: '영상 등록 불가', message: plan.reason ?? '선택한 영상을 확인해 주세요.' });
        return;
      }
      setVideoUri(result.assets[0].uri);
      setVideoCount(1);
    } catch {
      setNotice({
        title: '영상을 가져오지 못했습니다',
        message: '선택한 영상을 불러오지 못했습니다. 다시 시도해 주세요.',
      });
    } finally {
      setMediaPicking(false);
    }
  }

  function onAssist() {
    if (!title.trim()) {
      setNotice({ title: '제목을 먼저 입력해 주세요', message: '제목을 입력하면 설명 문구를 제안해 드립니다.' });
      return;
    }
    if (description.trim()) setDescription(polishDescription(description));
    else setDescription(suggestDescription(title, benefit, kindLabel).slice(0, DESCRIPTION_MAX));
  }

  function onExcludeMinorChange(v: boolean) {
    setExcludeMinor(v);
    if (v) setAgeBands((prev) => prev.filter((b) => b !== '10대'));
  }

  function onAlwaysExposureChange(v: boolean) {
    if (v && !alwaysExposure) {
      setAlwaysGateOpen(true);
      return;
    }
    setAlwaysExposure(v);
  }

  function applyRegionDefault(sido: string, gu: string, label: string) {
    setRegionSido(sido);
    setRegionGu(gu);
    setRegionDefaultLabel(label);
  }

  async function openRegionSheet() {
    setRegionQuery('');
    setRegionPickerOpen(null);
    // 1) 이미 선택한 지역이 있으면 그 위치를 먼저 보여줍니다.
    const fromSelection = resolveRegionFromSelection(regions);
    if (fromSelection) {
      applyRegionDefault(fromSelection.sido, fromSelection.gu, fromSelection.full);
      setRegionSheetOpen(true);
      return;
    }
    // 2) 현재 선택된 매장 프로필 주소를 기본값으로 합니다.
    let profile = storeProfileForRegion;
    const storeId = selectedStore?.storePublicId;
    if (storeId && (!profile || profile.storePublicId !== storeId)) {
      try {
        profile = await extApi.getStoreProfile(storeId);
        setStoreProfileForRegion(profile);
      } catch {
        profile = null;
      }
    }
    const fromStore = resolveDefaultRegion(profile);
    if (fromStore) {
      applyRegionDefault(fromStore.sido, fromStore.gu, fromStore.full);
      setRegionSheetOpen(true);
      return;
    }
    // 3) 매장 주소가 없으면 현재 위치(웹 미리보기에서는 브라우저 위치)를 확인합니다.
    const fromCurrent = await resolveCurrentRegion();
    if (fromCurrent) {
      applyRegionDefault(fromCurrent.sido, fromCurrent.gu, fromCurrent.full);
      setRegionSheetOpen(true);
      return;
    }
    // 4) 아무 정보도 없을 때만 첫 시·도로 엽니다. (서울 고정 아님)
    const firstSido = REGION_TREE[0]?.name ?? '서울특별시';
    applyRegionDefault(firstSido, districtPathsFor(firstSido)[0] ?? '', '');
    setRegionSheetOpen(true);
  }

  async function resolveCurrentRegion(): Promise<import('../../domain/regions').DefaultRegion | null> {
    try {
      const nav = (globalThis as { navigator?: { geolocation?: { getCurrentPosition: (ok: (p: { coords: { latitude: number; longitude: number } }) => void, err?: () => void, opt?: object) => void } } }).navigator;
      const geo = nav?.geolocation;
      if (!geo) return null;
      const pos = await new Promise<{ latitude: number; longitude: number } | null>((resolve) => {
        geo.getCurrentPosition(
          (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
          () => resolve(null),
          { timeout: 4000 },
        );
      });
      if (!pos) return null;
      // 좌표를 주소 문장으로 바꾸는 서비스 없이 행정구역만 추정하지 않습니다.
      // 매장 주소가 없을 때는 위치 권한 확인만 하고 기본값은 첫 시·도로 둡니다.
      void pos;
      return null;
    } catch {
      return null;
    }
  }

  const qtyTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  function stopQtyRepeat() {
    if (qtyTimer.current) { clearInterval(qtyTimer.current); qtyTimer.current = null; }
  }
  function stepQuantity(delta: number) {
    setGoalText((prev) => String(clampQuantity((parseInt(prev.replace(/[^0-9]/g, ''), 10) || 0) + delta)));
  }
  function startQtyRepeat(delta: number) {
    stepQuantity(delta);
    stopQtyRepeat();
    qtyTimer.current = setInterval(() => stepQuantity(delta), 120);
  }

  async function save() {
    if (saving) return;
    const gate = couponPublishGate({ kind, isEdit });
    if (!gate.open) {
      setNotice({ title: '공통 API 확인 필요', message: gate.reason ?? '공통 쿠폰 API 계약이 아직 확인되지 않았습니다.' });
      return;
    }
    if (!title.trim()) { setError(isJob ? '공고 제목을 입력해 주세요.' : '쿠폰 제목을 입력해 주세요.'); return; }
    if (showRegion && regions.length === 0) { setError('대상 지역을 한 곳 이상 선택해 주세요.'); return; }
    if (showDiscountInput || showSameDayDiscount) {
      const check = validateDiscount(normalPrice, discountType, discountValue);
      if (!check.ok) { setError(check.reason ?? '할인 정보를 확인해 주세요.'); return; }
    }
    if (showCalendarDates && periodEnd && periodStart && periodEnd < periodStart) {
      setError('종료일은 시작일보다 빠를 수 없습니다.');
      return;
    }
    if (isJob && !alwaysHiring && !periodEnd) { setError('모집 종료일을 선택해 주세요.'); return; }
    if (isExperience) {
      const channels = reviewChannelCustomOn ? (reviewChannelCustom.trim() ? [reviewChannelCustom.trim()] : []) : reviewChannels;
      if (channels.length === 0) { setError('리뷰 채널을 선택해 주세요.'); return; }
    }
    setSaving(true);
    setError(null);
    const ageRange = ageBandsToRange(ageBands);
    const channels = reviewChannelCustomOn
      ? (reviewChannelCustom.trim() ? [reviewChannelCustom.trim()] : [])
      : reviewChannels;
    const payload: Partial<CouponCampaign> = {
      storePublicId: selectedStore?.storePublicId,
      kind,
      title: title.trim(),
      benefit: benefit.trim() || undefined,
      description: description.trim() || undefined,
      periodStart: isSameDay ? todayKey(closeChoice === 'TODAY' ? 0 : 1) : isAlwaysAd ? undefined : periodStart.trim() || undefined,
      periodEnd: isSameDay
        ? todayKey(closeChoice === 'TODAY' ? 0 : 1)
        : isAlwaysAd
          ? undefined
          : isJob && alwaysHiring
            ? undefined
            : periodEnd.trim() || undefined,
      quantity: clampQuantity(quantity),
      goal,
      remaining: goal,
      radiusKm: isSameDay ? initial?.radiusKm ?? 2 : radiusKm,
      gender,
      ageMin: ageRange.ageMin,
      ageMax: ageRange.ageMax,
      ageBands: ageBands.includes('전체') ? undefined : ageBands,
      excludeMinor,
      regions: isSameDay ? [] : regions,
      photoCount: photos.length,
      videoCount,
      usageType: showUsage ? usageType : undefined,
      normalPrice: showDiscountInput || showSameDayDiscount || isFreeShipping ? normalPrice || undefined : undefined,
      discountType: showDiscountInput || showSameDayDiscount ? discountType : undefined,
      discountAmount: showDiscountInput || showSameDayDiscount
        ? discountType === 'AMOUNT' ? discountValue || undefined : calc.discountAmount || undefined
        : undefined,
      discountRate: showDiscountInput || showSameDayDiscount
        ? discountType === 'PERCENT' ? discountValue || undefined : calc.rate || undefined
        : undefined,
      serviceType: isAlwaysAd ? serviceType || undefined : undefined,
      alwaysExposure: isAlwaysAd ? alwaysExposure : undefined,
      reviewChannel: isExperience ? channels.join(', ') || undefined : undefined,
      reviewChannels: isExperience ? channels : undefined,
      reviewMission: isExperience ? reviewMission.trim() || undefined : undefined,
      closeDate: isSameDay ? todayKey(closeChoice === 'TODAY' ? 0 : 1) : undefined,
      closeTime: isSameDay ? closeTime : undefined,
      shippingProduct: isFreeShipping ? shippingProduct.trim() || undefined : undefined,
      hourlyWage: isJob ? parseInt(hourlyWageText.replace(/[^0-9]/g, ''), 10) || undefined : undefined,
      alwaysHiring: isJob ? alwaysHiring : undefined,
      idempotencyKey: isEdit ? undefined : attempt.current(),
    };
    try {
      if (isEdit && initial) await extApi.updateCampaign(initial.id, payload, initial.storePublicId);
      else await extApi.createCampaign(payload);
      attempt.reset();
      onSaved();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'CONFLICT') {
        attempt.reset();
        onSaved();
        return;
      }
      setError(e instanceof ApiError ? e.message : '저장에 실패했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  }


  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.cardBorder, backgroundColor: COLORS.bgElevated }}>
        <Pressable onPress={onBack} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}>
          <LineIcon name="chevronLeft" size={20} color={COLORS.accent} />
        </Pressable>
        <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '800' as const, flex: 1, textAlign: 'center' }}>
          {isEdit ? '쿠폰 수정' : isJob ? '알바 공고 작성' : '쿠폰 상세 작성'}
        </Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
        <ErrorBanner message={error} />

        <FieldLabel>쿠폰 유형</FieldLabel>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
          {KINDS.map((k) => (
            <View key={k} style={{ width: '31.5%' }}>
              <Chip label={COUPON_KIND_LABELS[k]} selected={kind === k} onPress={() => setKind(k)} flex={1} textSize={13} />
            </View>
          ))}
        </View>
        <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 17, marginBottom: 14 }}>
          {tabKey === 'job'
            ? '알바 공고는 쿠폰과 별도로 저장되며, 알바 공고 탭과 알바 지원자 화면에 함께 표시됩니다.'
            : tabKey === 'experience'
              ? '체험단 쿠폰은 쿠폰 형식의 혜택 기록입니다. 별도 체험단 모집 지원자 화면과도 같은 캠페인으로 연결됩니다.'
              : '발행 쿠폰으로 저장되며, 발행 쿠폰 탭과 사용 처리 화면에 함께 표시됩니다.'}
        </Text>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <Text style={{ color: COLORS.text, fontSize: 13, fontWeight: '700' as const }}>대표 사진</Text>
          <Pressable
            onPress={addPhoto}
            disabled={mediaPicking}
            accessibilityLabel="사진 보관함에서 사진 선택"
            style={{ minHeight: 44, minWidth: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 12, borderRadius: 11, borderWidth: 1, borderColor: COLORS.accent, backgroundColor: COLORS.accentSoft, opacity: mediaPicking ? 0.55 : 1 }}
          >
            <LineIcon name="photo" size={18} color={COLORS.accent} />
            <Text style={{ color: COLORS.accent, fontSize: 13, fontWeight: '700' as const }}>{mediaPicking ? '미디어 준비 중…' : '+ 추가/편집'}</Text>
          </Pressable>
        </View>
        {photos.length === 0 ? (
          <Pressable
            onPress={addPhoto}
            disabled={mediaPicking}
            accessibilityLabel="사진 보관함 열기"
            style={{ height: 132, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: COLORS.cardBorder, backgroundColor: COLORS.bgElevated, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}
          >
            <LineIcon name="photo" size={30} color={COLORS.sub} />
            <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 8 }}>사진 보관함에서 사진을 선택해 주세요</Text>
          </Pressable>
        ) : (
          <>
            {repPhoto ? (
              <View style={{ height: 170, borderRadius: 14, backgroundColor: COLORS.surface, borderWidth: 2, borderColor: COLORS.accent, marginBottom: 8, overflow: 'hidden' }}>
                {repPhoto.uri.startsWith('http') || repPhoto.uri.startsWith('data:') || repPhoto.uri.startsWith('file:') || repPhoto.uri.startsWith('blob:') || repPhoto.uri.startsWith('content:') ? (
                  <Image source={{ uri: repPhoto.uri }} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} resizeMode="cover" />
                ) : (
                  <View style={{ flex: 1, backgroundColor: COLORS.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <LineIcon name="photo" size={34} color={COLORS.accent} />
                  </View>
                )}
                <View style={{ position: 'absolute', top: 10, left: 10 }}>
                  <Badge label="대표" tone="accent" />
                </View>
                <Pressable
                  onPress={() => removePhoto(repPhoto.id)}
                  accessibilityLabel="대표 사진 삭제"
                  style={{ position: 'absolute', top: 8, right: 8, width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface, borderRadius: 22, borderWidth: 1, borderColor: COLORS.cardBorder }}
                >
                  <LineIcon name="close" size={16} color={COLORS.danger} />
                </Pressable>
                <View style={{ position: 'absolute', left: 12, right: 12, bottom: 10, backgroundColor: COLORS.surface, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, opacity: 0.92 }}>
                  <Text style={{ color: COLORS.text, fontSize: 13, fontWeight: '700' as const }}>대표 사진</Text>
                  <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 2 }}>작은 미리보기를 누르면 대표 사진이 바뀝니다.</Text>
                </View>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
              {photos.map((p, idx) => (
                <View
                  key={p.id}
                  style={{
                    width: 76, height: 100, backgroundColor: COLORS.card, borderRadius: 12,
                    borderWidth: p.isRepresentative ? 2 : 1, borderColor: p.isRepresentative ? COLORS.accent : COLORS.cardBorder,
                    padding: 6, justifyContent: 'space-between', overflow: 'hidden',
                  }}
                >
                  <Pressable onPress={() => setRepresentative(p.id)} accessibilityLabel={`${idx + 1}번 사진 대표로 지정`} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: 8 }}>
                    {p.uri.startsWith('http') || p.uri.startsWith('data:') || p.uri.startsWith('file:') || p.uri.startsWith('blob:') || p.uri.startsWith('content:') ? (
                      <Image source={{ uri: p.uri }} style={{ width: 64, height: 56 }} resizeMode="cover" />
                    ) : (
                      <LineIcon name={p.isRepresentative ? 'star' : 'photo'} size={24} color={p.isRepresentative ? COLORS.accent : COLORS.sub} />
                    )}
                    <Text style={{ color: p.isRepresentative ? COLORS.accent : COLORS.sub, fontSize: 12, fontWeight: '700' as const, marginTop: 4 }}>
                      {p.isRepresentative ? '대표' : `${idx + 1}번 사진`}
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => removePhoto(p.id)} style={{ minHeight: 32, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ color: COLORS.danger, fontSize: 12, fontWeight: '700' as const }}>삭제</Text>
                  </Pressable>
                </View>
              ))}
              {canAddPhoto(photos.length) ? (
                <Pressable onPress={addPhoto} disabled={mediaPicking} accessibilityLabel="사진 보관함에서 사진 추가" style={{ width: 76, height: 100, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: COLORS.cardBorder, backgroundColor: COLORS.bgElevated, alignItems: 'center', justifyContent: 'center', opacity: mediaPicking ? 0.55 : 1 }}>
                  <Text style={{ color: COLORS.accent, fontSize: 20, fontWeight: '700' as const }}>+</Text>
                  <Text style={{ color: COLORS.sub, fontSize: 12 }}>사진 추가</Text>
                </Pressable>
              ) : null}
            </View>
            {isJob && photos.length > 1 ? (
              <Text style={{ color: COLORS.faint, fontSize: 12, marginBottom: 8 }}>공고 사진 순서는 작은 미리보기 순서대로 표시됩니다. 대표 사진은 미리보기를 눌러 지정하세요.</Text>
            ) : null}
          </>
        )}
        <Text style={{ color: COLORS.faint, fontSize: 12, marginBottom: 6 }}>
          {mediaPicking ? '미디어 준비 중…' : `${photoCounter(photos.length)} · 최대 ${MAX_PHOTOS}장까지 등록할 수 있습니다.`}
        </Text>
        {!isJob ? (
          <View style={{ marginBottom: 14 }}>
            <Text style={{ color: COLORS.faint, fontSize: 12, marginBottom: 6 }}>{videoCounter(videoCount)} (30초 이내)</Text>
            {videoCount > 0 ? (
              <View style={{ backgroundColor: COLORS.card, borderRadius: 12, borderWidth: 1, borderColor: COLORS.cardBorder, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: COLORS.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <LineIcon name="photo" size={24} color={COLORS.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: COLORS.text, fontSize: 13, fontWeight: '700' as const }}>영상 미리보기</Text>
                  <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 2 }}>재생 가능 · 30초 이내</Text>
                </View>
                <Pressable onPress={() => { setVideoCount(0); setVideoUri(null); }} accessibilityLabel="영상 삭제" style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: COLORS.danger, fontSize: 13, fontWeight: '700' as const }}>삭제</Text>
                </Pressable>
              </View>
            ) : (
              <SecondaryButton title={mediaPicking ? '미디어 준비 중…' : '영상 보관함에서 영상 추가 (30초 이내)'} onPress={addVideo} />
            )}
          </View>
        ) : null}

        <FieldLabel>{titleLabel}</FieldLabel>
        <AppTextInput
          value={title}
          onChangeText={(v) => setTitle(v.slice(0, TITLE_MAX))}
          placeholder={isJob ? '공고 제목을 입력하세요' : isAlwaysAd ? '예: 모임 혜택 제목' : '쿠폰 제목을 입력하세요'}
        />
        <Text style={{ color: COLORS.faint, fontSize: 12, marginBottom: 12, textAlign: 'right', ...NUMERIC }}>{title.length}/{TITLE_MAX}자</Text>

        {showUsage ? (
          <>
            <FieldLabel>이용 방식</FieldLabel>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
              {USAGE_TYPES.map((u) => (
                <Chip key={u.key} label={u.label} selected={usageType === u.key} onPress={() => setUsageType(u.key)} flex={1} textSize={13} />
              ))}
            </View>
          </>
        ) : null}

        <FieldLabel>{descriptionLabel}</FieldLabel>
        <AppTextInput
          value={description}
          onChangeText={(v) => setDescription(v.slice(0, DESCRIPTION_MAX))}
          placeholder={isJob ? '근무 내용, 시간, 지원 방법 등을 입력하세요' : '사용 조건이나 혜택 내용을 적어 주세요'}
          multiline
          style={{ minHeight: 84, height: undefined }}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <Pressable onPress={onAssist} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 }}>
            <Text style={{ color: COLORS.accent, fontSize: 14, fontWeight: '700' as const }}>
              {description.trim() ? '문구 다듬기' : '문구 추천'}
            </Text>
          </Pressable>
          <Text style={{ color: COLORS.faint, fontSize: 12, ...NUMERIC }}>{description.length}/{DESCRIPTION_MAX}자</Text>
        </View>

        {kind === 'DISCOUNT' ? (
          <>
            <FieldLabel>할인 방식</FieldLabel>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              <Chip label="할인 금액" selected={discountType === 'AMOUNT'} onPress={() => setDiscountType('AMOUNT')} flex={1} />
              <Chip label="할인율" selected={discountType === 'PERCENT'} onPress={() => setDiscountType('PERCENT')} flex={1} />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <FieldLabel>정상 가격</FieldLabel>
                <AppTextInput value={normalPriceText} onChangeText={(v) => setNormalPriceText(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" placeholder="정상 가격 (원)" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <FieldLabel>{discountType === 'AMOUNT' ? '할인 금액 (원)' : '할인율 (%)'}</FieldLabel>
                <AppTextInput value={discountValueText} onChangeText={(v) => setDiscountValueText(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" placeholder={discountType === 'AMOUNT' ? '할인 금액' : '할인율'} />
              </View>
            </View>
            {normalPrice > 0 && discountValue > 0 ? (
              <Text style={{ color: COLORS.accent, fontSize: 13, marginBottom: 12, ...NUMERIC }}>
                할인율 {calc.rate}% · 할인 금액 {won(calc.discountAmount)} · 손님 혜택가 {won(calc.consumerPrice)}
              </Text>
            ) : null}
          </>
        ) : null}

        {isSameDay ? (
          <>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <FieldLabel>정상 가격</FieldLabel>
                <AppTextInput value={normalPriceText} onChangeText={(v) => setNormalPriceText(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" placeholder="정상 가격 (원)" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <FieldLabel>할인 금액 (원)</FieldLabel>
                <AppTextInput value={discountValueText} onChangeText={(v) => setDiscountValueText(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" placeholder="할인 금액" />
              </View>
            </View>
            {normalPrice > 0 && discountValue > 0 ? (
              <Text style={{ color: COLORS.accent, fontSize: 13, marginBottom: 12, ...NUMERIC }}>
                할인율 {calc.rate}% · 할인 금액 {won(calc.discountAmount)} · 손님 혜택가 {won(calc.consumerPrice)}
              </Text>
            ) : null}
            <FieldLabel>마감일</FieldLabel>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              <Chip label="오늘 마감 (1일)" selected={closeChoice === 'TODAY'} onPress={() => setCloseChoice('TODAY')} flex={1} textSize={13} />
              <Chip label="내일 마감 (2일)" selected={closeChoice === 'TOMORROW'} onPress={() => setCloseChoice('TOMORROW')} flex={1} textSize={13} />
            </View>
            <FieldLabel>마감 시간 (30분 단위)</FieldLabel>
            <View style={{ marginBottom: 12, zIndex: 20 }}>
              <Pressable
                onPress={() => setCloseTimeOpen((prev) => !prev)}
                style={{ minHeight: 52, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, backgroundColor: COLORS.surface, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6 }}
                accessibilityLabel="마감 시간 선택"
              >
                <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' as const, flex: 1, ...NUMERIC }}>{closeTime}</Text>
                <LineIcon name="chevronDown" size={16} color={COLORS.sub} />
              </Pressable>
              {closeTimeOpen ? (
                <View style={{ borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, backgroundColor: COLORS.surface, padding: 8, marginTop: 8 }}>
                  <ScrollView style={{ maxHeight: 240 }} nestedScrollEnabled>
                    {times.map((t) => {
                      const active = closeTime === t;
                      return (
                        <Pressable
                          key={t}
                          onPress={() => { setCloseTime(t); setCloseTimeOpen(false); }}
                          style={{ minHeight: 44, justifyContent: 'center', borderRadius: 8, paddingHorizontal: 10, backgroundColor: active ? COLORS.accentSoft : 'transparent' }}
                        >
                          <Text style={{ color: active ? COLORS.accent : COLORS.text, fontSize: 14, fontWeight: active ? '800' as const : '600' as const, ...NUMERIC }}>{t}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null}
            </View>
            <Text style={{ color: COLORS.sub, fontSize: 13, marginBottom: 12 }}>
              마감일 {formatDate(todayKey(closeChoice === 'TODAY' ? 0 : 1))} {closeTime}까지 · 매장 행정동과 매장 반경 {initial?.radiusKm ?? 2}킬로미터를 기준으로 취급합니다.
            </Text>
          </>
        ) : null}

        {isExperience ? (
          <>
            <FieldLabel>제공 혜택</FieldLabel>
            <AppTextInput value={benefit} onChangeText={setBenefit} placeholder="예: 신메뉴 무료 체험" />
            <FieldLabel>리뷰 채널</FieldLabel>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              {REVIEW_CHANNEL_OPTIONS.map((ch) => (
                <Chip
                  key={ch}
                  label={`${reviewChannels.includes(ch) && !reviewChannelCustomOn ? '✓ ' : ''}${ch}`}
                  selected={reviewChannels.includes(ch) && !reviewChannelCustomOn}
                  onPress={() => { setReviewChannelCustomOn(false); setReviewChannels((prev) => toggleReviewChannel(prev, ch)); }}
                />
              ))}
              <Chip
                label={`${reviewChannelCustomOn ? '✓ ' : ''}직접 입력`}
                selected={reviewChannelCustomOn}
                onPress={() => setReviewChannelCustomOn((v) => !v)}
              />
            </View>
            {reviewChannelCustomOn ? (
              <AppTextInput value={reviewChannelCustom} onChangeText={setReviewChannelCustom} placeholder="직접 입력한 채널명" />
            ) : null}
            <FieldLabel>리뷰 미션</FieldLabel>
            <AppTextInput value={reviewMission} onChangeText={setReviewMission} placeholder="예: 사진 3장 이상과 해시태그를 넣어 솔직한 리뷰 작성" multiline style={{ minHeight: 64, height: undefined }} />
          </>
        ) : null}

        {isFreeShipping ? (
          <>
            <View style={{ backgroundColor: COLORS.accentSoft, borderRadius: 12, borderWidth: 1, borderColor: COLORS.accent, padding: 12, marginBottom: 14 }}>
              <Text style={{ color: COLORS.accent, fontSize: 14, fontWeight: '800' as const }}>본사 무료 타겟 발송</Text>
              <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 19, marginTop: 4 }}>
                무료 쿠폰을 본사에서 무료로 타겟팅해 발송합니다.
              </Text>
            </View>
            <FieldLabel>발송 상품명</FieldLabel>
            <AppTextInput value={shippingProduct} onChangeText={setShippingProduct} placeholder="무료로 발송할 상품명" />
            <FieldLabel>정상 가격</FieldLabel>
            <AppTextInput value={normalPriceText} onChangeText={(v) => setNormalPriceText(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" placeholder="정상 가격 (원)" />
            <Text style={{ color: COLORS.accent, fontSize: 13, marginBottom: 12, ...NUMERIC }}>
              할인율 100% · 손님 결제금액 {won(0)}
            </Text>
          </>
        ) : null}

        {isAlwaysAd ? (
          <>
            <FieldLabel>모임 혜택 방식</FieldLabel>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              <Chip label="할인 혜택" selected={serviceType === '할인 혜택'} onPress={() => setServiceType('할인 혜택')} flex={1} />
              <Chip label="서비스 제공" selected={serviceType === '서비스 제공'} onPress={() => setServiceType('서비스 제공')} flex={1} />
            </View>
            {serviceType === '할인 혜택' ? (
              <>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <FieldLabel>정상 가격</FieldLabel>
                    <AppTextInput value={normalPriceText} onChangeText={(v) => setNormalPriceText(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" placeholder="정상 가격 (원)" />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <FieldLabel>할인 금액 (원)</FieldLabel>
                    <AppTextInput value={discountValueText} onChangeText={(v) => setDiscountValueText(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" placeholder="할인 금액" />
                  </View>
                </View>
                {normalPrice > 0 && discountValue > 0 ? (
                  <Text style={{ color: COLORS.accent, fontSize: 13, marginBottom: 12, ...NUMERIC }}>
                    할인율 {calc.rate}% · 할인 금액 {won(calc.discountAmount)} · 혜택가 {won(calc.consumerPrice)}
                  </Text>
                ) : null}
              </>
            ) : serviceType === '서비스 제공' ? (
              <>
                <FieldLabel>모임 제공 혜택</FieldLabel>
                <AppTextInput value={benefit} onChangeText={setBenefit} placeholder="예: 모임 공간 무료 대관" />
              </>
            ) : null}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 10 }}>
              <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '600' as const, flex: 1, lineHeight: 20 }}>
                소비자 앱 동네 모임/소모임 제휴 매장 리스트에 상시 노출하기
              </Text>
              <Switch value={alwaysExposure} onValueChange={onAlwaysExposureChange} trackColor={{ false: COLORS.cardBorder, true: COLORS.accent }} thumbColor="#FFFFFF" />
            </View>
            <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 17, marginBottom: 12 }}>
              상시 노출은 매장별 월 {won(ALWAYS_AD_MONTHLY)} 정회원 구독이 유효한 동안 설정할 수 있습니다.
            </Text>
          </>
        ) : null}

        {isJob ? (
          <>
            <FieldLabel>알바 시급 (원)</FieldLabel>
            <AppTextInput value={hourlyWageText} onChangeText={(v) => setHourlyWageText(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" placeholder="시급 (원)" />
            <FieldLabel>공고일</FieldLabel>
            <Text style={{ color: COLORS.sub, fontSize: 14, marginBottom: 12 }}>{formatDate(todayKey(0))} (오늘 날짜로 표시됩니다)</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '600' as const }}>상시 채용</Text>
              <Switch value={alwaysHiring} onValueChange={setAlwaysHiring} trackColor={{ false: COLORS.cardBorder, true: COLORS.accent }} thumbColor="#FFFFFF" />
            </View>
            {alwaysHiring ? <Text style={{ color: COLORS.faint, fontSize: 12, marginBottom: 12 }}>상시 채용으로 진행합니다. 모집 종료일이 없습니다.</Text> : null}
          </>
        ) : null}

        {!isExperience && !isAlwaysAd && !isFreeShipping ? (
          <>
            <FieldLabel>혜택 문구</FieldLabel>
            <AppTextInput value={benefit} onChangeText={setBenefit} placeholder="예: 아메리카노 1잔 무료" />
          </>
        ) : null}

        <Text style={{ color: COLORS.accent, fontSize: 13, lineHeight: 19, marginBottom: 12 }}>
          주요 음료는 별도 추가 금액은 현장에서 결제하셔야 합니다.
        </Text>

        {showCalendarDates ? (
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
            <View style={{ flex: 1 }}>
              <FieldLabel>사용 시작일</FieldLabel>
              <Pressable onPress={() => openCalendar('START')} style={{ minHeight: 50, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, backgroundColor: COLORS.inputBg, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <LineIcon name="calendar" size={18} color={COLORS.accent} />
                <Text style={{ color: COLORS.text, fontSize: 14, flex: 1 }} numberOfLines={1}>{formatKoreanDate(periodStart)}</Text>
                <LineIcon name="chevronDown" size={14} color={COLORS.sub} />
              </Pressable>
            </View>
            {!isJob || !alwaysHiring ? (
              <View style={{ flex: 1 }}>
                <FieldLabel>{isJob ? '모집 종료일' : '사용 종료일'}</FieldLabel>
                <Pressable onPress={() => openCalendar(isJob ? 'JOB_END' : 'END')} style={{ minHeight: 50, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, backgroundColor: COLORS.inputBg, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <LineIcon name="calendar" size={18} color={COLORS.accent} />
                  <Text style={{ color: COLORS.text, fontSize: 14, flex: 1 }} numberOfLines={1}>{formatKoreanDate(periodEnd)}</Text>
                  <LineIcon name="chevronDown" size={14} color={COLORS.sub} />
                </Pressable>
              </View>
            ) : null}
          </View>
        ) : null}

        {!isSameDay && !isAlwaysAd ? (
          <>
            <FieldLabel>대상 반경</FieldLabel>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
              {RADII.map((r) => (
                <Chip key={r} label={`${r}킬로미터`} selected={radiusKm === r} onPress={() => setRadiusKm(r)} flex={1} textSize={13} />
              ))}
            </View>
          </>
        ) : null}

        {showRegion ? (
          <>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              <View style={{ flex: 1, backgroundColor: COLORS.accentSoft, borderRadius: 12, borderWidth: 1, borderColor: COLORS.accent, padding: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <LineIcon name="pin" size={14} color={COLORS.accent} />
                  <Text style={{ color: COLORS.accent, fontSize: 12, fontWeight: '800' as const }}>대상 지역</Text>
                </View>
                <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 2 }}>쿠폰을 보여줄 지역</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: COLORS.bgElevated, borderRadius: 12, borderWidth: 1, borderColor: COLORS.cardBorder, padding: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <LineIcon name="pin" size={14} color={COLORS.info} />
                  <Text style={{ color: COLORS.info, fontSize: 12, fontWeight: '800' as const }}>매장 위치</Text>
                </View>
                <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 2 }}>주소·지도 (설정에서 관리)</Text>
              </View>
            </View>
            <FieldLabel>대상 지역 선택</FieldLabel>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              {regions.length === 0 ? (
                <Text style={{ color: COLORS.sub, fontSize: 13 }}>선택한 지역이 여기에 표시돼요.</Text>
              ) : (
                regions.map((r) => (
                  <Pressable key={r} onPress={() => setRegions((prev) => removeRegion(prev, r))} style={{ minHeight: 44, justifyContent: 'center', backgroundColor: COLORS.accentSoft, borderRadius: 999, paddingHorizontal: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Text style={{ color: COLORS.accent, fontSize: 13, fontWeight: '600' as const }}>{regionChipLabel(r)}</Text><LineIcon name="close" size={13} color={COLORS.accent} /></View>
                  </Pressable>
                ))
              )}
            </View>
            <Pressable
              onPress={openRegionSheet}
              style={{ minHeight: 50, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, backgroundColor: COLORS.inputBg, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 }}
            >
              <LineIcon name="pin" size={18} color={COLORS.accent} />
              <Text style={{ color: COLORS.text, fontSize: 14, flex: 1 }} numberOfLines={1}>
                {regionSummary(regions)}
              </Text>
              <LineIcon name="chevronDown" size={14} color={COLORS.sub} />
            </Pressable>
            <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginBottom: 12 }}>
              동·읍·면은 여러 곳을 선택할 수 있고, ‘전국’은 단독으로 적용돼요.
            </Text>
          </>
        ) : (
          <Text style={{ color: COLORS.sub, fontSize: 13, marginBottom: 14 }}>
            대상 지역은 매장에 등록된 행정동과 매장 반경을 기준으로 합니다.
          </Text>
        )}

        <FieldLabel>성별</FieldLabel>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
          <Chip label="전체" selected={gender === 'ALL'} onPress={() => setGender('ALL')} flex={1} />
          <Chip label="여성" selected={gender === 'FEMALE'} onPress={() => setGender('FEMALE')} flex={1} />
          <Chip label="남성" selected={gender === 'MALE'} onPress={() => setGender('MALE')} flex={1} />
        </View>

        <FieldLabel>연령대</FieldLabel>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
          {AGE_BAND_OPTIONS.map((label) => {
            const blocked = label === '10대' && excludeMinor;
            return (
              <Chip
                key={label}
                label={label}
                selected={ageBands.includes(label)}
                onPress={() => { if (!blocked) setAgeBands((prev) => toggleAgeBand(prev, label, excludeMinor)); }}
                textSize={13}
              />
            );
          })}
        </View>
        <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 17, marginBottom: 10 }}>
          연령대는 여러 개를 함께 선택할 수 있고, 전체를 고르면 다른 연령대와 함께 선택되지 않습니다.
        </Text>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '600' as const }}>미성년자 제외</Text>
          <Switch value={excludeMinor} onValueChange={onExcludeMinorChange} trackColor={{ false: COLORS.cardBorder, true: COLORS.accent }} thumbColor="#FFFFFF" />
        </View>
        {excludeMinor ? (
          <Text style={{ color: COLORS.faint, fontSize: 12, marginBottom: 12 }}>미성년자에게 쿠폰이 보이지 않도록 설정합니다. 10대는 선택할 수 없습니다.</Text>
        ) : null}

        {storeProfileForRegion && isAdultRestrictedBusiness(storeProfileForRegion) && !isMinorVisibleCoupon({ ...storeProfileForRegion, excludeMinor }) ? (
          <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 17, marginBottom: 12 }}>
            현재 매장은 성인 제한 업종으로 등록되어 있어 이 쿠폰·체험단·알바는 미성년자에게 노출되지 않습니다.
          </Text>
        ) : null}

        <FieldLabel>{quantityLabel}</FieldLabel>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <View style={{ flex: 1 }}>
            <AppTextInput
              value={goalText}
              onChangeText={(v) => setGoalText(v.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              placeholder="100"
              style={{ marginBottom: 0 }}
            />
          </View>
          <Text style={{ color: COLORS.sub, fontSize: 14 }}>개</Text>
          <View style={{ gap: 4 }}>
            <Pressable
              onPressIn={() => startQtyRepeat(1)}
              onPressOut={stopQtyRepeat}
              style={{ width: 44, height: 26, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 8, backgroundColor: COLORS.card, alignItems: 'center', justifyContent: 'center' }}
            >
              <LineIcon name="chevronUp" size={14} color={COLORS.text} />
            </Pressable>
            <Pressable
              onPressIn={() => startQtyRepeat(-1)}
              onPressOut={stopQtyRepeat}
              style={{ width: 44, height: 26, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 8, backgroundColor: COLORS.card, alignItems: 'center', justifyContent: 'center' }}
            >
              <LineIcon name="chevronDown" size={14} color={COLORS.text} />
            </Pressable>
          </View>
          <Badge label={isJob ? '알바 공고' : COUPON_KIND_LABELS[kind]} tone="accent" />
        </View>
        <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 17, marginBottom: 16 }}>
          쿠폰당 1,000원 기준으로 필요한 금액은 {won(goal * 1000)}입니다. 공통 원장 계약이 확인되지 않아 실제 잔액 조회·차감은 하지 않습니다.
          매장 공용 쿠폰 비밀번호는 이 화면에서 입력하지 않습니다.
        </Text>
      </ScrollView>

      <View style={{ flexDirection: 'row', gap: 8, padding: 16, borderTopWidth: 1, borderTopColor: COLORS.cardBorder, backgroundColor: COLORS.bgElevated }}>
        <View style={{ flex: 1 }}>
          <SecondaryButton title="취소" onPress={onBack} disabled={saving} />
        </View>
        <View style={{ flex: 2 }}>
          <PrimaryButton title={submitLabel} onPress={save} loading={saving} disabled={!publishGate.open} busyLabel="저장 중…" />
        </View>
      </View>

      <Modal visible={!!calendarTarget} transparent animationType="fade" onRequestClose={() => setCalendarTarget(null)}>
        <Pressable style={{ flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'center', paddingHorizontal: 16 }} onPress={() => setCalendarTarget(null)}>
          <Pressable onPress={() => undefined} style={{ backgroundColor: COLORS.surface, borderRadius: 16, borderWidth: 1, borderColor: COLORS.cardBorder, padding: 16 }}>
            <Text style={{ color: COLORS.text, fontSize: 17, fontWeight: '800' as const }}>쿠폰 사용 기간</Text>
            <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 2 }}>{calendarTitle} 선택 중</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 12 }}>
              <Pressable onPress={() => shiftCalendarMonth(-1)} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
                <LineIcon name="chevronLeft" size={18} color={COLORS.accent} />
              </Pressable>
              <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '800' as const, ...NUMERIC }}>{calYear}년 {calMonth}월</Text>
              <Pressable onPress={() => shiftCalendarMonth(1)} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
                <LineIcon name="chevronRight" size={18} color={COLORS.accent} />
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', marginBottom: 6 }}>
              {WEEKDAY_LABELS.map((d, i) => (
                <Text key={d} style={{ flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '700' as const, color: i === 0 ? COLORS.danger : i === 6 ? COLORS.info : COLORS.sub }}>{d}</Text>
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {calendarCells.map((cell, idx) => {
                if (!cell) return <View key={`empty-${idx}`} style={{ width: '14.2857%', height: 44 }} />;
                const selected = cell.dateKey === calendarValue;
                const blockedEnd = (calendarTarget === 'END' || calendarTarget === 'JOB_END') && periodStart && cell.dateKey < periodStart;
                return (
                  <Pressable
                    key={cell.dateKey}
                    onPress={() => pickCalendarDate(cell.dateKey)}
                    style={{ width: '14.2857%', height: 44, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? COLORS.accent : 'transparent', borderWidth: cell.isToday && !selected ? 1 : 0, borderColor: COLORS.accent }}>
                      <Text style={{ fontSize: 14, fontWeight: selected ? '800' as const : '600' as const, color: selected ? COLORS.onAccent : blockedEnd ? COLORS.faint : cell.isSunday || cell.isHoliday ? COLORS.danger : cell.isSaturday ? COLORS.info : COLORS.text }}>
                        {cell.day}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              <View style={{ flex: 1 }}>
                <SecondaryButton title="오늘" onPress={() => pickCalendarDate(todayKey(0))} />
              </View>
              <View style={{ flex: 1 }}>
                <PrimaryButton title="닫기" onPress={() => setCalendarTarget(null)} />
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={regionSheetOpen} transparent animationType="slide" onRequestClose={() => setRegionSheetOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'flex-end' }} onPress={() => setRegionSheetOpen(false)}>
          <Pressable onPress={() => undefined} style={{ backgroundColor: COLORS.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderColor: COLORS.cardBorder, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 16, maxHeight: '92%' }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: COLORS.faint, fontSize: 12, fontWeight: '800' as const }}>쿠폰 타겟팅</Text>
                <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '800' as const, marginTop: 2 }}>대상 지역 선택</Text>
                <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 19, marginTop: 3 }}>시·도와 구·군을 바꿔가며 여러 지역을 담을 수 있어요.</Text>
                {regionDefaultLabel ? (
                  <Text style={{ color: COLORS.accent, fontSize: 13, lineHeight: 19, marginTop: 4 }}>현재 매장 주소 기준: {regionDefaultLabel}</Text>
                ) : null}
              </View>
              <Pressable onPress={() => setRegionSheetOpen(false)} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="닫기">
                <LineIcon name="close" size={20} color={COLORS.sub} />
              </Pressable>
            </View>

            <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10, zIndex: 30 }}>
                <View style={{ flex: 1 }}>
                  <FieldLabel>시·도</FieldLabel>
                  <Pressable
                    onPress={() => setRegionPickerOpen((prev) => (prev === 'SIDO' ? null : 'SIDO'))}
                    style={{ minHeight: 52, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, backgroundColor: COLORS.surface, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6 }}
                    accessibilityLabel="시·도 선택"
                  >
                    <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' as const, flex: 1 }} numberOfLines={1}>
                      {regions.includes(NATIONWIDE) ? NATIONWIDE_LABEL : regionSido}
                    </Text>
                    <LineIcon name="chevronDown" size={16} color={COLORS.sub} />
                  </Pressable>
                </View>
                <View style={{ flex: 1 }}>
                  <FieldLabel>시·군·구</FieldLabel>
                  <Pressable
                    onPress={() => {
                      if (regions.includes(NATIONWIDE)) return;
                      setRegionPickerOpen((prev) => (prev === 'GU' ? null : 'GU'));
                    }}
                    style={{ minHeight: 52, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, backgroundColor: COLORS.surface, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6, opacity: regions.includes(NATIONWIDE) ? 0.45 : 1 }}
                    accessibilityLabel="시·군·구 선택"
                  >
                    <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' as const, flex: 1 }} numberOfLines={1}>
                      {regions.includes(NATIONWIDE) ? '전국 전체' : regionGu || '시·군·구 선택'}
                    </Text>
                    <LineIcon name="chevronDown" size={16} color={COLORS.sub} />
                  </Pressable>
                </View>
              </View>

              {regionPickerOpen === 'SIDO' ? (
                <View style={{ borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, backgroundColor: COLORS.surface, padding: 8, marginBottom: 10, zIndex: 20 }}>
                  <ScrollView style={{ maxHeight: 240 }} nestedScrollEnabled>
                    <Pressable
                      onPress={() => { setRegions((prev) => toggleRegion(prev, NATIONWIDE)); setRegionPickerOpen(null); }}
                      style={{ minHeight: 44, justifyContent: 'center', borderRadius: 8, paddingHorizontal: 10, backgroundColor: regions.includes(NATIONWIDE) ? COLORS.accentSoft : 'transparent' }}
                    >
                      <Text style={{ color: regions.includes(NATIONWIDE) ? COLORS.accent : COLORS.text, fontSize: 14, fontWeight: regions.includes(NATIONWIDE) ? '800' as const : '600' as const }}>{NATIONWIDE_LABEL}</Text>
                    </Pressable>
                    {REGION_TREE.map((s) => {
                      const active = !regions.includes(NATIONWIDE) && regionSido === s.name;
                      return (
                        <Pressable
                          key={s.name}
                          onPress={() => {
                            setRegionSido(s.name);
                            setRegionGu(districtPathsFor(s.name)[0] ?? '');
                            setRegions((prev) => prev.filter((r) => r !== NATIONWIDE));
                            setRegionPickerOpen(null);
                          }}
                          style={{ minHeight: 44, justifyContent: 'center', borderRadius: 8, paddingHorizontal: 10, backgroundColor: active ? COLORS.accentSoft : 'transparent' }}
                        >
                          <Text style={{ color: active ? COLORS.accent : COLORS.text, fontSize: 14, fontWeight: active ? '800' as const : '600' as const }}>{s.name}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null}

              {regionPickerOpen === 'GU' && !regions.includes(NATIONWIDE) ? (
                <View style={{ borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, backgroundColor: COLORS.surface, padding: 8, marginBottom: 10, zIndex: 20 }}>
                  <ScrollView style={{ maxHeight: 240 }} nestedScrollEnabled>
                    {districtPathsFor(regionSido).map((g) => {
                      const active = regionGu === g;
                      return (
                        <Pressable
                          key={g}
                          onPress={() => { setRegionGu(g); setRegionPickerOpen(null); }}
                          style={{ minHeight: 44, justifyContent: 'center', borderRadius: 8, paddingHorizontal: 10, backgroundColor: active ? COLORS.accentSoft : 'transparent' }}
                        >
                          <Text style={{ color: active ? COLORS.accent : COLORS.text, fontSize: 14, fontWeight: active ? '800' as const : '600' as const }}>{g}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null}

              {regions.includes(NATIONWIDE) ? (
                <View style={{ borderWidth: 1, borderColor: COLORS.accent, backgroundColor: COLORS.accentSoft, borderRadius: 12, padding: 14, marginBottom: 12 }}>
                  <Text style={{ color: COLORS.accent, fontSize: 15, fontWeight: '800' as const }}>{NATIONWIDE_LABEL}</Text>
                  <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 19, marginTop: 4 }}>
                    전국을 고르면 세부 동 선택 없이 하나의 지역으로 적용됩니다. 전국과 특정 지역은 함께 선택할 수 없습니다.
                  </Text>
                </View>
              ) : (
                <>

                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' as const }}>읍·면·동 선택</Text>
                    <Text style={{ color: COLORS.faint, fontSize: 12, fontWeight: '700' as const }}>여러 곳 선택 가능</Text>
                  </View>
                  <AppTextInput value={regionQuery} onChangeText={setRegionQuery} placeholder="읍·면·동 이름 검색" />

                  <Pressable
                    onPress={() => setRegions((prev) => toggleDistrictWhole(prev, regionSido, regionGu))}
                    style={{ minHeight: 52, justifyContent: 'center', borderWidth: 1, borderColor: districtWholeSelected(regions, regionSido, regionGu) ? COLORS.accent : COLORS.cardBorder, borderRadius: 12, paddingHorizontal: 12, marginTop: 10, backgroundColor: districtWholeSelected(regions, regionSido, regionGu) ? COLORS.accentSoft : COLORS.bgElevated }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={{ color: districtWholeSelected(regions, regionSido, regionGu) ? COLORS.accent : COLORS.text, fontSize: 14, fontWeight: '800' as const, flex: 1 }}>{districtWholeLabel(regionSido, regionGu)}</Text>
                      <Text style={{ color: districtWholeSelected(regions, regionSido, regionGu) ? COLORS.accent : COLORS.faint, fontSize: 12, fontWeight: '700' as const }}>{districtWholeSelected(regions, regionSido, regionGu) ? '선택됨' : '전체 선택'}</Text>
                    </View>
                  </Pressable>

                  {searchDongs(regionQuery, regionSido, regionGu).length === 0 ? (
                    <Text style={{ color: COLORS.faint, fontSize: 13, lineHeight: 19, marginTop: 12 }}>
                      선택한 구·군에서 찾을 수 있는 동이 없어요. 시·도와 시·군·구가 맞는지 확인하고 검색어를 더 짧게 바꿔 보세요.
                    </Text>
                  ) : (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                      {searchDongs(regionQuery, regionSido, regionGu).map((r) => {
                        const sel = regions.includes(r);
                        const blocked = districtWholeSelected(regions, regionSido, regionGu);
                        return (
                          <Pressable
                            key={r}
                            disabled={blocked}
                            onPress={() => setRegions((prev) => toggleRegion(prev, r))}
                            style={{ width: '31%', minWidth: 96, minHeight: 44, justifyContent: 'center', borderWidth: 1, borderColor: sel ? COLORS.accent : COLORS.cardBorder, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 6, backgroundColor: sel ? COLORS.accentSoft : COLORS.bgElevated, opacity: blocked ? 0.45 : 1 }}
                          >
                            <Text style={{ color: sel ? COLORS.accent : COLORS.text, fontSize: 13, fontWeight: sel ? '800' as const : '600' as const, textAlign: 'center' }} numberOfLines={2}>{leafLabel(r, regionSido, regionGu)}</Text>
                            {sel ? <Text style={{ color: COLORS.accent, fontSize: 12, fontWeight: '700' as const, textAlign: 'center', marginTop: 1 }}>선택됨</Text> : null}
                          </Pressable>
                        );
                      })}
                    </View>
                  )}
                </>
              )}

              <View style={{ marginTop: 16 }}>
                <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' as const, marginBottom: 8 }}>선택한 지역</Text>
                {regions.length === 0 ? (
                  <Text style={{ color: COLORS.faint, fontSize: 13 }}>선택한 지역이 여기에 표시돼요.</Text>
                ) : (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {regions.map((r) => (
                      <Pressable key={r} onPress={() => setRegions((prev) => removeRegion(prev, r))} style={{ minHeight: 44, justifyContent: 'center', backgroundColor: COLORS.accentSoft, borderRadius: 999, paddingHorizontal: 12 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Text style={{ color: COLORS.accent, fontSize: 13, fontWeight: '600' as const }}>{regionChipLabel(r)}</Text>
                          <LineIcon name="close" size={13} color={COLORS.accent} />
                        </View>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            </ScrollView>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: COLORS.cardBorder }}>
              <Text style={{ color: COLORS.sub, fontSize: 13, fontWeight: '700' as const, ...NUMERIC }}>선택한 지역 {regions.length}곳</Text>
              <View style={{ flex: 1 }}>
                <PrimaryButton title="선택 완료" onPress={() => setRegionSheetOpen(false)} />
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={alwaysGateOpen} transparent animationType="fade" onRequestClose={() => setAlwaysGateOpen(false)}>
        <View style={{ flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'center', paddingHorizontal: 24 }}>
          <View style={{ backgroundColor: COLORS.surface, borderRadius: 16, borderWidth: 1, borderColor: COLORS.cardBorder, padding: 20 }}>
            <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '800' as const, lineHeight: 24 }}>정회원 구독이 필요합니다</Text>
            <Text style={{ color: COLORS.sub, fontSize: 14, lineHeight: 21, marginTop: 8 }}>
              모임 상시 노출은 매장별 월 {won(ALWAYS_AD_MONTHLY)} 정회원 구독이 유효한 동안 설정할 수 있습니다. 구독을 시작한 뒤 다시 켜 주세요.
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 18 }}>
              <View style={{ flex: 1 }}>
                <SecondaryButton title="취소" onPress={() => setAlwaysGateOpen(false)} />
              </View>
              <View style={{ flex: 1 }}>
                <PrimaryButton
                  title="구독 시작하기"
                  onPress={() => { setAlwaysExposure(true); setAlwaysGateOpen(false); }}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>

      <NoticeDialog
        visible={!!notice}
        title={notice?.title ?? ''}
        message={notice?.message ?? ''}
        onClose={() => setNotice(null)}
      />
    </View>
  );
}
