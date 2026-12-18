import React from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Disc3, ListPlus, Play, Plus } from 'lucide-react-native';
import type { Track } from '@/shared/types/domain';
import { FONTS, RADII, type ThemePalette } from '@/core/theme/tokens';

interface TrackRowProps {
  track: Track;
  index?: number;
  palette: ThemePalette;
  isActive: boolean;
  isLoading: boolean;
  onPress: () => void;
  onQueue?: () => void;
  onSavePlaylist?: () => void;
}

export function TrackRow({
  track,
  index,
  palette,
  isActive,
  isLoading,
  onPress,
  onQueue,
  onSavePlaylist,
}: TrackRowProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: isActive
            ? palette.surface
            : pressed
              ? palette.cardDeep
              : palette.card,
          borderColor: isActive ? palette.brandText : palette.border,
        },
      ]}
    >
      {typeof index === 'number' && (
        <Text
          style={[
            styles.indexText,
            { color: isActive ? palette.brandText : palette.muted },
          ]}
        >
          {String(index + 1).padStart(2, '0')}
        </Text>
      )}

      <View
        style={[
          styles.artWrap,
          { backgroundColor: palette.cardDeep, borderColor: palette.border },
        ]}
      >
        {track.thumbnail ? (
          <Image source={{ uri: track.thumbnail }} style={styles.art} />
        ) : (
          <Disc3 size={18} color={palette.muted} />
        )}
        {isLoading ? (
          <View style={styles.artOverlay}>
            <ActivityIndicator size="small" color={palette.brand} />
          </View>
        ) : isActive ? (
          <View style={styles.artOverlay}>
            <View style={[styles.liveDot, { backgroundColor: palette.brand }]} />
          </View>
        ) : null}
      </View>

      <View style={styles.meta}>
        <Text
          numberOfLines={1}
          style={[
            styles.title,
            { color: isActive ? palette.brandText : palette.fg },
          ]}
        >
          {track.title}
        </Text>
        <Text numberOfLines={1} style={[styles.artist, { color: palette.muted }]}>
          {track.artist}
          {track.album ? ` · ${track.album}` : ''}
        </Text>
      </View>

      <Text style={[styles.duration, { color: palette.muted }]}>
        {track.durationText}
      </Text>

      <View style={styles.actions}>
        {onQueue && (
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onQueue();
            }}
            hitSlop={8}
            style={[
              styles.iconBtn,
              { borderColor: palette.border, backgroundColor: palette.cardDeep },
            ]}
          >
            <ListPlus size={14} color={palette.muted} />
          </Pressable>
        )}
        {onSavePlaylist && (
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onSavePlaylist();
            }}
            hitSlop={8}
            style={[
              styles.iconBtn,
              { borderColor: palette.border, backgroundColor: palette.cardDeep },
            ]}
          >
            <Plus size={14} color={palette.muted} />
          </Pressable>
        )}
        {!onQueue && !onSavePlaylist && (
          <Play size={14} color={isActive ? palette.brandText : palette.muted} />
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 10,
  },
  indexText: {
    width: 22,
    fontFamily: FONTS.mono,
    fontSize: 11,
    textAlign: 'center',
  },
  artWrap: {
    width: 44,
    height: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  art: {
    width: '100%',
    height: '100%',
  },
  artOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(12,12,11,0.48)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveDot: {
    width: 9,
    height: 9,
    borderRadius: 99,
  },
  meta: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
    letterSpacing: -0.2,
  },
  artist: {
    fontFamily: FONTS.sans,
    fontSize: 12,
  },
  duration: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 30,
    height: 30,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
