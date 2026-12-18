import React from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Disc3, ListPlus, PlusCircle } from "lucide-react-native";
import type { Track } from "@/shared/types/domain";
import { FONTS, RADII, type ThemePalette } from "@/core/theme/tokens";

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
        pressed && {
          backgroundColor:
            palette.mode === "dark"
              ? "rgba(255,255,255,0.06)"
              : "rgba(18,18,18,0.05)",
        },
      ]}
    >
      {typeof index === "number" && (
        <Text
          style={[
            styles.indexText,
            { color: isActive ? palette.brand : palette.muted },
          ]}
        >
          {index + 1}
        </Text>
      )}

      <View style={[styles.artWrap, { backgroundColor: palette.surface }]}>
        {track.thumbnail ? (
          <Image source={{ uri: track.thumbnail }} style={styles.art} />
        ) : (
          <Disc3 size={20} color={palette.muted} />
        )}
        {isLoading && (
          <View style={styles.artOverlay}>
            <ActivityIndicator size="small" color={palette.brand} />
          </View>
        )}
      </View>

      <View style={styles.meta}>
        <Text
          numberOfLines={1}
          style={[
            styles.title,
            { color: isActive ? palette.brand : palette.fg },
          ]}
        >
          {track.title}
        </Text>
        <Text
          numberOfLines={1}
          style={[styles.artist, { color: palette.muted }]}
        >
          {track.artist}
          {track.album ? ` · ${track.album}` : ""}
        </Text>
      </View>

      <View style={styles.actions}>
        {onQueue && (
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onQueue();
            }}
            hitSlop={10}
            style={({ pressed }) => [
              styles.iconBtn,
              pressed && { opacity: 0.6 },
            ]}
          >
            <ListPlus size={19} color={palette.muted} />
          </Pressable>
        )}
        {onSavePlaylist && (
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onSavePlaylist();
            }}
            hitSlop={10}
            style={({ pressed }) => [
              styles.iconBtn,
              pressed && { opacity: 0.6 },
            ]}
          >
            <PlusCircle size={19} color={palette.muted} />
          </Pressable>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: RADII.xs,
    gap: 12,
  },
  indexText: {
    width: 22,
    fontFamily: FONTS.sansMedium,
    fontSize: 14,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  artWrap: {
    width: 48,
    height: 48,
    borderRadius: RADII.xs,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  art: {
    width: "100%",
    height: "100%",
  },
  artOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.52)",
    alignItems: "center",
    justifyContent: "center",
  },
  meta: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: FONTS.sansMedium,
    fontSize: 15,
    letterSpacing: -0.1,
  },
  artist: {
    fontFamily: FONTS.sans,
    fontSize: 13,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingRight: 2,
  },
  iconBtn: {
    padding: 4,
    alignItems: "center",
    justifyContent: "center",
  },
});
