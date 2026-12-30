import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MerchantExtensionsApi } from '../../api/merchantExtensionsApi';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  View,
  type ScrollViewInstance,
  type ViewInstance,
} from 'react-native';
import { ApiError } from '../../api';
import { useSession } from '../../store/sessionStore';
import {
  AppTextInput,
  Badge,
  Card,
  Chip,
  ConfirmDialog,
  EmptyView,
  ErrorBanner,
  FieldLabel,
  LoadingView,
  NoticeCard,
  NoticeDialog,
  PrimaryButton,
  ScreenTitle,
  SecondaryButton,
  formatDateTime,
} from '../../ui/components';
import { COLORS } from '../../ui/theme';
import { LineIcon } from '../../ui/icons';
import { photoCounter } from '../../domain/couponMedia';
import {
  BUSINESS_KINDS,
  BUSINESS_TYPES,
  CORPORATE_INFO,
  INQUIRY_TYPES,
  PARTNER_BANK_OPTIONS,
  PARTNER_BENEFITS,
  administrativeSummary,
  businessKindOptions,
  formatBusinessNumber,
  isStoreLocationConfirmed,
  mapSearchLinks,
  normalizeStorePin,
  partnerBenefitLabel,
  resolveRoadAddressSelection,
  STORE_LOCATION_GUIDE,
  storeLocationStatusLabel,
  verifiedAdministrativeCode,
  validateInquiryDraft,
  validateRoadAddressSelection,
  validateStoreBasicInfo,
  validateStorePin,
  visibleInquiries,
  type RoadAddressSelection,
} from '../../domain/settings';
import { validatePartnerAccount } from '../../domain/wallet';
import type {
  BizCertStatus,
  DepositCard,
  Inquiry,
  Member,
  MerchantMemberDto,
  MerchantStoreDto,
  MerchantSupportMessageDto,
  MerchantSupportTicketDto,
  PartnerAccount,
  StoreIdentifiers,
  StoreProfile,
} from '../../types';

const CERT_LABEL: Record<BizCertStatus, string> = {
  UNVERIFIED: '인증 전',
  REVIEWING: '검토 대기',
  VERIFIED: '인증 완료',
  NEED_INFO: '보완 요청',
  REJECTED: '반려',
};

const FAQ_ITEMS = [
  { q: '예치금은 어떻게 충전 하나요?', a: '정산/지갑 탭에서 충전 금액을 선택하거나 직접 입력한 뒤 "충전하기"를 누르면 최종 확인창이 열립니다. 결제하기를 눌러야만 잔액이 늘어납니다.' },
  { q: '매장 쿠폰 PIN을 잊어버렸어요', a: '설정에서 매장 공용 쿠폰 PIN을 변경할 수 있습니다. PIN은 소비자 화면에 노출되지 않습니다.' },
  { q: '매장 주소를 변경하고 싶어요', a: '설정의 매장정보에서 도로명 주소를 검색해 선택한 뒤 저장하기를 눌러 반영하세요. 선택만으로는 저장되지 않습니다.' },
  { q: '쿠폰은 어떻게 발행하나요?', a: '쿠폰 탭에서 "+ 쿠폰 만들기"를 눌러 유형·혜택·기간·지역·사진을 설정합니다. 공통 쿠폰 API 계약이 확인되기 전에는 발행 버튼이 비활성화되어 실제 발행이나 소비자 앱 게시가 일어나지 않습니다.' },
];

type SettingsView = 'list' | 'storeInfo' | 'pin' | 'inquiry' | 'members';
type PartnerStep = 'benefits' | 'account';

