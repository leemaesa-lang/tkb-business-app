/**
 * 쿠폰 상세 작성 폼 로직 (첨부 설명 기준)
 * - 할인 금액 1원 이상·정상가격 이하, 할인율 1~100% 검증
 * - 제목 60자 / 설명 300자 제한
 * - 문구 추천(제목만 있을 때 제안) / 다듬기(설명이 있을 때 보완)
 * - 연령대 복수 선택(전체는 단독), 미성년자 제외 시 10대 차단
 * - 리뷰 채널 복수 선택
 * - 달력 격자 생성(일요일·공휴일 구분용)
 */

export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 300;

export const USAGE_TYPES = [
  { key: 'VISIT_TAKEOUT', label: '방문·포장 전체' },
  { key: 'VISIT', label: '매장 방문' },
  { key: 'TAKEOUT', label: '포장 전용' },
] as const;
export type UsageType = (typeof USAGE_TYPES)[number]['key'];

export const REVIEW_CHANNEL_OPTIONS = [
  '인스타그램 피드',
  '네이버 블로그',
  '페이스북',
  '카카오스토리/기타',
  '틱톡',
  '유튜브',
];

export const AGE_BAND_OPTIONS = ['전체', '10대', '20대', '30대', '40대', '50대 이상'];

const AGE_RANGES: Record<string, [number, number | undefined]> = {
  '10대': [10, 19],
  '20대': [20, 29],
  '30대': [30, 39],
  '40대': [40, 49],
  '50대 이상': [50, undefined],
};

/** 연령대 복수 선택 토글: 전체는 단독, 미성년자 제외 시 10대 차단 */
export function toggleAgeBand(selected: string[], band: string, excludeMinor: boolean): string[] {
  if (band === '전체') return selected.includes('전체') ? [] : ['전체'];
  if (band === '10대' && excludeMinor) return selected;
  const withoutAll = selected.filter((b) => b !== '전체');
  return withoutAll.includes(band) ? withoutAll.filter((b) => b !== band) : [...withoutAll, band];
}

/** 선택한 연령대로 최소·최대 연령 계산 (전체/미선택이면 제한 없음) */
export function ageBandsToRange(bands: string[]): { ageMin?: number; ageMax?: number } {
  const active = bands.filter((b) => b !== '전체' && AGE_RANGES[b]);
  if (active.length === 0) return {};
  const mins = active.map((b) => AGE_RANGES[b][0]);
  const maxes = active.map((b) => AGE_RANGES[b][1]).filter((v): v is number => v !== undefined);
  return {
    ageMin: Math.min(...mins),
    ageMax: maxes.length === active.length ? Math.max(...maxes) : undefined,
  };
}

/** 기존 최소·최대 연령에서 연령대 복원 (수정 화면 초기값) */
export function ageBandsFromRange(ageMin?: number, ageMax?: number): string[] {
  if (ageMin === undefined && ageMax === undefined) return ['전체'];
  const out: string[] = [];
  for (const band of Object.keys(AGE_RANGES)) {
    const [mn, mx] = AGE_RANGES[band];
    const minOk = ageMin !== undefined && ageMin <= mn;
    const maxOk = mx === undefined ? ageMax === undefined : ageMax === undefined || ageMax >= mx;
    if (minOk && maxOk) {
      out.push(band);
    }
  }
  return out.length > 0 ? out : ['전체'];
}

/** 리뷰 채널 복수 선택 토글 */
export function toggleReviewChannel(selected: string[], channel: string): string[] {
  return selected.includes(channel) ? selected.filter((c) => c !== channel) : [...selected, channel];
}

export interface DiscountCalc {
  discountAmount: number;
  rate: number;
  consumerPrice: number;
}

/** 할인 계산: 금액/율 입력 → 할인 금액·할인율·손님 혜택가 */
export function calcDiscount(normalPrice: number, type: 'AMOUNT' | 'PERCENT', value: number): DiscountCalc {
  const discountAmount = type === 'AMOUNT' ? value : Math.round((normalPrice * value) / 100);
  const rate = normalPrice > 0 ? Math.round((discountAmount / normalPrice) * 100) : 0;
  return { discountAmount, rate, consumerPrice: Math.max(0, normalPrice - discountAmount) };
}

