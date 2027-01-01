import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import {
  NATIONWIDE,
  NATIONWIDE_LABEL,
  REGION_TREE,
  districtPathsFor,
  districtWholeLabel,
  districtWholeSelected,
  leafLabel,
  regionChipLabel,
  regionSummary,
  removeRegion,
  resolveRegionFromSelection,
  searchDongs,
  toggleDistrictWhole,
  toggleRegion,
} from '../../domain/regions';
import { AppTextInput, PrimaryButton, SecondaryButton } from '../../ui/components';
import { COLORS } from '../../ui/theme';

type PickerLevel = 'SIDO' | 'GU' | null;

export function CouponTargetRegionPicker({
  value,
  onChange,
  disabled = false,
}: {
  value: string[];
  onChange: (regions: string[]) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<string[]>([]);
  const [regionSido, setRegionSido] = useState(REGION_TREE[0]?.name ?? '');
  const [regionGu, setRegionGu] = useState(districtPathsFor(REGION_TREE[0]?.name ?? '')[0] ?? '');
  const [regionQuery, setRegionQuery] = useState('');
  const [regionPickerOpen, setRegionPickerOpen] = useState<PickerLevel>(null);

  function openPicker() {
    const parsed = resolveRegionFromSelection(value);
    const sido = parsed?.sido ?? REGION_TREE[0]?.name ?? '';
    setPending([...value]);
    setRegionSido(sido);
    setRegionGu(parsed?.gu ?? districtPathsFor(sido)[0] ?? '');
    setRegionQuery('');
    setRegionPickerOpen(null);
    setOpen(true);
  }

  function chooseSido(sido: string) {
    setRegionSido(sido);
    setRegionGu(districtPathsFor(sido)[0] ?? '');
    setPending((current) => current.filter((region) => region !== NATIONWIDE));
    setRegionPickerOpen(null);
  }

  const dongs = searchDongs(regionQuery, regionSido, regionGu);
  const nationwideSelected = pending.includes(NATIONWIDE);

  return (
    <View>
      <SecondaryButton title="대상 지역 선택" onPress={openPicker} disabled={disabled} />
      <Text style={{ color: value.length ? COLORS.sub : COLORS.faint, fontSize: 13, lineHeight: 19, marginTop: 7 }}>
        {regionSummary(value)}
      </Text>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable
          style={{ flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'flex-end' }}
          onPress={() => setOpen(false)}
        >
          <Pressable
            onPress={() => undefined}
            style={{
              backgroundColor: COLORS.surface,
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              borderWidth: 1,
              borderColor: COLORS.cardBorder,
              paddingHorizontal: 16,
              paddingTop: 14,
              paddingBottom: 16,
              maxHeight: '92%',
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: COLORS.text, fontSize: 18, fontWeight: '800' as const }}>대상 지역 선택</Text>
                <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 19, marginTop: 4 }}>
                  전국 전체 또는 시·군·구와 읍·면·동을 선택할 수 있습니다.
                </Text>
              </View>
              <Pressable
                onPress={() => setOpen(false)}
                style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
                accessibilityLabel="닫기"
              >
                <Text style={{ color: COLORS.sub, fontSize: 22, fontWeight: '600' as const }}>×</Text>
              </Pressable>
            </View>

            <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: COLORS.sub, fontSize: 12, fontWeight: '700' as const, marginBottom: 5 }}>시·도</Text>
                  <Pressable
                    onPress={() => setRegionPickerOpen((current) => current === 'SIDO' ? null : 'SIDO')}
                    style={{ minHeight: 48, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, backgroundColor: COLORS.surface, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center' }}
                    accessibilityLabel="시·도 선택"
                  >
                    <Text numberOfLines={1} style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' as const, flex: 1 }}>
                      {nationwideSelected ? NATIONWIDE_LABEL : regionSido}
                    </Text>
                    <Text style={{ color: COLORS.sub, fontSize: 14 }}>⌄</Text>
                  </Pressable>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: COLORS.sub, fontSize: 12, fontWeight: '700' as const, marginBottom: 5 }}>시·군·구</Text>
                  <Pressable
                    onPress={() => {
                      if (!nationwideSelected) setRegionPickerOpen((current) => current === 'GU' ? null : 'GU');
                    }}
                    style={{ minHeight: 48, borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, backgroundColor: COLORS.surface, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', opacity: nationwideSelected ? 0.45 : 1 }}
                    accessibilityLabel="시·군·구 선택"
                  >
                    <Text numberOfLines={1} style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' as const, flex: 1 }}>
                      {nationwideSelected ? NATIONWIDE_LABEL : regionGu || '시·군·구 선택'}
                    </Text>
                    <Text style={{ color: COLORS.sub, fontSize: 14 }}>⌄</Text>
                  </Pressable>
                </View>
              </View>

              {regionPickerOpen === 'SIDO' ? (
                <View style={{ borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, backgroundColor: COLORS.surface, padding: 8, marginBottom: 10 }}>
                  <ScrollView style={{ maxHeight: 220 }} nestedScrollEnabled>
                    <Pressable
                      onPress={() => { setPending((current) => toggleRegion(current, NATIONWIDE)); setRegionPickerOpen(null); }}
                      style={{ minHeight: 44, justifyContent: 'center', borderRadius: 8, paddingHorizontal: 10, backgroundColor: nationwideSelected ? COLORS.accentSoft : 'transparent' }}
                    >
                      <Text style={{ color: nationwideSelected ? COLORS.accent : COLORS.text, fontSize: 14, fontWeight: '700' as const }}>{NATIONWIDE_LABEL}</Text>
                    </Pressable>
                    {REGION_TREE.map((sido) => {
                      const active = !nationwideSelected && regionSido === sido.name;
                      return (
                        <Pressable
                          key={sido.name}
                          onPress={() => chooseSido(sido.name)}
                          style={{ minHeight: 44, justifyContent: 'center', borderRadius: 8, paddingHorizontal: 10, backgroundColor: active ? COLORS.accentSoft : 'transparent' }}
                        >
                          <Text style={{ color: active ? COLORS.accent : COLORS.text, fontSize: 14, fontWeight: active ? '800' as const : '600' as const }}>{sido.name}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null}

              {regionPickerOpen === 'GU' && !nationwideSelected ? (
                <View style={{ borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: 12, backgroundColor: COLORS.surface, padding: 8, marginBottom: 10 }}>
                  <ScrollView style={{ maxHeight: 220 }} nestedScrollEnabled>
                    {districtPathsFor(regionSido).map((district) => (
                      <Pressable
                        key={district}
                        onPress={() => { setRegionGu(district); setRegionPickerOpen(null); }}
                        style={{ minHeight: 44, justifyContent: 'center', borderRadius: 8, paddingHorizontal: 10, backgroundColor: regionGu === district ? COLORS.accentSoft : 'transparent' }}
                      >
                        <Text style={{ color: regionGu === district ? COLORS.accent : COLORS.text, fontSize: 14, fontWeight: regionGu === district ? '800' as const : '600' as const }}>{district}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              ) : null}

              {nationwideSelected ? (
                <View style={{ borderWidth: 1, borderColor: COLORS.accent, backgroundColor: COLORS.accentSoft, borderRadius: 12, padding: 14, marginBottom: 12 }}>
                  <Text style={{ color: COLORS.accent, fontSize: 15, fontWeight: '800' as const }}>{NATIONWIDE_LABEL}</Text>
                  <Text style={{ color: COLORS.sub, fontSize: 13, lineHeight: 19, marginTop: 4 }}>전국 전체는 다른 지역과 함께 선택할 수 없습니다.</Text>
                </View>
              ) : (
                <>
                  <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' as const, marginBottom: 7 }}>읍·면·동 선택</Text>
                  <AppTextInput value={regionQuery} onChangeText={setRegionQuery} placeholder="읍·면·동 이름 검색" />
                  <Pressable
                    onPress={() => setPending((current) => toggleDistrictWhole(current, regionSido, regionGu))}
                    style={{ minHeight: 48, justifyContent: 'center', borderWidth: 1, borderColor: districtWholeSelected(pending, regionSido, regionGu) ? COLORS.accent : COLORS.cardBorder, borderRadius: 12, paddingHorizontal: 12, marginTop: 10, backgroundColor: districtWholeSelected(pending, regionSido, regionGu) ? COLORS.accentSoft : COLORS.bgElevated }}
                  >
                    <Text style={{ color: districtWholeSelected(pending, regionSido, regionGu) ? COLORS.accent : COLORS.text, fontSize: 14, fontWeight: '800' as const }}>
                      {districtWholeLabel(regionSido, regionGu)} · {districtWholeSelected(pending, regionSido, regionGu) ? '선택됨' : '전체 선택'}
                    </Text>
                  </Pressable>
                  {dongs.length === 0 ? (
                    <Text style={{ color: COLORS.faint, fontSize: 13, marginTop: 12 }}>선택한 구·군에서 찾을 수 있는 동이 없습니다.</Text>
                  ) : (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                      {dongs.map((region) => {
                        const selected = pending.includes(region);
                        const wholeSelected = districtWholeSelected(pending, regionSido, regionGu);
                        return (
                          <Pressable
                            key={region}
                            disabled={wholeSelected}
                            onPress={() => setPending((current) => toggleRegion(current, region))}
                            style={{ width: '31%', minWidth: 96, minHeight: 44, justifyContent: 'center', borderWidth: 1, borderColor: selected ? COLORS.accent : COLORS.cardBorder, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 6, backgroundColor: selected ? COLORS.accentSoft : COLORS.bgElevated, opacity: wholeSelected ? 0.45 : 1 }}
                          >
                            <Text style={{ color: selected ? COLORS.accent : COLORS.text, fontSize: 13, fontWeight: selected ? '800' as const : '600' as const, textAlign: 'center' }} numberOfLines={2}>
                              {leafLabel(region, regionSido, regionGu)}
                            </Text>
                            {selected ? <Text style={{ color: COLORS.accent, fontSize: 11, fontWeight: '700' as const, textAlign: 'center' }}>선택됨</Text> : null}
                          </Pressable>
                        );
                      })}
                    </View>
                  )}
                </>
              )}

              <View style={{ marginTop: 16 }}>
                <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '700' as const, marginBottom: 8 }}>선택한 지역</Text>
                {pending.length === 0 ? (
                  <Text style={{ color: COLORS.faint, fontSize: 13 }}>선택한 지역이 없습니다.</Text>
                ) : (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {pending.map((region) => (
                      <Pressable
                        key={region}
                        onPress={() => setPending((current) => removeRegion(current, region))}
                        style={{ minHeight: 40, justifyContent: 'center', backgroundColor: COLORS.accentSoft, borderRadius: 999, paddingHorizontal: 12 }}
                      >
                        <Text style={{ color: COLORS.accent, fontSize: 13, fontWeight: '700' as const }}>{regionChipLabel(region)}  ×</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            </ScrollView>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: COLORS.cardBorder }}>
              <Text style={{ color: COLORS.sub, fontSize: 13, fontWeight: '700' as const }}>선택 {pending.length}곳</Text>
              <View style={{ flex: 1 }}>
                <PrimaryButton title="선택 완료" onPress={() => { onChange(pending); setOpen(false); }} />
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
