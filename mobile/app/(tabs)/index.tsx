import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
  Clock,
  CloudRain,
  Compass,
  Globe,
  Layers,
  Moon,
  Play,
  RefreshCw,
  Search,
  Snowflake,
  Sun,
  Trash2,
  User,
  Wind,
} from 'lucide-react-native';
import { useSettingsStore } from '@/core/stores/useSettingsStore';
import { useAuthStore } from '@/features/auth/useAuthStore';
import { usePlayerStore } from '@/features/audio/usePlayerStore';
import { COUNTRIES, TRANSLATIONS } from '@/core/i18n/translations';
import { FONTS, getPalette, RADII } from '@/core/theme/tokens';
import type { CuratedMix, Track, WeatherScene } from '@/shared/types/domain';
import {
  fetchCountryCharts,
  fetchCuratedMixes,
  fetchDailyDiscover,
} from '@/features/discovery/ytmService';
import { LOCAL_FEATURED_TRACK, STARTER_TRACKS } from '@/features/lyrics/localLyrics';
import { AtmosphereBackdrop } from '@/shared/components/AtmosphereBackdrop';
import { VaporLyricText } from '@/shared/components/VaporLyricText';
import { TrackRow } from '@/shared/components/TrackRow';

type DiscoveryTab = 'top' | 'recent' | 'daily' | 'mixes';

