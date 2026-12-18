import React, { useState } from 'react';
import {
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
  Edit3,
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

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(user?.fullName ?? '');
  const [editUsername, setEditUsername] = useState(user?.username ?? '');
  const [editBio, setEditBio] = useState(user?.bio ?? '');

  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlName, setNewPlName] = useState('');

  const initials = (user?.fullName || 'ZM')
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
          { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 152 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.eyebrow, { color: palette.brandText }]}>{t.eyebrow}</Text>

        {/* User Header or Guest Card */}
        {user ? (
          <View
            style={[
              styles.card,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <View style={styles.profileTop}>
              <View
                style={[
                  styles.avatar,
                  { backgroundColor: palette.cardDeep, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.avatarText, { color: palette.brandText }]}>
                  {initials}
                </Text>
              </View>

              <View style={styles.profileMeta}>
                <Text style={[styles.fullName, { color: palette.fg }]}>
                  {user.fullName}
                </Text>
                <Text style={[styles.handle, { color: palette.muted }]}>
                  @{user.username}
                </Text>
                <View
                  style={[
                    styles.roleBadge,
                    { backgroundColor: palette.brandSoft, borderColor: palette.border },
                  ]}
                >
                  <Text style={[styles.roleText, { color: palette.brandText }]}>
                    {user.role.toUpperCase()}
                  </Text>
                </View>
              </View>
            </View>

            {user.bio ? (
              <Text style={[styles.bio, { color: palette.muted }]}>{user.bio}</Text>
            ) : null}

            {/* Stats Row */}
            <View
              style={[
                styles.statsRow,
                { borderTopColor: palette.border, borderBottomColor: palette.border },
              ]}
            >
              <StatItem label={t.playlists} value={playlists.length} palette={palette} />
              <StatItem label={t.followers} value={user.followersCount} palette={palette} />
              <StatItem label={t.following} value={user.followingCount} palette={palette} />
            </View>

            {/* Owner Actions */}
            <View style={styles.actionRow}>
              <Pressable
                onPress={() => {
                  setEditName(user.fullName);
                  setEditUsername(user.username);
                  setEditBio(user.bio);
                  setEditing((v) => !v);
                }}
                style={[
                  styles.outlineBtn,
                  { borderColor: palette.border, backgroundColor: palette.cardDeep },
                ]}
              >
                <Edit3 size={13} color={palette.fg} />
                <Text style={[styles.btnMono, { color: palette.fg }]}>
                  {t.editProfile}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => void logout()}
                style={[
                  styles.outlineBtn,
                  { borderColor: palette.dangerBorder, backgroundColor: palette.dangerSoft },
                ]}
              >
                <LogOut size={13} color={palette.danger} />
                <Text style={[styles.btnMono, { color: palette.danger }]}>
                  {t.signOut}
                </Text>
              </Pressable>
            </View>

            {/* Collapsible Edit Profile Form */}
            {editing && (
              <View style={[styles.editBox, { borderTopColor: palette.border }]}>
                <TextInput
                  value={editName}
                  onChangeText={setEditName}
                  placeholder="Full name"
                  placeholderTextColor={palette.muted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.cardDeep,
                      borderColor: palette.border,
                      color: palette.fg,
                    },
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
                    {
                      backgroundColor: palette.cardDeep,
                      borderColor: palette.border,
                      color: palette.fg,
                    },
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
                      borderColor: palette.border,
                      color: palette.fg,
                      minHeight: 68,
                    },
                  ]}
                />
                <View style={styles.actionRow}>
                  <Pressable
                    onPress={() => void handleSaveProfile()}
                    style={[styles.solidBtn, { backgroundColor: palette.fg }]}
                  >
                    <Text style={[styles.btnMono, { color: palette.bg }]}>
                      {t.saveProfile}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setEditing(false)}
                    style={[
                      styles.outlineBtn,
                      { borderColor: palette.border, backgroundColor: palette.cardDeep },
                    ]}
                  >
                    <Text style={[styles.btnMono, { color: palette.muted }]}>
                      {t.cancel}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        ) : (
          <View
            style={[
              styles.card,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <View style={styles.guestRow}>
              <View
                style={[
                  styles.avatar,
                  { backgroundColor: palette.cardDeep, borderColor: palette.border },
                ]}
              >
                <User size={24} color={palette.muted} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[styles.fullName, { color: palette.fg }]}>
                  {t.guestTitle}
                </Text>
                <Text style={[styles.bio, { color: palette.muted }]}>
                  {t.guestSubtitle}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => router.push('/(auth)/auth')}
              style={[styles.solidBtn, { backgroundColor: palette.fg }]}
            >
              <Text style={[styles.btnMono, { color: palette.bg }]}>{t.signInCta}</Text>
            </Pressable>
          </View>
        )}

        {/* Playlists Section */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: palette.fg }]}>
            {t.myPlaylists}
          </Text>
          <Pressable
            onPress={() => setCreatingPlaylist((v) => !v)}
            style={[
              styles.smallBtn,
              { borderColor: palette.border, backgroundColor: palette.card },
            ]}
          >
            <Plus size={13} color={palette.fg} />
            <Text style={[styles.btnMono, { color: palette.fg }]}>{t.newPlaylist}</Text>
          </Pressable>
        </View>

        {creatingPlaylist && (
          <View
            style={[
              styles.card,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <TextInput
              value={newPlName}
              onChangeText={setNewPlName}
              placeholder={TRANSLATIONS[lang].player.newPlaylistPlaceholder}
              placeholderTextColor={palette.muted}
              style={[
                styles.input,
                {
                  backgroundColor: palette.cardDeep,
                  borderColor: palette.border,
                  color: palette.fg,
                },
              ]}
            />
            <Pressable
              onPress={handleCreatePlaylist}
              style={[styles.solidBtn, { backgroundColor: palette.fg }]}
            >
              <Text style={[styles.btnMono, { color: palette.bg }]}>
                {TRANSLATIONS[lang].player.create}
              </Text>
            </Pressable>
          </View>
        )}

        <View style={styles.playlistList}>
          {playlists.map((pl) => (
            <View
              key={pl.id}
              style={[
                styles.plCard,
                { backgroundColor: palette.card, borderColor: palette.border },
              ]}
            >
              <View style={styles.plTop}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[styles.plName, { color: palette.fg }]}>{pl.name}</Text>
                  <Text style={[styles.plMeta, { color: palette.muted }]}>
                    {pl.items.length} {TRANSLATIONS[lang].discovery.tracksCount}
                  </Text>
                </View>

                <Pressable
                  onPress={() => togglePlaylistVisibility(pl.id)}
                  style={[
                    styles.visBadge,
                    {
                      backgroundColor:
                        pl.visibility === 'public' ? palette.brandSoft : palette.surface,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  {pl.visibility === 'public' ? (
                    <Globe size={11} color={palette.brandText} />
                  ) : (
                    <Lock size={11} color={palette.muted} />
                  )}
                  <Text
                    style={[
                      styles.visText,
                      {
                        color:
                          pl.visibility === 'public' ? palette.brandText : palette.muted,
                      },
                    ]}
                  >
                    {pl.visibility === 'public' ? t.publicLabel : t.privateLabel}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.plActions}>
                <Pressable
                  onPress={() => {
                    if (pl.items.length > 0) {
                      void playTracksList(pl.items, 0);
                      router.push('/player');
                    }
                  }}
                  style={[
                    styles.smallBtn,
                    { backgroundColor: palette.fg, borderColor: palette.fg },
                  ]}
                >
                  <Play size={11} color={palette.bg} fill={palette.bg} />
                  <Text style={[styles.btnMono, { color: palette.bg }]}>
                    {TRANSLATIONS[lang].discovery.playAll}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => deletePlaylist(pl.id)}
                  style={[
                    styles.iconOnlyBtn,
                    { borderColor: palette.border, backgroundColor: palette.cardDeep },
                  ]}
                >
                  <Trash2 size={13} color={palette.muted} />
                </Pressable>
              </View>
            </View>
          ))}
        </View>

        {/* Appearance & Language */}
        <Text style={[styles.sectionTitle, { color: palette.fg, marginTop: 4 }]}>
          {t.appearance}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <Pressable onPress={toggleTheme} style={styles.prefRow}>
            <View style={styles.prefLeft}>
              {theme === 'dark' ? (
                <Moon size={16} color={palette.brandText} />
              ) : (
                <Sun size={16} color={palette.brandText} />
              )}
              <Text style={[styles.prefLabel, { color: palette.fg }]}>
                {theme === 'dark' ? t.darkMode : t.lightMode}
              </Text>
            </View>
            <Text style={[styles.btnMono, { color: palette.muted }]}>
              {theme.toUpperCase()}
            </Text>
          </Pressable>

          <View style={[styles.divider, { backgroundColor: palette.border }]} />

          <Pressable onPress={toggleLang} style={styles.prefRow}>
            <View style={styles.prefLeft}>
              <Globe size={16} color={palette.brandText} />
              <Text style={[styles.prefLabel, { color: palette.fg }]}>
                {t.language}
              </Text>
            </View>
            <Text style={[styles.btnMono, { color: palette.muted }]}>
              {lang === 'id' ? 'INDONESIA' : 'ENGLISH'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

function StatItem({
  label,
  value,
  palette,
}: {
  label: string;
  value: number;
  palette: ReturnType<typeof getPalette>;
}) {
  return (
    <View style={styles.statItem}>
      <Text style={[styles.statVal, { color: palette.fg }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: palette.muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 16, gap: 14 },
  eyebrow: {
    fontFamily: FONTS.monoMedium,
    fontSize: 10.5,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  card: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  guestRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: RADII.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: FONTS.sansBold,
    fontSize: 22,
  },
  profileMeta: { flex: 1, gap: 3 },
  fullName: {
    fontFamily: FONTS.sansBold,
    fontSize: 19,
    letterSpacing: -0.4,
  },
  handle: {
    fontFamily: FONTS.mono,
    fontSize: 12,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    borderWidth: 1,
    marginTop: 2,
  },
  roleText: {
    fontFamily: FONTS.monoMedium,
    fontSize: 9.5,
    letterSpacing: 0.8,
  },
  bio: {
    fontFamily: FONTS.sans,
    fontSize: 13,
    lineHeight: 19,
  },
  statsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: 12,
  },
  statItem: { flex: 1, alignItems: 'center', gap: 2 },
  statVal: { fontFamily: FONTS.monoMedium, fontSize: 16 },
  statLabel: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  actionRow: { flexDirection: 'row', gap: 8 },
  outlineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  solidBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: RADII.pill,
  },
  btnMono: {
    fontFamily: FONTS.monoMedium,
    fontSize: 11,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  editBox: {
    borderTopWidth: 1,
    paddingTop: 14,
    gap: 10,
  },
  input: {
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontFamily: FONTS.sans,
    fontSize: 13.5,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 17,
    letterSpacing: -0.3,
  },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  playlistList: { gap: 10 },
  plCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  plTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  plName: { fontFamily: FONTS.sansSemiBold, fontSize: 15 },
  plMeta: { fontFamily: FONTS.mono, fontSize: 11 },
  visBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  visText: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    textTransform: 'uppercase',
  },
  plActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconOnlyBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  prefLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  prefLabel: { fontFamily: FONTS.sansMedium, fontSize: 14 },
  divider: { height: 1, width: '100%' },
});
