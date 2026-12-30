import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSession } from '../../store/sessionStore';
import { Badge, Card, EmptyView, LoadingView, formatDateTime } from '../../ui/components';
import { COLORS } from '../../ui/theme';
import { LineIcon } from '../../ui/icons';
import type { AppNotification } from '../../types';

export type NotificationDestination = 'home' | 'people' | 'wallet' | 'coupon';

function destinationOf(n: AppNotification): NotificationDestination {
  const text = `${n.title} ${n.body}`;
  if (text.includes('예약')) return 'home';
  if (text.includes('체험단') || text.includes('지원자')) return 'people';
  if (text.includes('충전금') || text.includes('광고비')) return 'wallet';
  if (text.includes('쿠폰')) return 'coupon';
  return 'home';
}

export function NotificationsScreen({ onBack, onOpen }: { onBack: () => void; onOpen: (d: NotificationDestination) => void }) {
  const { extApi } = useSession();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<AppNotification[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await extApi.listNotifications());
    } finally {
      setLoading(false);
    }
  }, [extApi]);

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

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable onPress={onBack} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}><LineIcon name="chevronLeft" size={16} color={COLORS.accent} /><Text style={{ color: COLORS.accent, fontSize: 16, fontWeight: '700' }}>뒤로</Text></View>
        </Pressable>
        <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '700', marginLeft: 8 }}>알림 목록</Text>
      </View>

      <View style={{ height: 12 }} />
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
