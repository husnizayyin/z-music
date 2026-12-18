import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Disc3,
  Play,
  RefreshCw,
  Trash2,
  User,
} from 'lucide-react-native';
import { useSettingsStore } from '@/core/stores/useSettingsStore';
import { useAuthStore } from '@/features/auth/useAuthStore';
import { usePlayerStore } from '@/features/audio/usePlayerStore';
import { COUNTRIES, TRANSLATIONS } from '@/core/i18n/translations';
import {
  FONTS,
  getPalette,
  MIX_CARD_ACCENTS,
  RADII,
} from '@/core/theme/tokens';
import type { CuratedMix, Track } from '@/shared/types/domain';
import {
  fetchCountryCharts,
  fetchCuratedMixes,
  fetchDailyDiscover,
} from '@/features/discovery/ytmService';
import { LOCAL_FEATURED_TRACK, STARTER_TRACKS } from '@/features/lyrics/localLyrics';
import { TrackRow } from '@/shared/components/TrackRow';

type HomeFilter = 'all' | 'top' | 'recent' | 'daily' | 'mixes';

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const theme = useSettingsStore((s) => s.theme);
  const lang = useSettingsStore((s) => s.lang);
  const country = useSettingsStore((s) => s.country);
  const setCountry = useSettingsStore((s) => s.setCountry);

  const user = useAuthStore((s) => s.user);
  const activeTrack = usePlayerStore((s) => s.activeTrack);
  const loadingTrackId = usePlayerStore((s) => s.loadingTrackId);
  const history = usePlayerStore((s) => s.history);
  const playlists = usePlayerStore((s) => s.playlists);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const playTracksList = usePlayerStore((s) => s.playTracksList);
  const addToQueue = usePlayerStore((s) => s.addToQueue);
  const addTrackToPlaylist = usePlayerStore((s) => s.addTrackToPlaylist);
  const clearHistory = usePlayerStore((s) => s.clearHistory);
  const setFallbackPool = usePlayerStore((s) => s.setFallbackPool);

  const palette = getPalette(theme);
  const t = TRANSLATIONS[lang];

  const [activeFilter, setActiveFilter] = useState<HomeFilter>('all');
  const [charts, setCharts] = useState<Track[]>(STARTER_TRACKS);
  const [discover, setDiscover] = useState<Track[]>([]);
  const [mixes, setMixes] = useState<CuratedMix[]>([]);
  const [selectedMixId, setSelectedMixId] = useState('mix-chill');
  const [discoverSeed, setDiscoverSeed] = useState(0);
  const [loadingCharts, setLoadingCharts] = useState(false);
  const [loadingDiscover, setLoadingDiscover] = useState(false);
  const [loadingMixes, setLoadingMixes] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1800);
  }, []);

  const loadCharts = useCallback(async () => {
    setLoadingCharts(true);
    const list = await fetchCountryCharts(country, lang);
    setCharts(list);
    setFallbackPool(list);
    setLoadingCharts(false);
  }, [country, lang, setFallbackPool]);

  const loadDiscover = useCallback(async () => {
    setLoadingDiscover(true);
    const list = await fetchDailyDiscover(country, lang, discoverSeed);
    setDiscover(list);
    setLoadingDiscover(false);
  }, [country, lang, discoverSeed]);

  const loadMixes = useCallback(async () => {
    setLoadingMixes(true);
    const list = await fetchCuratedMixes(lang);
    setMixes(list);
    setLoadingMixes(false);
  }, [lang]);

  useEffect(() => {
    void loadCharts();
  }, [loadCharts]);

  useEffect(() => {
    if (mixes.length === 0) {
      void loadMixes();
    }
  }, [mixes.length, loadMixes]);

  useEffect(() => {
    if ((activeFilter === 'daily' || activeFilter === 'all') && discover.length === 0) {
      void loadDiscover();
    }
  }, [activeFilter, discover.length, loadDiscover]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadCharts(), loadDiscover(), loadMixes()]);
    setRefreshing(false);
  };

  const handlePlay = (track: Track) => {
    void playTrack(track);
    router.push('/player');
  };

  const handleQueue = (track: Track) => {
    addToQueue(track);
    showToast(`${t.search.queued}: ${track.title}`);
  };

  const handleSave = (track: Track) => {
    const firstPlaylist = playlists[0];
    if (firstPlaylist) {
      addTrackToPlaylist(firstPlaylist.id, track);
      showToast(`${t.search.saved}: ${firstPlaylist.name}`);
    }
  };

  // Spotify 2x3 quick-access shortcuts (Featured + top unique tracks)
  const quickShortcuts = useMemo(() => {
    const seen = new Set<string>();
    const list: Track[] = [];
    const pool = [LOCAL_FEATURED_TRACK, ...history, ...charts, ...STARTER_TRACKS];
    for (const item of pool) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        list.push(item);
      }
      if (list.length >= 6) break;
    }
    return list;
  }, [history, charts]);

  const jumpBackTracks = useMemo(() => {
    return history.length > 0 ? history.slice(0, 8) : STARTER_TRACKS.slice(0, 8);
  }, [history]);

  const userInitial = (user?.fullName || 'Z').trim().charAt(0).toUpperCase();
  const currentCountry = COUNTRIES.find((c) => c.code === country) ?? COUNTRIES[0];
  const selectedMix = mixes.find((m) => m.id === selectedMixId) ?? mixes[0];

  const filters: Array<{ id: HomeFilter; label: string }> = [
    { id: 'all', label: t.discovery.allTab },
    { id: 'top', label: t.discovery.topCountryTab },
    { id: 'recent', label: t.discovery.lastPlayedTab },
    { id: 'daily', label: t.discovery.dailyDiscoverTab },
    { id: 'mixes', label: t.discovery.mixedForYouTab },
  ];

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 158 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            tintColor={palette.brand}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Spotify Top Bar: Avatar + Filter Pills */}
        <View style={styles.topRow}>
          <Pressable
            onPress={() => router.push(user ? '/(tabs)/profile' : '/(auth)/auth')}
            style={[
              styles.avatarBtn,
              {
                backgroundColor: user ? palette.brand : palette.surfaceElevated,
              },
            ]}
          >
            {user ? (
              <Text style={[styles.avatarInitial, { color: palette.onBrand }]}>
                {userInitial}
              </Text>
            ) : (
              <User size={16} color={palette.fg} />
            )}
          </Pressable>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            {filters.map((f) => {
              const active = activeFilter === f.id;
              return (
                <Pressable
                  key={f.id}
                  onPress={() => setActiveFilter(f.id)}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: active
                        ? palette.brand
                        : palette.surfaceElevated,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      {
                        color: active ? palette.onBrand : palette.fg,
                        fontFamily: active ? FONTS.sansSemiBold : FONTS.sansMedium,
                      },
                    ]}
                  >
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* ALL VIEW: Full Spotify Home Feed */}
        {activeFilter === 'all' && (
          <>
            {/* 2x3 Quick-Access Shortcut Grid */}
            <View style={styles.shortcutGrid}>
              {quickShortcuts.map((track) => {
                const isCurrent = activeTrack?.id === track.id;
                return (
                  <Pressable
                    key={track.id}
                    onPress={() => handlePlay(track)}
                    style={({ pressed }) => [
                      styles.shortcutTile,
                      {
                        backgroundColor: palette.surfaceElevated,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.shortcutArtWrap,
                        { backgroundColor: palette.cardDeep },
                      ]}
                    >
                      {track.thumbnail ? (
                        <Image
                          source={{ uri: track.thumbnail }}
                          style={styles.shortcutArt}
                        />
                      ) : (
                        <Disc3 size={20} color={palette.muted} />
                      )}
                    </View>
                    <Text
                      numberOfLines={2}
                      style={[
                        styles.shortcutTitle,
                        { color: isCurrent ? palette.brand : palette.fg },
                      ]}
                    >
                      {track.title}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Made For You (Mixes Carousel) */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionTitle, { color: palette.fg }]}>
                  {t.discovery.madeForYou}
                </Text>
              </View>

              {loadingMixes && mixes.length === 0 ? (
                <LoadingState label={t.discovery.loadingFeed} palette={palette} />
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.carouselRow}
                >
                  {mixes.map((mix) => {
                    const copy = t.discovery.mixes[mix.key];
                    const accent = MIX_CARD_ACCENTS[mix.key] ?? {
                      bg: '#1E3A5F',
                      stripe: palette.brand,
                    };
                    const coverThumb = mix.tracks[0]?.thumbnail;
                    return (
                      <Pressable
                        key={mix.id}
                        onPress={() => {
                          if (mix.tracks.length > 0) {
                            void playTracksList(mix.tracks, 0);
                            router.push('/player');
                          }
                        }}
                        style={({ pressed }) => [
                          styles.mixCarouselCard,
                          pressed && { opacity: 0.82 },
                        ]}
                      >
                        <View
                          style={[
                            styles.mixCover,
                            { backgroundColor: accent.bg },
                          ]}
                        >
                          {coverThumb ? (
                            <Image
                              source={{ uri: coverThumb }}
                              style={[StyleSheet.absoluteFill, { opacity: 0.42 }]}
                            />
                          ) : null}
                          <View
                            style={[
                              styles.mixStripe,
                              { backgroundColor: accent.stripe },
                            ]}
                          />
                          <View style={styles.mixCoverContent}>
                            <Text style={styles.mixBadgeText}>Z MIX</Text>
                            <Text numberOfLines={2} style={styles.mixCoverTitle}>
                              {copy.title}
                            </Text>
                          </View>
                        </View>
                        <Text
                          numberOfLines={2}
                          style={[styles.cardCaption, { color: palette.muted }]}
                        >
                          {copy.desc}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
            </View>

            {/* Jump Back In Carousel */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionTitle, { color: palette.fg }]}>
                  {t.discovery.jumpBackIn}
                </Text>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.carouselRow}
              >
                {jumpBackTracks.map((track, idx) => (
                  <Pressable
                    key={`${track.id}-${idx}`}
                    onPress={() => handlePlay(track)}
                    style={({ pressed }) => [
                      styles.albumCard,
                      pressed && { opacity: 0.82 },
                    ]}
                  >
                    <View
                      style={[
                        styles.albumArtWrap,
                        { backgroundColor: palette.surface },
                      ]}
                    >
                      {track.thumbnail ? (
                        <Image
                          source={{ uri: track.thumbnail }}
                          style={styles.albumArt}
                        />
                      ) : (
                        <Disc3 size={34} color={palette.muted} />
                      )}
                    </View>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.albumTitle,
                        {
                          color:
                            activeTrack?.id === track.id
                              ? palette.brand
                              : palette.fg,
                        },
                      ]}
                    >
                      {track.title}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.albumArtist, { color: palette.muted }]}
                    >
                      {track.artist}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            {/* Top Charts Preview */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sectionTitle, { color: palette.fg }]}>
                    {t.discovery.topCountryTitle}
                  </Text>
                  <Text style={[styles.sectionSub, { color: palette.muted }]}>
                    {lang === 'id' ? currentCountry.labelId : currentCountry.labelEn}
                  </Text>
                </View>
                {charts.length > 0 && (
                  <Pressable
                    onPress={() => {
                      void playTracksList(charts, 0);
                      router.push('/player');
                    }}
                    style={[
                      styles.greenPlayFab,
                      { backgroundColor: palette.brand },
                    ]}
                  >
                    <Play
                      size={18}
                      color={palette.onBrand}
                      fill={palette.onBrand}
                    />
                  </Pressable>
                )}
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.countryRow}
              >
                {COUNTRIES.map((c) => {
                  const active = c.code === country;
                  return (
                    <Pressable
                      key={c.code}
                      onPress={() => setCountry(c.code)}
                      style={[
                        styles.countryChip,
                        {
                          backgroundColor: active
                            ? palette.fg
                            : palette.surfaceElevated,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.countryText,
                          {
                            color: active ? palette.bg : palette.fg,
                          },
                        ]}
                      >
                        {c.short}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {loadingCharts ? (
                <LoadingState label={t.discovery.loadingFeed} palette={palette} />
              ) : (
                <View style={styles.trackList}>
                  {charts.slice(0, 8).map((track, idx) => (
                    <TrackRow
                      key={track.id}
                      track={track}
                      index={idx}
                      palette={palette}
                      isActive={activeTrack?.id === track.id}
                      isLoading={loadingTrackId === track.id}
                      onPress={() => handlePlay(track)}
                      onQueue={() => handleQueue(track)}
                      onSavePlaylist={() => handleSave(track)}
                    />
                  ))}
                </View>
              )}
            </View>
          </>
        )}

        {/* FILTER: TOP BY COUNTRY */}
        {activeFilter === 'top' && (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sectionTitle, { color: palette.fg }]}>
                  {t.discovery.topCountryTitle}
                </Text>
                <Text style={[styles.sectionSub, { color: palette.muted }]}>
                  {t.discovery.topCountrySubtitle}{' '}
                  {lang === 'id' ? currentCountry.labelId : currentCountry.labelEn}
                </Text>
              </View>
              {charts.length > 0 && (
                <Pressable
                  onPress={() => {
                    void playTracksList(charts, 0);
                    router.push('/player');
                  }}
                  style={[styles.greenPlayFab, { backgroundColor: palette.brand }]}
                >
                  <Play size={18} color={palette.onBrand} fill={palette.onBrand} />
                </Pressable>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.countryRow}
            >
              {COUNTRIES.map((c) => {
                const active = c.code === country;
                return (
                  <Pressable
                    key={c.code}
                    onPress={() => setCountry(c.code)}
                    style={[
                      styles.countryChip,
                      {
                        backgroundColor: active
                          ? palette.fg
                          : palette.surfaceElevated,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.countryText,
                        { color: active ? palette.bg : palette.fg },
                      ]}
                    >
                      {c.short}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {loadingCharts ? (
              <LoadingState label={t.discovery.loadingFeed} palette={palette} />
            ) : (
              <View style={styles.trackList}>
                {charts.map((track, idx) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={idx}
                    palette={palette}
                    isActive={activeTrack?.id === track.id}
                    isLoading={loadingTrackId === track.id}
                    onPress={() => handlePlay(track)}
                    onQueue={() => handleQueue(track)}
                    onSavePlaylist={() => handleSave(track)}
                  />
                ))}
              </View>
            )}
          </View>
        )}

        {/* FILTER: RECENTLY PLAYED */}
        {activeFilter === 'recent' && (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sectionTitle, { color: palette.fg }]}>
                  {t.discovery.lastPlayedTitle}
                </Text>
                <Text style={[styles.sectionSub, { color: palette.muted }]}>
                  {t.discovery.lastPlayedSubtitle}
                </Text>
              </View>
              {history.length > 0 && (
                <Pressable
                  onPress={clearHistory}
                  style={[
                    styles.actionChip,
                    { backgroundColor: palette.surfaceElevated },
                  ]}
                >
                  <Trash2 size={14} color={palette.muted} />
                  <Text style={[styles.actionChipText, { color: palette.fg }]}>
                    {t.discovery.clearHistory}
                  </Text>
                </Pressable>
              )}
            </View>

            {history.length === 0 ? (
              <View
                style={[styles.emptyBox, { backgroundColor: palette.card }]}
              >
                <Text style={[styles.emptyText, { color: palette.muted }]}>
                  {t.discovery.lastPlayedEmpty}
                </Text>
              </View>
            ) : (
              <View style={styles.trackList}>
                {history.map((track, idx) => (
                  <TrackRow
                    key={`${track.id}-${idx}`}
                    track={track}
                    palette={palette}
                    isActive={activeTrack?.id === track.id}
                    isLoading={loadingTrackId === track.id}
                    onPress={() => handlePlay(track)}
                    onQueue={() => handleQueue(track)}
                    onSavePlaylist={() => handleSave(track)}
                  />
                ))}
              </View>
            )}
          </View>
        )}

        {/* FILTER: DAILY DISCOVER */}
        {activeFilter === 'daily' && (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sectionTitle, { color: palette.fg }]}>
                  {t.discovery.dailyDiscoverTitle}
                </Text>
                <Text style={[styles.sectionSub, { color: palette.muted }]}>
                  {t.discovery.dailyDiscoverSubtitle}
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  setDiscoverSeed((s) => s + 1);
                  setDiscover([]);
                }}
                style={[
                  styles.actionChip,
                  { backgroundColor: palette.surfaceElevated },
                ]}
              >
                <RefreshCw size={14} color={palette.fg} />
                <Text style={[styles.actionChipText, { color: palette.fg }]}>
                  {t.discovery.refreshDiscover}
                </Text>
              </Pressable>
            </View>

            {loadingDiscover ? (
              <LoadingState label={t.discovery.loadingFeed} palette={palette} />
            ) : (
              <View style={styles.trackList}>
                {discover.map((track, idx) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={idx}
                    palette={palette}
                    isActive={activeTrack?.id === track.id}
                    isLoading={loadingTrackId === track.id}
                    onPress={() => handlePlay(track)}
                    onQueue={() => handleQueue(track)}
                    onSavePlaylist={() => handleSave(track)}
                  />
                ))}
              </View>
            )}
          </View>
        )}

        {/* FILTER: MIXED FOR YOU */}
        {activeFilter === 'mixes' && (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sectionTitle, { color: palette.fg }]}>
                  {t.discovery.mixedForYouTitle}
                </Text>
                <Text style={[styles.sectionSub, { color: palette.muted }]}>
                  {t.discovery.mixedForYouSubtitle}
                </Text>
              </View>
              {selectedMix && selectedMix.tracks.length > 0 && (
                <Pressable
                  onPress={() => {
                    void playTracksList(selectedMix.tracks, 0);
                    router.push('/player');
                  }}
                  style={[styles.greenPlayFab, { backgroundColor: palette.brand }]}
                >
                  <Play size={18} color={palette.onBrand} fill={palette.onBrand} />
                </Pressable>
              )}
            </View>

            {loadingMixes ? (
              <LoadingState label={t.discovery.loadingFeed} palette={palette} />
            ) : (
              <>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.carouselRow}
                >
                  {mixes.map((mix) => {
                    const copy = t.discovery.mixes[mix.key];
                    const active = mix.id === selectedMix?.id;
                    const accent = MIX_CARD_ACCENTS[mix.key] ?? {
                      bg: '#1E3A5F',
                      stripe: palette.brand,
                    };
                    const coverThumb = mix.tracks[0]?.thumbnail;
                    return (
                      <Pressable
                        key={mix.id}
                        onPress={() => setSelectedMixId(mix.id)}
                        style={styles.mixCarouselCard}
                      >
                        <View
                          style={[
                            styles.mixCover,
                            {
                              backgroundColor: accent.bg,
                              borderWidth: active ? 2 : 0,
                              borderColor: palette.brand,
                            },
                          ]}
                        >
                          {coverThumb ? (
                            <Image
                              source={{ uri: coverThumb }}
                              style={[StyleSheet.absoluteFill, { opacity: 0.42 }]}
                            />
                          ) : null}
                          <View
                            style={[
                              styles.mixStripe,
                              { backgroundColor: accent.stripe },
                            ]}
                          />
                          <View style={styles.mixCoverContent}>
                            <Text style={styles.mixBadgeText}>
                              {mix.tracks.length} {t.discovery.tracksCount.toUpperCase()}
                            </Text>
                            <Text numberOfLines={2} style={styles.mixCoverTitle}>
                              {copy.title}
                            </Text>
                          </View>
                        </View>
                        <Text
                          numberOfLines={2}
                          style={[
                            styles.cardCaption,
                            { color: active ? palette.fg : palette.muted },
                          ]}
                        >
                          {copy.desc}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {selectedMix && (
                  <View style={styles.trackList}>
                    {selectedMix.tracks.map((track, idx) => (
                      <TrackRow
                        key={track.id}
                        track={track}
                        index={idx}
                        palette={palette}
                        isActive={activeTrack?.id === track.id}
                        isLoading={loadingTrackId === track.id}
                        onPress={() => handlePlay(track)}
                        onQueue={() => handleQueue(track)}
                        onSavePlaylist={() => handleSave(track)}
                      />
                    ))}
                  </View>
                )}
              </>
            )}
          </View>
        )}
      </ScrollView>

      {toast && (
        <View
          style={[
            styles.toast,
            { backgroundColor: palette.fg, bottom: insets.bottom + 148 },
          ]}
        >
          <Text numberOfLines={1} style={[styles.toastText, { color: palette.bg }]}>
            {toast}
          </Text>
        </View>
      )}
    </View>
  );
}

function LoadingState({
  label,
  palette,
}: {
  label: string;
  palette: ReturnType<typeof getPalette>;
}) {
  return (
    <View style={styles.loadingBox}>
      <ActivityIndicator size="small" color={palette.brand} />
      <Text style={[styles.loadingText, { color: palette.muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 16, gap: 24 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontFamily: FONTS.sansBold,
    fontSize: 15,
  },
  filterRow: {
    gap: 8,
    paddingRight: 8,
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: RADII.pill,
  },
  filterPillText: {
    fontSize: 13,
  },
  shortcutGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  shortcutTile: {
    width: '48.7%',
    height: 56,
    borderRadius: RADII.xs,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    gap: 8,
    paddingRight: 8,
  },
  shortcutArtWrap: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutArt: {
    width: '100%',
    height: '100%',
  },
  shortcutTitle: {
    flex: 1,
    fontFamily: FONTS.sansBold,
    fontSize: 12.5,
    lineHeight: 16,
    letterSpacing: -0.1,
  },
  sectionBlock: {
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sectionTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 22,
    letterSpacing: -0.6,
  },
  sectionSub: {
    fontFamily: FONTS.sans,
    fontSize: 13,
    marginTop: 2,
  },
  greenPlayFab: {
    width: 42,
    height: 42,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
  },
  carouselRow: {
    gap: 14,
    paddingRight: 8,
  },
  mixCarouselCard: {
    width: 152,
    gap: 8,
  },
  mixCover: {
    width: 152,
    height: 152,
    borderRadius: RADII.sm,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  mixStripe: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 6,
  },
  mixCoverContent: {
    padding: 12,
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.34)',
  },
  mixBadgeText: {
    fontFamily: FONTS.sansBold,
    fontSize: 10,
    letterSpacing: 1,
    color: '#FFFFFF',
    opacity: 0.9,
  },
  mixCoverTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 16,
    lineHeight: 20,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  cardCaption: {
    fontFamily: FONTS.sans,
    fontSize: 12.5,
    lineHeight: 17,
  },
  albumCard: {
    width: 136,
    gap: 6,
  },
  albumArtWrap: {
    width: 136,
    height: 136,
    borderRadius: RADII.sm,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  albumArt: {
    width: '100%',
    height: '100%',
  },
  albumTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13.5,
    letterSpacing: -0.1,
  },
  albumArtist: {
    fontFamily: FONTS.sans,
    fontSize: 12,
  },
  countryRow: {
    gap: 8,
  },
  countryChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  countryText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  trackList: {
    gap: 2,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
  },
  actionChipText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12.5,
  },
  emptyBox: {
    borderRadius: RADII.md,
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: FONTS.sans,
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 20,
  },
  loadingBox: {
    paddingVertical: 28,
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontFamily: FONTS.sans,
    fontSize: 13,
  },
  toast: {
    position: 'absolute',
    left: 20,
    right: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: RADII.sm,
    alignItems: 'center',
  },
  toastText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
});
