import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSession } from '../../store/sessionStore';
import { AppTextInput, Badge, Card, EmptyView } from '../../ui/components';
import { COLORS } from '../../ui/theme';
import { LineIcon } from '../../ui/icons';

/** 매장 전환 (검색 + 선택). 전환 시 모든 메뉴 데이터가 재조회됩니다. */
export function StoreSwitcherScreen({ onBack }: { onBack: () => void }) {
  const { stores, selectedStore, selectStore } = useSession();
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () => stores.filter((s) => s.name.includes(query.trim()) || (s.industry ?? '').includes(query.trim())),
    [stores, query],
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable onPress={onBack} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}><LineIcon name="chevronLeft" size={16} color={COLORS.accent} /><Text style={{ color: COLORS.accent, fontSize: 16, fontWeight: '700' }}>뒤로</Text></View>
        </Pressable>
        <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '700', marginLeft: 8 }}>매장 전환</Text>
      </View>

      <View style={{ height: 12 }} />
      <AppTextInput value={query} onChangeText={setQuery} placeholder="매장 검색 (이름·업종)" />

      {filtered.length === 0 ? (
        <EmptyView message="검색 결과가 없습니다." />
      ) : (
        filtered.map((s) => {
          const active = selectedStore?.storePublicId === s.storePublicId;
          return (
            <Pressable
              key={s.storePublicId}
              onPress={() => {
                selectStore(s);
                onBack();
              }}
            >
              <Card style={active ? { borderColor: COLORS.accent, borderWidth: 2 } : undefined}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View>
                    <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700' }}>{s.name}</Text>
                    <Text style={{ color: COLORS.sub, fontSize: 12 }}>{s.industry ?? ''} {s.phone ?? ''}</Text>
                  </View>
                  {active ? <Badge label="현재 매장" tone="accent" /> : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}><Text style={{ color: COLORS.faint, fontSize: 13 }}>전환</Text><LineIcon name="chevronRight" size={14} color={COLORS.faint} /></View>}
                </View>
              </Card>
            </Pressable>
          );
        })
      )}
    </ScrollView>
  );
}
