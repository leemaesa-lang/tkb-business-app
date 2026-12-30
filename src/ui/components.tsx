import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { BUTTON, COLORS, RADIUS } from './theme';
import { LineIcon, type LineIconName } from './icons';

/* ---------- 버튼 (명세 토큰) ---------- */

export function PrimaryButton({
  title,
  onPress,
  loading,
  disabled,
  busyLabel,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  /** 처리 중 문구 (중복 클릭 방지 표시) */
  busyLabel?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        btnStyles.primary,
        { opacity: disabled || loading ? 0.55 : pressed ? 0.85 : 1 },
      ]}
    >
      {loading ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <ActivityIndicator color={COLORS.onAccent} />
          <Text style={btnStyles.primaryText}>{busyLabel ?? '처리 중…'}</Text>
        </View>
      ) : (
        <Text style={btnStyles.primaryText} numberOfLines={1}>{title}</Text>
      )}
    </Pressable>
  );
}

export function SecondaryButton({
  title,
  onPress,
  loading,
  disabled,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        btnStyles.secondary,
        { opacity: disabled || loading ? 0.55 : pressed ? 0.8 : 1 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={COLORS.text} />
      ) : (
        <Text style={btnStyles.secondaryText} numberOfLines={1}>{title}</Text>
      )}
    </Pressable>
  );
}

export function DangerButton({
  title,
  onPress,
  loading,
  disabled,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        btnStyles.danger,
        { opacity: disabled || loading ? 0.55 : pressed ? 0.8 : 1 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <Text style={btnStyles.dangerText}>{title}</Text>
      )}
    </Pressable>
  );
}

