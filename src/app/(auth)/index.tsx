import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ClassSelector } from '@/components/ClassSelector';
import { StatusBanner } from '@/components/StatusBanner';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/useResponsive';
import { saveUserProfileAndClasses } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { colors, radius } from '@/theme/tokens';
import type { UserRole } from '@/types/database';

type AuthMode = 'signin' | 'signup';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getSignInErrorMessage(message: string) {
  if (message === 'Invalid login credentials') {
    return 'Email or password is incorrect. Check your details, or choose Create Account if you are new to Mild.';
  }
  return message;
}

export default function AuthScreen() {
  const router = useRouter();
  const { session, profile, refreshProfile } = useAuth();
  const { isWide } = useResponsive();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [role, setRole] = useState<UserRole>('student');
  const [studentClassIds, setStudentClassIds] = useState<number[]>([]);
  const [teacherClassIds, setTeacherClassIds] = useState<number[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (session && profile) {
    return <Redirect href="/(app)" />;
  }

  if (session && !profile) {
    return <Redirect href="/onboarding" />;
  }

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setErrorMsg(null);
    setSuccessMsg(null);
  }

  function validateForm(): string | null {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_RE.test(trimmedEmail)) {
      return 'Please enter a valid email address.';
    }
    if (!password || password.length < 6) {
      return 'Password must be at least 6 characters long.';
    }
    if (mode === 'signup') {
      if (!fullName.trim()) {
        return 'Please enter your full name.';
      }
      if (role === 'student' && studentClassIds.length !== 1) {
        return 'Students must select one class (Class 1 through Class 7).';
      }
      if (role === 'teacher' && teacherClassIds.length === 0) {
        return 'Teachers must select at least one class they teach (Class 1 through Class 7).';
      }
    }
    return null;
  }

  async function handleSubmit() {
    setErrorMsg(null);
    setSuccessMsg(null);

    const validationError = validateForm();
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    const cleanEmail = email.trim().toLowerCase();

    try {
      setSubmitting(true);

      if (mode === 'signin') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error) {
          setErrorMsg(getSignInErrorMessage(error.message));
          return;
        }

        if (data.session) {
          setSuccessMsg('Welcome back! Opening your Mild classroom...');
          await refreshProfile();
          router.replace('/');
        }
      } else {
        const studentClassId = role === 'student' ? studentClassIds[0] : null;
        const selectedTeacherClasses = role === 'teacher' ? teacherClassIds : [];

        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              role,
              student_class_id: studentClassId,
              teacher_class_ids: selectedTeacherClasses,
            },
          },
        });

        if (error) {
          setErrorMsg(error.message);
          return;
        }

        if (data.session && data.user) {
          // Ensure profile and teacher_classes exist even if trigger lagged
          await saveUserProfileAndClasses({
            userId: data.user.id,
            fullName: fullName.trim(),
            role,
            studentClassId,
            teacherClassIds: selectedTeacherClasses,
          });
          await refreshProfile();
          setSuccessMsg('Account created! Taking you to your Mild dashboard...');
          router.replace('/(app)');
        } else {
          setSuccessMsg(
            'Account created! Please check your email to confirm your address, then sign in here.'
          );
          setMode('signin');
          setPassword('');
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <Image
        source={require('../../../assets/developer-background.png')}
        style={StyleSheet.absoluteFill}
        resizeMode={isWide ? 'contain' : 'cover'}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            isWide && styles.scrollContentWide,
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.shell, isWide && styles.shellWide]}>
            <View style={[styles.heroCol, isWide && styles.heroColWide]}>
              <View style={styles.brandRow}>
                <View style={styles.logoBadge}>
                  <Text style={styles.logoText}>M</Text>
                </View>
                <View>
                  <Text style={styles.brandName}>Mild</Text>
                  <Text style={styles.brandTag}>Classes 1 – 7 Learning Space</Text>
                </View>
              </View>

              <Text style={styles.heroHeadline}>
                Calm, organized learning for every classroom.
              </Text>
              <Text style={styles.heroSub}>
                Homework with clear due dates, lesson notes with video & audio, and
                class news—tailored to your class.
              </Text>

              <View style={styles.featureList}>
                <View style={styles.featureItem}>
                  <View style={[styles.featureDot, { backgroundColor: '#FEF6E7' }]}>
                    <Ionicons name="book-outline" size={18} color="#B45309" />
                  </View>
                  <Text style={styles.featureText}>
                    Homework instructions and due dates at a glance
                  </Text>
                </View>
                <View style={styles.featureItem}>
                  <View style={[styles.featureDot, { backgroundColor: '#EDF3FE' }]}>
                    <Ionicons name="videocam-outline" size={18} color="#2B5EC4" />
                  </View>
                  <Text style={styles.featureText}>
                    Video, audio, text, and document study notes
                  </Text>
                </View>
                <View style={styles.featureItem}>
                  <View style={[styles.featureDot, { backgroundColor: '#FDF0F4' }]}>
                    <Ionicons name="megaphone-outline" size={18} color="#B83D5E" />
                  </View>
                  <Text style={styles.featureText}>
                    Class announcements just for Classes 1 to 7
                  </Text>
                </View>
              </View>
            </View>

            <View style={[styles.formCard, isWide && styles.formCardWide]}>
              <View style={styles.modeSwitch}>
                <Pressable
                  onPress={() => switchMode('signin')}
                  style={[
                    styles.modeTab,
                    mode === 'signin' && styles.modeTabActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.modeTabText,
                      mode === 'signin' && styles.modeTabTextActive,
                    ]}
                  >
                    Sign In
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => switchMode('signup')}
                  style={[
                    styles.modeTab,
                    mode === 'signup' && styles.modeTabActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.modeTabText,
                      mode === 'signup' && styles.modeTabTextActive,
                    ]}
                  >
                    Create Account
                  </Text>
                </Pressable>
              </View>

              {errorMsg ? <StatusBanner tone="error" message={errorMsg} /> : null}
              {successMsg ? <StatusBanner tone="success" message={successMsg} /> : null}

              {mode === 'signup' ? (
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Full Name</Text>
                  <TextInput
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder="e.g., Maya Patel"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="words"
                    style={styles.input}
                  />
                </View>
              ) : null}

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Email</Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@school.edu"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                  style={styles.input}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Password</Text>
                <View style={styles.passwordWrap}>
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder={
                      mode === 'signup' ? 'At least 6 characters' : 'Your password'
                    }
                    placeholderTextColor={colors.textMuted}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    style={[styles.input, styles.passwordInput]}
                  />
                  <Pressable
                    onPress={() => setShowPassword((prev) => !prev)}
                    style={styles.eyeBtn}
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color={colors.textSecondary}
                    />
                  </Pressable>
                </View>
              </View>

              {mode === 'signup' ? (
                <>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.label}>I am a</Text>
                    <View style={styles.roleRow}>
                      <Pressable
                        onPress={() => setRole('student')}
                        style={[
                          styles.roleCard,
                          role === 'student' && styles.roleCardActive,
                        ]}
                      >
                        <Ionicons
                          name="school-outline"
                          size={24}
                          color={role === 'student' ? colors.primary : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.roleTitle,
                            role === 'student' && styles.roleTitleActive,
                          ]}
                        >
                          Student
                        </Text>
                        <Text style={styles.roleDesc}>Join your class</Text>
                      </Pressable>

                      <Pressable
                        onPress={() => setRole('teacher')}
                        style={[
                          styles.roleCard,
                          role === 'teacher' && styles.roleCardActive,
                        ]}
                      >
                        <Ionicons
                          name="easel-outline"
                          size={24}
                          color={role === 'teacher' ? colors.primary : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.roleTitle,
                            role === 'teacher' && styles.roleTitleActive,
                          ]}
                        >
                          Teacher
                        </Text>
                        <Text style={styles.roleDesc}>Publish to classes</Text>
                      </Pressable>
                    </View>
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.label}>
                      {role === 'student'
                        ? 'Select Your Class (Required)'
                        : 'Select Classes You Teach (One or More)'}
                    </Text>
                    <ClassSelector
                      mode={role === 'student' ? 'single' : 'multiple'}
                      selectedIds={role === 'student' ? studentClassIds : teacherClassIds}
                      onChange={
                        role === 'student' ? setStudentClassIds : setTeacherClassIds
                      }
                    />
                  </View>
                </>
              ) : null}

              <Pressable
                onPress={() => void handleSubmit()}
                disabled={submitting}
                style={({ pressed }) => [
                  styles.submitBtn,
                  submitting && styles.submitBtnDisabled,
                  pressed && !submitting && { opacity: 0.9 },
                ]}
              >
                {submitting ? (
                  <ActivityIndicator color={colors.surface} />
                ) : (
                  <Text style={styles.submitText}>
                    {mode === 'signin' ? 'Sign In to Mild' : 'Create Mild Account'}
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#D9D9D9',
  },
  scrollContent: {
    flexGrow: 1,
    padding: 20,
    justifyContent: 'center',
  },
  scrollContentWide: {
    paddingHorizontal: 36,
    paddingVertical: 40,
  },
  shell: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    gap: 24,
  },
  shellWide: {
    maxWidth: 1020,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 40,
  },
  heroCol: {
    gap: 14,
  },
  heroColWide: {
    flex: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.surface,
  },
  brandName: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.text,
  },
  brandTag: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  heroHeadline: {
    fontSize: 28,
    lineHeight: 35,
    fontWeight: '800',
    color: colors.text,
  },
  heroSub: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
  },
  featureList: {
    gap: 10,
    marginTop: 6,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  featureDot: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
    fontWeight: '500',
  },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    gap: 16,
    shadowColor: '#1C2630',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 2,
  },
  formCardWide: {
    flex: 1.1,
    padding: 26,
  },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: 4,
    gap: 4,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.sm,
    alignItems: 'center',
  },
  modeTabActive: {
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  modeTabText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  modeTabTextActive: {
    color: colors.text,
    fontWeight: '700',
  },
  fieldGroup: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  input: {
    minHeight: 46,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.bg,
  },
  passwordWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  passwordInput: {
    paddingRight: 46,
  },
  eyeBtn: {
    position: 'absolute',
    right: 10,
    padding: 8,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 12,
  },
  roleCard: {
    flex: 1,
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    gap: 4,
  },
  roleCardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  roleTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginTop: 4,
  },
  roleTitleActive: {
    color: colors.primaryDark,
  },
  roleDesc: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  submitBtn: {
    minHeight: 50,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  submitBtnDisabled: {
    opacity: 0.65,
  },
  submitText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.surface,
  },
});
