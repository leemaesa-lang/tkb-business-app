import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LoginScreen } from './screens/LoginScreen';
import { HomeScreen } from './features/home/HomeScreen';
import { ChatScreen } from './features/home/ChatScreen';
import { CouponListScreen } from './features/coupon/CouponListScreen';
import { CouponFormScreen } from './features/coupon/CouponFormScreen';
import { RedeemScreen } from './features/coupon/RedeemScreen';
import { PeopleScreen } from './features/people/PeopleScreen';
import { WalletScreen } from './features/wallet/WalletScreen';
import { SettingsScreen } from './features/settings/SettingsScreen';
import { NotificationsScreen } from './features/settings/NotificationsScreen';
import { StoreSwitcherScreen } from './features/settings/StoreSwitcherScreen';
import { BottomTabs, TopHeader, type TabKey } from './ui/Chrome';
import { useSession } from './store/sessionStore';
import { COLORS } from './ui/theme';
import { API_MODE } from './config';
import type { Applicant, CouponCampaign, Reservation } from './types';
import type { CouponKind } from './types';

type Overlay =
  | { type: 'none' }
  | { type: 'chat-conversation'; conversationId: number }
  | { type: 'chat-reservation'; reservation: Reservation }
  | { type: 'chat-applicant'; applicant: Applicant }
  | { type: 'coupon-form'; initial: CouponCampaign | null; initialKind?: CouponKind }
  | { type: 'redeem'; coupon: CouponCampaign }
  | { type: 'notifications' }
  | { type: 'store-switcher' };

export function AppShell() {
  const { status, selectedStore, extApi, merchantApi } = useSession();
  const [unreadCount, setUnreadCount] = useState(0);
  useEffect(() => {
    if (status !== 'signedIn') return;
    if (merchantApi) {
      merchantApi.getMerchantUnreadNotificationCount()
        .then((result) => setUnreadCount(result.unread_count))
        .catch(() => undefined);
      return;
    }
    extApi.listNotifications().then((list) => setUnreadCount(list.filter((n) => !n.read).length)).catch(() => undefined);
  }, [status, extApi, merchantApi]);
  const [tab, setTab] = useState<TabKey>('home');
  const [overlay, setOverlay] = useState<Overlay>({ type: 'none' });
  const [notifSoundOn, setNotifSoundOn] = useState(true);
  const [couponRefreshKey, setCouponRefreshKey] = useState(0);

  if (status === 'loading') {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={COLORS.accent} size="large" />
      </View>
    );
  }

  if (status === 'signedOut') {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }}>
        <LoginScreen />
      </SafeAreaView>
    );
  }

  function renderOverlay() {
    switch (overlay.type) {
      case 'chat-conversation':
        return <ChatScreen conversationId={overlay.conversationId} onBack={() => setOverlay({ type: 'none' })} />;
      case 'chat-reservation':
        return <ChatScreen reservation={overlay.reservation} onBack={() => setOverlay({ type: 'none' })} />;
      case 'chat-applicant':
        return (
          <ChatScreen
            applicant={overlay.applicant}
            reservation={{
              id: overlay.applicant.id,
              storePublicId: selectedStore?.storePublicId ?? '',
              visitorName: overlay.applicant.applicantName,
              visitAt: overlay.applicant.appliedAt,
              partySize: 1,
              purpose: overlay.applicant.campaignTitle,
              status: 'PENDING',
              phoneConsent: overlay.applicant.phoneConsent,
              phone: overlay.applicant.phone,
              createdAt: overlay.applicant.appliedAt,
            }}
            onBack={() => setOverlay({ type: 'none' })}
          />
        );
      case 'coupon-form':
        return (
          <CouponFormScreen
            initial={overlay.initial}
            initialKind={overlay.initialKind}
            onBack={() => setOverlay({ type: 'none' })}
            onSaved={() => {
              setOverlay({ type: 'none' });
              setCouponRefreshKey((k) => k + 1);
            }}
          />
        );
      case 'redeem':
        return <RedeemScreen coupon={overlay.coupon} onBack={() => setOverlay({ type: 'none' })} />;
      case 'notifications':
        return (
          <NotificationsScreen
            onBack={() => setOverlay({ type: 'none' })}
            onUnreadCountChange={setUnreadCount}
            onOpen={(d) => {
              setOverlay({ type: 'none' });
              if (!merchantApi) {
                setTab(d);
                extApi
                  .listNotifications()
                  .then((list) => setUnreadCount(list.filter((n) => !n.read).length))
                  .catch(() => undefined);
              }
            }}
          />
        );
      case 'store-switcher':
        return <StoreSwitcherScreen onBack={() => setOverlay({ type: 'none' })} />;
      default:
        return null;
    }
  }

  function renderTab() {
    switch (tab) {
      case 'home':
        return (
          <HomeScreen
            onOpenChat={(r) => setOverlay({ type: 'chat-reservation', reservation: r })}
            onOpenConversation={(conversationId) => setOverlay({ type: 'chat-conversation', conversationId })}
          />
        );
      case 'coupon':
        return (
          <CouponListScreen
            key={couponRefreshKey}
            onCreate={(kind) => setOverlay({ type: 'coupon-form', initial: null, initialKind: kind })}
            onEdit={(c) => setOverlay({ type: 'coupon-form', initial: c })}
            onOpenRedeem={(c) => setOverlay({ type: 'redeem', coupon: c })}
          />
        );
      case 'people':
        return <PeopleScreen onOpenChat={(a) => setOverlay({ type: 'chat-applicant', applicant: a })} />;
      case 'wallet':
        return <WalletScreen />;
      case 'settings':
        return <SettingsScreen />;
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }} edges={['top', 'left', 'right']}>
      <View style={{ flex: 1, width: '100%', maxWidth: 430, alignSelf: 'center' }}>
        <TopHeader
          storeName={selectedStore?.name}
          storeIndustry={selectedStore?.industry}
          showStore={API_MODE !== 'http'}
          notifSoundOn={notifSoundOn}
          unreadCount={unreadCount}
          onToggleNotifSound={setNotifSoundOn}
          onPressLogo={() => {
            setOverlay({ type: 'none' });
            setTab('home');
          }}
          onPressStore={() => setOverlay({ type: 'store-switcher' })}
          onPressNotifications={() => setOverlay({ type: 'notifications' })}
        />
        <View style={{ flex: 1 }}>{overlay.type === 'none' ? renderTab() : renderOverlay()}</View>
        <BottomTabs
          active={tab}
          onChange={(t) => {
            setOverlay({ type: 'none' });
            setTab(t);
          }}
        />
      </View>
    </SafeAreaView>
  );
}
