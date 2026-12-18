import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Disc3, Pause, Play, SkipForward } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { usePlayerStore } from '@/features/audio/usePlayerStore';
import { FONTS, RADII, type ThemePalette } from '@/core/theme/tokens';

interface MiniPlayerBarProps {
  palette: ThemePalette;
}

export function MiniPlayerBar({ palette }: MiniPlayerBarProps) {
  const router = useRouter();
  const activeTrack = usePlayerStore((s) => s.activeTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const positionSec = usePlayerStore((s) => s.positionSec);
  const durationSec = usePlayerStore((s) => s.durationSec);
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const playNext = usePlayerStore((s) => s.playNext);

  if (!activeTrack) return null;

  const progress = durationSec > 0 ? Math.min(1, positionSec / durationSec) : 0;

  return (
    <Pressable
      onPress={() => router.push('/player')}
      style={[
        styles.container,
        {
          backgroundColor: palette.glass,
          borderColor: palette.border,
        },
      ]}
    >
      <View style={styles.content}>
        <View
          style={[
            styles.artWrap,
            { backgroundColor: palette.cardDeep, borderColor: palette.border },
          ]}
        >
          {activeTrack.thumbnail ? (
            <Image source={{ uri: activeTrack.thumbnail }} style={styles.art} />
          ) : (
            <Disc3 size={16} color={palette.muted} />
          )}
        </View>

        <View style={styles.meta}>
          <View style={styles.titleRow}>
            <View
              style={[
                styles.dot,
                { backgroundColor: isPlaying ? palette.brand : palette.muted },
              ]}
            />
            <Text numberOfLines={1} style={[styles.title, { color: palette.fg }]}>
              {activeTrack.title}
            </Text>
          </View>
          <Text numberOfLines={1} style={[styles.artist, { color: palette.muted }]}>
            {activeTrack.artist}
          </Text>
        </View>

        <View style={styles.controls}>
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              void togglePlayPause();
            }}
            hitSlop={8}
            style={[styles.playBtn, { backgroundColor: palette.fg }]}
          >
            {isPlaying ? (
              <Pause size={15} color={palette.bg} fill={palette.bg} />
            ) : (
              <Play size={15} color={palette.bg} fill={palette.bg} />
            )}
          </Pressable>
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              void playNext();
            }}
            hitSlop={8}
            style={[
              styles.nextBtn,
              { borderColor: palette.border, backgroundColor: palette.card },
            ]}
          >
            <SkipForward size={14} color={palette.fg} />
          </Pressable>
        </View>
      </View>

      <View style={[styles.rail, { backgroundColor: palette.rail }]}>
        <View
          style={[
            styles.fill,
            {
              width: `${Math.round(progress * 100)}%`,
              backgroundColor: palette.brand,
            },
          ]}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 14,
    marginBottom: 8,
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 9,
    gap: 10,
  },
  artWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  art: {
    width: '100%',
    height: '100%',
  },
  meta: {
    flex: 1,
    gap: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 99,
  },
  title: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13.5,
    letterSpacing: -0.2,
    flex: 1,
  },
  artist: {
    fontFamily: FONTS.sans,
    fontSize: 11.5,
    paddingLeft: 12,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  playBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtn: {
    width: 32,
    height: 32,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rail: {
    height: 2,
    width: '100%',
  },
  fill: {
    height: '100%',
  },
});
