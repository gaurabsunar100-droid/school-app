import { Redirect } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBanner } from '@/components/StatusBanner';
import { useAuth } from '@/context/AuthContext';
import { colors, radius } from '@/theme/tokens';

export default function IndexRoute() {
  const { session, profile, teacherClassIds, loading, profileError, refreshProfile, signOut } =
    useAuth();

  if (loading) {
    return (
      <View style={styles.center}>
        <View style={styles.logoBadge}>
          <Text style={styles.logoLetter}>M</Text>
        </View>
        <Text style={styles.brand}>Mild</Text>
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 12 }} />
        <Text style={styles.hint}>Loading your classroom...</Text>
      </View>
    );
  }

  if (!session) {
    return <Redirect href="/(auth)" />;
  }

  if (profileError) {
    return (
      <View style={styles.center}>
        <View style={styles.errorBox}>
          <StatusBanner
            tone="error"
            message={profileError}
            actionLabel="Retry"
            onAction={() => void refreshProfile()}
          />
          <Pressable onPress={() => void signOut()} style={styles.signOutBtn}>
            <Text style={styles.signOutText}>Sign out</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (!profile) {
    return <Redirect href="/onboarding" />;
  }

  if (profile.role === 'teacher' && teacherClassIds.length === 0) {
    return <Redirect href="/onboarding" />;
  }

  if (profile.role === 'student' && !profile.student_class_id) {
    return <Redirect href="/onboarding" />;
  }

  return <Redirect href="/(app)" />;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  logoBadge: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoLetter: {
    color: colors.surface,
    fontSize: 30,
    fontWeight: '800',
  },
  brand: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
  },
  hint: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  errorBox: {
    width: '100%',
    maxWidth: 440,
    gap: 12,
  },
  signOutBtn: {
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  signOutText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
});
