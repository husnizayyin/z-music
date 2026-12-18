import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Disc3,
  ListMusic,
  Maximize2,
  Minimize2,
  Minus,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  PlusCircle,
  Repeat,
  SkipBack,
  SkipForward,
} from 'lucide-react-native';
import { useSettingsStore } from '@/core/stores/useSettingsStore';
import { usePlayerStore } from '@/features/audio/usePlayerStore';
import { TRANSLATIONS } from '@/core/i18n/translations';
import { FONTS, getPalette, RADII } from '@/core/theme/tokens';
import { formatTime } from '@/features/lyrics/localLyrics';
import {
  AtmosphereBackdrop,
  LYRICS_CARD_BG,
} from '@/shared/components/AtmosphereBackdrop';
import { VaporLyricText } from '@/shared/components/VaporLyricText';
import {
  QueuePlaylistSheet,
  SHEET_OPEN_HEIGHT,
} from '@/features/playlists/QueuePlaylistSheet';
import type { WeatherScene } from '@/shared/types/domain';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function NowPlayingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const theme = useSettingsStore((s) => s.theme);
  const lang = useSettingsStore((s) => s.lang);
  const palette = getPalette(theme);
  const t = TRANSLATIONS[lang];

  const activeTrack = usePlayerStore((s) => s.activeTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isLoading = usePlayerStore((s) => s.isLoading);
  const positionSec = usePlayerStore((s) => s.positionSec);
  const durationSec = usePlayerStore((s) => s.durationSec);
  const repeatOne = usePlayerStore((s) => s.repeatOne);
  const lyricsOffsetSec = usePlayerStore((s) => s.lyricsOffsetSec);
  const error = usePlayerStore((s) => s.error);
  const queue = usePlayerStore((s) => s.queue);
  const playlists = usePlayerStore((s) => s.playlists);

  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const seekTo = usePlayerStore((s) => s.seekTo);
  const toggleRepeatOne = usePlayerStore((s) => s.toggleRepeatOne);
  const adjustLyricsOffset = usePlayerStore((s) => s.adjustLyricsOffset);
  const resetLyricsOffset = usePlayerStore((s) => s.resetLyricsOffset);
  const playNext = usePlayerStore((s) => s.playNext);
  const playPrevious = usePlayerStore((s) => s.playPrevious);
  const addTrackToPlaylist = usePlayerStore((s) => s.addTrackToPlaylist);

  const [lyricsExpanded, setLyricsExpanded] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetTab, setSheetTab] = useState<'queue' | 'playlists'>('queue');
  const [railWidth, setRailWidth] = useState(SCREEN_WIDTH - 48);

  const lyricsScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const sheetTranslateY = useSharedValue(SHEET_OPEN_HEIGHT);
  const artworkScale = useSharedValue(isPlaying ? 1 : 0.93);

  useEffect(() => {
    artworkScale.value = withTiming(isPlaying ? 1 : 0.93, {
      duration: 320,
      easing: Easing.out(Easing.cubic),
    });
  }, [isPlaying, artworkScale]);

  const artworkAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: artworkScale.value }],
  }));

  const effectiveTime = Math.max(0, positionSec + lyricsOffsetSec);
  const lyrics = activeTrack?.lyrics ?? [];

  const activeLineIndex = useMemo(() => {
    if (lyrics.length === 0) return -1;
    let idx = 0;
    for (let i = 0; i < lyrics.length; i++) {
      if (effectiveTime >= lyrics[i].time) idx = i;
      else break;
    }
    return idx;
  }, [lyrics, effectiveTime]);

  const activeLine = activeLineIndex >= 0 ? lyrics[activeLineIndex] : null;
  const nextLine =
    activeLineIndex >= 0 && activeLineIndex + 1 < lyrics.length
      ? lyrics[activeLineIndex + 1]
      : null;

  const mood: WeatherScene = activeLine?.mood ?? 'aurora';
  const lyricsCardColor = LYRICS_CARD_BG[mood];

  useEffect(() => {
    if (lyricsExpanded && activeLineIndex >= 0 && lyricsScrollRef.current) {
      lyricsScrollRef.current.scrollTo({
        y: Math.max(0, activeLineIndex * 54 - 110),
        animated: true,
      });
    }
  }, [activeLineIndex, lyricsExpanded]);

  const openSheet = (tab: 'queue' | 'playlists') => {
    setSheetTab(tab);
    setSheetOpen(true);
    sheetTranslateY.value = withSpring(0, { damping: 32, stiffness: 300 });
  };

  const closeSheet = () => {
    sheetTranslateY.value = withSpring(SHEET_OPEN_HEIGHT, {
      damping: 32,
      stiffness: 300,
    });
    setTimeout(() => setSheetOpen(false), 220);
  };

  const swipeUpGesture = Gesture.Pan().onEnd((e) => {
    if (e.translationY < -42 || e.velocityY < -400) {
      runOnJS(openSheet)('queue');
    }
  });

  const progress = durationSec > 0 ? Math.min(1, positionSec / durationSec) : 0;
  const primaryPlaylist = playlists[0];
  const isSaved =
    activeTrack && primaryPlaylist
      ? primaryPlaylist.items.some((item) => item.id === activeTrack.id)
      : false;

  const handleSaveToggle = () => {
    if (activeTrack && primaryPlaylist && !isSaved) {
      addTrackToPlaylist(primaryPlaylist.id, activeTrack);
    } else {
      openSheet('playlists');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <AtmosphereBackdrop mood={mood} mode={theme} />

      <View
        style={[
          styles.inner,
          { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 14) },
        ]}
      >
        {/* Spotify Top Bar */}
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            style={styles.topIconBtn}
          >
            <ChevronDown size={26} color={palette.fg} strokeWidth={2.2} />
          </Pressable>

          <View style={styles.topCenter}>
            <Text style={[styles.playingFromLabel, { color: palette.muted }]}>
              {t.player.nowPlaying}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.playingFromSource, { color: palette.fg }]}
            >
              {activeTrack?.album || 'Z Music'}
            </Text>
          </View>

          <Pressable
            onPress={() => openSheet('playlists')}
            hitSlop={12}
            style={styles.topIconBtn}
          >
            <MoreHorizontal size={24} color={palette.fg} />
          </Pressable>
        </View>

        {lyricsExpanded ? (
          /* Full-Screen Spotify Lyrics Card View */
          <View
            style={[
              styles.expandedLyricsCard,
              { backgroundColor: lyricsCardColor },
            ]}
          >
            <View style={styles.lyricsHeaderRow}>
              <Text style={styles.lyricsHeaderTitle}>{t.player.lyrics}</Text>
              <View style={styles.syncControls}>
                <Pressable
                  onPress={() => adjustLyricsOffset(-0.5)}
                  style={styles.syncChip}
                >
                  <Minus size={12} color="#FFFFFF" />
                </Pressable>
                <Pressable onPress={resetLyricsOffset}>
                  <Text style={styles.syncVal}>
                    {lyricsOffsetSec >= 0
                      ? `+${lyricsOffsetSec.toFixed(1)}s`
                      : `${lyricsOffsetSec.toFixed(1)}s`}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => adjustLyricsOffset(0.5)}
                  style={styles.syncChip}
                >
                  <Plus size={12} color="#FFFFFF" />
                </Pressable>
                <Pressable
                  onPress={() => setLyricsExpanded(false)}
                  style={styles.expandChip}
                >
                  <Minimize2 size={13} color="#FFFFFF" />
                </Pressable>
              </View>
            </View>

            {lyrics.length === 0 ? (
              <View style={styles.emptyLyrics}>
                <Text style={styles.noLyricsLight}>
                  {t.player.lyricsUnavailable}
                </Text>
              </View>
            ) : (
              <ScrollView
                ref={lyricsScrollRef}
                contentContainerStyle={styles.lyricsList}
                showsVerticalScrollIndicator={false}
              >
                {lyrics.map((line, idx) => {
                  const isCurrent = idx === activeLineIndex;
                  const isPast = idx < activeLineIndex;
                  return (
                    <Pressable
                      key={line.id}
                      onPress={() => void seekTo(line.time)}
                      style={styles.lyricRow}
                    >
                      {isCurrent ? (
                        <VaporLyricText
                          text={line.text}
                          textKey={`full-${activeTrack?.id}-${line.id}`}
                          color="#FFFFFF"
                          fontSize={24}
                          staggerMs={28}
                        />
                      ) : (
                        <Text
                          style={[
                            styles.lyricInactive,
                            {
                              color: isPast
                                ? 'rgba(255,255,255,0.45)'
                                : 'rgba(0,0,0,0.48)',
                            },
                          ]}
                        >
                          {line.text}
                        </Text>
                      )}
                    </Pressable>
                  );
                })}
                {activeTrack?.closingQuote ? (
                  <Text style={styles.closingQuote}>
                    “{activeTrack.closingQuote}”
                  </Text>
                ) : null}
              </ScrollView>
            )}
          </View>
        ) : (
          /* Standard Spotify Player Stage */
          <ScrollView
            contentContainerStyle={styles.stageScroll}
            showsVerticalScrollIndicator={false}
          >
            {/* Commanding Square Album Art */}
            <View style={styles.artworkContainer}>
              <Animated.View
                style={[
                  styles.artworkFrame,
                  artworkAnimStyle,
                  { backgroundColor: palette.surface },
                ]}
              >
                {activeTrack?.thumbnail ? (
                  <Image
                    source={{ uri: activeTrack.thumbnail }}
                    style={styles.artwork}
                  />
                ) : (
                  <Disc3 size={68} color={palette.muted} />
                )}
              </Animated.View>
            </View>

            {/* Track Title, Artist & Save Checkmark */}
            <View style={styles.trackMetaRow}>
              <View style={styles.trackMetaText}>
                <Text
                  numberOfLines={1}
                  style={[styles.trackTitle, { color: palette.fg }]}
                >
                  {activeTrack?.title ?? 'Z Music'}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.trackArtist, { color: palette.muted }]}
                >
                  {activeTrack?.artist ?? 'Listening Room'}
                </Text>
              </View>

              <Pressable
                onPress={handleSaveToggle}
                hitSlop={10}
                style={styles.saveBtn}
              >
                {isSaved ? (
                  <CheckCircle2 size={26} color={palette.brand} />
                ) : (
                  <PlusCircle size={26} color={palette.muted} />
                )}
              </Pressable>
            </View>

            {error && (
              <View style={styles.errorRow}>
                <AlertCircle size={14} color={palette.danger} />
                <Text
                  numberOfLines={2}
                  style={[styles.errorText, { color: palette.danger }]}
                >
                  {error}
                </Text>
              </View>
            )}

            {/* Spotify Scrubber with Circular Thumb */}
            <View style={styles.scrubberWrap}>
              <Pressable
                onLayout={(e) => setRailWidth(e.nativeEvent.layout.width)}
                onPress={(e) => {
                  const ratio = Math.max(
                    0,
                    Math.min(1, e.nativeEvent.locationX / Math.max(1, railWidth))
                  );
                  void seekTo(ratio * (durationSec || 200));
                }}
                style={styles.scrubberTouch}
              >
                <View style={[styles.rail, { backgroundColor: palette.rail }]}>
                  <View
                    style={[
                      styles.railFill,
                      {
                        width: `${Math.round(progress * 100)}%`,
                        backgroundColor: palette.fg,
                      },
                    ]}
                  />
                </View>
                <View
                  style={[
                    styles.thumb,
                    {
                      left: Math.max(0, Math.min(railWidth - 12, progress * railWidth - 6)),
                      backgroundColor: palette.fg,
                    },
                  ]}
                />
              </Pressable>

              <View style={styles.timeRow}>
                <Text style={[styles.timeText, { color: palette.muted }]}>
                  {formatTime(positionSec)}
                </Text>
                <Text style={[styles.timeText, { color: palette.muted }]}>
                  {formatTime(durationSec)}
                </Text>
              </View>
            </View>

            {/* Spotify Transport Controls */}
            <View style={styles.controlsRow}>
              <Pressable
                onPress={() => openSheet('queue')}
                hitSlop={10}
                style={styles.secCtrl}
              >
                <ListMusic
                  size={22}
                  color={queue.length > 0 ? palette.fg : palette.muted}
                />
              </Pressable>

              <Pressable
                onPress={() => void playPrevious()}
                hitSlop={10}
                style={styles.navCtrl}
              >
                <SkipBack size={30} color={palette.fg} fill={palette.fg} />
              </Pressable>

              <Pressable
                onPress={() => void togglePlayPause()}
                style={({ pressed }) => [
                  styles.playMain,
                  {
                    backgroundColor: palette.fg,
                    transform: [{ scale: pressed ? 0.94 : 1 }],
                  },
                ]}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color={palette.bg} />
                ) : isPlaying ? (
                  <Pause size={28} color={palette.bg} fill={palette.bg} />
                ) : (
                  <Play
                    size={28}
                    color={palette.bg}
                    fill={palette.bg}
                    style={{ marginLeft: 3 }}
                  />
                )}
              </Pressable>

              <Pressable
                onPress={() => void playNext()}
                hitSlop={10}
                style={styles.navCtrl}
              >
                <SkipForward size={30} color={palette.fg} fill={palette.fg} />
              </Pressable>

              <Pressable
                onPress={() => void toggleRepeatOne()}
                hitSlop={10}
                style={styles.secCtrl}
              >
                <Repeat
                  size={22}
                  color={repeatOne ? palette.brand : palette.muted}
                />
                {repeatOne && (
                  <View
                    style={[styles.activeDot, { backgroundColor: palette.brand }]}
                  />
                )}
              </Pressable>
            </View>

            {/* Spotify-Style Matte Colored Lyrics Card */}
            <GestureDetector gesture={swipeUpGesture}>
              <Pressable
                onPress={() => setLyricsExpanded(true)}
                style={[
                  styles.spotifyLyricsCard,
                  { backgroundColor: lyricsCardColor },
                ]}
              >
                <View style={styles.lyricsHeaderRow}>
                  <Text style={styles.lyricsHeaderTitle}>{t.player.lyrics}</Text>
                  <View style={styles.expandChip}>
                    <Maximize2 size={12} color="#FFFFFF" />
                    <Text style={styles.expandChipText}>
                      {t.player.expandLyrics}
                    </Text>
                  </View>
                </View>

                {activeLine ? (
                  <View style={styles.previewLyricBody}>
                    <VaporLyricText
                      text={activeLine.text}
                      textKey={`${activeTrack?.id}-${activeLine.id}`}
                      color="#FFFFFF"
                      fontSize={21}
                      staggerMs={34}
                    />
                    {nextLine && (
                      <Text numberOfLines={2} style={styles.nextLinePreview}>
                        {nextLine.text}
                      </Text>
                    )}
                  </View>
                ) : (
                  <Text style={styles.noLyricsLight}>
                    {t.player.lyricsUnavailable}
                  </Text>
                )}
              </Pressable>
            </GestureDetector>
          </ScrollView>
        )}

        {/* Compact Bottom Transport when Lyrics are Expanded */}
        {lyricsExpanded && (
          <View style={styles.compactControls}>
            <Pressable
              onPress={() => void playPrevious()}
              hitSlop={10}
            >
              <SkipBack size={24} color={palette.fg} fill={palette.fg} />
            </Pressable>
            <Pressable
              onPress={() => void togglePlayPause()}
              style={[styles.compactPlayBtn, { backgroundColor: palette.fg }]}
            >
              {isPlaying ? (
                <Pause size={22} color={palette.bg} fill={palette.bg} />
              ) : (
                <Play
                  size={22}
                  color={palette.bg}
                  fill={palette.bg}
                  style={{ marginLeft: 2 }}
                />
              )}
            </Pressable>
            <Pressable
              onPress={() => void playNext()}
              hitSlop={10}
            >
              <SkipForward size={24} color={palette.fg} fill={palette.fg} />
            </Pressable>
          </View>
        )}
      </View>

      {sheetOpen && (
        <Pressable
          onPress={closeSheet}
          style={[StyleSheet.absoluteFill, { backgroundColor: palette.scrim }]}
        />
      )}

      <QueuePlaylistSheet
        palette={palette}
        t={t}
        translateY={sheetTranslateY}
        initialTab={sheetTab}
        onClose={closeSheet}
      />
    </View>
  );
}

