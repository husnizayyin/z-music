import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, AlertCircle } from 'lucide-react-native';
import { useSettingsStore } from '@/core/stores/useSettingsStore';
import { useAuthStore } from '@/features/auth/useAuthStore';
import { FONTS, getPalette, RADII } from '@/core/theme/tokens';
import { TRANSLATIONS } from '@/core/i18n/translations';

export default function AuthScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useSettingsStore((s) => s.theme);
  const lang = useSettingsStore((s) => s.lang);
  const palette = getPalette(theme);
  const t = TRANSLATIONS[lang].auth;

  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    if (mode === 'login') {
      if (!identifier.trim() || !password) {
        setError(t.errorRequired);
        return;
      }
      setSubmitting(true);
      const res = await login(identifier, password);
      setSubmitting(false);
      if (!res.ok) {
        setError(t.errorInvalidCreds);
        return;
      }
      router.back();
      return;
    }

    if (!username.trim() || !fullName.trim() || !email.trim() || !phone.trim() || !password) {
      setError(t.errorRequired);
      return;
    }
    if (!email.includes('@')) {
      setError(t.errorEmailInvalid);
      return;
    }
    if (password.length < 8) {
      setError(t.errorPasswordLength);
      return;
    }
    if (password !== confirmPassword) {
      setError(t.errorPasswordMatch);
      return;
    }

    setSubmitting(true);
    const res = await register({ username, fullName, email, phone, password });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? t.errorRequired);
      return;
    }
    router.back();
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, { backgroundColor: palette.bg }]}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 36 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            style={[
              styles.backBtn,
              { borderColor: palette.border, backgroundColor: palette.card },
            ]}
          >
            <ArrowLeft size={16} color={palette.fg} />
          </Pressable>
          <View style={styles.brandRow}>
            <View style={[styles.dot, { backgroundColor: palette.brand }]} />
            <Text style={[styles.eyebrow, { color: palette.muted }]}>{t.eyebrow}</Text>
          </View>
        </View>

        <View style={styles.header}>
          <Text style={[styles.title, { color: palette.fg }]}>
            {mode === 'login' ? t.signInTitle : t.registerTitle}
          </Text>
          <Text style={[styles.subtitle, { color: palette.muted }]}>{t.subtitle}</Text>
        </View>

        <View
          style={[
            styles.segmented,
            { backgroundColor: palette.cardDeep, borderColor: palette.border },
          ]}
        >
          {(['login', 'register'] as const).map((tab) => {
            const active = mode === tab;
            return (
              <Pressable
                key={tab}
                onPress={() => {
                  setMode(tab);
                  setError(null);
                }}
                style={[
                  styles.segBtn,
                  active && {
                    backgroundColor: palette.card,
                    borderColor: palette.border,
                    borderWidth: 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.segText,
                    { color: active ? palette.fg : palette.muted },
                  ]}
                >
                  {tab === 'login' ? t.signInTab : t.registerTab}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          {error && (
            <View
              style={[
                styles.errorBox,
                { backgroundColor: palette.dangerSoft, borderColor: palette.dangerBorder },
              ]}
            >
              <AlertCircle size={15} color={palette.danger} />
              <Text style={[styles.errorText, { color: palette.danger }]}>{error}</Text>
            </View>
          )}

          {mode === 'login' ? (
            <>
              <Field
                label={t.identifierLabel}
                placeholder={t.identifierPlaceholder}
                value={identifier}
                onChangeText={setIdentifier}
                autoCapitalize="none"
                palette={palette}
              />
              <Field
                label={t.passwordLabel}
                placeholder={t.passwordPlaceholder}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                palette={palette}
              />
              <Text style={[styles.demoHint, { color: palette.muted }]}>
                Demo: listener / password123
              </Text>
            </>
          ) : (
            <>
              <Field
                label={t.usernameLabel}
                placeholder={t.usernamePlaceholder}
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                palette={palette}
              />
              <Field
                label={t.fullNameLabel}
                placeholder={t.fullNamePlaceholder}
                value={fullName}
                onChangeText={setFullName}
                palette={palette}
              />
              <Field
                label={t.emailLabel}
                placeholder={t.emailPlaceholder}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                palette={palette}
              />
              <Field
                label={t.phoneLabel}
                placeholder={t.phonePlaceholder}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                palette={palette}
              />
              <Field
                label={t.passwordLabel}
                placeholder={t.passwordPlaceholder}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                palette={palette}
              />
              <Field
                label={t.confirmPasswordLabel}
                placeholder={t.confirmPasswordPlaceholder}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                palette={palette}
              />
            </>
          )}

          <Pressable
            onPress={() => void handleSubmit()}
            disabled={submitting}
            style={[
              styles.submitBtn,
              { backgroundColor: palette.fg, opacity: submitting ? 0.6 : 1 },
            ]}
          >
            <Text style={[styles.submitText, { color: palette.bg }]}>
              {mode === 'login' ? t.signInSubmit : t.registerSubmit}
            </Text>
          </Pressable>
        </View>

        <Pressable onPress={() => router.back()} style={styles.guestBtn}>
          <Text style={[styles.guestText, { color: palette.muted }]}>
            {t.guestContinue}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

interface FieldProps {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (v: string) => void;
  secureTextEntry?: boolean;
  autoCapitalize?: 'none' | 'sentences';
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
  palette: ReturnType<typeof getPalette>;
}

function Field({
  label,
  placeholder,
  value,
  onChangeText,
  secureTextEntry,
  autoCapitalize = 'sentences',
  keyboardType = 'default',
  palette,
}: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: palette.muted }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={palette.muted}
        secureTextEntry={secureTextEntry}
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        style={[
          styles.input,
          {
            backgroundColor: palette.cardDeep,
            borderColor: palette.border,
            color: palette.fg,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 20, gap: 18 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: { width: 7, height: 7, borderRadius: 99 },
  eyebrow: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  header: { gap: 6, marginTop: 4 },
  title: {
    fontFamily: FONTS.sansBold,
    fontSize: 28,
    letterSpacing: -0.9,
  },
  subtitle: {
    fontFamily: FONTS.sans,
    fontSize: 13.5,
    lineHeight: 20,
  },
  segmented: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADII.pill,
    alignItems: 'center',
  },
  segText: {
    fontFamily: FONTS.monoMedium,
    fontSize: 11.5,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  card: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  errorText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12.5,
    flex: 1,
  },
  field: { gap: 6 },
  label: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  input: {
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: FONTS.sans,
    fontSize: 14,
  },
  demoHint: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  submitBtn: {
    marginTop: 6,
    borderRadius: RADII.pill,
    paddingVertical: 14,
    alignItems: 'center',
  },
  submitText: {
    fontFamily: FONTS.monoMedium,
    fontSize: 12,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  guestBtn: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  guestText: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
    letterSpacing: 0.6,
    textDecorationLine: 'underline',
  },
});
