import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSession } from '../../store/sessionStore';
import { Badge, Card, EmptyView, ErrorBanner, LoadingView, SecondaryButton, formatDateTime } from '../../ui/components';
import { COLORS } from '../../ui/theme';
import { LineIcon } from '../../ui/icons';
import type { AppNotification, MerchantNotificationDto } from '../../types';

export type NotificationDestination = 'home' | 'people' | 'wallet' | 'coupon';

function destinationOf(n: AppNotification): NotificationDestination {
  const text = `${n.title} ${n.body}`;
  if (text.includes('예약')) return 'home';
  if (text.includes('체험단') || text.includes('지원자')) return 'people';
  if (text.includes('충전금') || text.includes('광고비')) return 'wallet';
  if (text.includes('쿠폰')) return 'coupon';
  return 'home';
}

export function NotificationsScreen({
  onBack,
  onOpen,
  onUnreadCountChange,
}: {
  onBack: () => void;
  onOpen: (d: NotificationDestination) => void;
  onUnreadCountChange?: (count: number) => void;
}) {
  const { extApi, merchantApi } = useSession();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [httpItems, setHttpItems] = useState<MerchantNotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (merchantApi) {
        const [notifications, unread] = await Promise.all([
          merchantApi.listMerchantNotifications(),
          merchantApi.getMerchantUnreadNotificationCount(),
        ]);
        setHttpItems(notifications);
        setUnreadCount(unread.unread_count);
        onUnreadCountChange?.(unread.unread_count);
      } else {
        setItems(await extApi.listNotifications());
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '알림을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [extApi, merchantApi, onUnreadCountChange]);

  useEffect(() => {
    load();
  }, [load]);

  async function open(n: AppNotification) {
    if (!n.read) {
      await extApi.markNotificationRead(n.id).catch(() => undefined);
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
    }
    onOpen(destinationOf(n));
  }

  async function markHttpRead(n: MerchantNotificationDto) {
    if (!merchantApi || n.read_at !== null || busy) return;
    setBusy(true);
    setError(null);
    try {
      await merchantApi.markMerchantNotificationRead(n.id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : '알림을 읽음 처리하지 못했습니다.');
    } finally {
      setBusy(false);
    }
  }

  async function markAllHttpRead() {
    if (!merchantApi || unreadCount === 0 || busy) return;
    setBusy(true);
    setError(null);
    try {
      await merchantApi.markAllMerchantNotificationsRead();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : '알림을 모두 읽음 처리하지 못했습니다.');
    } finally {
      setBusy(false);
    }
  }

  if (merchantApi) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Pressable onPress={onBack} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}><LineIcon name="chevronLeft" size={16} color={COLORS.accent} /><Text style={{ color: COLORS.accent, fontSize: 16, fontWeight: '700' }}>뒤로</Text></View>
          </Pressable>
          <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '700', marginLeft: 8 }}>알림 목록</Text>
        </View>
        <View style={{ height: 12 }} />
        <ErrorBanner message={error} />
        {error ? <View style={{ marginBottom: 10 }}><SecondaryButton title="알림 다시 불러오기" onPress={() => void load()} loading={loading} /></View> : null}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <Text style={{ color: COLORS.sub, fontSize: 13 }}>읽지 않은 알림 {unreadCount}개</Text>
          <View style={{ minWidth: 132 }}><SecondaryButton title="모두 읽음" onPress={() => void markAllHttpRead()} disabled={busy || unreadCount === 0} loading={busy} /></View>
        </View>
        {loading ? <LoadingView /> : error && httpItems.length === 0 ? <EmptyView message="알림을 불러오지 못했습니다." /> : httpItems.length === 0 ? <EmptyView message="알림이 없습니다." /> : httpItems.map((n) => (
          <Pressable key={n.id} onPress={() => void markHttpRead(n)} disabled={busy || n.read_at !== null}>
            <Card style={n.read_at === null ? { borderColor: COLORS.accent } : undefined}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700', flex: 1 }}>{n.title}</Text>
                {n.read_at === null ? <Badge label="새 알림" tone="accent" /> : null}
              </View>
              <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 4 }}>{n.body}</Text>
              <Text style={{ color: COLORS.faint, fontSize: 12, marginTop: 4 }}>등록 {formatDateTime(n.created_at)} · {n.read_at === null ? '읽지 않음' : `읽음 ${formatDateTime(n.read_at)}`}</Text>
            </Card>
          </Pressable>
        ))}
      </ScrollView>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable onPress={onBack} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}><LineIcon name="chevronLeft" size={16} color={COLORS.accent} /><Text style={{ color: COLORS.accent, fontSize: 16, fontWeight: '700' }}>뒤로</Text></View>
        </Pressable>
        <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '700', marginLeft: 8 }}>알림 목록</Text>
      </View>

      <View style={{ height: 12 }} />
      <ErrorBanner message={error} />
      {loading ? (
        <LoadingView />
      ) : items.length === 0 ? (
        <EmptyView message="알림이 없습니다." />
      ) : (
        items.map((n) => (
          <Pressable key={n.id} onPress={() => open(n)}>
            <Card style={!n.read ? { borderColor: COLORS.accent } : undefined}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' }}>{n.title}</Text>
                {!n.read ? <Badge label="새 알림" tone="accent" /> : null}
              </View>
              <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 4 }}>{n.body}</Text>
              <Text style={{ color: COLORS.faint, fontSize: 12, marginTop: 4 }}>{formatDateTime(n.occurredAt)}</Text>
            </Card>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}