const ART_SIZE = Math.min(SCREEN_WIDTH - 48, 336);

const styles = StyleSheet.create({
  container: { flex: 1 },
  inner: {
    flex: 1,
    paddingHorizontal: 22,
    gap: 12,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  topIconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  playingFromLabel: {
    fontFamily: FONTS.sansMedium,
    fontSize: 10.5,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  playingFromSource: {
    fontFamily: FONTS.sansBold,
    fontSize: 12.5,
    marginTop: 1,
  },
  stageScroll: {
    paddingTop: 8,
    paddingBottom: 24,
    gap: 20,
  },
  artworkContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  artworkFrame: {
    width: ART_SIZE,
    height: ART_SIZE,
    borderRadius: RADII.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
  },
  artwork: { width: '100%', height: '100%' },
  trackMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  trackMetaText: {
    flex: 1,
    gap: 2,
  },
  trackTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 22,
    letterSpacing: -0.5,
  },
  trackArtist: {
    fontFamily: FONTS.sans,
    fontSize: 15,
  },
  saveBtn: {
    padding: 4,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  errorText: {
    fontFamily: FONTS.sans,
    fontSize: 12.5,
    flex: 1,
  },
  scrubberWrap: { gap: 4 },
  scrubberTouch: {
    paddingVertical: 10,
    justifyContent: 'center',
  },
  rail: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  railFill: {
    height: '100%',
    borderRadius: 2,
  },
  thumb: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    fontFamily: FONTS.sans,
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  secCtrl: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 4,
  },
  navCtrl: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playMain: {
    width: 66,
    height: 66,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spotifyLyricsCard: {
    borderRadius: RADII.lg,
    padding: 18,
    gap: 14,
    minHeight: 156,
  },
  expandedLyricsCard: {
    flex: 1,
    borderRadius: RADII.lg,
    padding: 18,
    gap: 14,
  },
  lyricsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lyricsHeaderTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 16,
    color: '#FFFFFF',
  },
  expandChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  expandChipText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  previewLyricBody: {
    gap: 8,
  },
  nextLinePreview: {
    fontFamily: FONTS.sansBold,
    fontSize: 18,
    lineHeight: 24,
    color: 'rgba(0,0,0,0.44)',
  },
  noLyricsLight: {
    fontFamily: FONTS.sansMedium,
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(255,255,255,0.78)',
  },
  syncControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  syncChip: {
    width: 28,
    height: 28,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(0,0,0,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncVal: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  emptyLyrics: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lyricsList: {
    paddingVertical: 14,
    gap: 18,
  },
  lyricRow: { paddingVertical: 2 },
  lyricInactive: {
    fontFamily: FONTS.sansBold,
    fontSize: 21,
    lineHeight: 29,
    letterSpacing: -0.3,
  },
  closingQuote: {
    fontFamily: FONTS.script,
    fontSize: 30,
    color: '#FFFFFF',
    marginTop: 18,
    lineHeight: 36,
  },
  compactControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 32,
    paddingVertical: 6,
  },
  compactPlayBtn: {
    width: 52,
    height: 52,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
