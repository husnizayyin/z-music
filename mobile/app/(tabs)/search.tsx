import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Disc3, Search as SearchIcon, User, X } from 'lucide-react-native';
import { useSettingsStore } from '@/core/stores/useSettingsStore';
import { useAuthStore } from '@/features/auth/useAuthStore';
import { usePlayerStore } from '@/features/audio/usePlayerStore';
import { TRANSLATIONS } from '@/core/i18n/translations';
import {
  FONTS,
  getPalette,
  RADII,
  SPOTIFY_BROWSE_CATEGORIES,
} from '@/core/theme/tokens';
import type { Track } from '@/shared/types/domain';
import { searchYtmTracks } from '@/features/discovery/ytmService';
import { STARTER_TRACKS } from '@/features/lyrics/localLyrics';
import { TrackRow } from '@/shared/components/TrackRow';

export default function SearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const theme = useSettingsStore((s) => s.theme);
  const lang = useSettingsStore((s) => s.lang);
  const country = useSettingsStore((s) => s.country);
  const user = useAuthStore((s) => s.user);
  const palette = getPalette(theme);
  const t = TRANSLATIONS[lang].search;

  const activeTrack = usePlayerStore((s) => s.activeTrack);
  const loadingTrackId = usePlayerStore((s) => s.loadingTrackId);
  const playlists = usePlayerStore((s) => s.playlists);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const addToQueue = usePlayerStore((s) => s.addToQueue);
  const addTrackToPlaylist = usePlayerStore((s) => s.addTrackToPlaylist);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Track[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1600);
  };

  const runSearch = async (rawQuery: string) => {
    const q = rawQuery.trim();
    if (!q) return;
    setQuery(q);
    setSearching(true);
    setSearched(true);
    const list = await searchYtmTracks(q, country, lang, 20);
    setResults(list);
    setSearching(false);
  };

  const handlePlay = (track: Track) => {
    void playTrack(track);
    router.push('/player');
  };

  const userInitial = (user?.fullName || 'Z').trim().charAt(0).toUpperCase();

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 158 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Spotify Search Header */}
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => router.push(user ? '/(tabs)/profile' : '/(auth)/auth')}
            style={[
              styles.avatarBtn,
              { backgroundColor: user ? palette.brand : palette.surfaceElevated },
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
          <Text style={[styles.title, { color: palette.fg }]}>{t.title}</Text>
        </View>

        {/* Signature Spotify White Search Bar */}
        <View
          style={[
            styles.searchBar,
            {
              backgroundColor: theme === 'dark' ? '#FFFFFF' : '#EFEFEF',
            },
          ]}
        >
          <SearchIcon size={20} color="#121212" strokeWidth={2.2} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => void runSearch(query)}
            placeholder={t.placeholder}
            placeholderTextColor="#535353"
            returnKeyType="search"
            style={styles.input}
          />
          {query.length > 0 && (
            <Pressable
              onPress={() => {
                setQuery('');
                setResults([]);
                setSearched(false);
              }}
              hitSlop={10}
            >
              <X size={18} color="#121212" />
            </Pressable>
          )}
        </View>

        {/* Search Results or Browse All */}
        {searched ? (
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionTitle, { color: palette.fg }]}>
              {searching
                ? t.searching
                : `${results.length} ${t.resultsLabel}`}
            </Text>

            {searching ? (
              <View style={styles.stateBox}>
                <ActivityIndicator size="small" color={palette.brand} />
              </View>
            ) : results.length === 0 ? (
              <View style={[styles.emptyCard, { backgroundColor: palette.card }]}>
                <Text style={[styles.stateText, { color: palette.muted }]}>
                  {t.noResults}
                </Text>
              </View>
            ) : (
              <View style={styles.trackList}>
                {results.map((track) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    palette={palette}
                    isActive={activeTrack?.id === track.id}
                    isLoading={loadingTrackId === track.id}
                    onPress={() => handlePlay(track)}
                    onQueue={() => {
                      addToQueue(track);
                      flash(`${t.queued}: ${track.title}`);
                    }}
                    onSavePlaylist={() => {
                      if (playlists[0]) {
                        addTrackToPlaylist(playlists[0].id, track);
                        flash(`${t.saved}: ${playlists[0].name}`);
                      }
                    }}
                  />
                ))}
              </View>
            )}
          </View>
        ) : (
          <>
            {/* Browse All 2-Column Spotify Category Grid */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, { color: palette.fg }]}>
                {t.browseAll}
              </Text>
              <View style={styles.browseGrid}>
                {SPOTIFY_BROWSE_CATEGORIES.map((cat) => (
                  <Pressable
                    key={cat.id}
                    onPress={() => void runSearch(cat.query)}
                    style={({ pressed }) => [
                      styles.categoryCard,
                      {
                        backgroundColor: cat.color,
                        opacity: pressed ? 0.84 : 1,
                      },
                    ]}
                  >
                    <Text numberOfLines={2} style={styles.categoryLabel}>
                      {lang === 'id' ? cat.labelId : cat.labelEn}
                    </Text>
                    <View style={styles.categoryDecor}>
                      <Disc3 size={34} color="rgba(255,255,255,0.28)" />
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Listening Room Picks */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, { color: palette.fg }]}>
                {t.featured}
              </Text>
              <View style={styles.trackList}>
                {STARTER_TRACKS.map((track) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    palette={palette}
                    isActive={activeTrack?.id === track.id}
                    isLoading={loadingTrackId === track.id}
                    onPress={() => handlePlay(track)}
                    onQueue={() => {
                      addToQueue(track);
                      flash(`${t.queued}: ${track.title}`);
                    }}
                    onSavePlaylist={() => {
                      if (playlists[0]) {
                        addTrackToPlaylist(playlists[0].id, track);
                        flash(`${t.saved}: ${playlists[0].name}`);
                      }
                    }}
                  />
                ))}
              </View>
            </View>
          </>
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

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 16, gap: 20 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
  title: {
    fontFamily: FONTS.sansBold,
    fontSize: 26,
    letterSpacing: -0.6,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    height: 46,
    borderRadius: RADII.sm,
  },
  input: {
    flex: 1,
    fontFamily: FONTS.sansMedium,
    fontSize: 15,
    color: '#121212',
    paddingVertical: 0,
  },
  sectionBlock: {
    gap: 12,
  },
  sectionTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 17,
    letterSpacing: -0.3,
  },
  browseGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  categoryCard: {
    width: '48.1%',
    height: 94,
    borderRadius: RADII.sm,
    padding: 12,
    overflow: 'hidden',
    justifyContent: 'flex-start',
  },
  categoryLabel: {
    fontFamily: FONTS.sansBold,
    fontSize: 15.5,
    lineHeight: 20,
    color: '#FFFFFF',
    letterSpacing: -0.2,
    maxWidth: '78%',
  },
  categoryDecor: {
    position: 'absolute',
    right: -6,
    bottom: -6,
    width: 56,
    height: 56,
    borderRadius: RADII.xs,
    backgroundColor: 'rgba(0,0,0,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '22deg' }],
  },
  stateBox: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  emptyCard: {
    borderRadius: RADII.md,
    padding: 24,
    alignItems: 'center',
  },
  stateText: {
    fontFamily: FONTS.sans,
    fontSize: 14,
    textAlign: 'center',
  },
  trackList: { gap: 2 },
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
