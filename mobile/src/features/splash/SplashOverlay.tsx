import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { Disc3 } from 'lucide-react-native';
import { DARK_PALETTE, FONTS, RADII } from '@/core/theme/tokens';

interface SplashOverlayProps {
  ready: boolean;
  onFinish: () => void;
}

export function SplashOverlay({ ready, onFinish }: SplashOverlayProps) {
  const containerOpacity = useSharedValue(1);
  const logoOpacity = useSharedValue(0);
  const logoScale = useSharedValue(0.92);

  useEffect(() => {
    logoOpacity.value = withTiming(1, {
      duration: 380,
      easing: Easing.out(Easing.cubic),
    });
    logoScale.value = withTiming(1, {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });
  }, [logoOpacity, logoScale]);

  useEffect(() => {
    if (!ready) return;
    containerOpacity.value = withDelay(
      650,
      withTiming(
        0,
        { duration: 320, easing: Easing.out(Easing.cubic) },
        (finished) => {
          if (finished) runOnJS(onFinish)();
        }
      )
    );
  }, [ready, containerOpacity, onFinish]);

  const rootStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
  }));

  const brandStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  return (
    <Animated.View style={[styles.container, rootStyle]} pointerEvents="auto">
      <Animated.View style={[styles.center, brandStyle]}>
        <View style={styles.emblem}>
          <Disc3 size={42} color={DARK_PALETTE.onBrand} strokeWidth={2.4} />
        </View>
        <Text style={styles.wordmark}>Z Music</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: DARK_PALETTE.bg,
    zIndex: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  center: {
    alignItems: 'center',
    gap: 16,
  },
  emblem: {
    width: 76,
    height: 76,
    borderRadius: RADII.pill,
    backgroundColor: DARK_PALETTE.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmark: {
    fontFamily: FONTS.sansBold,
    fontSize: 28,
    letterSpacing: -0.8,
    color: DARK_PALETTE.fg,
  },
});