export function SettingsScreen() {
  const { extApi, merchantApi, stores, selectedStore, selectStore, signOut, storeEpoch } = useSession();
  const scrollRef = useRef<ScrollViewInstance | null>(null);

  const [view, setView] = useState<SettingsView>('list');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<StoreProfile | null>(null);
  const [identifiers, setIdentifiers] = useState<StoreIdentifiers | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [depositCards, setDepositCards] = useState<DepositCard[]>([]);
  const [partnerAccount, setPartnerAccount] = useState<PartnerAccount | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ title: string; message: string } | null>(null);
  const [removeTarget, setRemoveTarget] = useState<Member | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [cardRemoveTarget, setCardRemoveTarget] = useState<DepositCard | null>(null);
  const [cardBusy, setCardBusy] = useState(false);

  // 매장정보 폼
  const [formName, setFormName] = useState('');
  const [formRepresentative, setFormRepresentative] = useState('');
  const [formBizNumber, setFormBizNumber] = useState('');
  const [formReferrer, setFormReferrer] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formOwnerPhone, setFormOwnerPhone] = useState('');
  const [formRoad, setFormRoad] = useState('');
  const [formPostalCode, setFormPostalCode] = useState('');
  const [formProvince, setFormProvince] = useState('');
  const [formDistrictArea, setFormDistrictArea] = useState('');
  const [formExtra, setFormExtra] = useState('');
  const [formDistrict, setFormDistrict] = useState('');
  const [formDetail, setFormDetail] = useState('');
  const [formAdministrativeCode, setFormAdministrativeCode] = useState('');
  const [formLatitude, setFormLatitude] = useState<number | undefined>(undefined);
  const [formLongitude, setFormLongitude] = useState<number | undefined>(undefined);
  const [formLocationConfirmed, setFormLocationConfirmed] = useState(false);
  const [formBusinessType, setFormBusinessType] = useState('');
  const [formBusinessKind, setFormBusinessKind] = useState('');
  const [formPhotos, setFormPhotos] = useState(0);
  const [addressSearchOpen, setAddressSearchOpen] = useState(false);
  const [addressQuery, setAddressQuery] = useState('');
  const [addressError, setAddressError] = useState<string | null>(null);
  const [addressLoading, setAddressLoading] = useState(false);
  const [addressSearched, setAddressSearched] = useState(false);
  const [addressLoadFailed, setAddressLoadFailed] = useState(false);
  const detailAddressRef = useRef<ViewInstance | null>(null);
  const [addressTarget, setAddressTarget] = useState<'storeInfo' | 'newStore'>('storeInfo');

  // 신규 매장 폼
  const [showNewStore, setShowNewStore] = useState(false);
  const [newName, setNewName] = useState('');
  const [newIndustry, setNewIndustry] = useState('');
  const [newBizNumber, setNewBizNumber] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newOwnerPhone, setNewOwnerPhone] = useState('');
  const [newRegion, setNewRegion] = useState('');
  const [newRoad, setNewRoad] = useState('');
  const [newPostalCode, setNewPostalCode] = useState('');
  const [newDetail, setNewDetail] = useState('');
  const [newProvince, setNewProvince] = useState('');
  const [newDistrictArea, setNewDistrictArea] = useState('');
  const [newAdministrativeDistrict, setNewAdministrativeDistrict] = useState('');
  const [newAdministrativeCode, setNewAdministrativeCode] = useState('');
  const [newLatitude, setNewLatitude] = useState<number | undefined>(undefined);
  const [newLongitude, setNewLongitude] = useState<number | undefined>(undefined);
  const [newLocationConfirmed, setNewLocationConfirmed] = useState(false);

  // PIN 설정
  const [newPin, setNewPin] = useState('');

  // 구성원 추가
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState('매니저');

  // 문의
  const [inqType, setInqType] = useState('기타 문의');
  const [inqTitle, setInqTitle] = useState('');
  const [inqBody, setInqBody] = useState('');

  // 파트너 안내 모달
  const [partnerOpen, setPartnerOpen] = useState(false);
  const [partnerStep, setPartnerStep] = useState<PartnerStep>('benefits');
  const [partnerPage, setPartnerPage] = useState(0);
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [holderName, setHolderName] = useState('');
  const [accountAgreed, setAccountAgreed] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [savingAccount, setSavingAccount] = useState(false);

  // 법인사업자정보 모달 / 이용 안내 펼침
  const [corporateOpen, setCorporateOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const load = useCallback(async () => {
    if (merchantApi) {
      setLoading(false);
      return;
    }
    if (!selectedStore) return;
    setLoading(true);
    setError(null);
    try {
      const [p, mems, inqs, ids, cards, acct] = await Promise.all([
        extApi.getStoreProfile(selectedStore.storePublicId),
        extApi.listMembers(selectedStore.storePublicId),
        extApi.listInquiries(),
        extApi.getStoreIdentifiers(selectedStore.storePublicId).catch(() => null),
        extApi.listDepositCards().catch(() => [] as DepositCard[]),
        extApi.getPartnerAccount(selectedStore.storePublicId).catch(() => null),
      ]);
      setProfile(p);
      setMembers(mems);
      setInquiries(inqs);
      setIdentifiers(ids);
      setDepositCards(cards);
      setPartnerAccount(acct);
      setFormName(p.name);
      setFormRepresentative(p.representative ?? '');
      setFormBizNumber(p.bizNumber ?? '');
      setFormReferrer(p.referrerNumber ?? '');
      setFormPhone(p.phone);
      setFormOwnerPhone(p.ownerPhone);
      setFormRoad(p.roadAddress);
      setFormPostalCode(p.postalCode ?? '');
      setFormProvince(p.province ?? '');
      setFormDistrictArea(p.district ?? '');
      setFormExtra(p.extraAddress ?? '');
      setFormDistrict(p.administrativeDistrict ?? p.region ?? '');
      setFormDetail(p.detailAddress);
      setFormAdministrativeCode(p.administrativeCode ?? '');
      setFormLatitude(p.latitude);
      setFormLongitude(p.longitude);
      setFormLocationConfirmed(p.locationConfirmed ?? false);
      setFormBusinessType(p.businessType ?? '');
      setFormBusinessKind(p.businessKind ?? p.industry ?? '');
      setFormPhotos(p.photoCount);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '설정 정보를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [extApi, merchantApi, selectedStore]);

  useEffect(() => {
    load();
  }, [load, storeEpoch]);

  useEffect(() => {
    setView('list');
    setPartnerOpen(false);
    setCorporateOpen(false);
    setGuideOpen(false);
    setAddressSearchOpen(false);
    setAddressQuery('');
    setAddressError(null);
    setAddressLoading(false);
    setAddressSearched(false);
    setAddressLoadFailed(false);
  }, [selectedStore?.storePublicId]);

  const storePinValue = identifiers?.storePin ?? profile?.storePin ?? null;
  const hasStorePin = Boolean(storePinValue);
  const partnerBenefit = PARTNER_BENEFITS[partnerPage] ?? PARTNER_BENEFITS[0];
  const inqTypes = useMemo(() => [...INQUIRY_TYPES], []);
  const districtOptions = useMemo(() => {
    const base = profile?.administrativeDistrict ?? profile?.region ?? '';
    return base ? [base] : [];
  }, [profile]);

  function goList() {
    setView('list');
    setTimeout(() => scrollRef.current?.scrollTo({ y: 0, animated: false }), 50);
  }

  function goView(next: SettingsView) {
    setView(next);
    setError(null);
    setTimeout(() => scrollRef.current?.scrollTo({ y: 0, animated: false }), 50);
  }

  function openAddressSearch(target: 'storeInfo' | 'newStore' = 'storeInfo') {
    setAddressTarget(target);
    setAddressQuery('');
    setAddressError(null);
    setAddressLoading(true);
    setAddressSearched(false);
    setAddressLoadFailed(false);
    setAddressSearchOpen(true);
    setTimeout(() => setAddressLoading(false), 450);
  }

  function runAddressSearch() {
    if (!addressQuery.trim()) {
      setAddressError('검색어를 입력해 주세요. 도로명·건물번호나 건물명으로 검색할 수 있습니다.');
      return;
    }
    setAddressError(null);
    setAddressLoading(true);
    setTimeout(() => {
      setAddressLoading(false);
      setAddressSearched(true);
    }, 350);
  }

  function applyAddressSelection(sel: RoadAddressSelection | null) {
    const check = validateRoadAddressSelection(sel);
    if (!check.ok || !sel) {
      setAddressError(check.reason ?? '주소를 확인하지 못했습니다. 도로명이나 건물명으로 다시 검색해 주세요.');
      return;
    }
    setFormRoad(sel.roadAddress.trim());
    setFormPostalCode(sel.postalCode.trim());
    setFormProvince(sel.province.trim());
    setFormDistrictArea(sel.district.trim());
    // 우편번호·기본 도로명 주소·시/도·시/군/구·행정동·10자리 공식 행정동 코드를 세트로 채웁니다.
    // 좌표는 실제로 확정된 값만 반영하고, 없으면 '위치 확인 필요'로 둡니다(임의 좌표 생성 금지).
    const resolved = resolveRoadAddressSelection(sel);
    setFormRoad(resolved.roadAddress.trim());
    setFormPostalCode(resolved.postalCode.trim());
    setFormProvince(resolved.province.trim());
    setFormDistrictArea(resolved.district.trim());
    setFormAdministrativeCode(resolved.administrativeCode ?? '');
    setFormLatitude(resolved.latitude);
    setFormLongitude(resolved.longitude);
    setFormLocationConfirmed(resolved.locationConfirmed ?? false);
    if (resolved.administrativeDistrict.trim()) setFormDistrict(resolved.administrativeDistrict.trim());
    if (resolved.buildingName?.trim()) setFormExtra(resolved.buildingName.trim());
    if (addressTarget === 'newStore') {
      setNewRoad(resolved.roadAddress.trim());
      setNewPostalCode(resolved.postalCode.trim());
      setNewProvince(resolved.province.trim());
      setNewDistrictArea(resolved.district.trim());
      setNewAdministrativeDistrict(resolved.administrativeDistrict.trim());
      setNewAdministrativeCode(resolved.administrativeCode ?? '');
      setNewLatitude(resolved.latitude);
      setNewLongitude(resolved.longitude);
      setNewLocationConfirmed(resolved.locationConfirmed ?? false);
      setNewRegion([resolved.province, resolved.district, resolved.administrativeDistrict].filter(Boolean).join(' '));
    }
    setAddressError(null);
    setAddressSearchOpen(false);
    setTimeout(() => {
      detailAddressRef.current?.measureInWindow((_x: number, y: number) => {
        scrollRef.current?.scrollTo({ y: Math.max(0, y - 96), animated: true });
      });
    }, 120);
  }

  async function saveProfile() {
    if (!selectedStore || busy) return;
    const input = {
      name: formName,
      representative: formRepresentative,
      businessNumber: formBizNumber,
      referrerNumber: formReferrer,
      phone: formPhone,
      ownerPhone: formOwnerPhone,
      roadAddress: formRoad,
      postalCode: formPostalCode,
      province: formProvince,
      district: formDistrictArea,
      administrativeCode: verifiedAdministrativeCode({
        province: formProvince,
        district: formDistrictArea,
        administrativeDistrict: formDistrict,
        administrativeCode: formAdministrativeCode,
      }),
      latitude: formLatitude,
      longitude: formLongitude,
      locationConfirmed: formLocationConfirmed,
      extraAddress: formExtra,
      administrativeDistrict: formDistrict,
      detailAddress: formDetail,
      businessType: formBusinessType,
      businessKind: formBusinessKind,
    };
    const check = validateStoreBasicInfo(input);
    if (!check.ok) {
      setError(check.reason ?? '매장 정보를 확인해 주세요.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await extApi.updateStoreProfile(selectedStore.storePublicId, {
        name: input.name.trim(),
        representative: input.representative.trim(),
        bizNumber: formatBusinessNumber(input.businessNumber),
        referrerNumber: input.referrerNumber.trim() || undefined,
        phone: input.phone.trim(),
        ownerPhone: input.ownerPhone.trim(),
        roadAddress: input.roadAddress.trim(),
        postalCode: input.postalCode?.trim() || undefined,
        province: input.province?.trim() || undefined,
        district: input.district?.trim() || undefined,
        administrativeCode: input.administrativeCode || undefined,
        latitude: input.latitude,
        longitude: input.longitude,
        locationConfirmed: input.locationConfirmed ?? false,
        extraAddress: input.extraAddress.trim() || undefined,
        administrativeDistrict: input.administrativeDistrict.trim(),
        region: input.administrativeDistrict.trim(),
        detailAddress: input.detailAddress.trim(),
        businessType: input.businessType,
        businessKind: input.businessKind,
        industry: input.businessKind,
        photoCount: formPhotos,
      });
      setProfile(updated);
      setNotice({ title: '저장 완료', message: '매장정보가 저장되었습니다.' });
      goList();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '저장에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleOperating(v: boolean) {
    if (!selectedStore || !profile) return;
    const prev = profile;
    setProfile({ ...profile, operating: v });
    try {
      const updated = await extApi.updateStoreProfile(selectedStore.storePublicId, { operating: v });
      setProfile(updated);
    } catch {
      setProfile(prev);
      setNotice({ title: '처리 실패', message: '영업 상태 변경에 실패했습니다.' });
    }
  }

  async function togglePublish(v: boolean) {
    if (!selectedStore || !profile) return;
    const prev = profile;
    setProfile({ ...profile, couponPublishOn: v });
    try {
      const updated = await extApi.updateStoreProfile(selectedStore.storePublicId, { couponPublishOn: v });
      setProfile(updated);
    } catch {
      setProfile(prev);
      setNotice({ title: '처리 실패', message: '발행 설정 변경에 실패했습니다.' });
    }
  }

  async function toggleExposure(v: boolean) {
    if (!selectedStore || !profile) return;
    const prev = profile;
    setProfile({ ...profile, couponExposureOn: v });
    try {
      const updated = await extApi.updateStoreProfile(selectedStore.storePublicId, { couponExposureOn: v });
      setProfile(updated);
    } catch {
      setProfile(prev);
      setNotice({ title: '처리 실패', message: '노출 설정 변경에 실패했습니다.' });
    }
  }

  async function savePin() {
    if (!selectedStore || busy) return;
    const check = validateStorePin(newPin);
    if (!check.ok) {
      setError(check.reason ?? 'PIN을 확인해 주세요.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await extApi.changeCouponPin(selectedStore.storePublicId, storePinValue ?? '', normalizeStorePin(newPin));
      setNewPin('');
      const ids = await extApi.getStoreIdentifiers(selectedStore.storePublicId).catch(() => null);
      if (ids) setIdentifiers(ids);
      setNotice({ title: hasStorePin ? '매장 PIN 변경 완료' : '매장 PIN 저장 완료', message: '이 매장의 모든 쿠폰에 공통 적용됩니다.' });
      goList();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'PIN 저장에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  }

  async function addMember() {
    if (!selectedStore || busy) return;
    if (!memberName.trim() || !memberEmail.trim()) { setError('구성원 이름과 이메일을 입력해 주세요.'); return; }
    setBusy(true);
    setError(null);
    try {
      const created = await extApi.addMember({
        name: memberName.trim(),
        email: memberEmail.trim(),
        role: memberRole,
        storePublicId: selectedStore.storePublicId,
        permissions: [],
      });
      setMembers((prev) => [...prev, created]);
      setMemberName('');
      setMemberEmail('');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '구성원 추가에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  }

  function togglePermission(m: Member, perm: string) {
    const next = m.permissions.includes(perm)
      ? m.permissions.filter((p) => p !== perm)
      : [...m.permissions, perm];
    extApi
      .updateMemberPermissions(m.id, next, m.storePublicId)
      .then((updated) => setMembers((prev) => prev.map((x) => (x.id === m.id ? updated : x))))
      .catch(() => setNotice({ title: '처리 실패', message: '권한 저장에 실패했습니다.' }));
  }

  async function doRemoveMember(m: Member) {
    if (removeBusy) return;
    setRemoveBusy(true);
    setRemoveError(null);
    try {
      await extApi.removeMember(m.id, m.storePublicId);
      setMembers((prev) => prev.filter((x) => x.id !== m.id));
      setRemoveTarget(null);
      setNotice({ title: '삭제 완료', message: '구성원이 삭제되었습니다.' });
    } catch (e) {
      setRemoveError(e instanceof ApiError ? e.message : '삭제에 실패했습니다.');
    } finally {
      setRemoveBusy(false);
    }
  }

  async function createStore() {
    if (busy) return;
    if (!newName.trim()) { setError('매장명을 입력해 주세요.'); return; }
    setBusy(true);
    setError(null);
    try {
      const created = await extApi.createStore({
        name: newName.trim(),
        industry: newIndustry.trim(),
        bizNumber: newBizNumber.trim() || undefined,
        phone: newPhone.trim(),
        ownerPhone: newOwnerPhone.trim(),
        region: newRegion.trim(),
        roadAddress: newRoad.trim(),
        detailAddress: newDetail.trim(),
        postalCode: newPostalCode.trim() || undefined,
        province: newProvince.trim() || undefined,
        district: newDistrictArea.trim() || undefined,
        administrativeDistrict: newAdministrativeDistrict.trim() || undefined,
        administrativeCode:
          verifiedAdministrativeCode({
            province: newProvince,
            district: newDistrictArea,
            administrativeDistrict: newAdministrativeDistrict,
            administrativeCode: newAdministrativeCode,
          }) || undefined,
        latitude: newLatitude,
        longitude: newLongitude,
        locationConfirmed: newLocationConfirmed,
      });
      setShowNewStore(false);
      setNewName('');
      setNewIndustry('');
      setNewBizNumber('');
      setNewPhone('');
      setNewOwnerPhone('');
      setNewRegion('');
      setNewRoad('');
      setNewPostalCode('');
      setNewProvince('');
      setNewDistrictArea('');
      setNewAdministrativeDistrict('');
      setNewAdministrativeCode('');
      setNewLatitude(undefined);
      setNewLongitude(undefined);
      setNewLocationConfirmed(false);
      setNewDetail('');
      setNotice({ title: '등록 완료', message: `'${created.name}' 매장이 등록되었습니다. 매장 전환에서 선택할 수 있습니다.` });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '매장 등록에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  }

  async function submitInquiry() {
    if (busy) return;
    const check = validateInquiryDraft(inqTitle, inqBody);
    if (!check.ok) {
      setError(check.reason ?? '문의 내용을 확인해 주세요.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created = await extApi.createInquiry({ type: inqType, title: inqTitle.trim(), body: inqBody.trim(), photoCount: 0 });
      setInquiries((prev) => [created, ...prev]);
      setInqTitle('');
      setInqBody('');
      setNotice({ title: '문의 접수', message: '문의가 접수되었습니다. 진행 상황은 이 화면에서 확인할 수 있습니다.' });
      goList();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '문의 접수에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  }

  async function registerDepositCard() {
    if (cardBusy) return;
    setCardBusy(true);
    setError(null);
    try {
      const created = await extApi.registerDepositCard('등록 카드');
      setDepositCards((prev) => [created, ...prev]);
      setNotice({
        title: '충전 카드 등록 안내',
        message: '미리보기에서는 사업자 카드 API를 호출하지 않습니다. 카드 등록은 실제 충전을 완료하지 않으며, 충전은 정산/지갑에서 별도로 진행합니다.',
      });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '카드 등록에 실패했습니다.');
    } finally {
      setCardBusy(false);
    }
  }

  async function setDefaultCard(card: DepositCard) {
    if (cardBusy) return;
    setCardBusy(true);
    try {
      const updated = await extApi.setDefaultDepositCard(card.id);
      setDepositCards(updated);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '기본 카드 지정에 실패했습니다.');
    } finally {
      setCardBusy(false);
    }
  }

  async function removeDepositCard(card: DepositCard) {
    if (cardBusy) return;
    setCardBusy(true);
    try {
      const updated = await extApi.removeDepositCard(card.id);
      setDepositCards(updated);
      setCardRemoveTarget(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '카드 삭제에 실패했습니다.');
    } finally {
      setCardBusy(false);
    }
  }

  function openPartner() {
    setPartnerStep('benefits');
    setPartnerPage(0);
    setAccountError(null);
    setPartnerOpen(true);
  }

  function closePartner() {
    setPartnerOpen(false);
    setAccountNumber('');
    setHolderName('');
    setAccountAgreed(false);
    setAccountError(null);
  }

  async function savePartnerAccount() {
    if (!selectedStore || savingAccount) return;
    const check = validatePartnerAccount({ bankName, accountNumber, holderName, agreed: accountAgreed });
    if (!check.ok) {
      setAccountError(check.reason ?? '계좌 정보를 확인해 주세요.');
      return;
    }
    setSavingAccount(true);
    setAccountError(null);
    try {
      const saved = await extApi.savePartnerAccount(selectedStore.storePublicId, { bankName, accountNumber, holderName });
      setPartnerAccount(saved);
      setNotice({
        title: '파트너 정산 계좌 저장',
        message: '계좌가 저장되었습니다. 저장 직후에는 미인증 상태이며, 별도 계좌 검증 후 정산에 사용됩니다.',
      });
      closePartner();
    } catch (e) {
      setAccountError(e instanceof ApiError ? e.message : '계좌 저장에 실패했습니다.');
    } finally {
      setSavingAccount(false);
    }
  }

  function callSupportPhone() {
    const url = `tel:${CORPORATE_INFO.supportPhone.replace(/[^0-9-]/g, '')}`;
    Linking.openURL(url).catch(() => {
      setNotice({ title: '전화 연결 안내', message: `${CORPORATE_INFO.supportPhone} 으로 전화해 주세요.` });
    });
  }

  if (merchantApi) return <HttpSettingsScreen api={merchantApi} onSignOut={signOut} />;

  if (loading) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <Text style={{ color: COLORS.text, fontSize: 20, fontWeight: '700' }}>설정</Text>
        <LoadingView label="매장 전환 중… 설정을 불러오는 중입니다." />
      </ScrollView>
    );
  }

  return (
    <ScrollView ref={scrollRef} style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <ScreenTitle title="설정" subtitle="매장·인증·비밀번호·권한·문의를 관리하세요." />
      <View style={{ height: 12 }} />
      <ErrorBanner message={error} />

      {view === 'list' ? (
        <>
          {/* 매장 식별 번호 카드 */}
          <View style={{ backgroundColor: COLORS.surface, borderRadius: 16, borderWidth: 1, borderColor: COLORS.cardBorder, padding: 16, marginBottom: 12 }}>
            <View style={{ flexDirection: 'row' }}>
              <View style={{ flex: 1, minWidth: 0, paddingRight: 12 }}>
                <Text style={{ color: COLORS.faint, fontSize: 12, fontWeight: '700' }}>매장 핀 번호</Text>
                <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '800', marginTop: 6, lineHeight: 24 }}>
                  {hasStorePin ? '설정됨' : '미설정'}
                </Text>
                <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 4 }}>매장별로 설정하는 공용 PIN입니다.</Text>
              </View>
              <View style={{ width: 1, backgroundColor: COLORS.divider }} />
              <View style={{ flex: 1, minWidth: 0, paddingLeft: 12 }}>
                <Text style={{ color: COLORS.faint, fontSize: 12, fontWeight: '700' }}>파트너 고유 번호</Text>
                <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '800', marginTop: 6, lineHeight: 24 }}>
                  {identifiers?.partnerCode ?? profile?.partnerCode ?? '—'}
                </Text>
                <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 4 }}>파트너 연결 확인용 번호입니다.</Text>
              </View>
            </View>
          </View>

          {/* 매장 선택·전환 */}
          <SectionTitle>매장 선택 · 전환</SectionTitle>
          {stores.map((s) => {
            const active = selectedStore?.storePublicId === s.storePublicId;
            return (
              <Pressable key={s.storePublicId} onPress={() => selectStore(s)} style={{ minHeight: 68 }}>
                <Card style={active ? { borderColor: COLORS.accent, borderWidth: 2 } : undefined}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View>
                      <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700' }}>{s.name}</Text>
                      <Text style={{ color: COLORS.sub, fontSize: 12 }}>{s.industry ?? ''}</Text>
                    </View>
                    {active ? <Badge label="현재 매장" tone="accent" /> : null}
                  </View>
                </Card>
              </Pressable>
            );
          })}
          <SecondaryButton title={showNewStore ? '추가 매장 등록 접기' : '+ 추가 매장 등록'} onPress={() => setShowNewStore((v) => !v)} />
          {showNewStore ? (
            <Card>
              <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700', marginBottom: 10 }}>신규 매장 등록</Text>
              <FieldLabel>매장명</FieldLabel>
              <AppTextInput value={newName} onChangeText={setNewName} placeholder="매장명" />
              <FieldLabel>업태 · 업종</FieldLabel>
              <AppTextInput value={newIndustry} onChangeText={setNewIndustry} placeholder="예: 카페" />
              <FieldLabel>사업자등록번호</FieldLabel>
              <AppTextInput value={newBizNumber} onChangeText={(v) => setNewBizNumber(formatBusinessNumber(v))} placeholder="123-45-67890" keyboardType="number-pad" />
              <FieldLabel>매장 전화번호</FieldLabel>
              <AppTextInput value={newPhone} onChangeText={setNewPhone} placeholder="매장 전화번호" keyboardType="phone-pad" />
              <FieldLabel>대표자 휴대전화</FieldLabel>
              <AppTextInput value={newOwnerPhone} onChangeText={setNewOwnerPhone} placeholder="대표자 휴대전화" keyboardType="phone-pad" />
              <FieldLabel>지역</FieldLabel>
              <AppTextInput value={newRegion} onChangeText={setNewRegion} placeholder="예: 서울특별시 강남구 역삼동" />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' }}>기본 주소</Text>
                <Text style={{ color: COLORS.faint, fontSize: 12 }}>우편번호 {newPostalCode || '미입력'}</Text>
              </View>
              <View style={{ marginTop: 8 }}>
                <SecondaryButton title="도로명 주소 검색" onPress={() => openAddressSearch('newStore')} />
              </View>
              <View style={{ backgroundColor: COLORS.bgElevated, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, padding: 12, marginTop: 10 }}>
                <Text style={{ color: newRoad ? COLORS.text : COLORS.faint, fontSize: 14, lineHeight: 21 }}>
                  {newRoad || '도로명 주소를 검색해 주세요.'}
                </Text>
                <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 2 }}>
                  행정동 코드 {newAdministrativeCode || '미확인'}
                </Text>
                {(() => {
                  const locationInput = {
                    roadAddress: newRoad,
                    province: newProvince,
                    district: newDistrictArea,
                    administrativeDistrict: newAdministrativeDistrict,
                    administrativeCode: newAdministrativeCode,
                    latitude: newLatitude,
                    longitude: newLongitude,
                    locationConfirmed: newLocationConfirmed,
                  };
                  const confirmed = isStoreLocationConfirmed(locationInput);
                  return (
                    <Text style={{ color: confirmed ? COLORS.success : COLORS.warning, fontSize: 12, lineHeight: 18, marginTop: 4 }}>
                      {storeLocationStatusLabel(locationInput)}{confirmed ? '' : ' · 좌표가 확정되면 소비자 앱 지도·거리·반경 판정에 사용됩니다.'}
                    </Text>
                  );
                })()}
              </View>
              <FieldLabel>상세 주소</FieldLabel>
              <AppTextInput value={newDetail} onChangeText={setNewDetail} placeholder="1층 102호 등 상세 주소" />
              <PrimaryButton title="매장 등록하기" onPress={createStore} loading={busy} busyLabel="등록 중…" />
            </Card>
          ) : null}

          {/* 매장 정보 관리 */}
          <SectionTitle>매장 정보 관리</SectionTitle>
          <MenuCard
            title="매장정보"
            description={profile ? `${profile.name} · ${profile.roadAddress || '등록된 매장 정보가 없습니다'}` : '등록된 매장 정보가 없습니다'}
            onPress={() => goView('storeInfo')}
          />

          {/* 매장 인증 */}
          <SectionTitle>매장 인증</SectionTitle>
          <MenuCard
            title="매장 쿠폰 PIN 설정"
            description="이 매장의 모든 쿠폰에 공통 적용하고 변경할 수 있어요."
            onPress={() => goView('pin')}
          />
          <MenuCard
            title="사업자 인증"
            description={profile ? `현재 상태: ${CERT_LABEL[profile.certStatus]}` : '사업자 인증 상태를 확인합니다'}
            onPress={() => goView('storeInfo')}
          />

          {/* 예치금 충전 카드 */}
          <SectionTitle>예치금 충전 카드</SectionTitle>
          <Card>
            <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700' }}>사업자 전용 예치금 충전 카드</Text>
            <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 20, marginTop: 6 }}>
              일시불 및 자동 충전용 카드입니다. 미리보기에서는 사업자 카드 API를 호출하지 않습니다. 카드 등록만으로 충전이 완료되지는 않습니다.
            </Text>
            {depositCards.length === 0 ? (
              <View style={{ marginTop: 12 }}>
                <SecondaryButton title="사업자 충전 카드 등록" onPress={() => void registerDepositCard()} loading={cardBusy} />
              </View>
            ) : (
              depositCards.map((card) => (
                <View key={card.id} style={{ borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, padding: 12, marginTop: 12, backgroundColor: COLORS.bgElevated }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700', flex: 1 }} numberOfLines={1}>{card.issuer} ···· {card.last4}</Text>
                    {card.isDefault ? <Badge label="기본 카드" tone="accent" /> : null}
                  </View>
                  <Text style={{ color: COLORS.faint, fontSize: 12, marginTop: 4 }}>등록 {formatDateTime(card.registeredAt)}</Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                    {!card.isDefault ? (
                      <View style={{ flex: 1 }}>
                        <SecondaryButton title="기본 지정" onPress={() => void setDefaultCard(card)} disabled={cardBusy} />
                      </View>
                    ) : null}
                    <View style={{ flex: 1 }}>
                      <SecondaryButton title="삭제" onPress={() => setCardRemoveTarget(card)} disabled={cardBusy} />
                    </View>
                  </View>
                </View>
              ))
            )}
          </Card>

          {/* 고객센터 */}
          <SectionTitle>고객센터</SectionTitle>
          <MenuCard
            title="고객센터 / 1:1 문의·불만 접수"
            description="문의·불편 사항을 접수하고 진행 상황을 확인합니다. 실시간 대화가 아니라 접수 목록으로 확인합니다."
            onPress={() => goView('inquiry')}
          />

          {/* 정기 구독 및 파트너 안내 */}
          <SectionTitle>정기 구독 및 파트너 안내</SectionTitle>
          <MenuCard
            title="정기 구독 및 파트너 안내"
            description="정기 구독 혜택과 파트너 활동·수당 안내를 보여줍니다."
            onPress={openPartner}
          />
          <MenuCard title="법인사업자정보" description="법인사업자 정보와 서비스 운영 안내를 확인합니다." onPress={() => setCorporateOpen(true)} />

          {/* 이용 안내 펼침 */}
          <View style={{ marginTop: 18 }}>
            <Pressable onPress={() => setGuideOpen((v) => !v)} style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '700' }}>이용 안내</Text>
              <LineIcon name={guideOpen ? 'chevronUp' : 'chevronDown'} size={20} color={COLORS.sub} />
            </Pressable>
            {guideOpen ? (
              <Card>
                <Text style={{ color: COLORS.accent, fontSize: 13, fontWeight: '800' }}>사업자 회원 안내</Text>
                <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '800', marginTop: 4 }}>회원 유형별 혜택</Text>
                <View style={{ height: 14 }} />
                <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700' }}>정회원</Text>
                <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 20, marginTop: 4 }}>
                  매장당 월 10,000원 구독이 유효하거나 관리자가 매장별 승급 기간을 부여한 동안 적용됩니다. 유효 기간 동안 정회원 전용 매장 운영·예약·쿠폰 기능을 이용할 수 있고, 제휴 매장 광고 노출이 적용됩니다. 파트너십 신청 시 파트너 자격을 받을 수 있으며 당일 쿠폰 월 50장을 발송합니다.
                </Text>
                <View style={{ height: 14 }} />
                <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700' }}>비회원</Text>
                <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 20, marginTop: 4 }}>
                  정회원 여부와 별개로 충전금 구매와 유료 광고를 이용할 수 있습니다. 가입·매장 등록·정회원 구독 및 결제와 충전금·유료 광고 신청이 가능하며, 정회원 전용 혜택은 정회원 기간에만 이용할 수 있습니다. 사업자등록번호 확인과 이용 제한은 관리자가 통제합니다. 실제 결제·충전·광고 집행은 관리자 정책 확정 후 시작합니다.
                </Text>
              </Card>
            ) : null}
          </View>

          <View style={{ height: 16 }} />
          <SecondaryButton title="로그아웃" onPress={signOut} />
        </>
      ) : null}

      {view === 'storeInfo' ? (
        <>
          <DetailHeader title="매장정보 수정" onBack={goList} />
          {profile ? (
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' }}>사업자 인증</Text>
                <Badge label={CERT_LABEL[profile.certStatus]} tone={profile.certStatus === 'VERIFIED' ? 'success' : profile.certStatus === 'REVIEWING' ? 'warning' : 'neutral'} />
              </View>
              <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginBottom: 12 }}>사업자등록증 업로드는 인증 과정에서 진행됩니다.</Text>

              <FieldLabel>상호명 *</FieldLabel>
              <AppTextInput value={formName} onChangeText={setFormName} placeholder="상호명" />
              <FieldLabel>대표자명 *</FieldLabel>
              <AppTextInput value={formRepresentative} onChangeText={setFormRepresentative} placeholder="대표자명" />
              <FieldLabel>사업자등록번호 *</FieldLabel>
              <AppTextInput value={formBizNumber} onChangeText={(v) => setFormBizNumber(formatBusinessNumber(v))} placeholder="123-45-67890" keyboardType="number-pad" />
              <FieldLabel>추천인 번호</FieldLabel>
              <AppTextInput value={formReferrer} onChangeText={setFormReferrer} placeholder="추천인 코드 또는 번호" />
              <FieldLabel>매장 전화번호(대표번호)</FieldLabel>
              <AppTextInput value={formPhone} onChangeText={setFormPhone} placeholder="소비자 앱에서 사용하는 매장 전화번호" keyboardType="phone-pad" />
              <FieldLabel>대표자 휴대폰 번호</FieldLabel>
              <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginBottom: 6 }}>비공개 정보이며, 쿠폰 인증 및 충전금 부족 알림톡 수신용으로 사용합니다.</Text>
              <AppTextInput value={formOwnerPhone} onChangeText={setFormOwnerPhone} placeholder="대표자 휴대폰 번호" keyboardType="phone-pad" />


              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' }}>기본 주소 *</Text>
                <Text style={{ color: COLORS.faint, fontSize: 12 }}>우편번호 {formPostalCode || '미입력'}</Text>
              </View>
              <View style={{ marginTop: 8 }}>
                <SecondaryButton title="도로명 주소 검색" onPress={openAddressSearch} />
              </View>
              <View style={{ backgroundColor: COLORS.bgElevated, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, padding: 12, marginTop: 10 }}>
                <Text style={{ color: formRoad ? COLORS.text : COLORS.faint, fontSize: 14, lineHeight: 21 }}>
                  {formRoad || '도로명 주소를 검색해 주세요.'}
                </Text>
                {formExtra ? (
                  <Text style={{ color: COLORS.sub, fontSize: 12, lineHeight: 18, marginTop: 4 }}>참고 건물명: {formExtra}</Text>
                ) : null}
              </View>

              <View style={{ backgroundColor: COLORS.bgElevated, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, padding: 12, marginBottom: 10 }}>
                <Text style={{ color: COLORS.faint, fontSize: 12, fontWeight: '700' }}>공식 행정구역</Text>
                <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700', marginTop: 4 }}>
                  {administrativeSummary({ province: formProvince, district: formDistrictArea, administrativeDistrict: formDistrict })}
                </Text>
                <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 2 }}>
                  행정동 코드 {formAdministrativeCode || '미확인'}
                </Text>
                {(() => {
                  const locationInput = {
                    roadAddress: formRoad,
                    province: formProvince,
                    district: formDistrictArea,
                    administrativeDistrict: formDistrict,
                    administrativeCode: formAdministrativeCode,
                    latitude: formLatitude,
                    longitude: formLongitude,
                    locationConfirmed: formLocationConfirmed,
                  };
                  const confirmed = isStoreLocationConfirmed(locationInput);
                  return (
                    <>
                      <Text style={{ color: confirmed ? COLORS.success : COLORS.warning, fontSize: 12, lineHeight: 18, marginTop: 4 }}>
                        {storeLocationStatusLabel(locationInput)}
                      </Text>
                      {!confirmed ? (
                        <Text style={{ color: COLORS.warning, fontSize: 12, lineHeight: 18, marginTop: 2 }}>{STORE_LOCATION_GUIDE}</Text>
                      ) : null}
                    </>
                  );
                })()}
                {formRoad && !formDistrict ? (
                  <Text style={{ color: COLORS.warning, fontSize: 12, lineHeight: 18, marginTop: 4 }}>
                    주소에 맞는 행정동을 확인해 주세요. 아래 「행정동 확인 / 직접 선택」에서 확인하거나, 다른 주소 결과를 다시 선택해야 할 수 있습니다.
                  </Text>
                ) : null}
              </View>

              <FieldLabel>행정동 확인 / 직접 선택 *</FieldLabel>
              {districtOptions.length > 0 ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                  {districtOptions.map((d) => (
                    <Chip
                      key={d}
                      label={[formProvince, formDistrictArea, d].filter(Boolean).join(' · ')}
                      selected={formDistrict === d}
                      onPress={() => {
                        setFormDistrict(d);
                        setFormAdministrativeCode(
                          verifiedAdministrativeCode({
                            province: formProvince,
                            district: formDistrictArea,
                            administrativeDistrict: d,
                          }) ?? '',
                        );
                      }}
                    />
                  ))}
                </View>
              ) : (
                <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginBottom: 8 }}>
                  주소를 선택한 뒤 공식 행정동 후보를 확인합니다. 후보가 보이지 않으면 도로명 주소를 다시 선택해 주세요.
                </Text>
              )}
              <AppTextInput
                value={formDistrict}
                onChangeText={(v) => {
                  setFormDistrict(v);
                  setFormAdministrativeCode(
                    verifiedAdministrativeCode({
                      province: formProvince,
                      district: formDistrictArea,
                      administrativeDistrict: v,
                    }) ?? '',
                  );
                }}
                placeholder="행정동을 입력하거나 위에서 선택해 주세요"
              />

              <View ref={detailAddressRef} collapsable={false}>
                <FieldLabel>상세 주소</FieldLabel>
              </View>
              <AppTextInput value={formDetail} onChangeText={setFormDetail} placeholder="1층 102호, 지선빌딩 뒷편 등 상세 주소" />
              {formRoad ? (
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                  <Pressable
                    onPress={() => Linking.openURL(mapSearchLinks(formRoad, formDetail).naver).catch(() => undefined)}
                    style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: COLORS.cardBorder, backgroundColor: COLORS.bgElevated }}
                  >
                    <Text style={{ color: COLORS.text, fontSize: 13, fontWeight: '700' }}>네이버 지도에서 보기</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => Linking.openURL(mapSearchLinks(formRoad, formDetail).google).catch(() => undefined)}
                    style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: COLORS.cardBorder, backgroundColor: COLORS.bgElevated }}
                  >
                    <Text style={{ color: COLORS.text, fontSize: 13, fontWeight: '700' }}>구글 지도에서 보기</Text>
                  </Pressable>
                </View>
              ) : (
                <Text style={{ color: COLORS.sub, fontSize: 12, lineHeight: 18, marginBottom: 12 }}>
                  정확한 도로명 주소는 소비자 앱의 거리 계산, 가까운 순 정렬, 지도 길찾기에 영향을 줍니다. 업태·업종은 매장 정보에 반영되고 전자세금계산서 발행 기준 정보로 활용됩니다.
                </Text>
              )}

              <FieldLabel>업태 *</FieldLabel>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                {BUSINESS_TYPES.map((t) => (
                  <Chip
                    key={t}
                    label={t}
                    selected={formBusinessType === t}
                    onPress={() => {
                      setFormBusinessType(t);
                      setFormBusinessKind('');
                    }}
                  />
                ))}
              </View>
              <FieldLabel>업종 *</FieldLabel>
              {formBusinessType ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                  {businessKindOptions(formBusinessType).map((k) => (
                    <Chip key={k} label={k} selected={formBusinessKind === k} onPress={() => setFormBusinessKind(k)} />
                  ))}
                </View>
              ) : (
                <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginBottom: 12 }}>업태를 먼저 선택해 주세요.</Text>
              )}
              <View style={{ backgroundColor: COLORS.bgElevated, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, padding: 12, marginBottom: 14 }}>
                <Text style={{ color: COLORS.faint, fontSize: 12, fontWeight: '700' }}>표준 업태·업종 요약</Text>
                <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700', marginTop: 4 }}>
                  {formBusinessType || '업태 미선택'} · {formBusinessKind || '업종 미선택'}
                </Text>
              </View>

              <FieldLabel>매장 사진 · {photoCounter(formPhotos)}</FieldLabel>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                <View style={{ flex: 1 }}>
                  <SecondaryButton title="사진 추가" onPress={() => setFormPhotos((n) => Math.min(6, n + 1))} disabled={formPhotos >= 6} />
                </View>
                <View style={{ flex: 1 }}>
                  <SecondaryButton title="사진 삭제" onPress={() => setFormPhotos((n) => Math.max(0, n - 1))} disabled={formPhotos <= 0} />
                </View>
              </View>
              <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginBottom: 14 }}>매장 사진은 쿠폰 사진과 별도로 관리됩니다.</Text>

              <PrimaryButton title="저장하기" onPress={saveProfile} loading={busy} busyLabel="저장 중…" />
            </Card>
          ) : (
            <EmptyView message="매장 정보를 불러오지 못했습니다." />
          )}

          <SectionTitle>영업 · 쿠폰 설정</SectionTitle>
          <Card>
            <ToggleRow label="매장 영업" value={profile?.operating ?? false} onChange={toggleOperating} />
            <ToggleRow label="쿠폰 발행" value={profile?.couponPublishOn ?? false} onChange={togglePublish} />
            <ToggleRow label="쿠폰 노출" value={profile?.couponExposureOn ?? false} onChange={toggleExposure} />
          </Card>

          <SectionTitle>구성원 · 매장 권한</SectionTitle>
          <SecondaryButton title="구성원 관리 열기" onPress={() => goView('members')} />
        </>
      ) : null}

      {view === 'pin' ? (
        <>
          <DetailHeader title="매장 쿠폰 PIN 설정" onBack={goList} />
          <Card>
            <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700' }}>이 매장의 공용 PIN을 설정합니다</Text>
            <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 20, marginTop: 8 }}>
              가입 시에는 PIN을 설정하지 않습니다. 매장을 등록한 뒤 매장별로 4자 공용 PIN을 설정합니다. PIN을 설정해야 첫 쿠폰을 발행할 수 있습니다. 영문자만, 숫자만 또는 영문·숫자 혼합으로 설정할 수 있으며 영문자는 대문자로 저장됩니다.
            </Text>
          </Card>
          <Card>
            <FieldLabel>새 PIN 4자</FieldLabel>
            <AppTextInput
              value={newPin}
              onChangeText={(v) => setNewPin(normalizeStorePin(v))}
              secureTextEntry
              keyboardType="default"
              autoCapitalize="characters"
              placeholder="영문과 숫자 조합 4자"
            />
            <PrimaryButton
              title={hasStorePin ? '매장 PIN 변경' : '매장 PIN 저장'}
              onPress={savePin}
              loading={busy}
              busyLabel="저장 중…"
            />
          </Card>
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700' }}>현재 설정된 PIN</Text>
              <Badge label={hasStorePin ? '사용 중' : '미설정'} tone={hasStorePin ? 'success' : 'warning'} />
            </View>
            <Text style={{ color: COLORS.sub, fontSize: 14, marginTop: 10 }}>
              {hasStorePin ? 'PIN이 설정되어 있습니다.' : '아직 설정된 PIN이 없습니다.'}
            </Text>
            <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 6 }}>
              PIN을 삭제하거나 비워 초기화하는 기능은 제공하지 않습니다.
            </Text>
          </Card>
        </>
      ) : null}

      {view === 'inquiry' ? (
        <>
          <DetailHeader title="고객센터 / 1:1 문의·불만 접수" onBack={goList} />
          <Card>
            <FieldLabel>문의 유형 선택</FieldLabel>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              {inqTypes.map((t) => (
                <Chip key={t} label={t} selected={inqType === t} onPress={() => setInqType(t)} />
              ))}
            </View>
            <FieldLabel>문의 제목</FieldLabel>
            <AppTextInput value={inqTitle} onChangeText={setInqTitle} placeholder="제목을 입력하세요" />
            <FieldLabel>문의 내용</FieldLabel>
            <AppTextInput value={inqBody} onChangeText={setInqBody} placeholder="궁금한 점을 적어 주세요" multiline style={{ minHeight: 120 }} />
            <Text style={{ color: COLORS.faint, fontSize: 12, marginBottom: 12 }}>제목 2자 이상, 내용 10자 이상 입력해 주세요. 실시간 대화가 아니라 접수 후 진행 상황을 목록에서 확인합니다.</Text>
            <PrimaryButton title="문의 저장" onPress={submitInquiry} loading={busy} busyLabel="저장 중…" />
          </Card>

          <SectionTitle>최근 문의</SectionTitle>
          {inquiries.length === 0 ? (
            <EmptyView message="최근 문의 내역이 없습니다." />
          ) : (
            visibleInquiries(inquiries).map((inq) => (
              <Card key={inq.id}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700', flex: 1 }} numberOfLines={1}>{inq.title}</Text>
                  <Badge label={inq.status} tone="info" />
                </View>
                <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 4 }}>{inq.type} · {formatDateTime(inq.createdAt)}</Text>
                <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 4, lineHeight: 19 }}>{inq.body}</Text>
              </Card>
            ))
          )}
        </>
      ) : null}

      {view === 'members' ? (
        <>
          <DetailHeader title="구성원 · 매장 권한" onBack={goList} />
          {members.length === 0 ? (
            <EmptyView message="등록된 구성원이 없습니다." />
          ) : (
            members.map((m) => (
              <Card key={m.id}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View>
                    <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700' }}>{m.name} · {m.role}</Text>
                    <Text style={{ color: COLORS.sub, fontSize: 12 }}>{m.email}</Text>
                  </View>
                  <Pressable onPress={() => { setRemoveError(null); setRemoveTarget(m); }} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}>
                    <Text style={{ color: COLORS.danger, fontSize: 13, fontWeight: '600' }}>삭제</Text>
                  </Pressable>
                </View>
                <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 8 }}>권한 (매장별 지정)</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                  {[{ key: 'COUPON_REDEEM', label: '쿠폰 사용' }, { key: 'RESERVATION', label: '예약 관리' }, { key: 'COUPON_CREATE', label: '쿠폰 만들기' }, { key: 'WALLET', label: '지갑·정산' }].map((perm) => (
                    <Chip key={perm.key} label={perm.label} selected={m.permissions.includes(perm.key)} onPress={() => togglePermission(m, perm.key)} />
                  ))}
                </View>
              </Card>
            ))
          )}
          <Card>
            <FieldLabel>구성원 이름</FieldLabel>
            <AppTextInput value={memberName} onChangeText={setMemberName} placeholder="이름" />
            <FieldLabel>구성원 이메일</FieldLabel>
            <AppTextInput value={memberEmail} onChangeText={setMemberEmail} placeholder="이메일" keyboardType="email-address" autoCapitalize="none" />
            <FieldLabel>역할</FieldLabel>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              {['매니저', '직원', '정산 담당'].map((r) => (
                <Chip key={r} label={r} selected={memberRole === r} onPress={() => setMemberRole(r)} />
              ))}
            </View>
            <SecondaryButton title="구성원 추가" onPress={addMember} loading={busy} />
          </Card>
        </>
      ) : null}

      {/* 도로명 주소 검색 팝업 */}
      <Modal visible={addressSearchOpen} transparent animationType="fade" onRequestClose={() => setAddressSearchOpen(false)}>
        <View style={{ flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 24 }}>
          <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} onPress={() => setAddressSearchOpen(false)} accessibilityLabel="주소 검색 닫기" />
          <View style={{ backgroundColor: COLORS.surface, borderRadius: 20, borderWidth: 1, borderColor: COLORS.cardBorder, maxWidth: 620, width: '100%', alignSelf: 'center', maxHeight: '92%', overflow: 'hidden' }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.cardBorder }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: COLORS.faint, fontSize: 12, fontWeight: '700' }}>도로명·우편번호</Text>
                <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '800', marginTop: 2 }}>주소 검색</Text>
              </View>
              <Pressable onPress={() => setAddressSearchOpen(false)} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="닫기">
                <LineIcon name="close" size={20} color={COLORS.sub} />
              </Pressable>
            </View>
            <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 16 }}>
              <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 20, marginBottom: 12 }}>
                검색 결과에서 도로명 주소를 선택해 주세요. 선택하면 입력란에 바로 반영됩니다. 선택만으로는 저장되지 않습니다.
              </Text>
              {Platform.OS === 'web' ? (
                <View style={{ borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, overflow: 'hidden', backgroundColor: COLORS.bgElevated }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.cardBorder }}>
                    <Text style={{ color: COLORS.text, fontSize: 13, fontWeight: '700' }}>우편번호 검색 위젯</Text>
                    <Text style={{ color: COLORS.faint, fontSize: 12 }}>카카오·다음</Text>
                  </View>
                  {addressLoading ? (
                    <View style={{ minHeight: 180, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
                      <LoadingView label="주소 검색창을 불러오고 있어요…" />
                    </View>
                  ) : addressLoadFailed ? (
                    <View style={{ padding: 16 }}>
                      <Text style={{ color: COLORS.danger, fontSize: 13, lineHeight: 20 }}>
                        주소 검색 서비스를 불러오지 못했습니다. 연결 상태를 확인한 뒤 다시 시도해 주세요.
                      </Text>
                      <View style={{ marginTop: 10 }}>
                        <SecondaryButton
                          title="다시 시도"
                          onPress={() => {
                            setAddressLoadFailed(false);
                            setAddressLoading(true);
                            setTimeout(() => setAddressLoading(false), 450);
                          }}
                        />
                      </View>
                    </View>
                  ) : (
                    <View style={{ padding: 14 }}>
                      <FieldLabel>검색어 입력</FieldLabel>
                      <AppTextInput
                        value={addressQuery}
                        onChangeText={setAddressQuery}
                        placeholder="예: 테헤란로 123, 건물명, 동네 이름"
                        returnKeyType="search"
                        onSubmitEditing={runAddressSearch}
                      />
                      <View style={{ marginTop: 10 }}>
                        <SecondaryButton title={addressLoading ? '검색 중…' : '검색'} onPress={runAddressSearch} disabled={addressLoading} />
                      </View>
                      {addressError ? (
                        <View style={{ backgroundColor: COLORS.dangerBg, borderRadius: 12, padding: 12, marginTop: 12 }}>
                          <Text style={{ color: COLORS.danger, fontSize: 13, lineHeight: 19 }}>{addressError}</Text>
                          <View style={{ marginTop: 10 }}>
                            <SecondaryButton title="다시 시도" onPress={() => setAddressError(null)} />
                          </View>
                        </View>
                      ) : null}
                      {addressSearched ? (
                        <>
                          <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700', marginTop: 16 }}>검색 결과</Text>
                          <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 4 }}>
                            도로명과 건물번호, 건물명을 확인해 매장 주소와 맞는 항목을 선택해 주세요.
                          </Text>
                          {[
                            { roadAddress: '서울특별시 강남구 테헤란로 123', postalCode: '06132', province: '서울특별시', district: '강남구', administrativeDistrict: '역삼동', administrativeCode: '1168010100', buildingName: '팅커벨빌딩' },
                            { roadAddress: '서울특별시 강남구 테헤란로 123길 12', postalCode: '06133', province: '서울특별시', district: '강남구', administrativeDistrict: '역삼동', administrativeCode: '1168010100', buildingName: '' },
                            { roadAddress: '서울특별시 마포구 양화로 45', postalCode: '04044', province: '서울특별시', district: '마포구', administrativeDistrict: '합정동', administrativeCode: '1144012200', buildingName: '' },
                          ].map((item) => (
                            <Pressable
                              key={item.roadAddress}
                              onPress={() => applyAddressSelection(item)}
                              style={{ minHeight: 64, justifyContent: 'center', borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginTop: 10, backgroundColor: COLORS.bgElevated }}
                            >
                              <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700', lineHeight: 20 }}>{item.roadAddress}</Text>
                              <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 2 }}>
                                {item.postalCode} · {item.province} {item.district} {item.administrativeDistrict}
                                {item.buildingName ? ` · ${item.buildingName}` : ''}
                              </Text>
                            </Pressable>
                          ))}
                        </>
                      ) : (
                        <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 12 }}>
                          도로명·건물번호나 건물명으로 검색하면 결과가 이 영역에 표시됩니다.
                        </Text>
                      )}
                    </View>
                  )}
                </View>
              ) : (
                <View style={{ borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, padding: 16, backgroundColor: COLORS.bgElevated }}>
                  <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' }}>주소 검색 위젯을 불러올 수 없습니다</Text>
                  <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 6 }}>
                    모바일 앱에서는 우편번호 검색 위젯이 이 영역에 열립니다. 미리보기에서는 웹 화면에서 검색 흐름을 확인할 수 있습니다.
                  </Text>
                  <View style={{ marginTop: 10 }}>
                    <SecondaryButton title="다시 시도" onPress={() => setAddressLoadFailed((v) => !v)} />
                  </View>
                </View>
              )}
            </ScrollView>
            <View style={{ paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 1, borderTopColor: COLORS.cardBorder }}>
              <SecondaryButton title="닫기" onPress={() => setAddressSearchOpen(false)} />
            </View>
          </View>
        </View>
      </Modal>

      {/* 정기 구독 및 파트너 안내 모달 */}
      <Modal visible={partnerOpen} transparent animationType="fade" onRequestClose={closePartner}>
        <View style={{ flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 24 }}>
          <View style={{ backgroundColor: COLORS.surface, borderRadius: 20, borderWidth: 1, borderColor: COLORS.cardBorder, maxWidth: 430, width: '100%', alignSelf: 'center', maxHeight: '86%', overflow: 'hidden' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.cardBorder }}>
              <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '800', flex: 1 }}>
                {partnerStep === 'benefits' ? '영업 파트너십 안내' : '파트너 수당 계좌 등록'}
              </Text>
              <Pressable onPress={closePartner} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="닫기">
                <Text style={{ color: COLORS.sub, fontSize: 14, fontWeight: '700' }}>닫기</Text>
              </Pressable>
            </View>

            <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 16 }}>
              {partnerStep === 'benefits' ? (
                <>
                  <Text style={{ color: COLORS.accent, fontSize: 13, fontWeight: '800' }}>{partnerBenefitLabel(partnerPage)}</Text>
                  <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '800', lineHeight: 25, marginTop: 6 }}>{partnerBenefit.title}</Text>
                  <Text style={{ color: COLORS.sub, fontSize: 14, lineHeight: 22, marginTop: 10 }}>{partnerBenefit.body}</Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 16, alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <SecondaryButton title="이전 혜택" onPress={() => setPartnerPage((p) => Math.max(0, p - 1))} disabled={partnerPage === 0} />
                    </View>
                    <Text style={{ color: COLORS.sub, fontSize: 13, fontWeight: '700' }}>{partnerPage + 1} / {PARTNER_BENEFITS.length}</Text>
                    <View style={{ flex: 1 }}>
                      <SecondaryButton title="다음 혜택" onPress={() => setPartnerPage((p) => Math.min(PARTNER_BENEFITS.length - 1, p + 1))} disabled={partnerPage >= PARTNER_BENEFITS.length - 1} />
                    </View>
                  </View>
                  <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 10 }}>
                    안내 문구가 있다는 것만으로 실제 수당 산정·지급이 완료된 것은 아닙니다. 아래 버튼은 계좌 입력 단계로 이동합니다.
                  </Text>
                </>
              ) : (
                <>
                  {partnerAccount ? (
                    <View style={{ backgroundColor: COLORS.bgElevated, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, padding: 12, marginBottom: 12 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700', flex: 1 }}>{partnerAccount.bankName} {partnerAccount.maskedAccountNumber}</Text>
                        <Badge label={partnerAccount.verified ? '인증됨' : '미인증'} tone={partnerAccount.verified ? 'success' : 'warning'} />
                      </View>
                      <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 4 }}>예금주 {partnerAccount.maskedHolderName}</Text>
                    </View>
                  ) : null}
                  <FieldLabel>거래 은행 선택</FieldLabel>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                    {PARTNER_BANK_OPTIONS.map((b) => (
                      <Chip key={b} label={b} selected={bankName === b} onPress={() => setBankName(b)} />
                    ))}
                  </View>
                  <FieldLabel>수당 수령 계좌번호</FieldLabel>
                  <AppTextInput value={accountNumber} onChangeText={(v) => setAccountNumber(v.replace(/[^0-9]/g, '').slice(0, 20))} keyboardType="number-pad" placeholder="계좌번호 8~20자리" />
                  <FieldLabel>예금주명</FieldLabel>
                  <AppTextInput value={holderName} onChangeText={(v) => setHolderName(v.slice(0, 40))} placeholder="예금주명 2~40자" />
                  <Pressable onPress={() => setAccountAgreed((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, marginBottom: 8 }}>
                    <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 1, borderColor: accountAgreed ? COLORS.accent : COLORS.cardBorder, backgroundColor: accountAgreed ? COLORS.accent : COLORS.card, alignItems: 'center', justifyContent: 'center' }}>
                      {accountAgreed ? <LineIcon name="check" size={14} color="#fff" /> : null}
                    </View>
                    <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '600', flex: 1 }}>계좌정보를 영업 파트너 수당 지급 목적으로 저장하는 데 동의합니다</Text>
                  </Pressable>
                  <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginBottom: 10 }}>
                    계좌 정보는 암호화해 저장하고 화면에는 마스킹된 정보만 표시합니다. 저장만으로 실명 확인·계좌 인증·실제 송금이 완료된 것은 아닙니다.
                  </Text>
                  {accountError ? <Text style={{ color: COLORS.danger, fontSize: 13, marginBottom: 10 }}>{accountError}</Text> : null}
                </>
              )}
            </ScrollView>

            <View style={{ paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 1, borderTopColor: COLORS.cardBorder }}>
              {partnerStep === 'benefits' ? (
                <PrimaryButton title="영업 파트너 신청 및 수당 계좌 등록" onPress={() => setPartnerStep('account')} />
              ) : (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <SecondaryButton title="혜택 다시 보기" onPress={() => setPartnerStep('benefits')} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <PrimaryButton title="파트너 정산 계좌 저장" onPress={() => void savePartnerAccount()} loading={savingAccount} busyLabel="저장 중…" />
                  </View>
                </View>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* 법인사업자정보 모달 */}
      <Modal visible={corporateOpen} transparent animationType="fade" onRequestClose={() => setCorporateOpen(false)}>
        <View style={{ flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 24 }}>
          <View style={{ backgroundColor: COLORS.surface, borderRadius: 20, borderWidth: 1, borderColor: COLORS.cardBorder, maxWidth: 700, width: '100%', alignSelf: 'center', maxHeight: '88%', overflow: 'hidden' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.cardBorder }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '800' }}>법인사업자정보</Text>
                <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 2 }}>사업자 및 서비스 운영 안내</Text>
              </View>
              <Pressable onPress={() => setCorporateOpen(false)} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="닫기">
                <LineIcon name="close" size={20} color={COLORS.sub} />
              </Pressable>
            </View>
            <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 14, paddingBottom: 18 }}>
              <Text style={infoTitle}>법인사업자 정보</Text>
              <InfoRow label="상호명" value={CORPORATE_INFO.name} />
              <InfoRow label="대표자명" value={CORPORATE_INFO.representative} />
              <InfoRow label="사업자등록번호" value={CORPORATE_INFO.businessNumber} />
              <InfoRow label="법인등록번호" value={CORPORATE_INFO.corporationNumber} />
              <InfoRow label="사업장 주소" value={CORPORATE_INFO.address} />
              <InfoRow label="고객센터 유선번호" value={CORPORATE_INFO.supportPhone} />
              <Pressable onPress={callSupportPhone} style={{ minHeight: 48, justifyContent: 'center', marginTop: 4 }}>
                <Text style={{ color: COLORS.accent, fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' }}>고객센터에 전화하기</Text>
              </Pressable>

              <Text style={infoTitle}>서비스 운영 방침 및 이용약관 요약</Text>
              <Text style={infoBody}>
                팅커벨은 사업자와 소비자를 연결하고 매장·쿠폰·광고 이용 기능을 제공합니다. 사업자와 이용자는 정확한 정보를 제공하고 쿠폰 사용 기간·조건 및 서비스 이용약관을 확인해야 합니다. 관계 법령과 이용약관에 따라 서비스를 운영하며, 위반 행위는 해당 기준에 따라 조치할 수 있습니다.
              </Text>

              <Text style={infoTitle}>개인정보 수집·이용 및 보유 기간</Text>
              <Text style={infoBody}>
                수집·이용 목적은 회원가입 및 본인확인, 계정·매장·쿠폰 운영, 결제·환불 처리, 고객 문의 응대, 부정 이용 방지입니다. 보유·이용 기간은 회원 탈퇴 시까지이며, 관련 법령에 보존 의무가 있는 정보는 법령상 기간 동안 별도 보관한 뒤 파기합니다.
              </Text>

              <Text style={infoTitle}>환불 및 청약철회</Text>
              <Text style={infoBody}>
                결제 완료 후 7일 이내 환불 또는 청약철회를 요청할 수 있습니다. 쿠폰을 이미 사용했거나 서비스 제공이 시작된 경우에는 법령과 상품별 조건에 따라 환불이 제한될 수 있습니다. 환불 문의는 위 고객센터 전화번호로 접수해 주세요.
              </Text>

              <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 14 }}>
                이 화면은 주요 내용의 요약 안내이며, 실제 이용에는 게시된 약관·개인정보 처리방침과 결제별 조건이 적용됩니다.
              </Text>
            </ScrollView>
            <View style={{ alignItems: 'flex-end', paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 1, borderTopColor: COLORS.cardBorder }}>
              <View style={{ minWidth: 120 }}>
                <PrimaryButton title="확인" onPress={() => setCorporateOpen(false)} />
              </View>
            </View>
          </View>
        </View>
      </Modal>

      <ConfirmDialog
        visible={!!removeTarget}
        title="구성원 삭제"
        message={removeTarget ? `${removeTarget.name} 님을 이 매장에서 삭제하시겠습니까?${removeError ? `\n${removeError}` : ''}` : ''}
        confirmLabel="삭제하기"
        danger
        busy={removeBusy}
        onCancel={() => { if (!removeBusy) { setRemoveTarget(null); setRemoveError(null); } }}
        onConfirm={() => { if (removeTarget) void doRemoveMember(removeTarget); }}
      />
      <ConfirmDialog
        visible={!!cardRemoveTarget}
        title="충전 카드 삭제"
        message={cardRemoveTarget ? `${cardRemoveTarget.issuer} ···· ${cardRemoveTarget.last4} 카드를 삭제하시겠습니까?` : ''}
        confirmLabel="삭제하기"
        danger
        busy={cardBusy}
        onCancel={() => { if (!cardBusy) setCardRemoveTarget(null); }}
        onConfirm={() => { if (cardRemoveTarget) void removeDepositCard(cardRemoveTarget); }}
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

