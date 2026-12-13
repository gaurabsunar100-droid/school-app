import { Ionicons } from '@expo/vector-icons';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PostCard } from '@/components/PostCard';
import { StatusBanner } from '@/components/StatusBanner';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/useResponsive';
import { fetchPosts } from '@/lib/api';
import { categoryTheme, colors, radius } from '@/theme/tokens';
import type { Post, PostCategory } from '@/types/database';
import { formatClassLabel } from '@/types/database';

const TABS: PostCategory[] = ['homework', 'notes', 'news'];

export default function DashboardScreen() {
  const router = useRouter();
  const { session, profile, teacherClassIds, loading: authLoading, signOut } = useAuth();
  const { isPhone, isWide, contentMaxWidth, columns } = useResponsive();

  const [activeTab, setActiveTab] = useState<PostCategory>('homework');
  const [selectedTeacherClass, setSelectedTeacherClass] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [posts, setPosts] = useState<Post[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadPosts = useCallback(
    async (isRefresh = false) => {
      if (!profile) return;
      try {
        setErrorMsg(null);
        if (isRefresh) {
          setRefreshing(true);
        } else {
          setLoadingPosts(true);
        }

        const classFilter =
          profile.role === 'student'
            ? profile.student_class_id
            : selectedTeacherClass;

        const data = await fetchPosts({
          category: activeTab,
          classId: classFilter,
        });
        setPosts(data);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Could not load class posts right now.'
        );
      } finally {
        setLoadingPosts(false);
        setRefreshing(false);
      }
    },
    [activeTab, profile, selectedTeacherClass]
  );

  useFocusEffect(
    useCallback(() => {
      if (profile) {
        void loadPosts(false);
      }
    }, [loadPosts, profile])
  );

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.body.toLowerCase().includes(q) ||
        p.author_name.toLowerCase().includes(q)
    );
  }, [posts, searchQuery]);

  if (!authLoading && !session) {
    return <Redirect href="/(auth)" />;
  }

  if (!authLoading && session && !profile) {
    return <Redirect href="/onboarding" />;
  }

  if (!profile) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const isTeacher = profile.role === 'teacher';
  const roleSummary = isTeacher
    ? `Teacher · ${
        teacherClassIds.length > 0
          ? teacherClassIds.map((id) => formatClassLabel(id)).join(', ')
          : 'No classes'
      }`
    : `Student · ${formatClassLabel(profile.student_class_id)}`;

  const activeCategoryMeta = categoryTheme[activeTab];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadPosts(true)}
            tintColor={colors.primary}
          />
        }
      >
        <View style={[styles.container, { maxWidth: contentMaxWidth }]}>
          {/* Top Header */}
          <View style={styles.headerCard}>
            <View style={styles.headerTopRow}>
              <View style={styles.brandGroup}>
                <View style={styles.logoBadge}>
                  <Text style={styles.logoText}>M</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.greeting} numberOfLines={1}>
                    Hi, {profile.full_name || 'Learner'}
                  </Text>
                  <Text style={styles.roleSummary} numberOfLines={2}>
                    Mild · {roleSummary}
                  </Text>
                </View>
              </View>

              <View style={styles.headerActions}>
                <Pressable
                  onPress={() => router.push('/onboarding')}
                  style={styles.iconBtn}
                  accessibilityLabel="Class and profile settings"
                >
                  <Ionicons name="settings-outline" size={18} color={colors.text} />
                  {!isPhone ? <Text style={styles.iconBtnText}>Classes</Text> : null}
                </Pressable>

                <Pressable
                  onPress={() => void loadPosts(true)}
                  style={styles.iconBtn}
                  accessibilityLabel="Refresh posts"
                >
                  <Ionicons name="refresh-outline" size={18} color={colors.text} />
                </Pressable>

                <Pressable
                  onPress={() => void signOut()}
                  style={styles.iconBtn}
                  accessibilityLabel="Sign out"
                >
                  <Ionicons name="log-out-outline" size={18} color={colors.danger} />
                  {!isPhone ? (
                    <Text style={[styles.iconBtnText, { color: colors.danger }]}>
                      Sign Out
                    </Text>
                  ) : null}
                </Pressable>
              </View>
            </View>

            {/* Primary Category Switch Tabs: Homework | Notes | News */}
            <View style={styles.tabBar}>
              {TABS.map((tab) => {
                const meta = categoryTheme[tab];
                const isActive = activeTab === tab;
                return (
                  <Pressable
                    key={tab}
                    onPress={() => setActiveTab(tab)}
                    style={[
                      styles.tabBtn,
                      isActive && {
                        backgroundColor: meta.softBg,
                        borderColor: meta.accent,
                      },
                    ]}
                  >
                    <Ionicons
                      name={meta.icon}
                      size={18}
                      color={isActive ? meta.accent : colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.tabText,
                        isActive && { color: meta.accent, fontWeight: '800' },
                      ]}
                    >
                      {meta.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Teacher Action Bar + Class Filter */}
          <View style={[styles.toolbar, isWide && styles.toolbarWide]}>
            <View style={styles.searchWrap}>
              <Ionicons name="search-outline" size={18} color={colors.textMuted} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={`Search ${activeCategoryMeta.label.toLowerCase()}...`}
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
              />
              {searchQuery ? (
                <Pressable onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>

            {isTeacher ? (
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/create-post',
                    params: {
                      category: activeTab,
                      ...(selectedTeacherClass
                        ? { classId: String(selectedTeacherClass) }
                        : {}),
                    },
                  })
                }
                style={({ pressed }) => [
                  styles.publishBtn,
                  pressed && { opacity: 0.9 },
                ]}
              >
                <Ionicons name="add-circle-outline" size={20} color={colors.surface} />
                <Text style={styles.publishBtnText}>
                  Publish {activeCategoryMeta.shortLabel}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {/* Multi-class filter pills for teachers */}
          {isTeacher && teacherClassIds.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              <Pressable
                onPress={() => setSelectedTeacherClass(null)}
                style={[
                  styles.filterChip,
                  selectedTeacherClass === null && styles.filterChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    selectedTeacherClass === null && styles.filterChipTextActive,
                  ]}
                >
                  All My Classes
                </Text>
              </Pressable>
              {teacherClassIds.map((classId) => {
                const selected = selectedTeacherClass === classId;
                return (
                  <Pressable
                    key={classId}
                    onPress={() => setSelectedTeacherClass(classId)}
                    style={[
                      styles.filterChip,
                      selected && styles.filterChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        selected && styles.filterChipTextActive,
                      ]}
                    >
                      {formatClassLabel(classId)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {/* Error State */}
          {errorMsg ? (
            <StatusBanner
              tone="error"
              message={errorMsg}
              actionLabel="Retry"
              onAction={() => void loadPosts(false)}
            />
          ) : null}

          {/* Loading State */}
          {loadingPosts ? (
            <View style={styles.stateCard}>
              <ActivityIndicator size="large" color={activeCategoryMeta.accent} />
              <Text style={styles.stateTitle}>
                Loading {activeCategoryMeta.label}...
              </Text>
              <Text style={styles.stateSubtitle}>
                Fetching posts for your classroom.
              </Text>
            </View>
          ) : filteredPosts.length === 0 ? (
            /* Empty State */
            <View style={styles.stateCard}>
              <View
                style={[
                  styles.emptyIconCircle,
                  { backgroundColor: activeCategoryMeta.softBg },
                ]}
              >
                <Ionicons
                  name={activeCategoryMeta.icon}
                  size={28}
                  color={activeCategoryMeta.accent}
                />
              </View>
              <Text style={styles.stateTitle}>
                {searchQuery
                  ? 'No matching posts found'
                  : activeCategoryMeta.emptyTitle}
              </Text>
              <Text style={styles.stateSubtitle}>
                {searchQuery
                  ? 'Try clearing your search or switching tabs.'
                  : isTeacher
                  ? `Share ${activeCategoryMeta.label.toLowerCase()} with your students using Publish ${activeCategoryMeta.shortLabel}.`
                  : activeCategoryMeta.emptySubtitle}
              </Text>
              {isTeacher && !searchQuery ? (
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/create-post',
                      params: { category: activeTab },
                    })
                  }
                  style={styles.emptyActionBtn}
                >
                  <Ionicons name="add" size={18} color={colors.surface} />
                  <Text style={styles.emptyActionText}>
                    Create {activeCategoryMeta.shortLabel}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            /* Posts Grid */
            <View style={columns === 2 ? styles.gridTwoCol : styles.gridOneCol}>
              {filteredPosts.map((post) => (
                <View
                  key={post.id}
                  style={columns === 2 ? styles.colItem : styles.fullItem}
                >
                  <PostCard
                    post={post}
                    showClassBadge={isTeacher}
                    onPress={() => router.push(`/post/${post.id}`)}
                  />
                </View>
              ))}
            </View>
          )}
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
  loadingScreen: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  container: {
    width: '100%',
    alignSelf: 'center',
    gap: 16,
  },
  headerCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 14,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  logoBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.surface,
  },
  greeting: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  roleSummary: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  iconBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  tabBar: {
    flexDirection: 'row',
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 46,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  toolbar: {
    gap: 10,
  },
  toolbarWide: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: colors.text,
    paddingVertical: 8,
  },
  publishBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    paddingHorizontal: 18,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  publishBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.surface,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  filterChipActive: {
    backgroundColor: colors.text,
    borderColor: colors.text,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  filterChipTextActive: {
    color: colors.surface,
  },
  stateCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 32,
    alignItems: 'center',
    gap: 10,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  stateTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  stateSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 420,
  },
  emptyActionBtn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: radius.md,
  },
  emptyActionText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.surface,
  },
  gridOneCol: {
    gap: 12,
  },
  gridTwoCol: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  fullItem: {
    width: '100%',
  },
  colItem: {
    width: '48.8%',
  },
});
