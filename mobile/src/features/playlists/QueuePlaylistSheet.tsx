import React, { useState } from 'react';
import {
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
  ChevronDown,
  ChevronUp,
  Globe,
  ListMusic,
  Lock,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePlayerStore } from '@/features/audio/usePlayerStore';
import { FONTS, RADII, type ThemePalette } from '@/core/theme/tokens';
import type { TranslationDict } from '@/core/i18n/translations';
import { TrackRow } from '@/shared/components/TrackRow';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
export const SHEET_OPEN_HEIGHT = Math.round(SCREEN_HEIGHT * 0.78);

interface QueuePlaylistSheetProps {
  palette: ThemePalette;
  t: TranslationDict;
  translateY: SharedValue<number>;
  initialTab: 'queue' | 'playlists';
  onClose: () => void;
}

export function QueuePlaylistSheet({
  palette,
  t,
  translateY,
  initialTab,
  onClose,
}: QueuePlaylistSheetProps) {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<'queue' | 'playlists'>(initialTab);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  const activeTrack = usePlayerStore((s) => s.activeTrack);
  const loadingTrackId = usePlayerStore((s) => s.loadingTrackId);
  const queue = usePlayerStore((s) => s.queue);
  const playlists = usePlayerStore((s) => s.playlists);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const playTracksList = usePlayerStore((s) => s.playTracksList);
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue);
  const moveQueueItem = usePlayerStore((s) => s.moveQueueItem);
  const clearQueue = usePlayerStore((s) => s.clearQueue);
  const createPlaylist = usePlayerStore((s) => s.createPlaylist);
  const addTrackToPlaylist = usePlayerStore((s) => s.addTrackToPlaylist);

  React.useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const startY = useSharedValue(0);

  const dragGesture = Gesture.Pan()
    .onBegin(() => {
      startY.value = translateY.value;
    })
    .onUpdate((e) => {
      const next = Math.max(0, startY.value + e.translationY);
      translateY.value = next;
    })
    .onEnd((e) => {
      if (e.translationY > 110 || e.velocityY > 600) {
        translateY.value = withSpring(SHEET_OPEN_HEIGHT, {
          damping: 32,
          stiffness: 300,
        });
        runOnJS(onClose)();
      } else {
        translateY.value = withSpring(0, { damping: 32, stiffness: 300 });
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const handleCreate = () => {
    if (!newName.trim()) return;
    const created = createPlaylist(newName.trim());
    if (activeTrack) {
      addTrackToPlaylist(created.id, activeTrack);
    }
    setNewName('');
    setCreating(false);
  };

  return (
    <Animated.View
      style={[
        styles.sheet,
        sheetStyle,
        {
          height: SHEET_OPEN_HEIGHT,
          backgroundColor: palette.card,
          borderColor: palette.border,
          paddingBottom: Math.max(insets.bottom, 16),
        },
      ]}
    >
      {/* Drag Handle */}
      <GestureDetector gesture={dragGesture}>
        <View style={styles.handleArea}>
          <View style={[styles.handleBar, { backgroundColor: palette.muted }]} />
          <View style={styles.sheetHeader}>
            <View style={styles.tabGroup}>
              <Pressable
                onPress={() => setTab('queue')}
                style={[
                  styles.tabBtn,
                  {
                    backgroundColor: tab === 'queue' ? palette.fg : palette.cardDeep,
                    borderColor: palette.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.tabText,
                    { color: tab === 'queue' ? palette.bg : palette.muted },
                  ]}
                >
                  {t.player.nextToPlay} ({queue.length})
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setTab('playlists')}
                style={[
                  styles.tabBtn,
                  {
                    backgroundColor: tab === 'playlists' ? palette.fg : palette.cardDeep,
                    borderColor: palette.border,
                  },
                ]}
              >
                <ListMusic
                  size={12}
                  color={tab === 'playlists' ? palette.bg : palette.muted}
                />
                <Text
                  style={[
                    styles.tabText,
                    { color: tab === 'playlists' ? palette.bg : palette.muted },
                  ]}
                >
                  {t.player.playlists} ({playlists.length})
                </Text>
              </Pressable>
            </View>

            <Pressable
              onPress={onClose}
              style={[
                styles.closeBtn,
                { borderColor: palette.border, backgroundColor: palette.cardDeep },
              ]}
            >
              <X size={15} color={palette.fg} />
            </Pressable>
          </View>
        </View>
      </GestureDetector>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {tab === 'queue' ? (
          <View style={styles.section}>
            <View style={styles.rowBetween}>
              <Text style={[styles.eyebrow, { color: palette.brandText }]}>
                {t.player.nextToPlay}
              </Text>
              {queue.length > 0 && (
                <Pressable onPress={clearQueue}>
                  <Text style={[styles.clearText, { color: palette.muted }]}>
                    {t.player.clear}
                  </Text>
                </Pressable>
              )}
            </View>

            {queue.length === 0 ? (
              <View
                style={[
                  styles.emptyBox,
                  { backgroundColor: palette.cardDeep, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.emptyTitle, { color: palette.fg }]}>
                  {t.player.emptyQueue}
                </Text>
                <Text style={[styles.emptyHint, { color: palette.muted }]}>
                  {t.player.emptyQueueHint}
                </Text>
              </View>
            ) : (
              queue.map((track, idx) => (
                <View key={`${track.id}-${idx}`} style={styles.queueRowWrap}>
                  <View style={{ flex: 1 }}>
                    <TrackRow
                      track={track}
                      index={idx}
                      palette={palette}
                      isActive={activeTrack?.id === track.id}
                      isLoading={loadingTrackId === track.id}
                      onPress={() => {
                        removeFromQueue(idx);
                        void playTrack(track);
                      }}
                    />
                  </View>
                  <View style={styles.queueControls}>
                    <Pressable
                      onPress={() => moveQueueItem(idx, idx - 1)}
                      disabled={idx === 0}
                      style={[styles.miniCtrl, { opacity: idx === 0 ? 0.3 : 1 }]}
                    >
                      <ChevronUp size={14} color={palette.muted} />
                    </Pressable>
                    <Pressable
                      onPress={() => moveQueueItem(idx, idx + 1)}
                      disabled={idx === queue.length - 1}
                      style={[
                        styles.miniCtrl,
                        { opacity: idx === queue.length - 1 ? 0.3 : 1 },
                      ]}
                    >
                      <ChevronDown size={14} color={palette.muted} />
                    </Pressable>
                    <Pressable
                      onPress={() => removeFromQueue(idx)}
                      style={styles.miniCtrl}
                    >
                      <Trash2 size={13} color={palette.danger} />
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </View>
        ) : (
          <View style={styles.section}>
            <View style={styles.rowBetween}>
              <Text style={[styles.eyebrow, { color: palette.brandText }]}>
                {t.player.playlists}
              </Text>
              <Pressable
                onPress={() => setCreating((v) => !v)}
                style={[
                  styles.newPlBtn,
                  { borderColor: palette.border, backgroundColor: palette.cardDeep },
                ]}
              >
                <Plus size={12} color={palette.fg} />
                <Text style={[styles.tabText, { color: palette.fg }]}>
                  {t.player.newPlaylist}
                </Text>
              </Pressable>
            </View>

            {creating && (
              <View
                style={[
                  styles.createBox,
                  { backgroundColor: palette.cardDeep, borderColor: palette.border },
                ]}
              >
                <TextInput
                  value={newName}
                  onChangeText={setNewName}
                  placeholder={t.player.newPlaylistPlaceholder}
                  placeholderTextColor={palette.muted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.card,
                      borderColor: palette.border,
                      color: palette.fg,
                    },
                  ]}
                />
                <Pressable
                  onPress={handleCreate}
                  style={[styles.saveBtn, { backgroundColor: palette.fg }]}
                >
                  <Text style={[styles.tabText, { color: palette.bg }]}>
                    {t.player.create}
                  </Text>
                </Pressable>
              </View>
            )}

            {playlists.map((pl) => (
              <View
                key={pl.id}
                style={[
                  styles.plCard,
                  { backgroundColor: palette.cardDeep, borderColor: palette.border },
                ]}
              >
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.plTitle, { color: palette.fg }]}>
                      {pl.name}
                    </Text>
                    <View style={styles.plMetaRow}>
                      {pl.visibility === 'public' ? (
                        <Globe size={11} color={palette.brandText} />
                      ) : (
                        <Lock size={11} color={palette.muted} />
                      )}
                      <Text style={[styles.plMeta, { color: palette.muted }]}>
                        {pl.items.length} {t.discovery.tracksCount}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.plBtnGroup}>
                    {activeTrack && (
                      <Pressable
                        onPress={() => addTrackToPlaylist(pl.id, activeTrack)}
                        style={[
                          styles.newPlBtn,
                          { borderColor: palette.border, backgroundColor: palette.card },
                        ]}
                      >
                        <Plus size={12} color={palette.brandText} />
                      </Pressable>
                    )}
                    <Pressable
                      onPress={() => {
                        if (pl.items.length > 0) {
                          void playTracksList(pl.items, 0);
                          onClose();
                        }
                      }}
                      style={[
                        styles.newPlBtn,
                        { backgroundColor: palette.fg, borderColor: palette.fg },
                      ]}
                    >
                      <Play size={11} color={palette.bg} fill={palette.bg} />
                      <Text style={[styles.tabText, { color: palette.bg }]}>
                        {t.discovery.playAll}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    overflow: 'hidden',
  },
  handleArea: {
    paddingTop: 10,
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 12,
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 99,
    alignSelf: 'center',
    opacity: 0.45,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  tabGroup: { flexDirection: 'row', gap: 6, flex: 1 },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  tabText: {
    fontFamily: FONTS.monoMedium,
    fontSize: 10.5,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  section: { gap: 10 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  eyebrow: {
    fontFamily: FONTS.monoMedium,
    fontSize: 10.5,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  clearText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    textDecorationLine: 'underline',
  },
  emptyBox: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 20,
    gap: 6,
    alignItems: 'center',
  },
  emptyTitle: { fontFamily: FONTS.sansSemiBold, fontSize: 14 },
  emptyHint: {
    fontFamily: FONTS.sans,
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
  },
  queueRowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  queueControls: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 4,
  },
  miniCtrl: {
    padding: 4,
  },
  newPlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  createBox: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  input: {
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.sans,
    fontSize: 13.5,
  },
  saveBtn: {
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: RADII.pill,
  },
  plCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 14,
  },
  plTitle: { fontFamily: FONTS.sansSemiBold, fontSize: 14.5 },
  plMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  plMeta: { fontFamily: FONTS.mono, fontSize: 11 },
  plBtnGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
