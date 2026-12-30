import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider } from './src/store/sessionStore';
import { AppShell } from './src/AppShell';

export default function App() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style="light" />
        <AppShell />
      </SessionProvider>
    </SafeAreaProvider>
  );
}