/** 할인 검증: 금액 1원 이상·정상가격 이하, 할인율 1~100% */
export function validateDiscount(normalPrice: number, type: 'AMOUNT' | 'PERCENT', value: number): { ok: boolean; reason?: string } {
  if (normalPrice <= 0) return { ok: false, reason: '정상 가격을 입력해 주세요.' };
  if (type === 'PERCENT') {
    if (value < 1 || value > 100) return { ok: false, reason: '할인율은 1% 이상 100% 이하로 입력해 주세요.' };
    return { ok: true };
  }
  if (value < 1) return { ok: false, reason: '할인 금액은 1원 이상 입력해 주세요.' };
  if (value > normalPrice) return { ok: false, reason: '할인 금액은 정상 가격을 넘을 수 없습니다.' };
  return { ok: true };
}

/** 제목만 있을 때 설명 문구 제안 (목업 내부 생성) */
export function suggestDescription(title: string, benefit: string, kindLabel: string): string {
  const t = title.trim();
  const b = benefit.trim();
  const benefitPart = b ? ` ${b} 혜택을 제공합니다.` : '';
  if (kindLabel.includes('체험단')) {
    return `${t} 모집합니다.${benefitPart} 선정되신 분께는 방문 일정과 리뷰 방법을 안내해 드립니다. 자세한 내용은 매장에 문의해 주세요.`;
  }
  if (kindLabel.includes('알바')) {
    return `${t} 근무 내용과 시간, 지원 방법은 매장 안내를 확인해 주세요.${benefitPart} 많은 지원 바랍니다.`;
  }
  return `${t} 이용 시 사용할 수 있는 쿠폰입니다.${benefitPart} 사용 기간과 조건을 확인하신 뒤 방문해 주세요.`;
}

/** 설명이 있을 때 문구 다듬기: 마침표 보완 + 공통 안내 문구 추가 (목업 내부 보완) */
export function polishDescription(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return trimmed;
  let out = trimmed;
  if (!/[.!?다요]$/.test(out)) out += '합니다.';
  const guide = '사용 기간과 조건을 확인하신 뒤 이용해 주세요.';
  if (!out.includes(guide)) out += ` ${guide}`;
  return out.slice(0, DESCRIPTION_MAX);
}

/* ---------- 달력 ---------- */

export const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

/** 공휴일·대체공휴일 (2026~2027 주요 공휴일) */
export const HOLIDAY_KEYS = new Set([
  '2026-01-01', '2026-02-16', '2026-02-17', '2026-02-18', '2026-03-01',
  '2026-05-05', '2026-05-24', '2026-06-06', '2026-08-15', '2026-08-17',
  '2026-09-25', '2026-09-26', '2026-09-27', '2026-10-03', '2026-10-05',
  '2026-10-09', '2026-12-25',
  '2027-01-01', '2027-02-06', '2027-02-07', '2027-02-08', '2027-03-01',
  '2027-05-05', '2027-06-06', '2027-08-15', '2027-08-16', '2027-09-24',
  '2027-10-03', '2027-10-04', '2027-10-09', '2027-12-25',
]);

export function dateKeyOf(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export interface CalendarCell {
  dateKey: string;
  day: number;
  weekday: number; // 0 일요일
  isSunday: boolean;
  isSaturday: boolean;
  isHoliday: boolean;
  isToday: boolean;
}

/** 한 달 달력 격자 (일요일 시작, 빈 칸은 null) */
export function buildCalendar(year: number, month: number, today: Date = new Date()): (CalendarCell | null)[] {
  const first = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0).getDate();
  const cells: (CalendarCell | null)[] = [];
  for (let i = 0; i < first.getDay(); i++) cells.push(null);
  const todayKey = dateKeyOf(today);
  for (let day = 1; day <= lastDay; day++) {
    const d = new Date(year, month - 1, day);
    const key = dateKeyOf(d);
    cells.push({
      dateKey: key,
      day,
      weekday: d.getDay(),
      isSunday: d.getDay() === 0,
      isSaturday: d.getDay() === 6,
      isHoliday: HOLIDAY_KEYS.has(key),
      isToday: key === todayKey,
    });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

/** '2026-12-31' → '2026년 12월 31일 (목)' */
export function formatKoreanDate(dateKey: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return dateKey;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return `${m[1]}년 ${Number(m[2])}월 ${Number(m[3])}일 (${WEEKDAY_LABELS[d.getDay()]})`;
}
