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
import { Search as SearchIcon, X } from 'lucide-react-native';
import { useSettingsStore } from '@/core/stores/useSettingsStore';
import { usePlayerStore } from '@/features/audio/usePlayerStore';
import { TRANSLATIONS } from '@/core/i18n/translations';
import { FONTS, getPalette, RADII } from '@/core/theme/tokens';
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

  const handleSearch = async () => {
    const q = query.trim();
    if (!q) return;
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

  const displayList = searched ? results : STARTER_TRACKS;

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 152 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={[styles.eyebrow, { color: palette.brandText }]}>{t.eyebrow}</Text>
          <Text style={[styles.title, { color: palette.fg }]}>{t.title}</Text>
        </View>

        <View
          style={[
            styles.searchBar,
            { backgroundColor: palette.cardDeep, borderColor: palette.border },
          ]}
        >
          <SearchIcon size={16} color={palette.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => void handleSearch()}
            placeholder={t.placeholder}
            placeholderTextColor={palette.muted}
            returnKeyType="search"
            style={[styles.input, { color: palette.fg }]}
          />
          {query.length > 0 && (
            <Pressable
              onPress={() => {
                setQuery('');
                setResults([]);
                setSearched(false);
              }}
              hitSlop={8}
            >
              <X size={16} color={palette.muted} />
            </Pressable>
          )}
          <Pressable
            onPress={() => void handleSearch()}
            style={[styles.goBtn, { backgroundColor: palette.fg }]}
          >
            <Text style={[styles.goText, { color: palette.bg }]}>GO</Text>
          </Pressable>
        </View>

        <Text style={[styles.listLabel, { color: palette.muted }]}>
          {searched ? `${results.length} HASIL` : t.featured}
        </Text>

        {searching ? (
          <View
            style={[
              styles.stateBox,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <ActivityIndicator size="small" color={palette.brandText} />
            <Text style={[styles.stateText, { color: palette.muted }]}>{t.searching}</Text>
          </View>
        ) : displayList.length === 0 ? (
          <View
            style={[
              styles.stateBox,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.stateText, { color: palette.muted }]}>{t.noResults}</Text>
          </View>
        ) : (
          <View style={styles.trackList}>
            {displayList.map((track) => (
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
  scroll: { paddingHorizontal: 16, gap: 16 },
  header: { gap: 4 },
  eyebrow: {
    fontFamily: FONTS.monoMedium,
    fontSize: 10.5,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  title: {
    fontFamily: FONTS.sansBold,
    fontSize: 25,
    letterSpacing: -0.7,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  input: {
    flex: 1,
    fontFamily: FONTS.sans,
    fontSize: 14,
    paddingVertical: 6,
  },
  goBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
  },
  goText: {
    fontFamily: FONTS.monoMedium,
    fontSize: 11,
    letterSpacing: 0.8,
  },
  listLabel: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  stateBox: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 26,
    alignItems: 'center',
    gap: 10,
  },
  stateText: {
    fontFamily: FONTS.sans,
    fontSize: 13,
    textAlign: 'center',
  },
  trackList: { gap: 8 },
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
