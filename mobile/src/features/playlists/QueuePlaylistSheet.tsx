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
          paddingBottom: Math.max(insets.bottom, 16),
        },
      ]}
    >
      <GestureDetector gesture={dragGesture}>
        <View style={styles.handleArea}>
          <View style={[styles.handleBar, { backgroundColor: palette.subtle }]} />
          <View style={styles.sheetHeader}>
            <View style={styles.tabGroup}>
              <Pressable
                onPress={() => setTab('queue')}
                style={[
                  styles.tabBtn,
                  {
                    backgroundColor:
                      tab === 'queue' ? palette.brand : palette.surfaceElevated,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.tabText,
                    { color: tab === 'queue' ? palette.onBrand : palette.fg },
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
                    backgroundColor:
                      tab === 'playlists' ? palette.brand : palette.surfaceElevated,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.tabText,
                    { color: tab === 'playlists' ? palette.onBrand : palette.fg },
                  ]}
                >
                  {t.player.playlists} ({playlists.length})
                </Text>
              </Pressable>
            </View>

            <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn}>
              <X size={20} color={palette.muted} />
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
              <Text style={[styles.sectionHeading, { color: palette.fg }]}>
                {t.player.nextToPlay}
              </Text>
              {queue.length > 0 && (
                <Pressable onPress={clearQueue} hitSlop={8}>
                  <Text style={[styles.clearText, { color: palette.muted }]}>
                    {t.player.clear}
                  </Text>
                </Pressable>
              )}
            </View>

            {queue.length === 0 ? (
              <View style={[styles.emptyBox, { backgroundColor: palette.cardDeep }]}>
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
                      style={[styles.miniCtrl, { opacity: idx === 0 ? 0.28 : 1 }]}
                    >
                      <ChevronUp size={15} color={palette.muted} />
                    </Pressable>
                    <Pressable
                      onPress={() => moveQueueItem(idx, idx + 1)}
                      disabled={idx === queue.length - 1}
                      style={[
                        styles.miniCtrl,
                        { opacity: idx === queue.length - 1 ? 0.28 : 1 },
                      ]}
                    >
                      <ChevronDown size={15} color={palette.muted} />
                    </Pressable>
                    <Pressable
                      onPress={() => removeFromQueue(idx)}
                      style={styles.miniCtrl}
                    >
                      <Trash2 size={14} color={palette.danger} />
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </View>
        ) : (
          <View style={styles.section}>
            <View style={styles.rowBetween}>
              <Text style={[styles.sectionHeading, { color: palette.fg }]}>
                {t.player.playlists}
              </Text>
              <Pressable
                onPress={() => setCreating((v) => !v)}
                style={[
                  styles.newPlBtn,
                  { backgroundColor: palette.surfaceElevated },
                ]}
              >
                <Plus size={14} color={palette.fg} />
                <Text style={[styles.tabText, { color: palette.fg }]}>
                  {t.player.newPlaylist}
                </Text>
              </Pressable>
            </View>

            {creating && (
              <View style={[styles.createBox, { backgroundColor: palette.cardDeep }]}>
                <TextInput
                  value={newName}
                  onChangeText={setNewName}
                  placeholder={t.player.newPlaylistPlaceholder}
                  placeholderTextColor={palette.muted}
                  style={[
                    styles.input,
                    { backgroundColor: palette.surface, color: palette.fg },
                  ]}
                />
                <Pressable
                  onPress={handleCreate}
                  style={[styles.saveBtn, { backgroundColor: palette.brand }]}
                >
                  <Text style={[styles.tabText, { color: palette.onBrand }]}>
                    {t.player.create}
                  </Text>
                </Pressable>
              </View>
            )}

            {playlists.map((pl) => (
              <View
                key={pl.id}
                style={[styles.plRow, { borderBottomColor: palette.border }]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.plTitle, { color: palette.fg }]}>
                    {pl.name}
                  </Text>
                  <View style={styles.plMetaRow}>
                    {pl.visibility === 'public' ? (
                      <Globe size={11} color={palette.muted} />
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
                      hitSlop={8}
                      style={[
                        styles.iconCircle,
                        { backgroundColor: palette.surfaceElevated },
                      ]}
                    >
                      <Plus size={15} color={palette.brand} />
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
                      styles.iconCircle,
                      { backgroundColor: palette.brand },
                    ]}
                  >
                    <Play
                      size={13}
                      color={palette.onBrand}
                      fill={palette.onBrand}
                    />
                  </Pressable>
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
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    overflow: 'hidden',
  },
  handleArea: {
    paddingTop: 10,
    paddingHorizontal: 16,
    paddingBottom: 14,
    gap: 14,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  tabGroup: { flexDirection: 'row', gap: 8, flex: 1 },
  tabBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
  },
  tabText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12.5,
  },
  closeBtn: {
    padding: 4,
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
  sectionHeading: {
    fontFamily: FONTS.sansBold,
    fontSize: 17,
    letterSpacing: -0.3,
  },
  clearText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
  emptyBox: {
    borderRadius: RADII.md,
    padding: 22,
    gap: 6,
    alignItems: 'center',
  },
  emptyTitle: { fontFamily: FONTS.sansSemiBold, fontSize: 14.5 },
  emptyHint: {
    fontFamily: FONTS.sans,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  queueRowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  queueControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  miniCtrl: {
    padding: 5,
  },
  newPlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
  },
  createBox: {
    borderRadius: RADII.md,
    padding: 12,
    gap: 10,
  },
  input: {
    borderRadius: RADII.xs,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.sans,
    fontSize: 14,
  },
  saveBtn: {
    alignItems: 'center',
    paddingVertical: 11,
    borderRadius: RADII.pill,
  },
  plRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  plTitle: { fontFamily: FONTS.sansSemiBold, fontSize: 15 },
  plMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  plMeta: { fontFamily: FONTS.sans, fontSize: 12.5 },
  plBtnGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