function HttpSettingsScreen({ api, onSignOut }: { api: MerchantExtensionsApi; onSignOut: () => Promise<void> }) {
  type Page = 'home' | 'store' | 'pin' | 'members' | 'support';
  const [page, setPage] = useState<Page>('home');
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [store, setStore] = useState<MerchantStoreDto | null | undefined>(undefined);
  const [members, setMembers] = useState<MerchantMemberDto[]>([]);
  const [tickets, setTickets] = useState<MerchantSupportTicketDto[]>([]);
  const [busy, setBusy] = useState(false);
  const [storeName, setStoreName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [ticket, setTicket] = useState<MerchantSupportTicketDto | null>(null);
  const [messages, setMessages] = useState<MerchantSupportMessageDto[]>([]);
  const [reply, setReply] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    setError(null);
    try {
      const [loadedStore, loadedMembers, loadedTickets] = await Promise.all([
        api.getMerchantStore(),
        api.listMerchantMembers(),
        api.listMerchantSupportTickets(),
      ]);
      setStore(loadedStore);
      setMembers(loadedMembers);
      setTickets(loadedTickets);
      if (loadedStore) {
        setStoreName(loadedStore.store_name);
        setAddress(loadedStore.address);
        setPhone(loadedStore.phone);
        setLatitude(loadedStore.latitude === null ? '' : String(loadedStore.latitude));
        setLongitude(loadedStore.longitude === null ? '' : String(loadedStore.longitude));
      }
    } catch (e) {
      setLoadFailed(true);
      setError(e instanceof Error ? e.message : '설정 정보를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => { void load(); }, [load]);

  function backHome() {
    setPage('home');
    setError(null);
  }

  async function saveStore() {
    if (!store || busy) return;
    const latText = latitude.trim();
    const lonText = longitude.trim();
    const lat = latText === '' ? null : Number(latText);
    const lon = lonText === '' ? null : Number(lonText);
    if ((latText === '') !== (lonText === '') || (lat !== null && !Number.isFinite(lat)) || (lon !== null && !Number.isFinite(lon))) {
      setError('위도와 경도는 모두 비우거나 유효한 숫자로 함께 입력해 주세요.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await api.updateMerchantStore({
        store_name: storeName,
        address,
        phone,
        latitude: lat,
        longitude: lon,
      });
      setStore(updated);
      setStoreName(updated.store_name);
      setAddress(updated.address);
      setPhone(updated.phone);
      setLatitude(updated.latitude === null ? '' : String(updated.latitude));
      setLongitude(updated.longitude === null ? '' : String(updated.longitude));
      backHome();
    } catch (e) {
      setError(e instanceof Error ? e.message : '매장 정보를 저장하지 못했습니다.');
    } finally {
      setBusy(false);
    }
  }

  async function changePin() {
    if (busy) return;
    if (!/^\d{4}$/.test(currentPin) || !/^\d{4}$/.test(newPin)) {
      setError('현재 PIN과 새 PIN을 각각 숫자 4자리로 입력해 주세요.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.changeMerchantStorePin(currentPin, newPin);
      setCurrentPin('');
      setNewPin('');
      backHome();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'PIN을 변경하지 못했습니다.');
    } finally {
      setBusy(false);
    }
  }

  async function openTicket(ticketId: number) {
    setBusy(true);
    setError(null);
    try {
      const [loadedTicket, loadedMessages] = await Promise.all([
        api.getMerchantSupportTicket(ticketId),
        api.listMerchantSupportTicketMessages(ticketId),
      ]);
      setTicket(loadedTicket);
      setMessages(loadedMessages);
      setReply('');
    } catch (e) {
      setError(e instanceof Error ? e.message : '문의 내용을 불러오지 못했습니다.');
    } finally {
      setBusy(false);
    }
  }

  async function sendReply() {
    if (!ticket || !reply.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.sendMerchantSupportTicketMessage(ticket.id, reply.trim());
      setReply('');
      const [loadedTicket, loadedMessages] = await Promise.all([
        api.getMerchantSupportTicket(ticket.id),
        api.listMerchantSupportTicketMessages(ticket.id),
      ]);
      setTicket(loadedTicket);
      setMessages(loadedMessages);
    } catch (e) {
      setError(e instanceof Error ? e.message : '답변을 전송하지 못했습니다.');
    } finally {
      setBusy(false);
    }
  }

  async function updateTicketStatus(status: 'waiting_consumer' | 'closed') {
    if (!ticket || busy) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await api.updateMerchantSupportTicket(ticket.id, status);
      setTicket(updated);
      setTickets((prev) => prev.map((item) => item.id === updated.id ? updated : item));
    } catch (e) {
      setError(e instanceof Error ? e.message : '문의 상태를 변경하지 못했습니다.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 16 }}><ScreenTitle title="설정" /><LoadingView label="설정 정보를 불러오는 중입니다." /></ScrollView>;
  }

  if (loadFailed) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <ScreenTitle title="설정" />
        <ErrorBanner message={error} />
        <SecondaryButton title="다시 불러오기" onPress={() => void load()} />
        <View style={{ height: 8 }} />
        <SecondaryButton title="로그아웃" onPress={() => void onSignOut()} />
      </ScrollView>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <ScreenTitle title="설정" subtitle="매장 정보·PIN·구성원·고객센터 문의를 관리하세요." />
      <View style={{ height: 12 }} />
      <ErrorBanner message={error} />
      {error && store === undefined ? <SecondaryButton title="다시 불러오기" onPress={() => void load()} /> : null}

      {page === 'home' ? (
        <>
          {store === null ? (
            <Card><Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700' }}>매장 미등록</Text><Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 20, marginTop: 6 }}>서버에 등록된 매장이 없습니다. 이 화면에서는 매장을 새로 만들거나 정보를 추정하지 않습니다.</Text></Card>
          ) : store ? (
            <MenuCard title="매장정보" description={`${store.store_name} · ${store.address}`} onPress={() => setPage('store')} />
          ) : (
            <Card><Text style={{ color: COLORS.sub, fontSize: 13 }}>매장 정보를 확인할 수 없습니다.</Text></Card>
          )}
          <MenuCard title="매장 쿠폰 PIN 변경" description="현재 PIN과 새 PIN을 숫자 4자리로 입력합니다." onPress={() => { setError(null); setPage('pin'); }} />
          <MenuCard title="구성원" description={`${members.length}명 · 초대 및 역할 변경은 지원되지 않습니다.`} onPress={() => setPage('members')} />
          <MenuCard title="고객센터 문의" description={`${tickets.length}건 · 기존 문의의 답변과 허용된 상태 변경만 지원합니다.`} onPress={() => { setTicket(null); setPage('support'); }} />
          <View style={{ marginTop: 18 }}><SecondaryButton title="설정 새로고침" onPress={() => void load()} /></View>
          <View style={{ marginTop: 8 }}><SecondaryButton title="로그아웃" onPress={() => void onSignOut()} /></View>
        </>
      ) : null}

      {page === 'store' ? (
        <>
          <DetailHeader title="매장정보" onBack={backHome} />
          {store === null ? <Card><Text style={{ color: COLORS.text, fontSize: 14 }}>매장 미등록</Text></Card> : store ? (
            <Card>
              <FieldLabel>매장명</FieldLabel><AppTextInput value={storeName} onChangeText={setStoreName} />
              <FieldLabel>주소</FieldLabel><AppTextInput value={address} onChangeText={setAddress} />
              <FieldLabel>전화번호</FieldLabel><AppTextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
              <FieldLabel>위도</FieldLabel><AppTextInput value={latitude} onChangeText={setLatitude} keyboardType="decimal-pad" placeholder="null은 비워 두세요" />
              <FieldLabel>경도</FieldLabel><AppTextInput value={longitude} onChangeText={setLongitude} keyboardType="decimal-pad" placeholder="null은 비워 두세요" />
              <PrimaryButton title="저장하기" onPress={() => void saveStore()} loading={busy} busyLabel="저장 중…" />
            </Card>
          ) : <EmptyView message="매장 정보를 확인할 수 없습니다. 먼저 새로고침해 주세요." />}
        </>
      ) : null}

      {page === 'pin' ? (
        <>
          <DetailHeader title="매장 쿠폰 PIN 변경" onBack={backHome} />
          <Card>
            <FieldLabel>현재 PIN (숫자 4자리)</FieldLabel>
            <AppTextInput value={currentPin} onChangeText={(value) => setCurrentPin(value.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad" secureTextEntry placeholder="현재 PIN" />
            <FieldLabel>새 PIN (숫자 4자리)</FieldLabel>
            <AppTextInput value={newPin} onChangeText={(value) => setNewPin(value.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad" secureTextEntry placeholder="새 PIN" />
            <PrimaryButton title="PIN 변경" onPress={() => void changePin()} loading={busy} busyLabel="변경 중…" />
          </Card>
        </>
      ) : null}

      {page === 'members' ? (
        <>
          <DetailHeader title="구성원" onBack={backHome} />
          {members.length === 0 ? <EmptyView message="구성원이 없습니다." /> : members.map((member) => (
            <Card key={member.auth_id}>
              <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' }}>{member.login_id}</Text>
              <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 4 }}>역할: {member.role ?? '미지정'} · {member.is_active ? '활성' : '비활성'}</Text>
            </Card>
          ))}
          <Card><Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18 }}>계약에 구성원 초대 및 역할 변경 기능이 없어 이 화면에서는 제공하지 않습니다.</Text></Card>
        </>
      ) : null}

      {page === 'support' ? (
        <>
          <DetailHeader title="고객센터 문의" onBack={backHome} />
          {ticket ? (
            <>
              <SecondaryButton title="문의 목록으로" onPress={() => { setTicket(null); setError(null); }} />
              <Card>
                <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700' }}>{ticket.subject}</Text>
                <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 5 }}>상태: {ticket.status} · 소비자: {ticket.consumer_ref}</Text>
              </Card>
              {messages.length === 0 ? <EmptyView message="메시지가 없습니다." /> : messages.map((message) => (
                <Card key={message.id}>
                  <Text style={{ color: COLORS.text, fontSize: 12, fontWeight: '700' }}>{message.sender_role === 'consumer' ? '소비자' : '매장'} · {message.sender_ref}</Text>
                  <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 20, marginTop: 5 }}>{message.body}</Text>
                  <Text style={{ color: COLORS.faint, fontSize: 11, marginTop: 5 }}>{formatDateTime(message.created_at)}</Text>
                </Card>
              ))}
              {ticket.status !== 'closed' ? (
                <Card>
                  <FieldLabel>답변</FieldLabel>
                  <AppTextInput value={reply} onChangeText={setReply} multiline placeholder="답변 내용을 입력하세요" style={{ minHeight: 96 }} />
                  <PrimaryButton title="답변 전송" onPress={() => void sendReply()} loading={busy} disabled={!reply.trim()} busyLabel="전송 중…" />
                  <View style={{ height: 8 }} />
                  <SecondaryButton title="소비자 답변 대기(waiting_consumer)" onPress={() => void updateTicketStatus('waiting_consumer')} disabled={busy} />
                  <View style={{ height: 8 }} />
                  <SecondaryButton title="문의 종료(closed)" onPress={() => void updateTicketStatus('closed')} disabled={busy} />
                </Card>
              ) : <Card><Text style={{ color: COLORS.sub, fontSize: 13 }}>종료된 문의입니다.</Text></Card>}
            </>
          ) : tickets.length === 0 ? <EmptyView message="문의 내역이 없습니다. 새 문의 생성은 지원되지 않습니다." /> : tickets.map((item) => (
            <Pressable key={item.id} onPress={() => void openTicket(item.id)}>
              <Card>
                <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' }}>{item.subject}</Text>
                <Text style={{ color: COLORS.sub, fontSize: 12, marginTop: 4 }}>상태: {item.status} · 소비자: {item.consumer_ref}</Text>
                <Text style={{ color: COLORS.faint, fontSize: 11, marginTop: 4 }}>{formatDateTime(item.created_at)}</Text>
              </Card>
            </Pressable>
          ))}
          {busy && !ticket ? <LoadingView label="문의 내용을 불러오는 중입니다." /> : null}
          <Text style={{ color: COLORS.faint, fontSize: 12, lineHeight: 18, marginTop: 8 }}>새 문의 생성 및 파일 첨부는 지원되지 않습니다.</Text>
        </>
      ) : null}
    </ScrollView>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '700', marginTop: 20, marginBottom: 10 }}>{children}</Text>;
}

