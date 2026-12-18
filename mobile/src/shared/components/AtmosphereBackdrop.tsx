import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { WeatherScene } from '@/shared/types/domain';
import type { ThemeMode } from '@/core/theme/tokens';

interface AtmosphereBackdropProps {
  mood: WeatherScene;
  mode: ThemeMode;
}

const DARK_MOOD_COLORS: Record<WeatherScene, [string, string, string]> = {
  aurora: ['rgba(173, 250, 29, 0.11)', 'rgba(20, 42, 34, 0.18)', 'rgba(12, 12, 11, 0)'],
  rain: ['rgba(94, 134, 168, 0.14)', 'rgba(22, 30, 40, 0.20)', 'rgba(12, 12, 11, 0)'],
  snow: ['rgba(205, 214, 224, 0.10)', 'rgba(34, 38, 44, 0.16)', 'rgba(12, 12, 11, 0)'],
  godrays: ['rgba(218, 178, 96, 0.13)', 'rgba(42, 34, 20, 0.18)', 'rgba(12, 12, 11, 0)'],
};

const LIGHT_MOOD_COLORS: Record<WeatherScene, [string, string, string]> = {
  aurora: ['rgba(173, 250, 29, 0.18)', 'rgba(236, 235, 230, 0.25)', 'rgba(250, 250, 248, 0)'],
  rain: ['rgba(110, 145, 175, 0.14)', 'rgba(232, 236, 240, 0.22)', 'rgba(250, 250, 248, 0)'],
  snow: ['rgba(170, 180, 190, 0.16)', 'rgba(238, 240, 242, 0.20)', 'rgba(250, 250, 248, 0)'],
  godrays: ['rgba(210, 170, 90, 0.16)', 'rgba(244, 239, 228, 0.24)', 'rgba(250, 250, 248, 0)'],
};

export function AtmosphereBackdrop({ mood, mode }: AtmosphereBackdropProps) {
  const colors = mode === 'dark' ? DARK_MOOD_COLORS[mood] : LIGHT_MOOD_COLORS[mood];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={colors}
        locations={[0, 0.48, 1]}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 0.9 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