const MOOD_ICONS: Record<WeatherScene, typeof Wind> = {
  aurora: Wind,
  rain: CloudRain,
  snow: Snowflake,
  godrays: Sun,
};

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const theme = useSettingsStore((s) => s.theme);
  const lang = useSettingsStore((s) => s.lang);
  const country = useSettingsStore((s) => s.country);
  const toggleTheme = useSettingsStore((s) => s.toggleTheme);
  const toggleLang = useSettingsStore((s) => s.toggleLang);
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

  const [slideIndex, setSlideIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<DiscoveryTab>('top');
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

  // Rotate hero editorial slides every 6.5s like the web stage
  useEffect(() => {
    const id = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % t.hero.idleSlides.length);
    }, 6500);
    return () => clearInterval(id);
  }, [t.hero.idleSlides.length]);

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
    if (activeTab === 'daily' && discover.length === 0) {
      void loadDiscover();
    }
  }, [activeTab, discover.length, loadDiscover]);

  useEffect(() => {
    if (activeTab === 'mixes' && mixes.length === 0) {
      void loadMixes();
    }
  }, [activeTab, mixes.length, loadMixes]);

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

  const currentSlide = t.hero.idleSlides[slideIndex] ?? t.hero.idleSlides[0];
  const currentCountry = COUNTRIES.find((c) => c.code === country) ?? COUNTRIES[0];
  const selectedMix = mixes.find((m) => m.id === selectedMixId) ?? mixes[0];

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 152 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            tintColor={palette.brandText}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Top Studio Bar */}
        <View style={styles.topBar}>
          <View style={styles.brandGroup}>
            <View style={[styles.brandDot, { backgroundColor: palette.brand }]} />
            <Text style={[styles.brandText, { color: palette.fg }]}>Z Music</Text>
          </View>

          <View style={styles.topActions}>
            <Pressable
              onPress={toggleLang}
              style={[
                styles.smallPill,
                { borderColor: palette.border, backgroundColor: palette.card },
              ]}
            >
              <Text style={[styles.monoSm, { color: palette.fg }]}>
                {lang.toUpperCase()}
              </Text>
            </Pressable>

            <Pressable
              onPress={toggleTheme}
              style={[
                styles.iconPill,
                { borderColor: palette.border, backgroundColor: palette.card },
              ]}
            >
              {theme === 'dark' ? (
                <Sun size={14} color={palette.fg} />
              ) : (
                <Moon size={14} color={palette.fg} />
              )}
            </Pressable>

            <Pressable
              onPress={() =>
                router.push(user ? '/(tabs)/profile' : '/(auth)/auth')
              }
              style={[
                styles.accountPill,
                {
                  borderColor: palette.border,
                  backgroundColor: user ? palette.surface : palette.fg,
                },
              ]}
            >
              <User size={13} color={user ? palette.brandText : palette.bg} />
              <Text
                numberOfLines={1}
                style={[
                  styles.monoSm,
                  { color: user ? palette.fg : palette.bg, maxWidth: 88 },
                ]}
              >
                {user ? `@${user.username}` : t.auth.signInTab}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Editorial Hero Card — Exact Web Copy */}
        <View
          style={[
            styles.heroCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <AtmosphereBackdrop mood={currentSlide.mood} mode={theme} />

          <View style={styles.heroHeader}>
            <View style={styles.kickerRow}>
              <View style={[styles.kickerDot, { backgroundColor: palette.brand }]} />
              <Text style={[styles.kickerText, { color: palette.brandText }]}>
                {currentSlide.kicker}
              </Text>
            </View>
            <Text style={[styles.monoMuted, { color: palette.muted }]}>
              0{slideIndex + 1} / 0{t.hero.idleSlides.length}
            </Text>
          </View>

          <View style={styles.heroBody}>
            <VaporLyricText
              text={currentSlide.headline}
              textKey={`hero-${lang}-${slideIndex}`}
              color={palette.fg}
              fontSize={25}
              staggerMs={32}
            />
            <Text style={[styles.heroSubline, { color: palette.muted }]}>
              {currentSlide.subline}
            </Text>
          </View>

          {/* Slide selector ticks */}
          <View style={styles.slideTicks}>
            {t.hero.idleSlides.map((s, idx) => (
              <Pressable
                key={s.kicker}
                onPress={() => setSlideIndex(idx)}
                style={[
                  styles.tick,
                  {
                    backgroundColor:
                      idx === slideIndex ? palette.brand : palette.rail,
                    flex: idx === slideIndex ? 2 : 1,
                  },
                ]}
              />
            ))}
          </View>

          <View style={styles.heroCtas}>
            <Pressable
              onPress={() => handlePlay(LOCAL_FEATURED_TRACK)}
              style={[styles.primaryCta, { backgroundColor: palette.fg }]}
            >
              <Play size={13} color={palette.bg} fill={palette.bg} />
              <Text style={[styles.primaryCtaText, { color: palette.bg }]}>
                {t.hero.playFeatured}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/(tabs)/search')}
              style={[
                styles.secondaryCta,
                { borderColor: palette.border, backgroundColor: palette.cardDeep },
              ]}
            >
              <Search size={13} color={palette.fg} />
              <Text style={[styles.secondaryCtaText, { color: palette.fg }]}>
                {t.hero.searchCta}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Section 01 · Music & Discovery (Same Song Lists as Web, NO Lyric Parts) */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.eyebrow, { color: palette.brandText }]}>
            {t.discovery.eyebrow}
          </Text>
          <Text style={[styles.sectionTitle, { color: palette.fg }]}>
            {t.discovery.heading}
          </Text>
          <Text style={[styles.sectionSub, { color: palette.muted }]}>
            {t.discovery.subheading}
          </Text>
        </View>

        {/* Discovery Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabRow}
        >
          {(
            [
              { id: 'top', label: t.discovery.topCountryTab, Icon: Globe },
              { id: 'recent', label: t.discovery.lastPlayedTab, Icon: Clock },
              { id: 'daily', label: t.discovery.dailyDiscoverTab, Icon: Compass },
              { id: 'mixes', label: t.discovery.mixedForYouTab, Icon: Layers },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <Pressable
                key={id}
                onPress={() => setActiveTab(id)}
                style={[
                  styles.filterTab,
                  {
                    backgroundColor: active ? palette.fg : palette.card,
                    borderColor: active ? palette.fg : palette.border,
                  },
                ]}
              >
                <Icon size={13} color={active ? palette.bg : palette.muted} />
                <Text
                  style={[
                    styles.filterTabText,
                    { color: active ? palette.bg : palette.fg },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* TAB 1: TOP BY COUNTRY */}
        {activeTab === 'top' && (
          <View style={styles.listSection}>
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
                        backgroundColor: active ? palette.brandSoft : palette.cardDeep,
                        borderColor: active ? palette.brandText : palette.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.monoSm,
                        { color: active ? palette.brandText : palette.muted },
                      ]}
                    >
                      {c.short}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.subHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.listTitle, { color: palette.fg }]}>
                  {t.discovery.topCountryTitle}
                </Text>
                <Text style={[styles.listSub, { color: palette.muted }]}>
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
                  style={[
                    styles.playAllBtn,
                    { borderColor: palette.border, backgroundColor: palette.card },
                  ]}
                >
                  <Play size={11} color={palette.fg} fill={palette.fg} />
                  <Text style={[styles.monoSm, { color: palette.fg }]}>
                    {t.discovery.playAll}
                  </Text>
                </Pressable>
              )}
            </View>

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

        {/* TAB 2: RECENTLY PLAYED */}
        {activeTab === 'recent' && (
          <View style={styles.listSection}>
            <View style={styles.subHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.listTitle, { color: palette.fg }]}>
                  {t.discovery.lastPlayedTitle}
                </Text>
                <Text style={[styles.listSub, { color: palette.muted }]}>
                  {t.discovery.lastPlayedSubtitle}
                </Text>
              </View>
              {history.length > 0 && (
                <Pressable
                  onPress={clearHistory}
                  style={[
                    styles.playAllBtn,
                    { borderColor: palette.border, backgroundColor: palette.card },
                  ]}
                >
                  <Trash2 size={12} color={palette.muted} />
                  <Text style={[styles.monoSm, { color: palette.muted }]}>
                    {t.discovery.clearHistory}
                  </Text>
                </Pressable>
              )}
            </View>

            {history.length === 0 ? (
              <View
                style={[
                  styles.emptyBox,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}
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

        {/* TAB 3: DAILY DISCOVER */}
        {activeTab === 'daily' && (
          <View style={styles.listSection}>
            <View style={styles.subHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.listTitle, { color: palette.fg }]}>
                  {t.discovery.dailyDiscoverTitle}
                </Text>
                <Text style={[styles.listSub, { color: palette.muted }]}>
                  {t.discovery.dailyDiscoverSubtitle}
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  setDiscoverSeed((s) => s + 1);
                  setDiscover([]);
                }}
                style={[
                  styles.playAllBtn,
                  { borderColor: palette.border, backgroundColor: palette.card },
                ]}
              >
                <RefreshCw size={12} color={palette.fg} />
                <Text style={[styles.monoSm, { color: palette.fg }]}>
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

        {/* TAB 4: MIXED FOR YOU */}
        {activeTab === 'mixes' && (
          <View style={styles.listSection}>
            <View style={styles.subHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.listTitle, { color: palette.fg }]}>
                  {t.discovery.mixedForYouTitle}
                </Text>
                <Text style={[styles.listSub, { color: palette.muted }]}>
                  {t.discovery.mixedForYouSubtitle}
                </Text>
              </View>
            </View>

            {loadingMixes ? (
              <LoadingState label={t.discovery.loadingFeed} palette={palette} />
            ) : (
              <>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.mixCardsRow}
                >
                  {mixes.map((mix) => {
                    const copy = t.discovery.mixes[mix.key];
                    const active = mix.id === selectedMix?.id;
                    const Icon = MOOD_ICONS[mix.mood];
                    return (
                      <Pressable
                        key={mix.id}
                        onPress={() => setSelectedMixId(mix.id)}
                        style={[
                          styles.mixCard,
                          {
                            backgroundColor: active ? palette.surface : palette.card,
                            borderColor: active ? palette.brandText : palette.border,
                          },
                        ]}
                      >
                        <View style={styles.mixTop}>
                          <Icon
                            size={15}
                            color={active ? palette.brandText : palette.muted}
                          />
                          <Text style={[styles.monoMuted, { color: palette.muted }]}>
                            {mix.tracks.length} {t.discovery.tracksCount}
                          </Text>
                        </View>
                        <Text style={[styles.mixTitle, { color: palette.fg }]}>
                          {copy.title}
                        </Text>
                        <Text
                          numberOfLines={2}
                          style={[styles.mixDesc, { color: palette.muted }]}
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
    <View
      style={[
        styles.loadingBox,
        { backgroundColor: palette.card, borderColor: palette.border },
      ]}
    >
      <ActivityIndicator size="small" color={palette.brandText} />
      <Text style={[styles.monoMuted, { color: palette.muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 16, gap: 18 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandDot: { width: 9, height: 9, borderRadius: 99 },
  brandText: {
    fontFamily: FONTS.sansBold,
    fontSize: 19,
    letterSpacing: -0.6,
  },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  smallPill: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPill: {
    width: 32,
    height: 32,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountPill: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: RADII.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  monoSm: {
    fontFamily: FONTS.monoMedium,
    fontSize: 10.5,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  monoMuted: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    letterSpacing: 0.6,
  },
  heroCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 18,
    overflow: 'hidden',
    gap: 16,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  kickerDot: { width: 6, height: 6, borderRadius: 99 },
  kickerText: {
    fontFamily: FONTS.monoMedium,
    fontSize: 10.5,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  heroBody: { gap: 10, minHeight: 112, justifyContent: 'center' },
  heroSubline: {
    fontFamily: FONTS.sans,
    fontSize: 13.5,
    lineHeight: 20,
  },
  slideTicks: { flexDirection: 'row', gap: 6 },
  tick: { height: 2.5, borderRadius: 99 },
  heroCtas: { flexDirection: 'row', gap: 8 },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: RADII.pill,
  },
  primaryCtaText: {
    fontFamily: FONTS.monoMedium,
    fontSize: 11,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  secondaryCta: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  secondaryCtaText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12.5,
  },
  sectionHeader: { gap: 4, marginTop: 4 },
  eyebrow: {
    fontFamily: FONTS.monoMedium,
    fontSize: 10.5,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  sectionTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 23,
    letterSpacing: -0.7,
  },
  sectionSub: {
    fontFamily: FONTS.sans,
    fontSize: 13,
    lineHeight: 19,
  },
  tabRow: { gap: 8, paddingVertical: 2 },
  filterTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  filterTabText: {
    fontFamily: FONTS.monoMedium,
    fontSize: 11,
    letterSpacing: 0.5,
  },
  listSection: { gap: 12 },
  countryRow: { gap: 6 },
  countryChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  subHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  listTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 16,
    letterSpacing: -0.3,
  },
  listSub: {
    fontFamily: FONTS.sans,
    fontSize: 12.5,
    marginTop: 2,
  },
  playAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  trackList: { gap: 8 },
  loadingBox: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 10,
  },
  emptyBox: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: FONTS.sans,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  mixCardsRow: { gap: 10 },
  mixCard: {
    width: 196,
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  mixTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mixTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14.5,
    letterSpacing: -0.2,
  },
  mixDesc: {
    fontFamily: FONTS.sans,
    fontSize: 12,
    lineHeight: 17,
  },
  toast: {
    position: 'absolute',
    left: 24,
    right: 24,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: RADII.pill,
    alignItems: 'center',
  },
  toastText: {
    fontFamily: FONTS.monoMedium,
    fontSize: 11.5,
  },
});