/** 쿠폰 첫 화면 '+ 쿠폰 만들기' 전용 — 흰 바탕·짙은 글자 */
export function WhiteButton({
  title,
  onPress,
  disabled,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        btnStyles.white,
        { opacity: disabled ? 0.55 : pressed ? 0.85 : 1 },
      ]}
    >
      <Text style={btnStyles.whiteText}>{title}</Text>
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  flex,
  textSize,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  flex?: number;
  textSize?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        btnStyles.chipWrap,
        {
          flex,
          minWidth: 0,
          paddingHorizontal: flex ? 4 : 16,
          backgroundColor: selected ? COLORS.accent : COLORS.card,
          borderColor: selected ? COLORS.accent : COLORS.cardBorder,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <Text
        numberOfLines={1}
        ellipsizeMode="clip"
        style={[
          btnStyles.chipText,
          {
            color: selected ? COLORS.onAccent : COLORS.text,
            fontSize: textSize,
            textAlign: 'center',
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const btnStyles = StyleSheet.create({
  primary: {
    height: BUTTON.primaryHeight,
    borderRadius: RADIUS.buttonPrimary,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryText: { color: COLORS.onAccent, fontSize: 16, fontWeight: '700' },
  secondary: {
    height: BUTTON.secondaryHeight,
    borderRadius: RADIUS.buttonSecondary,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  secondaryText: { color: COLORS.text, fontSize: 14, fontWeight: '600' },
  danger: {
    height: BUTTON.dangerHeight,
    borderRadius: RADIUS.buttonSecondary,
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  dangerText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  white: {
    height: BUTTON.primaryHeight,
    borderRadius: RADIUS.buttonPrimary,
    backgroundColor: COLORS.whiteButton,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  whiteText: { color: COLORS.whiteButtonText, fontSize: 16, fontWeight: '700' },
  chipWrap: {
    height: BUTTON.chipHeight,
    minHeight: BUTTON.minTouch,
    paddingHorizontal: 16,
    borderRadius: RADIUS.chip,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontSize: 14, fontWeight: '600' },
});

/* ---------- 입력 ---------- */

export function FieldLabel({ children }: { children: React.ReactNode }) {
  return <Text style={inputStyles.label}>{children}</Text>;
}

export function AppTextInput(props: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={COLORS.faint}
      {...props}
      style={[inputStyles.input, props.style]}
    />
  );
}

const inputStyles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', color: COLORS.text, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADIUS.input,
    backgroundColor: COLORS.inputBg,
    paddingHorizontal: 12,
    paddingVertical: 13,
    fontSize: 15,
    lineHeight: 22,
    color: COLORS.text,
    marginBottom: 14,
    height: 50,
  },
});

/* ---------- 상태 표시 ---------- */

export function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View style={stateStyles.errorBanner}>
      <Text style={stateStyles.errorText}>{message}</Text>
    </View>
  );
}

export function LoadingView({ label = '불러오는 중…' }: { label?: string }) {
  return (
    <View style={stateStyles.center}>
      <ActivityIndicator color={COLORS.accent} size="large" />
      <Text style={stateStyles.centerText}>{label}</Text>
    </View>
  );
}

export function EmptyView({ message }: { message: string }) {
  return (
    <View style={stateStyles.center}>
      <Text style={stateStyles.centerText}>{message}</Text>
    </View>
  );
}

const stateStyles = StyleSheet.create({
  errorBanner: {
    backgroundColor: COLORS.dangerBg,
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  errorText: { color: COLORS.text, fontSize: 14 },
  center: { paddingVertical: 40, alignItems: 'center', gap: 10 },
  centerText: { color: COLORS.sub, fontSize: 14, textAlign: 'center' },
});

/* ---------- 카드 / 배지 ---------- */

export function Card({ children, style }: { children: React.ReactNode; style?: object }) {
  return <View style={[cardStyles.card, style]}>{children}</View>;
}

const cardStyles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: SPACING.cardPadding,
    marginBottom: 10,
  },
});

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'accent' }) {
  const bg =
    tone === 'success' ? COLORS.successBg :
    tone === 'warning' ? COLORS.warningBg :
    tone === 'danger' ? COLORS.dangerBg :
    tone === 'info' ? COLORS.infoBg :
    tone === 'accent' ? COLORS.accentSoft : COLORS.bgElevated;
  const fg =
    tone === 'success' ? COLORS.success :
    tone === 'warning' ? COLORS.warning :
    tone === 'danger' ? COLORS.danger :
    tone === 'info' ? COLORS.info :
    tone === 'accent' ? COLORS.accent : COLORS.sub;
  return (
    <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }}>
      <Text style={{ color: fg, fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

/* ---------- 포맷 ---------- */

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
}

export function formatWon(n: number): string {
  return `${n.toLocaleString('ko-KR')}원`;
}

export function elapsedLabel(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diff)) return '';
  const min = Math.floor(diff / 60000);
  if (min < 1) return '방금 전';
  if (min < 60) return `${min}분 전`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour}시간 전`;
  return `${Math.floor(hour / 24)}일 전`;
}

/* ---------- v2 디자인 보강 컴포넌트 ---------- */
import { NUMERIC, SPACING } from './theme';

/** 색 + 문구 동시 표기 상태 배지 (점 + 라벨) */
export function StatusBadge({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'accent' }) {
  const bg =
    tone === 'success' ? COLORS.successBg :
    tone === 'warning' ? COLORS.warningBg :
    tone === 'danger' ? COLORS.dangerBg :
    tone === 'info' ? COLORS.infoBg :
    tone === 'accent' ? COLORS.accentSoft : COLORS.bgElevated;
  const fg =
    tone === 'success' ? COLORS.success :
    tone === 'warning' ? COLORS.warning :
    tone === 'danger' ? COLORS.danger :
    tone === 'info' ? COLORS.info :
    tone === 'accent' ? COLORS.accent : COLORS.sub;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: fg }} />
      <Text style={{ color: fg, fontSize: 12, fontWeight: '800' }}>{label}</Text>
    </View>
  );
}

/** 핵심 수치 텍스트 (고정폭 숫자) */
export function StatNumber({ value, size = 18, color = COLORS.text }: { value: string | number; size?: number; color?: string }) {
  return (
    <Text style={{ color, fontSize: size, fontWeight: '800', ...NUMERIC }}>{value}</Text>
  );
}

/** 4칸 요약 그리드 (배포/사용/목표/남은 수량 등) */
export function StatGrid({ items }: { items: { label: string; value: string | number }[] }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: COLORS.bgElevated, borderRadius: 12, borderWidth: 1, borderColor: COLORS.cardBorder, minHeight: 72, marginTop: 12 }}>
      {items.map((it, idx) => (
        <View key={it.label} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', borderLeftWidth: idx > 0 ? 1 : 0, borderLeftColor: COLORS.divider, minWidth: 0 }}>
          <StatNumber value={it.value} size={18} />
          <Text style={{ color: COLORS.faint, fontSize: 12, marginTop: 4, lineHeight: 16 }}>{it.label}</Text>
        </View>
      ))}
    </View>
  );
}

/** 빈 상태 (아이콘 + 안내 + 선택적 재시도 버튼) */
export function EmptyState({ icon = 'folder', title, message, actionLabel, onAction }: {
  icon?: LineIconName; title: string; message?: string; actionLabel?: string; onAction?: () => void;
}) {
  return (
    <View style={{ paddingVertical: 36, paddingHorizontal: 20, alignItems: 'center' }}>
      <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.cardBorder, alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
        <LineIcon name={icon} size={26} color={COLORS.sub} />
      </View>
      <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700', textAlign: 'center' }}>{title}</Text>
      {message ? <Text style={{ color: COLORS.sub, fontSize: 13, textAlign: 'center', marginTop: 4 }}>{message}</Text> : null}
      {actionLabel && onAction ? (
        <View style={{ marginTop: 14, minWidth: 140 }}>
          <SecondaryButton title={actionLabel} onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}

/** 오류 상태 (아이콘 + 재시도 버튼) */
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={{ paddingVertical: 36, paddingHorizontal: 20, alignItems: 'center' }}>
      <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: COLORS.dangerBg, alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
        <Text style={{ fontSize: 24, color: COLORS.danger }}>!</Text>
      </View>
      <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700', textAlign: 'center' }}>조회 중 문제가 발생했습니다</Text>
      <Text style={{ color: COLORS.sub, fontSize: 13, textAlign: 'center', marginTop: 4 }}>{message}</Text>
      {onRetry ? (
        <View style={{ marginTop: 14, minWidth: 140 }}>
          <SecondaryButton title="다시 시도" onPress={onRetry} />
        </View>
      ) : null}
    </View>
  );
}

/** 안내 상태 카드 (지원자 연동 대기 등) */
export function NoticeCard({ icon = 'clock', title, body }: { icon?: LineIconName; title: string; body: string }) {
  return (
    <View style={{ backgroundColor: COLORS.card, borderRadius: RADIUS.card, borderWidth: 1, borderColor: COLORS.cardBorder, padding: SPACING.cardPadding, marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
          <LineIcon name={icon} size={20} color={COLORS.accent} />
        </View>
        <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '800', flex: 1 }}>{title}</Text>
      </View>
      <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 10, lineHeight: 19 }}>{body}</Text>
    </View>
  );
}

/** 화면 제목 블록 (제목·보조 설명 대비) */
export function ScreenTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={{ marginBottom: 4 }}>
      <Text style={{ color: COLORS.text, fontSize: 24, fontWeight: '800', lineHeight: 30 }}>{title}</Text>
      {subtitle ? <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 4, lineHeight: 19 }}>{subtitle}</Text> : null}
    </View>
  );
}

/** 앱 안 확인창 — 웹 미리보기에서도 실제로 눌러 동작하는 모달 */
export function ConfirmDialog({
  visible,
  title,
  message,
  cancelLabel = '취소',
  confirmLabel = '확인',
  danger,
  busy,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  message: string;
  cancelLabel?: string;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'center', paddingHorizontal: 24 }}>
        <View style={{ backgroundColor: COLORS.surface, borderRadius: 16, borderWidth: 1, borderColor: COLORS.cardBorder, padding: 20 }}>
          <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '800', lineHeight: 24 }}>{title}</Text>
          <Text style={{ color: COLORS.sub, fontSize: 14, lineHeight: 21, marginTop: 8 }}>{message}</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 18 }}>
            <View style={{ flex: 1 }}>
              <SecondaryButton title={cancelLabel} onPress={onCancel} disabled={busy} />
            </View>
            <View style={{ flex: 1 }}>
              {danger ? (
                <DangerButton title={busy ? '처리 중…' : confirmLabel} onPress={onConfirm} disabled={busy} loading={busy} />
              ) : (
                <PrimaryButton title={confirmLabel} onPress={onConfirm} loading={busy} busyLabel="처리 중…" />
              )}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** 앱 안 안내창 — 완료·실패·상세 안내를 화면 안에서 표시 */
export function NoticeDialog({
  visible,
  title,
  message,
  confirmLabel = '확인',
  onClose,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'center', paddingHorizontal: 24 }}>
        <View style={{ backgroundColor: COLORS.surface, borderRadius: 16, borderWidth: 1, borderColor: COLORS.cardBorder, padding: 20 }}>
          <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '800', lineHeight: 24 }}>{title}</Text>
          <Text style={{ color: COLORS.sub, fontSize: 14, lineHeight: 21, marginTop: 8 }}>{message}</Text>
          <View style={{ marginTop: 18 }}>
            <PrimaryButton title={confirmLabel} onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
