import React from "react";
import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { WeatherScene } from "@/shared/types/domain";
import type { ThemeMode } from "@/core/theme/tokens";

interface AtmosphereBackdropProps {
  mood: WeatherScene;
  mode: ThemeMode;
}

const DARK_MOOD_COLORS: Record<WeatherScene, [string, string, string]> = {
  aurora: ["#254E3A", "#172820", "#121212"],
  rain: ["#233B54", "#16212C", "#121212"],
  snow: ["#3D434D", "#202328", "#121212"],
  godrays: ["#5C4220", "#2B2114", "#121212"],
};

const LIGHT_MOOD_COLORS: Record<WeatherScene, [string, string, string]> = {
  aurora: ["#D5F0DF", "#EFF8F2", "#FFFFFF"],
  rain: ["#D6E4F0", "#F0F5FA", "#FFFFFF"],
  snow: ["#E2E6EC", "#F4F6F8", "#FFFFFF"],
  godrays: ["#F4E6CE", "#FBF6EE", "#FFFFFF"],
};

export const LYRICS_CARD_BG: Record<WeatherScene, string> = {
  aurora: "#23533A",
  rain: "#264663",
  snow: "#444C57",
  godrays: "#6B4C23",
};

export function AtmosphereBackdrop({ mood, mode }: AtmosphereBackdropProps) {
  const colors =
    mode === "dark" ? DARK_MOOD_COLORS[mood] : LIGHT_MOOD_COLORS[mood];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={colors}
        locations={[0, 0.45, 0.88]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
