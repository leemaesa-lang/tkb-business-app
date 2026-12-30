import React from 'react';
import { View } from 'react-native';

/**
 * 단색 선 그림 모음 (컬러 그림 문자 대체)
 * - 집, 티켓, 사람, 지갑, 톱니바퀴, 종, 시계, 달력, 폴더, 사진, 악수, 위치, 별
 * - 선택 탭은 주황색, 비선택 탭은 회색으로 호출 쪽에서 색을 넘깁니다.
 */
export type LineIconName =
  | 'home' | 'ticket' | 'people' | 'gift' | 'wallet' | 'gear'
  | 'bell' | 'clock' | 'calendar' | 'folder' | 'photo'
  | 'handshake' | 'pin' | 'star'
  | 'chevronDown' | 'chevronUp' | 'chevronLeft' | 'chevronRight' | 'close' | 'check';

function Box({ w, h, style }: { w: number; h: number; style?: object }) {
  return <View style={[{ width: w, height: h }, style]} />;
}

export function LineIcon({ name, size = 22, color }: { name: LineIconName; size?: number; color: string }) {
  const s = size;
  const t = Math.max(1.5, s * 0.09);
  const border = { borderColor: color, borderWidth: t };
  if (name === 'home') {
    return (
      <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'flex-end' }}>
        <View style={{ width: s * 0.72, height: s * 0.5, borderWidth: t, borderColor: color, borderRadius: s * 0.06, alignItems: 'center', justifyContent: 'center' }}>
          <Box w={s * 0.22} h={s * 0.3} style={{ borderWidth: t, borderColor: color, borderRadius: s * 0.04, marginTop: s * 0.1 }} />
        </View>
        <View style={{ position: 'absolute', top: s * 0.16, width: s * 0.92, height: s * 0.52, borderTopWidth: t, borderLeftWidth: t, borderColor: color, transform: [{ rotate: '45deg' }], borderTopLeftRadius: s * 0.08 }} />
      </View>
    );
  }
  if (name === 'ticket') {
    return (
      <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: s * 0.95, height: s * 0.58, borderWidth: t, borderColor: color, borderRadius: s * 0.1, flexDirection: 'row', alignItems: 'center' }}>
          <Box w={s * 0.12} h={s * 0.58} style={{ backgroundColor: color, opacity: 0.9 }} />
          <Box w={0} h={s * 0.4} style={{ borderLeftWidth: t, borderStyle: 'dashed', borderColor: color, marginLeft: s * 0.18 }} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Box w={s * 0.3} h={t} style={{ backgroundColor: color, marginBottom: s * 0.08 }} />
            <Box w={s * 0.2} h={t} style={{ backgroundColor: color }} />
          </View>
        </View>
      </View>
    );
  }
  if (name === 'people') {
    return (
      <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: s * 0.36, height: s * 0.36, borderRadius: s * 0.18, borderWidth: t, borderColor: color }} />
        <View style={{ width: s * 0.68, height: s * 0.34, borderWidth: t, borderColor: color, borderBottomLeftRadius: s * 0.3, borderBottomRightRadius: s * 0.3, borderTopLeftRadius: s * 0.2, borderTopRightRadius: s * 0.2, marginTop: -s * 0.04 }} />
      </View>
    );
  }
  if (name === 'gift') {
    return (
      <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', gap: s * 0.04, marginBottom: s * 0.04 }}>
          <View style={{ width: s * 0.36, height: s * 0.22, borderWidth: t, borderColor: color, borderTopLeftRadius: s * 0.12, borderBottomLeftRadius: s * 0.06 }} />
          <View style={{ width: s * 0.36, height: s * 0.22, borderWidth: t, borderColor: color, borderTopRightRadius: s * 0.12, borderBottomRightRadius: s * 0.06 }} />
        </View>
        <View style={{ width: s * 0.78, height: s * 0.52, borderWidth: t, borderColor: color, borderRadius: s * 0.06, flexDirection: 'row', justifyContent: 'center' }}>
          <Box w={t} h={s * 0.52} style={{ backgroundColor: color }} />
        </View>
      </View>
    );
  }
  if (name === 'wallet') {
    return (
      <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: s * 0.9, height: s * 0.66, borderWidth: t, borderColor: color, borderRadius: s * 0.12, alignItems: 'center' }}>
          <View style={{ alignSelf: 'flex-end', marginTop: s * 0.16, marginRight: s * 0.08, width: s * 0.34, height: s * 0.3, borderWidth: t, borderColor: color, borderRadius: s * 0.08, alignItems: 'center', justifyContent: 'center' }}>
            <Box w={s * 0.09} h={s * 0.09} style={{ borderRadius: s * 0.045, backgroundColor: color }} />
          </View>
        </View>
        <View style={{ position: 'absolute', top: s * 0.14, left: s * 0.12, width: s * 0.5, height: t, backgroundColor: color }} />
      </View>
    );
  }
  if (name === 'gear') {
    return (
      <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: s * 0.62, height: s * 0.62, borderRadius: s * 0.31, borderWidth: t, borderColor: color, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: s * 0.26, height: s * 0.26, borderRadius: s * 0.13, borderWidth: t, borderColor: color }} />
        </View>
        {[0, 45, 90, 135].map((deg) => (
          <View key={deg} style={{ position: 'absolute', width: t * 1.4, height: s * 0.94, alignItems: 'center', justifyContent: 'space-between', transform: [{ rotate: `${deg}deg` }] }}>
            <Box w={t * 1.4} h={s * 0.16} style={{ backgroundColor: color, borderRadius: t }} />
            <Box w={t * 1.4} h={s * 0.16} style={{ backgroundColor: color, borderRadius: t }} />
          </View>
        ))}
      </View>
    );
  }
  if (name === 'bell') {
    return (
      <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'flex-start' }}>
        <View style={{ width: s * 0.62, height: s * 0.6, borderWidth: t, borderColor: color, borderBottomWidth: 0, borderTopLeftRadius: s * 0.31, borderTopRightRadius: s * 0.31, marginTop: s * 0.14 }} />
        <View style={{ width: s * 0.78, height: t * 1.6, backgroundColor: color, borderRadius: t, marginTop: -t * 0.4 }} />
        <Box w={s * 0.14} h={s * 0.14} style={{ borderRadius: s * 0.07, backgroundColor: color, marginTop: s * 0.06 }} />
      </View>
    );
  }
  if (name === 'clock') {
    return (
      <View style={{ width: s, height: s, borderRadius: s / 2, borderWidth: t, borderColor: color, alignItems: 'center' }}>
        <Box w={t} h={s * 0.3} style={{ backgroundColor: color, marginTop: s * 0.18, borderRadius: t }} />
        <Box w={s * 0.26} h={t} style={{ backgroundColor: color, marginLeft: -s * 0.12, marginTop: -t, borderRadius: t }} />
      </View>
    );
  }
  if (name === 'calendar') {
    return (
      <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: s * 0.8, height: s * 0.74, borderWidth: t, borderColor: color, borderRadius: s * 0.1 }}>
          <View style={{ height: s * 0.2, borderBottomWidth: t, borderBottomColor: color }} />
        </View>
        <View style={{ position: 'absolute', top: s * 0.06, flexDirection: 'row', gap: s * 0.3 }}>
          <Box w={t * 1.3} h={s * 0.18} style={{ backgroundColor: color, borderRadius: t }} />
          <Box w={t * 1.3} h={s * 0.18} style={{ backgroundColor: color, borderRadius: t }} />
        </View>
      </View>
    );
  }
  if (name === 'folder') {
    return (
      <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: s * 0.88, height: s * 0.62, borderWidth: t, borderColor: color, borderRadius: s * 0.08 }}>
          <View style={{ position: 'absolute', top: -s * 0.14, left: s * 0.06, width: s * 0.36, height: s * 0.16, borderWidth: t, borderColor: color, borderBottomWidth: 0, borderTopLeftRadius: s * 0.07, borderTopRightRadius: s * 0.07 }} />
        </View>
      </View>
    );
  }
  if (name === 'photo') {
    return (
      <View style={{ width: s, height: s, borderWidth: t, borderColor: color, borderRadius: s * 0.1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: s * 0.34, height: s * 0.34, borderRadius: s * 0.17, borderWidth: t, borderColor: color, marginBottom: s * 0.08 }} />
        <View style={{ width: s * 0.7, height: s * 0.3, borderLeftWidth: t, borderRightWidth: t, borderBottomWidth: t, borderColor: color, borderBottomLeftRadius: s * 0.12, borderBottomRightRadius: s * 0.12, transform: [{ rotate: '-8deg' }] }} />
      </View>
    );
  }
  if (name === 'handshake') {
    return (
      <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: s * 0.8, height: s * 0.42, borderWidth: t, borderColor: color, borderRadius: s * 0.16, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-6deg' }] }}>
          <View style={{ flexDirection: 'row', gap: s * 0.08 }}>
            <Box w={s * 0.16} h={s * 0.16} style={{ borderWidth: t, borderColor: color, borderRadius: s * 0.04 }} />
            <Box w={s * 0.16} h={s * 0.16} style={{ borderWidth: t, borderColor: color, borderRadius: s * 0.04 }} />
            <Box w={s * 0.16} h={s * 0.16} style={{ borderWidth: t, borderColor: color, borderRadius: s * 0.04 }} />
          </View>
        </View>
      </View>
    );
  }
  if (name === 'pin') {
    return (
      <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: s * 0.62, height: s * 0.62, borderWidth: t, borderColor: color, borderRadius: s * 0.31, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: s * 0.24, height: s * 0.24, borderRadius: s * 0.12, borderWidth: t, borderColor: color }} />
        </View>
        <View style={{ width: t * 1.4, height: s * 0.3, backgroundColor: color, marginTop: -s * 0.04, transform: [{ rotate: '45deg' }], borderRadius: t }} />
      </View>
    );
  }
  // star
  if (name === 'close' || name === 'check') {
    return (
      <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
        {name === 'close' ? (
          <>
            <View style={{ position: 'absolute', width: s * 0.62, height: t, backgroundColor: color, borderRadius: t, transform: [{ rotate: '45deg' }] }} />
            <View style={{ position: 'absolute', width: s * 0.62, height: t, backgroundColor: color, borderRadius: t, transform: [{ rotate: '-45deg' }] }} />
          </>
        ) : (
          <>
            <View style={{ position: 'absolute', width: s * 0.38, height: t, backgroundColor: color, borderRadius: t, transform: [{ rotate: '45deg' }], marginRight: s * 0.28, marginTop: s * 0.08 }} />
            <View style={{ position: 'absolute', width: s * 0.62, height: t, backgroundColor: color, borderRadius: t, transform: [{ rotate: '-45deg' }], marginLeft: s * 0.2, marginTop: -s * 0.1 }} />
          </>
        )}
      </View>
    );
  }
  if (name === 'chevronDown' || name === 'chevronUp' || name === 'chevronLeft' || name === 'chevronRight') {
    const rotate =
      name === 'chevronDown' ? '45deg' :
      name === 'chevronUp' ? '-135deg' :
      name === 'chevronLeft' ? '-45deg' : '135deg';
    return (
      <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: s * 0.52, height: s * 0.52, borderRightWidth: t, borderBottomWidth: t, borderColor: color, borderBottomRightRadius: s * 0.08, transform: [{ rotate }] }} />
      </View>
    );
  }
  // star
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: s * 0.7, height: s * 0.7, borderWidth: t, borderColor: color, transform: [{ rotate: '45deg' }], borderRadius: s * 0.08 }} />
    </View>
  );
}
