import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { saveUserProfileAndClasses } from '@/lib/api';
import { colors, radius } from '@/theme/tokens';
import type { UserRole } from '@/types/database';

export default function OnboardingScreen() {
  const router = useRouter();
  const { user, profile, teacherClassIds: existingTeacherClasses, refreshProfile, signOut } =
    useAuth();

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [role, setRole] = useState<UserRole>(profile?.role ?? 'student');
  const [studentClassIds, setStudentClassIds] = useState<number[]>(
    profile?.student_class_id ? [profile.student_class_id] : []
  );
  const [teacherClassIds, setTeacherClassIds] = useState<number[]>(
    existingTeacherClasses
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name);
      setRole(profile.role);
      setStudentClassIds(profile.student_class_id ? [profile.student_class_id] : []);
    }
    if (existingTeacherClasses.length > 0) {
      setTeacherClassIds(existingTeacherClasses);
    }
  }, [profile, existingTeacherClasses]);

  if (!user) {
    return <Redirect href="/(auth)" />;
  }

  const roleLocked = Boolean(profile?.role);

  async function handleSave() {
    if (!user) return;
    setErrorMsg(null);

    if (!fullName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (role === 'student' && studentClassIds.length !== 1) {
      setErrorMsg('Please choose your class (Class 1 through Class 7).');
      return;
    }
    if (role === 'teacher' && teacherClassIds.length === 0) {
      setErrorMsg('Please select at least one class you teach.');
      return;
    }

    try {
      setSaving(true);
      await saveUserProfileAndClasses({
        userId: user.id,
        fullName: fullName.trim(),
        role,
        studentClassId: role === 'student' ? studentClassIds[0] : null,
        teacherClassIds: role === 'teacher' ? teacherClassIds : [],
      });
      await refreshProfile();
      router.replace('/(app)');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save profile settings.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.title}>
                {profile ? 'Class & Profile Settings' : 'Finish Setting Up Mild'}
              </Text>
              <Text style={styles.subtitle}>
                {profile
                  ? 'Update your display name or class assignment.'
                  : 'Choose your role and class so we show the right materials.'}
              </Text>
            </View>
            <Pressable onPress={() => void signOut()} style={styles.signOutPill}>
              <Text style={styles.signOutText}>Sign Out</Text>
            </Pressable>
          </View>

          {errorMsg ? <StatusBanner tone="error" message={errorMsg} /> : null}

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Full Name</Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Your name"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              Role {roleLocked ? '(locked after registration)' : ''}
            </Text>
            <View style={styles.roleRow}>
              <Pressable
                disabled={roleLocked}
                onPress={() => setRole('student')}
                style={[
                  styles.roleCard,
                  role === 'student' && styles.roleCardActive,
                  roleLocked && role !== 'student' && { opacity: 0.45 },
                ]}
              >
                <Ionicons
                  name="school-outline"
                  size={22}
                  color={role === 'student' ? colors.primary : colors.textSecondary}
                />
                <Text style={styles.roleTitle}>Student</Text>
              </Pressable>
              <Pressable
                disabled={roleLocked}
                onPress={() => setRole('teacher')}
                style={[
                  styles.roleCard,
                  role === 'teacher' && styles.roleCardActive,
                  roleLocked && role !== 'teacher' && { opacity: 0.45 },
                ]}
              >
                <Ionicons
                  name="easel-outline"
                  size={22}
                  color={role === 'teacher' ? colors.primary : colors.textSecondary}
                />
                <Text style={styles.roleTitle}>Teacher</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              {role === 'student'
                ? 'Your Class (Class 1 – 7)'
                : 'Classes You Teach (Class 1 – 7)'}
            </Text>
            <ClassSelector
              mode={role === 'student' ? 'single' : 'multiple'}
              selectedIds={role === 'student' ? studentClassIds : teacherClassIds}
              onChange={role === 'student' ? setStudentClassIds : setTeacherClassIds}
            />
          </View>

          <View style={styles.actions}>
            {profile ? (
              <Pressable
                onPress={() => router.back()}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={() => void handleSave()}
              disabled={saving}
              style={[styles.saveBtn, saving && { opacity: 0.65 }]}
            >
              {saving ? (
                <ActivityIndicator color={colors.surface} />
              ) : (
                <Text style={styles.saveText}>Save & Continue</Text>
              )}
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scrollContent: {
    flexGrow: 1,
    padding: 20,
    justifyContent: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 580,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    gap: 18,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 4,
  },
  signOutPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  signOutText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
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
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.bg,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 12,
  },
  roleCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  roleCardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  roleTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
  },
  cancelBtn: {
    paddingHorizontal: 18,
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  saveBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.surface,
  },
});
