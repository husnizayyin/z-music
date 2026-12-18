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
  ChevronDown,
  ChevronUp,
  Disc3,
  ListMusic,
  Minus,
  Pause,
  Play,
  Plus,
  Repeat,
  SkipBack,
  SkipForward,
} from 'lucide-react-native';
import { useSettingsStore } from '@/core/stores/useSettingsStore';
import { usePlayerStore } from '@/features/audio/usePlayerStore';
import { TRANSLATIONS } from '@/core/i18n/translations';
import { FONTS, getPalette, RADII } from '@/core/theme/tokens';
import { formatTime } from '@/features/lyrics/localLyrics';
import { AtmosphereBackdrop } from '@/shared/components/AtmosphereBackdrop';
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

  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const seekTo = usePlayerStore((s) => s.seekTo);
  const toggleRepeatOne = usePlayerStore((s) => s.toggleRepeatOne);
  const adjustLyricsOffset = usePlayerStore((s) => s.adjustLyricsOffset);
  const resetLyricsOffset = usePlayerStore((s) => s.resetLyricsOffset);
  const playNext = usePlayerStore((s) => s.playNext);
  const playPrevious = usePlayerStore((s) => s.playPrevious);

  const [viewMode, setViewMode] = useState<'stage' | 'lyrics'>('stage');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetTab, setSheetTab] = useState<'queue' | 'playlists'>('queue');
  const [railWidth, setRailWidth] = useState(SCREEN_WIDTH - 48);

  const lyricsScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const sheetTranslateY = useSharedValue(SHEET_OPEN_HEIGHT);
  const artworkScale = useSharedValue(isPlaying ? 1 : 0.94);

  useEffect(() => {
    artworkScale.value = withTiming(isPlaying ? 1 : 0.94, {
      duration: 340,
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

  // Auto-scroll full lyrics view smoothly
  useEffect(() => {
    if (viewMode === 'lyrics' && activeLineIndex >= 0 && lyricsScrollRef.current) {
      lyricsScrollRef.current.scrollTo({
        y: Math.max(0, activeLineIndex * 54 - 110),
        animated: true,
      });
    }
  }, [activeLineIndex, viewMode]);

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

  // Swipe up from bottom area to open Next to Play & Playlists
  const swipeUpGesture = Gesture.Pan().onEnd((e) => {
    if (e.translationY < -42 || e.velocityY < -400) {
      runOnJS(openSheet)('queue');
    }
  });

  const progress = durationSec > 0 ? Math.min(1, positionSec / durationSec) : 0;

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <AtmosphereBackdrop mood={mood} mode={theme} />

      <View
        style={[
          styles.inner,
          { paddingTop: insets.top + 10, paddingBottom: Math.max(insets.bottom, 12) },
        ]}
      >
        {/* Top Header */}
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            style={[
              styles.iconBtn,
              { borderColor: palette.border, backgroundColor: palette.card },
            ]}
          >
            <ChevronDown size={18} color={palette.fg} />
          </Pressable>

          <View style={styles.topCenter}>
            <View style={styles.liveRow}>
              <View
                style={[
                  styles.liveDot,
                  { backgroundColor: isPlaying ? palette.brand : palette.muted },
                ]}
              />
              <Text style={[styles.eyebrow, { color: palette.muted }]}>
                {t.player.nowPlaying}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={() => openSheet('playlists')}
            style={[
              styles.iconBtn,
              { borderColor: palette.border, backgroundColor: palette.card },
            ]}
          >
            <ListMusic size={16} color={palette.fg} />
          </Pressable>
        </View>

        {/* Mode Switcher: Stage (Album + Live Vapor Lyric) | Full Lyrics */}
        <View style={styles.modeRow}>
          <View
            style={[
              styles.modePill,
              { backgroundColor: palette.cardDeep, borderColor: palette.border },
            ]}
          >
            <Pressable
              onPress={() => setViewMode('stage')}
              style={[
                styles.modeBtn,
                viewMode === 'stage' && { backgroundColor: palette.fg },
              ]}
            >
              <Text
                style={[
                  styles.modeText,
                  { color: viewMode === 'stage' ? palette.bg : palette.muted },
                ]}
              >
                {t.player.album}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setViewMode('lyrics')}
              style={[
                styles.modeBtn,
                viewMode === 'lyrics' && { backgroundColor: palette.fg },
              ]}
            >
              <Text
                style={[
                  styles.modeText,
                  { color: viewMode === 'lyrics' ? palette.bg : palette.muted },
                ]}
              >
                {t.player.lyrics}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Center Stage */}
        {viewMode === 'stage' ? (
          <View style={styles.stageCenter}>
            {/* Album Artwork */}
            <Animated.View
              style={[
                styles.artworkFrame,
                artworkAnimStyle,
                { backgroundColor: palette.card, borderColor: palette.border },
              ]}
            >
              {activeTrack?.thumbnail ? (
                <Image
                  source={{ uri: activeTrack.thumbnail }}
                  style={styles.artwork}
                />
              ) : (
                <Disc3 size={56} color={palette.muted} />
              )}
            </Animated.View>

            {/* Live Vapor-In Synced Lyric Box */}
            <Pressable
              onPress={() => setViewMode('lyrics')}
              style={[
                styles.liveLyricCard,
                { backgroundColor: palette.card, borderColor: palette.border },
              ]}
            >
              {activeLine ? (
                <>
                  <VaporLyricText
                    text={activeLine.text}
                    textKey={`${activeTrack?.id}-${activeLine.id}`}
                    color={palette.fg}
                    fontSize={20}
                    staggerMs={36}
                  />
                  {nextLine && (
                    <Text
                      numberOfLines={1}
                      style={[styles.nextLinePreview, { color: palette.muted }]}
                    >
                      {nextLine.text}
                    </Text>
                  )}
                </>
              ) : (
                <Text style={[styles.noLyricsText, { color: palette.muted }]}>
                  {t.player.lyricsUnavailable}
                </Text>
              )}
            </Pressable>
          </View>
        ) : (
          <View style={styles.fullLyricsWrap}>
            {/* Sync Offset Bar */}
            <View style={styles.syncRow}>
              <Text style={[styles.eyebrow, { color: palette.brandText }]}>
                {t.player.syncLabel}
              </Text>
              <View style={styles.syncControls}>
                <Pressable
                  onPress={() => adjustLyricsOffset(-0.5)}
                  style={[
                    styles.syncBtn,
                    { borderColor: palette.border, backgroundColor: palette.card },
                  ]}
                >
                  <Minus size={12} color={palette.fg} />
                </Pressable>
                <Pressable onPress={resetLyricsOffset}>
                  <Text style={[styles.syncVal, { color: palette.fg }]}>
                    {lyricsOffsetSec >= 0 ? `+${lyricsOffsetSec.toFixed(1)}s` : `${lyricsOffsetSec.toFixed(1)}s`}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => adjustLyricsOffset(0.5)}
                  style={[
                    styles.syncBtn,
                    { borderColor: palette.border, backgroundColor: palette.card },
                  ]}
                >
                  <Plus size={12} color={palette.fg} />
                </Pressable>
              </View>
            </View>

            {lyrics.length === 0 ? (
              <View style={styles.emptyLyrics}>
                <Text style={[styles.noLyricsText, { color: palette.muted }]}>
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
                          color={palette.fg}
                          fontSize={22}
                          staggerMs={28}
                        />
                      ) : (
                        <Text
                          style={[
                            styles.lyricInactive,
                            {
                              color: isPast ? palette.muted : palette.fg,
                              opacity: isPast ? 0.42 : 0.62,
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
                  <Text style={[styles.closingQuote, { color: palette.brandText }]}>
                    “{activeTrack.closingQuote}”
                  </Text>
                ) : null}
              </ScrollView>
            )}
          </View>
        )}

        {/* Track Title & Artist */}
        <View style={styles.trackMeta}>
          <Text numberOfLines={1} style={[styles.trackTitle, { color: palette.fg }]}>
            {activeTrack?.title ?? 'Z Music'}
          </Text>
          <Text numberOfLines={1} style={[styles.trackArtist, { color: palette.muted }]}>
            {activeTrack?.artist ?? 'Studio Listening Room'}
          </Text>
          {error && (
            <View style={styles.errorRow}>
              <AlertCircle size={13} color={palette.danger} />
              <Text numberOfLines={2} style={[styles.errorText, { color: palette.danger }]}>
                {error}
              </Text>
            </View>
          )}
        </View>

        {/* Scrubber */}
        <View style={styles.scrubberWrap}>
          <Pressable
            onLayout={(e) => setRailWidth(e.nativeEvent.layout.width)}
            onPress={(e) => {
              const ratio = Math.max(0, Math.min(1, e.nativeEvent.locationX / Math.max(1, railWidth)));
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
                    backgroundColor: palette.brand,
                  },
                ]}
              />
            </View>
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

        {/* Transport Controls */}
        <View style={styles.controlsRow}>
          <Pressable
            onPress={() => void toggleRepeatOne()}
            style={[
              styles.secCtrl,
              {
                borderColor: repeatOne ? palette.brandText : palette.border,
                backgroundColor: repeatOne ? palette.brandSoft : palette.card,
              },
            ]}
          >
            <Repeat size={16} color={repeatOne ? palette.brandText : palette.muted} />
          </Pressable>

          <Pressable
            onPress={() => void playPrevious()}
            style={[
              styles.navCtrl,
              { borderColor: palette.border, backgroundColor: palette.card },
            ]}
          >
            <SkipBack size={20} color={palette.fg} fill={palette.fg} />
          </Pressable>

          <Pressable
            onPress={() => void togglePlayPause()}
            style={[styles.playMain, { backgroundColor: palette.fg }]}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color={palette.bg} />
            ) : isPlaying ? (
              <Pause size={24} color={palette.bg} fill={palette.bg} />
            ) : (
              <Play size={24} color={palette.bg} fill={palette.bg} />
            )}
          </Pressable>

          <Pressable
            onPress={() => void playNext()}
            style={[
              styles.navCtrl,
              { borderColor: palette.border, backgroundColor: palette.card },
            ]}
          >
            <SkipForward size={20} color={palette.fg} fill={palette.fg} />
          </Pressable>

          <Pressable
            onPress={() => openSheet('queue')}
            style={[
              styles.secCtrl,
              { borderColor: palette.border, backgroundColor: palette.card },
            ]}
          >
            <Text style={[styles.queueCount, { color: palette.fg }]}>
              {queue.length}
            </Text>
          </Pressable>
        </View>

        {/* Swipe Up Handle for Next to Play & Playlists */}
        <GestureDetector gesture={swipeUpGesture}>
          <Pressable
            onPress={() => openSheet('queue')}
            style={[
              styles.swipeUpBar,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <ChevronUp size={15} color={palette.brandText} />
            <Text style={[styles.swipeText, { color: palette.fg }]}>
              {t.player.swipeHint}
            </Text>
          </Pressable>
        </GestureDetector>
      </View>

      {/* Dim Scrim when Sheet is Open */}
      {sheetOpen && (
        <Pressable
          onPress={closeSheet}
          style={[StyleSheet.absoluteFill, { backgroundColor: palette.scrim }]}
        />
      )}

      {/* Swipe-Up Queue & Playlists Sheet */}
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

const ART_SIZE = Math.min(SCREEN_WIDTH - 92, 256);

const styles = StyleSheet.create({
  container: { flex: 1 },
  inner: {
    flex: 1,
    paddingHorizontal: 22,
    justifyContent: 'space-between',
    gap: 10,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topCenter: { alignItems: 'center', gap: 2 },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDot: { width: 6, height: 6, borderRadius: 99 },
  eyebrow: {
    fontFamily: FONTS.monoMedium,
    fontSize: 10.5,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  modeRow: { alignItems: 'center' },
  modePill: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  modeBtn: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  modeText: {
    fontFamily: FONTS.monoMedium,
    fontSize: 10.5,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  stageCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  artworkFrame: {
    width: ART_SIZE,
    height: ART_SIZE,
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  artwork: { width: '100%', height: '100%' },
  liveLyricCard: {
    width: '100%',
    minHeight: 88,
    borderRadius: RADII.lg,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    justifyContent: 'center',
    gap: 6,
  },
  nextLinePreview: {
    fontFamily: FONTS.sans,
    fontSize: 13,
    opacity: 0.7,
  },
  noLyricsText: {
    fontFamily: FONTS.sans,
    fontSize: 13,
    lineHeight: 19,
  },
  fullLyricsWrap: {
    flex: 1,
    gap: 10,
  },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  syncControls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  syncBtn: {
    width: 28,
    height: 28,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncVal: { fontFamily: FONTS.mono, fontSize: 11.5 },
  emptyLyrics: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  lyricsList: {
    paddingVertical: 18,
    gap: 18,
  },
  lyricRow: { paddingVertical: 2 },
  lyricInactive: {
    fontFamily: FONTS.sansMedium,
    fontSize: 18,
    lineHeight: 26,
    letterSpacing: -0.3,
  },
  closingQuote: {
    fontFamily: FONTS.script,
    fontSize: 30,
    marginTop: 18,
    lineHeight: 36,
  },
  trackMeta: { gap: 3 },
  trackTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 21,
    letterSpacing: -0.6,
  },
  trackArtist: {
    fontFamily: FONTS.sans,
    fontSize: 14,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  errorText: {
    fontFamily: FONTS.sans,
    fontSize: 12,
    flex: 1,
  },
  scrubberWrap: { gap: 4 },
  scrubberTouch: { paddingVertical: 10 },
  rail: {
    height: 4,
    borderRadius: 99,
    overflow: 'hidden',
  },
  railFill: {
    height: '100%',
    borderRadius: 99,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  secCtrl: {
    width: 42,
    height: 42,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navCtrl: {
    width: 48,
    height: 48,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playMain: {
    width: 64,
    height: 64,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueCount: {
    fontFamily: FONTS.monoMedium,
    fontSize: 12,
  },
  swipeUpBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  swipeText: {
    fontFamily: FONTS.monoMedium,
    fontSize: 10.5,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
});
