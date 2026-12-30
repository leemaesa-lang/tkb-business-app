import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from './theme';
import { LineIcon, type LineIconName } from './icons';

export type TabKey = 'home' | 'coupon' | 'people' | 'wallet' | 'settings';

const TABS: { key: TabKey; label: string; icon: LineIconName }[] = [
  { key: 'home', label: '예약 확인', icon: 'home' },
  { key: 'coupon', label: '쿠폰', icon: 'ticket' },
  { key: 'people', label: '알바&체험단', icon: 'gift' },
  { key: 'wallet', label: '정산/지갑', icon: 'wallet' },
  { key: 'settings', label: '설정', icon: 'gear' },
];

/**
 * 상단 고정 공통 헤더 (v2)
 * 왼쪽 로고, 가운데 매장명·업종, 오른쪽 종과 소리 스위치를 겹침 없이 정렬
 */
export function TopHeader({
  storeName,
  storeIndustry,
  showStore = true,
  notifSoundOn,
  unreadCount = 0,
  onToggleNotifSound,
  onPressLogo,
  onPressStore,
  onPressNotifications,
}: {
  storeName?: string;
  storeIndustry?: string;
  showStore?: boolean;
  notifSoundOn: boolean;
  unreadCount?: number;
  onToggleNotifSound: (v: boolean) => void;
  onPressLogo: () => void;
  onPressStore: () => void;
  onPressNotifications: () => void;
}) {
  return (
    <View style={styles.header}>
      <Pressable onPress={onPressLogo} style={styles.logoBtn} accessibilityLabel="홈으로 이동">
        <Text style={styles.logo}>팅커벨</Text>
      </Pressable>

      {showStore ? (
        <Pressable onPress={onPressStore} style={styles.storeBtn} accessibilityLabel="매장 전환">
          <View style={styles.storeInner}>
            <Text style={styles.storeName} numberOfLines={1}>
              {storeName ?? '매장을 선택하세요'}
            </Text>
            <LineIcon name="chevronDown" size={14} color={COLORS.accent} />
          </View>
          {storeIndustry ? (
            <Text style={styles.storeIndustry} numberOfLines={1}>
              {storeIndustry}
            </Text>
          ) : null}
        </Pressable>
      ) : (
        <View style={styles.storeBtn} />
      )}

      <View style={styles.headerRight}>
        <Pressable onPress={onPressNotifications} style={styles.iconBtn} accessibilityLabel="알림 목록">
          <LineIcon name="bell" size={22} color={COLORS.text} />
          {unreadCount > 0 ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
            </View>
          ) : null}
        </Pressable>
        <View style={styles.soundSwitch}>
          <Text style={styles.soundLabel}>소리</Text>
          <Switch
            value={notifSoundOn}
            onValueChange={onToggleNotifSound}
            trackColor={{ false: COLORS.cardBorder, true: COLORS.accent }}
            thumbColor="#FFFFFF"
          />
        </View>
      </View>
    </View>
  );
}

/** 하단 고정 5개 대메뉴 (약 68px + 안전 영역, 5개 모두 밝은 회백색 선택 표시) */
export function BottomTabs({ active, onChange }: { active: TabKey; onChange: (t: TabKey) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.tabBar, { paddingBottom: insets.bottom, height: 68 + insets.bottom }]}>
      {TABS.map((t) => {
        const selected = active === t.key;
        const color = selected ? COLORS.tabSelected : COLORS.tabUnselected;
        return (
          <Pressable key={t.key} onPress={() => onChange(t.key)} style={styles.tabItem} accessibilityLabel={t.label}>
            <LineIcon name={t.icon} size={20} color={color} />
            <Text
              style={[
                styles.tabLabel,
                { color, fontWeight: selected ? '700' : '500', fontSize: t.label.length >= 6 ? 12 : 14 },
              ]}
              numberOfLines={1}
            >
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 16,
    paddingRight: 16,
    paddingVertical: 4,
    backgroundColor: COLORS.bgElevated,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
    height: 60,
  },
  logoBtn: { width: 64, height: 44, justifyContent: 'center' },
  logo: { color: COLORS.accent, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  storeBtn: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, minWidth: 0 },
  storeInner: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%' },
  storeName: { color: COLORS.text, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  storeIndustry: { color: COLORS.faint, fontSize: 12, marginTop: 1 },
  headerRight: { flexDirection: 'row', alignItems: 'center', height: 44 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute', top: 3, right: 4,
    minWidth: 18, height: 18, borderRadius: 9,
    backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4,
  },
  badgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  soundSwitch: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 44 },
  soundLabel: { color: COLORS.faint, fontSize: 12 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.tabBarBg,
    borderTopWidth: 1,
    borderTopColor: COLORS.tabBarBorder,
    borderRadius: 0,
    paddingHorizontal: 0,
    shadowOpacity: 0,
    elevation: 0,
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', minWidth: 0, minHeight: 48, paddingVertical: 3, paddingHorizontal: 1 },
  tabLabel: { fontSize: 14, marginTop: 4, textAlign: 'center', letterSpacing: -0.4, flexShrink: 1 },
});
