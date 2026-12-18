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
import { AlertCircle, ArrowLeft, Disc3 } from 'lucide-react-native';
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

    if (
      !username.trim() ||
      !fullName.trim() ||
      !email.trim() ||
      !phone.trim() ||
      !password
    ) {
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
          { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 36 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            style={styles.backBtn}
          >
            <ArrowLeft size={24} color={palette.fg} />
          </Pressable>
        </View>

        <View style={styles.heroHeader}>
          <View style={[styles.logoBadge, { backgroundColor: palette.brand }]}>
            <Disc3 size={28} color={palette.onBrand} strokeWidth={2.4} />
          </View>
          <Text style={[styles.title, { color: palette.fg }]}>
            {mode === 'login' ? t.signInTitle : t.registerTitle}
          </Text>
          <Text style={[styles.subtitle, { color: palette.muted }]}>
            {t.subtitle}
          </Text>
        </View>

        {/* Clean Spotify Pill Switcher */}
        <View style={styles.modeRow}>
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
                  styles.modePill,
                  {
                    backgroundColor: active
                      ? palette.fg
                      : palette.surfaceElevated,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.modeText,
                    { color: active ? palette.bg : palette.fg },
                  ]}
                >
                  {tab === 'login' ? t.signInTab : t.registerTab}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.form}>
          {error && (
            <View
              style={[
                styles.errorBox,
                {
                  backgroundColor: palette.dangerSoft,
                  borderColor: palette.dangerBorder,
                },
              ]}
            >
              <AlertCircle size={16} color={palette.danger} />
              <Text style={[styles.errorText, { color: palette.danger }]}>
                {error}
              </Text>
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

          {/* Spotify Signature Green Primary CTA */}
          <Pressable
            onPress={() => void handleSubmit()}
            disabled={submitting}
            style={({ pressed }) => [
              styles.submitBtn,
              {
                backgroundColor: palette.brand,
                opacity: submitting ? 0.6 : pressed ? 0.88 : 1,
              },
            ]}
          >
            <Text style={[styles.submitText, { color: palette.onBrand }]}>
              {mode === 'login' ? t.signInSubmit : t.registerSubmit}
            </Text>
          </Pressable>

          {/* Spotify Outlined Secondary Pill */}
          <Pressable
            onPress={() => router.back()}
            style={[styles.guestBtn, { borderColor: palette.subtle }]}
          >
            <Text style={[styles.guestText, { color: palette.fg }]}>
              {t.guestContinue}
            </Text>
          </Pressable>
        </View>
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
      <Text style={[styles.label, { color: palette.fg }]}>{label}</Text>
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
            backgroundColor: palette.surfaceElevated,
            color: palette.fg,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 24, gap: 22 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    padding: 4,
  },
  heroHeader: {
    alignItems: 'center',
    gap: 10,
    paddingTop: 4,
  },
  logoBadge: {
    width: 52,
    height: 52,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontFamily: FONTS.sansBold,
    fontSize: 28,
    letterSpacing: -0.7,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: FONTS.sans,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 300,
  },
  modeRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
  },
  modePill: {
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderRadius: RADII.pill,
  },
  modeText: {
    fontFamily: FONTS.sansBold,
    fontSize: 13.5,
  },
  form: {
    gap: 14,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  errorText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
    flex: 1,
  },
  field: { gap: 6 },
  label: {
    fontFamily: FONTS.sansBold,
    fontSize: 14,
  },
  input: {
    borderRadius: RADII.xs,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontFamily: FONTS.sans,
    fontSize: 15,
  },
  demoHint: {
    fontFamily: FONTS.sans,
    fontSize: 12.5,
  },
  submitBtn: {
    marginTop: 8,
    borderRadius: RADII.pill,
    paddingVertical: 15,
    alignItems: 'center',
  },
  submitText: {
    fontFamily: FONTS.sansBold,
    fontSize: 15,
  },
  guestBtn: {
    borderRadius: RADII.pill,
    borderWidth: 1,
    paddingVertical: 14,
    alignItems: 'center',
  },
  guestText: {
    fontFamily: FONTS.sansBold,
    fontSize: 14,
  },
});
