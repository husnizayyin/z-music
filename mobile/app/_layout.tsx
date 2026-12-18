import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import {
  IBMPlexMono_400Regular,
  IBMPlexMono_500Medium,
} from '@expo-google-fonts/ibm-plex-mono';
import { ReenieBeanie_400Regular } from '@expo-google-fonts/reenie-beanie';
import { useSettingsStore } from '@/core/stores/useSettingsStore';
import { useAuthStore } from '@/features/auth/useAuthStore';
import { usePlayerStore } from '@/features/audio/usePlayerStore';
import { getPalette } from '@/core/theme/tokens';
import { SplashOverlay } from '@/features/splash/SplashOverlay';
import { YouTubeIframeHost } from '@/features/audio/YouTubeIframeHost';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
    ReenieBeanie_400Regular,
  });

  const theme = useSettingsStore((s) => s.theme);
  const hydrateSettings = useSettingsStore((s) => s.hydrate);
  const hydrateAuth = useAuthStore((s) => s.hydrate);
  const hydratePlayer = usePlayerStore((s) => s.hydrate);
  const initNativeListeners = usePlayerStore((s) => s.initNativeListeners);

  const [storesReady, setStoresReady] = useState(false);
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    let mounted = true;
    Promise.all([hydrateSettings(), hydrateAuth(), hydratePlayer()]).finally(() => {
      if (mounted) setStoresReady(true);
    });
    const cleanup = initNativeListeners();
    return () => {
      mounted = false;
      cleanup();
    };
  }, [hydrateSettings, hydrateAuth, hydratePlayer, initNativeListeners]);

  useEffect(() => {
    if (fontsLoaded && storesReady) {
      void SplashScreen.hideAsync();
    }
  }, [fontsLoaded, storesReady]);

  const palette = getPalette(theme);
  const appReady = fontsLoaded && storesReady;

  return (
    <GestureHandlerRootView style={[styles.root, { backgroundColor: palette.bg }]}>
      <SafeAreaProvider>
        <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
        <View style={[styles.root, { backgroundColor: palette.bg }]}>
          {appReady && (
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: palette.bg },
                animation: 'fade',
              }}
            >
              <Stack.Screen name="(tabs)" />
              <Stack.Screen
                name="(auth)/auth"
                options={{
                  presentation: 'modal',
                  animation: 'slide_from_bottom',
                }}
              />
              <Stack.Screen
                name="player"
                options={{
                  presentation: 'fullScreenModal',
                  animation: 'slide_from_bottom',
                  gestureEnabled: true,
                }}
              />
            </Stack>
          )}
          {appReady && <YouTubeIframeHost />}
          {showSplash && (
            <SplashOverlay
              ready={appReady}
              onFinish={() => setShowSplash(false)}
            />
          )}
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
