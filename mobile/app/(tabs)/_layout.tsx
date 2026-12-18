import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Disc3, Search, User } from 'lucide-react-native';
import { useSettingsStore } from '@/core/stores/useSettingsStore';
import { getPalette, FONTS, RADII } from '@/core/theme/tokens';
import { TRANSLATIONS } from '@/core/i18n/translations';
import { MiniPlayerBar } from '@/shared/components/MiniPlayerBar';

interface StudioTabBarProps {
  state: {
    index: number;
    routes: Array<{ key: string; name: string }>;
  };
  navigateToTab?: (routeKey: string) => void;
  navigation?: {
    navigate: (name: string) => void;
  };
}

function StudioTabBar({ state, navigateToTab, navigation }: StudioTabBarProps) {
  const insets = useSafeAreaInsets();
  const theme = useSettingsStore((s) => s.theme);
  const lang = useSettingsStore((s) => s.lang);
  const palette = getPalette(theme);
  const t = TRANSLATIONS[lang];

  const items = [
    { name: 'index', label: t.tabs.home, Icon: Disc3 },
    { name: 'search', label: t.tabs.search, Icon: Search },
    { name: 'profile', label: t.tabs.profile, Icon: User },
  ];

  return (
    <View
      style={[
        styles.wrapper,
        {
          paddingBottom: Math.max(insets.bottom, 10),
          backgroundColor: 'transparent',
        },
      ]}
      pointerEvents="box-none"
    >
      <MiniPlayerBar palette={palette} />
      <View
        style={[
          styles.pill,
          {
            backgroundColor: palette.glass,
            borderColor: palette.border,
          },
        ]}
      >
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
              style={[
                styles.tabBtn,
                focused && { backgroundColor: palette.surface },
              ]}
            >
              <Icon
                size={16}
                color={focused ? palette.brandText : palette.muted}
                strokeWidth={focused ? 2.2 : 1.8}
              />
              <Text
                style={[
                  styles.tabLabel,
                  { color: focused ? palette.fg : palette.muted },
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const theme = useSettingsStore((s) => s.theme);
  const palette = getPalette(theme);

  return (
    <Tabs
      tabBar={(props) => <StudioTabBar {...props} />}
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
  pill: {
    marginHorizontal: 18,
    borderRadius: RADII.pill,
    borderWidth: 1,
    padding: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
    borderRadius: RADII.pill,
  },
  tabLabel: {
    fontFamily: FONTS.monoMedium,
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
});
