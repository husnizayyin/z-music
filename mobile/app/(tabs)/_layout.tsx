import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, Library, Search } from 'lucide-react-native';
import { useSettingsStore } from '@/core/stores/useSettingsStore';
import { getPalette, FONTS } from '@/core/theme/tokens';
import { TRANSLATIONS } from '@/core/i18n/translations';
import { MiniPlayerBar } from '@/shared/components/MiniPlayerBar';

interface SpotifyTabBarProps {
  state: {
    index: number;
    routes: Array<{ key: string; name: string }>;
  };
  navigateToTab?: (routeKey: string) => void;
  navigation?: {
    navigate: (name: string) => void;
  };
}

function SpotifyTabBar({ state, navigateToTab, navigation }: SpotifyTabBarProps) {
  const insets = useSafeAreaInsets();
  const theme = useSettingsStore((s) => s.theme);
  const lang = useSettingsStore((s) => s.lang);
  const palette = getPalette(theme);
  const t = TRANSLATIONS[lang];

  const items = [
    { name: 'index', label: t.tabs.home, Icon: Home },
    { name: 'search', label: t.tabs.search, Icon: Search },
    { name: 'profile', label: t.tabs.profile, Icon: Library },
  ];

  const gradientColors: [string, string, string] =
    theme === 'dark'
      ? ['rgba(18,18,18,0)', 'rgba(18,18,18,0.92)', '#121212']
      : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.94)', '#FFFFFF'];

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <LinearGradient
        colors={gradientColors}
        locations={[0, 0.36, 0.78]}
        style={[
          styles.gradientBackdrop,
          { paddingBottom: Math.max(insets.bottom, 8) },
        ]}
        pointerEvents="box-none"
      >
        <MiniPlayerBar palette={palette} />

        <View style={styles.bar}>
          {state.routes.map((route, idx) => {
            const item = items.find((i) => i.name === route.name) ?? items[0];
            const focused = state.index === idx;
            const Icon = item.Icon;

            return (
              <Pressable
                key={route.key}
                onPress={() => {
                  if (!focused) {
                    if (navigateToTab) navigateToTab(route.key);
                    else navigation?.navigate(route.name);
                  }
                }}
                style={({ pressed }) => [
                  styles.tabBtn,
                  pressed && { opacity: 0.72 },
                ]}
              >
                <Icon
                  size={23}
                  color={focused ? palette.fg : palette.muted}
                  strokeWidth={focused ? 2.4 : 1.8}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.tabLabel,
                    {
                      color: focused ? palette.fg : palette.muted,
                      fontFamily: focused ? FONTS.sansSemiBold : FONTS.sansMedium,
                    },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </LinearGradient>
    </View>
  );
}

export default function TabsLayout() {
  const theme = useSettingsStore((s) => s.theme);
  const palette = getPalette(theme);

  return (
    <Tabs
      tabBar={(props) => <SpotifyTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: palette.bg },
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="search" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  gradientBackdrop: {
    paddingTop: 18,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 6,
    paddingBottom: 2,
    paddingHorizontal: 8,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  tabLabel: {
    fontSize: 10.5,
    letterSpacing: 0.1,
  },
});
