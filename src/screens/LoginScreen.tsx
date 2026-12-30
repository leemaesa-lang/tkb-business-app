import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { ApiError } from '../api';
import { IS_MOCK_MODE } from '../config';
import { useSession } from '../store/sessionStore';
import { AppTextInput, ErrorBanner, FieldLabel, PrimaryButton } from '../ui/components';
import { COLORS } from '../ui/theme';

export function LoginScreen() {
  const { signIn } = useSession();
  const [email, setEmail] = useState(IS_MOCK_MODE ? 'owner@tkb.example' : '');
  const [password, setPassword] = useState(IS_MOCK_MODE ? '1234' : '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin() {
    if (!email.trim() || !password) { setError('이메일과 비밀번호를 입력해 주세요.'); return; }
    setLoading(true); setError(null);
    try { await signIn(email, password); }
    catch (e) {
      if (e instanceof ApiError) setError(e.code === 'SERVICE_UNAVAILABLE' ? '서버가 일시적으로 불안정합니다. 잠시 후 다시 시도해 주세요.' : e.message);
      else setError('로그인 중 문제가 발생했습니다. 네트워크를 확인해 주세요.');
    } finally { setLoading(false); }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: COLORS.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 72 }}>
        <Text style={{ color: COLORS.accent, fontSize: 26, fontWeight: '800' }}>팅커벨</Text>
        <Text style={{ color: COLORS.text, fontSize: 20, fontWeight: '700', marginTop: 8 }}>사업자 로그인</Text>
        <Text style={{ color: COLORS.sub, fontSize: 14, marginTop: 4 }}>매장 쿠폰·예약·정산을 한곳에서 관리하세요.</Text>
        <View style={{ height: 28 }} />
        <ErrorBanner message={error} />
        <FieldLabel>이메일</FieldLabel>
        <AppTextInput value={email} onChangeText={setEmail} placeholder="사업자 이메일" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} textContentType="username" />
        <FieldLabel>비밀번호</FieldLabel>
        <AppTextInput value={password} onChangeText={setPassword} placeholder="비밀번호" secureTextEntry textContentType="password" />
        <PrimaryButton title="로그인" onPress={handleLogin} loading={loading} busyLabel="로그인 중…" />
        {IS_MOCK_MODE ? (
          <Text style={{ color: COLORS.sub, fontSize: 13, marginTop: 16, textAlign: 'center' }}>
            예시 화면입니다. 아무 정보나 입력해 로그인할 수 있고{'\n'}쿠폰 사용 비밀번호는 1234 입니다.
          </Text>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
