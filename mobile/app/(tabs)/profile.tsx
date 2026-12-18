import React, { useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Disc3,
  Globe,
  Lock,
  LogOut,
  Moon,
  Play,
  Plus,
  Sun,
  Trash2,
  User,
} from 'lucide-react-native';
import { useSettingsStore } from '@/core/stores/useSettingsStore';
import { useAuthStore } from '@/features/auth/useAuthStore';
import { usePlayerStore } from '@/features/audio/usePlayerStore';
import { TRANSLATIONS } from '@/core/i18n/translations';
import { FONTS, getPalette, RADII } from '@/core/theme/tokens';

type LibraryTab = 'playlists' | 'account';

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const theme = useSettingsStore((s) => s.theme);
  const lang = useSettingsStore((s) => s.lang);
  const toggleTheme = useSettingsStore((s) => s.toggleTheme);
  const toggleLang = useSettingsStore((s) => s.toggleLang);

  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const logout = useAuthStore((s) => s.logout);

  const playlists = usePlayerStore((s) => s.playlists);
  const createPlaylist = usePlayerStore((s) => s.createPlaylist);
  const deletePlaylist = usePlayerStore((s) => s.deletePlaylist);
  const togglePlaylistVisibility = usePlayerStore((s) => s.togglePlaylistVisibility);
  const playTracksList = usePlayerStore((s) => s.playTracksList);

  const palette = getPalette(theme);
  const t = TRANSLATIONS[lang].profile;
  const tabTitle = TRANSLATIONS[lang].tabs.profile;

  const [sectionTab, setSectionTab] = useState<LibraryTab>('playlists');
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(user?.fullName ?? '');
  const [editUsername, setEditUsername] = useState(user?.username ?? '');
  const [editBio, setEditBio] = useState(user?.bio ?? '');

  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlName, setNewPlName] = useState('');

  const initials = (user?.fullName || 'Z')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const handleSaveProfile = async () => {
    await updateProfile({
      fullName: editName.trim() || user?.fullName,
      username: editUsername.trim() || user?.username,
      bio: editBio.trim(),
    });
    setEditing(false);
  };

  const handleCreatePlaylist = () => {
    if (!newPlName.trim()) return;
    createPlaylist(newPlName.trim());
    setNewPlName('');
    setCreatingPlaylist(false);
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 158 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Spotify Your Library Top Bar */}
        <View style={styles.topBar}>
          <View style={styles.topLeft}>
            <Pressable
              onPress={() => setSectionTab('account')}
              style={[
                styles.avatarSmall,
                { backgroundColor: user ? palette.brand : palette.surfaceElevated },
              ]}
            >
              {user ? (
                <Text style={[styles.avatarSmallText, { color: palette.onBrand }]}>
                  {initials.slice(0, 1)}
                </Text>
              ) : (
                <User size={16} color={palette.fg} />
              )}
            </Pressable>
            <Text style={[styles.screenTitle, { color: palette.fg }]}>
              {tabTitle}
            </Text>
          </View>

          <Pressable
            onPress={() => {
              setSectionTab('playlists');
              setCreatingPlaylist((v) => !v);
            }}
            hitSlop={10}
            style={styles.plusBtn}
          >
            <Plus size={26} color={palette.fg} strokeWidth={2} />
          </Pressable>
        </View>

        {/* Spotify Filter Chips */}
        <View style={styles.chipRow}>
          {(
            [
              { id: 'playlists', label: t.playlists },
              { id: 'account', label: t.eyebrow },
            ] as const
          ).map((chip) => {
            const active = sectionTab === chip.id;
            return (
              <Pressable
                key={chip.id}
                onPress={() => setSectionTab(chip.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active
                      ? palette.brand
                      : palette.surfaceElevated,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: active ? palette.onBrand : palette.fg,
                      fontFamily: active ? FONTS.sansSemiBold : FONTS.sansMedium,
                    },
                  ]}
                >
                  {chip.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {sectionTab === 'playlists' ? (
          <View style={styles.sectionBlock}>
            {creatingPlaylist && (
              <View style={[styles.createBox, { backgroundColor: palette.card }]}>
                <TextInput
                  value={newPlName}
                  onChangeText={setNewPlName}
                  placeholder={TRANSLATIONS[lang].player.newPlaylistPlaceholder}
                  placeholderTextColor={palette.muted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.cardDeep,
                      color: palette.fg,
                    },
                  ]}
                />
                <View style={styles.createActions}>
                  <Pressable
                    onPress={() => setCreatingPlaylist(false)}
                    style={[styles.pillOutlineBtn, { borderColor: palette.border }]}
                  >
                    <Text style={[styles.pillBtnText, { color: palette.fg }]}>
                      {t.cancel}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={handleCreatePlaylist}
                    style={[styles.pillGreenBtn, { backgroundColor: palette.brand }]}
                  >
                    <Text style={[styles.pillBtnText, { color: palette.onBrand }]}>
                      {TRANSLATIONS[lang].player.create}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            {/* Spotify Library Playlist Rows */}
            <View style={styles.playlistList}>
              {playlists.map((pl) => {
                const coverThumb = pl.items[0]?.thumbnail;
                return (
                  <Pressable
                    key={pl.id}
                    onPress={() => {
                      if (pl.items.length > 0) {
                        void playTracksList(pl.items, 0);
                        router.push('/player');
                      }
                    }}
                    style={({ pressed }) => [
                      styles.libraryRow,
                      pressed && {
                        backgroundColor:
                          theme === 'dark'
                            ? 'rgba(255,255,255,0.06)'
                            : 'rgba(18,18,18,0.05)',
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.plThumb,
                        { backgroundColor: palette.surface },
                      ]}
                    >
                      {coverThumb ? (
                        <Image source={{ uri: coverThumb }} style={styles.plArt} />
                      ) : (
                        <Disc3 size={24} color={palette.muted} />
                      )}
                    </View>

                    <View style={styles.plMetaCol}>
                      <Text
                        numberOfLines={1}
                        style={[styles.plName, { color: palette.fg }]}
                      >
                        {pl.name}
                      </Text>
                      <View style={styles.plSubRow}>
                        {pl.visibility === 'public' ? (
                          <Globe size={11} color={palette.muted} />
                        ) : (
                          <Lock size={11} color={palette.muted} />
                        )}
                        <Text
                          numberOfLines={1}
                          style={[styles.plSub, { color: palette.muted }]}
                        >
                          Playlist · {pl.items.length}{' '}
                          {TRANSLATIONS[lang].discovery.tracksCount}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.plRowActions}>
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          togglePlaylistVisibility(pl.id);
                        }}
                        hitSlop={8}
                        style={[
                          styles.visPill,
                          { backgroundColor: palette.surfaceElevated },
                        ]}
                      >
                        <Text
                          style={[
                            styles.visPillText,
                            {
                              color:
                                pl.visibility === 'public'
                                  ? palette.brand
                                  : palette.muted,
                            },
                          ]}
                        >
                          {pl.visibility === 'public'
                            ? t.publicLabel
                            : t.privateLabel}
                        </Text>
                      </Pressable>

                      {pl.items.length > 0 && (
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            void playTracksList(pl.items, 0);
                            router.push('/player');
                          }}
                          hitSlop={8}
                          style={[
                            styles.miniGreenPlay,
                            { backgroundColor: palette.brand },
                          ]}
                        >
                          <Play
                            size={12}
                            color={palette.onBrand}
                            fill={palette.onBrand}
                          />
                        </Pressable>
                      )}

                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          deletePlaylist(pl.id);
                        }}
                        hitSlop={8}
                        style={styles.iconAction}
                      >
                        <Trash2 size={16} color={palette.muted} />
                      </Pressable>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : (
          <View style={styles.sectionBlock}>
            {/* Spotify Profile Header */}
            {user ? (
              <View style={styles.profileSection}>
                <View style={styles.profileTop}>
                  <View
                    style={[
                      styles.avatarLarge,
                      { backgroundColor: palette.brand },
                    ]}
                  >
                    <Text
                      style={[styles.avatarLargeText, { color: palette.onBrand }]}
                    >
                      {initials}
                    </Text>
                  </View>

                  <View style={styles.profileMeta}>
                    <Text style={[styles.fullName, { color: palette.fg }]}>
                      {user.fullName}
                    </Text>
                    <Text style={[styles.handle, { color: palette.muted }]}>
                      @{user.username} · {user.followersCount}{' '}
                      {t.followers.toLowerCase()} · {user.followingCount}{' '}
                      {t.following.toLowerCase()}
                    </Text>
                  </View>
                </View>

                {user.bio ? (
                  <Text style={[styles.bio, { color: palette.muted }]}>
                    {user.bio}
                  </Text>
                ) : null}

                <View style={styles.profileActions}>
                  <Pressable
                    onPress={() => {
                      setEditName(user.fullName);
                      setEditUsername(user.username);
                      setEditBio(user.bio);
                      setEditing((v) => !v);
                    }}
                    style={[
                      styles.pillOutlineBtn,
                      { borderColor: palette.muted },
                    ]}
                  >
                    <Text style={[styles.pillBtnText, { color: palette.fg }]}>
                      {t.editProfile}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => void logout()}
                    style={[
                      styles.pillOutlineBtn,
                      { borderColor: palette.dangerBorder },
                    ]}
                  >
                    <LogOut size={14} color={palette.danger} />
                    <Text style={[styles.pillBtnText, { color: palette.danger }]}>
                      {t.signOut}
                    </Text>
                  </Pressable>
                </View>

                {editing && (
                  <View
                    style={[styles.editBox, { backgroundColor: palette.card }]}
                  >
                    <TextInput
                      value={editName}
                      onChangeText={setEditName}
                      placeholder="Full name"
                      placeholderTextColor={palette.muted}
                      style={[
                        styles.input,
                        { backgroundColor: palette.cardDeep, color: palette.fg },
                      ]}
                    />
                    <TextInput
                      value={editUsername}
                      onChangeText={setEditUsername}
                      autoCapitalize="none"
                      placeholder="username"
                      placeholderTextColor={palette.muted}
                      style={[
                        styles.input,
                        { backgroundColor: palette.cardDeep, color: palette.fg },
                      ]}
                    />
                    <TextInput
                      value={editBio}
                      onChangeText={setEditBio}
                      placeholder={t.bioPlaceholder}
                      placeholderTextColor={palette.muted}
                      multiline
                      style={[
                        styles.input,
                        {
                          backgroundColor: palette.cardDeep,
                          color: palette.fg,
                          minHeight: 72,
                        },
                      ]}
                    />
                    <View style={styles.createActions}>
                      <Pressable
                        onPress={() => setEditing(false)}
                        style={[
                          styles.pillOutlineBtn,
                          { borderColor: palette.border },
                        ]}
                      >
                        <Text style={[styles.pillBtnText, { color: palette.fg }]}>
                          {t.cancel}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => void handleSaveProfile()}
                        style={[
                          styles.pillGreenBtn,
                          { backgroundColor: palette.brand },
                        ]}
                      >
                        <Text
                          style={[styles.pillBtnText, { color: palette.onBrand }]}
                        >
                          {t.saveProfile}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                )}
              </View>
            ) : (
              <View style={[styles.guestCard, { backgroundColor: palette.card }]}>
                <Text style={[styles.fullName, { color: palette.fg }]}>
                  {t.guestTitle}
                </Text>
                <Text style={[styles.bio, { color: palette.muted }]}>
                  {t.guestSubtitle}
                </Text>
                <Pressable
                  onPress={() => router.push('/(auth)/auth')}
                  style={[
                    styles.pillGreenBtn,
                    { backgroundColor: palette.brand, alignSelf: 'flex-start' },
                  ]}
                >
                  <Text style={[styles.pillBtnText, { color: palette.onBrand }]}>
                    {t.signInCta}
                  </Text>
                </Pressable>
              </View>
            )}

            {/* Spotify-Style Preferences Rows */}
            <Text style={[styles.settingsHeading, { color: palette.fg }]}>
              {t.appearance}
            </Text>

            <View style={styles.settingsList}>
              <Pressable onPress={toggleTheme} style={styles.prefRow}>
                <View style={styles.prefLeft}>
                  {theme === 'dark' ? (
                    <Moon size={20} color={palette.fg} />
                  ) : (
                    <Sun size={20} color={palette.fg} />
                  )}
                  <View>
                    <Text style={[styles.prefLabel, { color: palette.fg }]}>
                      {theme === 'dark' ? t.darkMode : t.lightMode}
                    </Text>
                    <Text style={[styles.prefSub, { color: palette.muted }]}>
                      {theme === 'dark' ? 'Spotify Dark (#121212)' : 'Light'}
                    </Text>
                  </View>
                </View>
                <View
                  style={[
                    styles.toggleTrack,
                    {
                      backgroundColor:
                        theme === 'dark' ? palette.brand : palette.surfaceElevated,
                      alignItems: theme === 'dark' ? 'flex-end' : 'flex-start',
                    },
                  ]}
                >
                  <View style={styles.toggleThumb} />
                </View>
              </Pressable>

              <View style={[styles.divider, { backgroundColor: palette.border }]} />

              <Pressable onPress={toggleLang} style={styles.prefRow}>
                <View style={styles.prefLeft}>
                  <Globe size={20} color={palette.fg} />
                  <View>
                    <Text style={[styles.prefLabel, { color: palette.fg }]}>
                      {t.language}
                    </Text>
                    <Text style={[styles.prefSub, { color: palette.muted }]}>
                      {lang === 'id' ? 'Bahasa Indonesia' : 'English'}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.langBadge, { color: palette.brand }]}>
                  {lang.toUpperCase()}
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </ScrollView>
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
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarSmall: {
    width: 34,
    height: 34,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarSmallText: {
    fontFamily: FONTS.sansBold,
    fontSize: 15,
  },
  screenTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 24,
    letterSpacing: -0.5,
  },
  plusBtn: {
    padding: 4,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: RADII.pill,
  },
  chipText: {
    fontSize: 13,
  },
  sectionBlock: {
    gap: 16,
  },
  createBox: {
    borderRadius: RADII.md,
    padding: 14,
    gap: 12,
  },
  createActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  input: {
    borderRadius: RADII.xs,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: FONTS.sans,
    fontSize: 14.5,
  },
  playlistList: {
    gap: 4,
  },
  libraryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: RADII.xs,
    gap: 12,
  },
  plThumb: {
    width: 58,
    height: 58,
    borderRadius: RADII.xs,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plArt: {
    width: '100%',
    height: '100%',
  },
  plMetaCol: {
    flex: 1,
    gap: 3,
  },
  plName: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 15.5,
    letterSpacing: -0.1,
  },
  plSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  plSub: {
    fontFamily: FONTS.sans,
    fontSize: 13,
  },
  plRowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  visPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  visPillText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
  },
  miniGreenPlay: {
    width: 28,
    height: 28,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 1,
  },
  iconAction: {
    padding: 4,
  },
  profileSection: {
    gap: 14,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatarLarge: {
    width: 72,
    height: 72,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLargeText: {
    fontFamily: FONTS.sansBold,
    fontSize: 28,
  },
  profileMeta: {
    flex: 1,
    gap: 4,
  },
  fullName: {
    fontFamily: FONTS.sansBold,
    fontSize: 22,
    letterSpacing: -0.5,
  },
  handle: {
    fontFamily: FONTS.sans,
    fontSize: 13,
  },
  bio: {
    fontFamily: FONTS.sans,
    fontSize: 14,
    lineHeight: 20,
  },
  profileActions: {
    flexDirection: 'row',
    gap: 10,
  },
  pillOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  pillGreenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: RADII.pill,
  },
  pillBtnText: {
    fontFamily: FONTS.sansBold,
    fontSize: 13,
  },
  editBox: {
    borderRadius: RADII.md,
    padding: 14,
    gap: 10,
  },
  guestCard: {
    borderRadius: RADII.md,
    padding: 18,
    gap: 12,
  },
  settingsHeading: {
    fontFamily: FONTS.sansBold,
    fontSize: 18,
    letterSpacing: -0.3,
    marginTop: 6,
  },
  settingsList: {
    gap: 6,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  prefLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  prefLabel: {
    fontFamily: FONTS.sansMedium,
    fontSize: 15,
  },
  prefSub: {
    fontFamily: FONTS.sans,
    fontSize: 12.5,
    marginTop: 1,
  },
  toggleTrack: {
    width: 44,
    height: 24,
    borderRadius: RADII.pill,
    padding: 2,
    justifyContent: 'center',
  },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: RADII.pill,
    backgroundColor: '#FFFFFF',
  },
  langBadge: {
    fontFamily: FONTS.sansBold,
    fontSize: 13,
    letterSpacing: 0.5,
  },
  divider: {
    height: 1,
    width: '100%',
  },
});
