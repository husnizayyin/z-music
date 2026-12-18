import React, { useEffect } from 'react';
import { StyleSheet, View, type TextStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { FONTS } from '@/core/theme/tokens';

interface VaporWordProps {
  word: string;
  index: number;
  style?: TextStyle;
  staggerMs: number;
}

function VaporWord({ word, index, style, staggerMs }: VaporWordProps) {
  const progress = useSharedValue(0);
  const driftX = ((index % 5) - 2) * 3.5;

  useEffect(() => {
    progress.value = 0;
    progress.value = withDelay(
      Math.min(index * staggerMs, 260),
      withTiming(1, {
        duration: 420,
        easing: Easing.out(Easing.cubic),
      })
    );
  }, [word, index, staggerMs, progress]);

  const animatedStyle = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: p,
      transform: [
        { translateX: driftX * (1 - p) },
        { translateY: 10 * (1 - p) },
        { scale: 1 + 0.09 * (1 - p) },
      ],
    };
  });

  return (
    <Animated.Text style={[styles.word, style, animatedStyle]}>
      {word}{' '}
    </Animated.Text>
  );
}

interface VaporLyricTextProps {
  text: string;
  textKey: string;
  color: string;
  fontSize?: number;
  staggerMs?: number;
  align?: 'left' | 'center';
}

export function VaporLyricText({
  text,
  textKey,
  color,
  fontSize = 26,
  staggerMs = 42,
  align = 'left',
}: VaporLyricTextProps) {
  const words = text.split(/\s+/).filter(Boolean);

  return (
    <View
      style={[
        styles.container,
        align === 'center' && styles.centered,
      ]}
    >
      {words.map((word, idx) => (
        <VaporWord
          key={`${textKey}-${idx}`}
          word={word}
          index={idx}
          staggerMs={staggerMs}
          style={{
            color,
            fontSize,
            lineHeight: Math.round(fontSize * 1.28),
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
  },
  centered: {
    justifyContent: 'center',
  },
  word: {
    fontFamily: FONTS.sansSemiBold,
    letterSpacing: -0.6,
  },
});