function MenuCard({ title, description, onPress }: { title: string; description: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ minHeight: 68, marginBottom: 10 }}>
      <View style={{ backgroundColor: COLORS.card, borderRadius: 16, borderWidth: 1, borderColor: COLORS.cardBorder, padding: 16, minHeight: 68, justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700' }} numberOfLines={1}>{title}</Text>
            <Text style={{ color: COLORS.sub, fontSize: 12, lineHeight: 18, marginTop: 3 }} numberOfLines={2}>{description}</Text>
          </View>
          <LineIcon name="chevronRight" size={18} color={COLORS.faint} />
        </View>
      </View>
    </Pressable>
  );
}

function DetailHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 52, marginBottom: 10 }}>
      <Pressable onPress={onBack} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="뒤로가기">
        <LineIcon name="chevronLeft" size={22} color={COLORS.text} />
      </Pressable>
      <Text style={{ color: COLORS.text, fontSize: 20, fontWeight: '800', flex: 1 }} numberOfLines={1}>{title}</Text>
    </View>
  );
}

function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48 }}>
      <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '600' }}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ false: COLORS.cardBorder, true: COLORS.accent }} thumbColor="#FFFFFF" />
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: COLORS.divider }}>
      <Text style={{ color: COLORS.faint, fontSize: 13, fontWeight: '700', width: 110 }}>{label}</Text>
      <Text style={{ color: COLORS.text, fontSize: 13, lineHeight: 19, flex: 1 }}>{value}</Text>
    </View>
  );
}

const infoTitle: import('react-native').TextStyle = {
  color: COLORS.text,
  fontSize: 16,
  fontWeight: '800',
  marginTop: 20,
  marginBottom: 8,
};

const infoBody: import('react-native').TextStyle = {
  color: COLORS.sub,
  fontSize: 13,
  lineHeight: 20,
};
