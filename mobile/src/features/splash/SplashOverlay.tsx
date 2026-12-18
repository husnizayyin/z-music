import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { DARK_PALETTE, FONTS } from '@/core/theme/tokens';

interface SplashOverlayProps {
  ready: boolean;
  onFinish: () => void;
}

export function SplashOverlay({ ready, onFinish }: SplashOverlayProps) {
  const containerOpacity = useSharedValue(1);
  const logoOpacity = useSharedValue(0);
  const logoTranslateY = useSharedValue(12);
  const dotScale = useSharedValue(1);

  useEffect(() => {
    logoOpacity.value = withTiming(1, { duration: 480, easing: Easing.out(Easing.cubic) });
    logoTranslateY.value = withTiming(0, { duration: 480, easing: Easing.out(Easing.cubic) });
    dotScale.value = withRepeat(
      withSequence(
        withTiming(1.32, { duration: 680, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 680, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, [logoOpacity, logoTranslateY, dotScale]);

  useEffect(() => {
    if (!ready) return;
    containerOpacity.value = withDelay(
      900,
      withTiming(
        0,
        { duration: 380, easing: Easing.out(Easing.cubic) },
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
    transform: [{ translateY: logoTranslateY.value }],
  }));

  const dotStyle = useAnimatedStyle(() => ({
    transform: [{ scale: dotScale.value }],
  }));

  return (
    <Animated.View style={[styles.container, rootStyle]} pointerEvents="auto">
      <View style={styles.ruleTop} />
      <Animated.View style={[styles.center, brandStyle]}>
        <View style={styles.wordmarkRow}>
          <Animated.View style={[styles.dot, dotStyle]} />
          <Text style={styles.wordmark}>Z Music</Text>
        </View>
        <Text style={styles.eyebrow}>STUDIO LISTENING ROOM</Text>
        <Text style={styles.quote}>
          setiap lagu punya kalimat yang tinggal lebih lama.
        </Text>
      </Animated.View>
      <View style={styles.footer}>
        <Text style={styles.version}>MOBILE · V1.0</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: DARK_PALETTE.bg,
    zIndex: 999,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 56,
    paddingHorizontal: 28,
  },
  ruleTop: {
    width: 36,
    height: 1,
    backgroundColor: DARK_PALETTE.border,
  },
  center: {
    alignItems: 'center',
    gap: 14,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 99,
    backgroundColor: DARK_PALETTE.brand,
  },
  wordmark: {
    fontFamily: FONTS.sansBold,
    fontSize: 34,
    letterSpacing: -1.2,
    color: DARK_PALETTE.fg,
  },
  eyebrow: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    letterSpacing: 2.2,
    color: DARK_PALETTE.brandText,
  },
  quote: {
    fontFamily: FONTS.sans,
    fontSize: 13.5,
    color: DARK_PALETTE.muted,
    textAlign: 'center',
    maxWidth: 260,
    lineHeight: 20,
    marginTop: 6,
  },
  footer: {
    alignItems: 'center',
  },
  version: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    letterSpacing: 1.6,
    color: DARK_PALETTE.muted,
  },
});
