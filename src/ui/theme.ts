/**
 * 팅커벨 사업자 앱 디자인 토큰 v2 (스토어 출시 수준 딥 다크)
 * - 바탕: 딥 다크 #0E0F12 ~ #14161B, 카드 서피스 #1C1F26, 미세 구분선 #2A2E37
 * - 포인트: 팅커벨 오렌지 통일 (쿠폰 첫 화면 '+ 쿠폰 만들기'만 흰 바탕·짙은 글자 유지)
 * - 타이포: 제목/핵심 수치 대비 명확히, 금액·수량은 고정폭 숫자(tabular-nums)
 * - 간격: 좌우 여백 16px, 카드 내부 패딩 16px, 터치 최소 44×44px, 하단 메뉴 64px+안전영역
 * - 버튼: 주요 실행 52px(모서리 14px), 보조 48px(12px), 위험 48px+, 칩 40px(터치 44px+)
 */
export const COLORS = {
  bg: '#0E0F12',
  bgElevated: '#14161B',
  surface: '#1C1F26',
  card: '#1C1F26',
  cardBorder: '#2A2E37',
  inputBg: '#14161B',
  text: '#F5F7FA',
  sub: '#A7B0BF',
  faint: '#7A8494',
  accent: '#FF7A1A',
  accentDark: '#E85E00',
  accentSoft: '#33200F',
  onAccent: '#FFFFFF',
  whiteButton: '#FFFFFF',
  whiteButtonText: '#14213D',
  danger: '#FF6B6B',
  dangerBg: '#33191B',
  success: '#34D399',
  successBg: '#123527',
  warning: '#FFB84D',
  warningBg: '#33270F',
  info: '#5CB8FF',
  infoBg: '#122B42',
  /** 하단 메뉴 선택 표시: 5개 메뉴 모두 밝은 회백색으로 통일 */
  tabSelected: '#F8F9FA',
  tabBarBg: '#1E1E1E',
  tabBarBorder: '#3C4249',
  tabUnselected: '#ADB5BD',
  divider: '#2A2E37',
  overlay: 'rgba(0,0,0,0.55)',
};

export const RADIUS = {
  card: 16,
  input: 12,
  buttonPrimary: 14,
  buttonSecondary: 12,
  chip: 999,
  tile: 12,
};

export const BUTTON = {
  primaryHeight: 52,
  secondaryHeight: 48,
  dangerHeight: 48,
  chipHeight: 44,
  minTouch: 44,
  stepper: 44,
  tabBarHeight: 64,
};

export const SPACING = {
  screenX: 16,
  cardPadding: 16,
  sectionGap: 18,
  cardGap: 10,
};

export const FONT = {
  screenTitle: 22,
  title: 18,
  section: 16,
  body: 14,
  small: 12,
  caption: 11,
  heroNumber: 28,
  statNumber: 18,
};

/** 고정폭 숫자 (금액·수량·통계) */
export const NUMERIC = {
  fontVariant: ['tabular-nums'] as const,
};
