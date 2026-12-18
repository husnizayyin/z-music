import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, Disc3, Pause, Play, PlusCircle } from 'lucide-react-native';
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
  const playlists = usePlayerStore((s) => s.playlists);
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const addTrackToPlaylist = usePlayerStore((s) => s.addTrackToPlaylist);

  if (!activeTrack) return null;

  const progress = durationSec > 0 ? Math.min(1, positionSec / durationSec) : 0;
  const primaryPlaylist = playlists[0];
  const isSaved = primaryPlaylist
    ? primaryPlaylist.items.some((item) => item.id === activeTrack.id)
    : false;

  return (
    <Pressable
      onPress={() => router.push('/player')}
      style={({ pressed }) => [
        styles.container,
        {
          backgroundColor: palette.miniPlayerBg,
          opacity: pressed ? 0.94 : 1,
        },
      ]}
    >
      <View style={styles.content}>
        <View style={[styles.artWrap, { backgroundColor: palette.surface }]}>
          {activeTrack.thumbnail ? (
            <Image source={{ uri: activeTrack.thumbnail }} style={styles.art} />
          ) : (
            <Disc3 size={18} color={palette.muted} />
          )}
        </View>

        <View style={styles.meta}>
          <Text numberOfLines={1} style={[styles.title, { color: palette.fg }]}>
            {activeTrack.title}
          </Text>
          <Text numberOfLines={1} style={[styles.artist, { color: palette.muted }]}>
            {activeTrack.artist}
          </Text>
        </View>

        <View style={styles.controls}>
          {primaryPlaylist && (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                if (!isSaved) {
                  addTrackToPlaylist(primaryPlaylist.id, activeTrack);
                }
              }}
              hitSlop={10}
              style={styles.iconBtn}
            >
              {isSaved ? (
                <CheckCircle2 size={21} color={palette.brand} />
              ) : (
                <PlusCircle size={21} color={palette.muted} />
              )}
            </Pressable>
          )}

          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              void togglePlayPause();
            }}
            hitSlop={10}
            style={styles.iconBtn}
          >
            {isPlaying ? (
              <Pause size={22} color={palette.fg} fill={palette.fg} />
            ) : (
              <Play size={22} color={palette.fg} fill={palette.fg} />
            )}
          </Pressable>
        </View>
      </View>

      <View style={styles.railWrap}>
        <View style={[styles.rail, { backgroundColor: palette.rail }]}>
          <View
            style={[
              styles.fill,
              {
                width: `${Math.round(progress * 100)}%`,
                backgroundColor: palette.fg,
              },
            ]}
          />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 8,
    marginBottom: 4,
    borderRadius: RADII.md,
    overflow: 'hidden',
    elevation: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.36,
    shadowRadius: 8,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 7,
    gap: 10,
  },
  artWrap: {
    width: 40,
    height: 40,
    borderRadius: RADII.xs,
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
  title: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13.5,
    letterSpacing: -0.1,
  },
  artist: {
    fontFamily: FONTS.sans,
    fontSize: 12,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingRight: 6,
  },
  iconBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  railWrap: {
    paddingHorizontal: 8,
  },
  rail: {
    height: 2,
    width: '100%',
    borderRadius: 1,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 1,
  },
});
