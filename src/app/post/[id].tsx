import { Ionicons } from '@expo/vector-icons';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AttachmentViewer } from '@/components/AttachmentViewer';
import { StatusBanner } from '@/components/StatusBanner';
import { useAuth } from '@/context/AuthContext';
import { deletePostWithAttachments, fetchPostById } from '@/lib/api';
import { formatDateTime, formatDueBadge } from '@/lib/dates';
import { categoryTheme, colors, contentTypeMeta, radius } from '@/theme/tokens';
import type { Post } from '@/types/database';
import { formatClassLabel } from '@/types/database';

export default function PostDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, profile, loading: authLoading } = useAuth();

  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadPost = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      setErrorMsg(null);
      const result = await fetchPostById(id);
      if (!result) {
        setErrorMsg('This post could not be found or is not available for your class.');
      }
      setPost(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load post details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadPost();
  }, [loadPost]);

  if (!authLoading && !session) {
    return <Redirect href="/(auth)" />;
  }

  async function performDelete() {
    if (!post) return;
    try {
      setDeleting(true);
      await deletePostWithAttachments(post);
      router.replace('/(app)');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete post.');
      setDeleting(false);
    }
  }

  function handleDeletePress() {
    if (!post) return;
    if (Platform.OS === 'web') {
      const ok =
        typeof window !== 'undefined'
          ? window.confirm('Delete this post and any attached file?')
          : true;
      if (ok) void performDelete();
      return;
    }

    Alert.alert(
      'Delete Post',
      'Are you sure you want to delete this post and any attached file?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => void performDelete() },
      ]
    );
  }

  const isAuthorTeacher =
    profile?.role === 'teacher' && post?.author_id === profile.id;

  const cat = post ? categoryTheme[post.category] : null;
  const typeMeta = post ? contentTypeMeta[post.content_type] : null;
  const dueBadge =
    post && post.category === 'homework' ? formatDueBadge(post.due_date) : null;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.container}>
          <View style={styles.topBar}>
            <Pressable
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace('/(app)')
              }
              style={styles.backBtn}
            >
              <Ionicons name="arrow-back" size={20} color={colors.text} />
              <Text style={styles.backText}>Back to Dashboard</Text>
            </Pressable>

            {isAuthorTeacher && post ? (
              <View style={styles.teacherActions}>
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/create-post',
                      params: { editId: post.id },
                    })
                  }
                  style={styles.editBtn}
                >
                  <Ionicons name="create-outline" size={17} color={colors.primaryDark} />
                  <Text style={styles.editBtnText}>Edit</Text>
                </Pressable>

                <Pressable
                  onPress={handleDeletePress}
                  disabled={deleting}
                  style={styles.deleteBtn}
                >
                  {deleting ? (
                    <ActivityIndicator size="small" color={colors.danger} />
                  ) : (
                    <>
                      <Ionicons name="trash-outline" size={17} color={colors.danger} />
                      <Text style={styles.deleteBtnText}>Delete</Text>
                    </>
                  )}
                </Pressable>
              </View>
            ) : null}
          </View>

          {loading ? (
            <View style={styles.centerCard}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading learning material...</Text>
            </View>
          ) : errorMsg || !post || !cat || !typeMeta ? (
            <View style={styles.centerCard}>
              <StatusBanner
                tone="error"
                message={errorMsg ?? 'Post not found.'}
                actionLabel="Retry"
                onAction={() => void loadPost()}
              />
            </View>
          ) : (
            <View style={styles.card}>
              <View style={styles.badgesRow}>
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: cat.softBg, borderColor: cat.border },
                  ]}
                >
                  <Ionicons name={cat.icon} size={14} color={cat.accent} />
                  <Text style={[styles.badgeText, { color: cat.accent }]}>
                    {cat.label}
                  </Text>
                </View>

                <View style={styles.neutralBadge}>
                  <Text style={styles.neutralBadgeText}>
                    {formatClassLabel(post.class_id)}
                  </Text>
                </View>

                <View style={styles.neutralBadge}>
                  <Ionicons name={typeMeta.icon} size={14} color={colors.textSecondary} />
                  <Text style={styles.neutralBadgeText}>{typeMeta.label}</Text>
                </View>
              </View>

              <Text style={styles.title}>{post.title}</Text>

              <View style={styles.metaRow}>
                <Text style={styles.metaText}>
                  Posted by {post.author_name || 'Teacher'}
                </Text>
                <Text style={styles.metaDot}>·</Text>
                <Text style={styles.metaText}>{formatDateTime(post.created_at)}</Text>
              </View>

              {post.category === 'homework' ? (
                <View style={styles.homeworkPanel}>
                  <View style={styles.homeworkHeaderRow}>
                    <View style={styles.homeworkTitleGroup}>
                      <Ionicons name="clipboard-outline" size={18} color={colors.warning} />
                      <Text style={styles.homeworkPanelTitle}>
                        Homework Instructions & Due Date
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.duePill,
                        dueBadge?.isOverdue && styles.duePillOverdue,
                      ]}
                    >
                      <Ionicons
                        name="calendar-outline"
                        size={14}
                        color={dueBadge?.isOverdue ? colors.danger : colors.warning}
                      />
                      <Text
                        style={[
                          styles.duePillText,
                          dueBadge?.isOverdue && { color: colors.danger },
                        ]}
                      >
                        {dueBadge ? dueBadge.label : 'No due date set'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.bodyText}>
                    {post.body || 'No extra written instructions were provided.'}
                  </Text>
                </View>
              ) : (
                <View style={styles.bodyPanel}>
                  <Text style={styles.bodyText}>
                    {post.body || 'No description provided.'}
                  </Text>
                </View>
              )}

              {(post.post_attachments ?? []).length > 0 ? (
                <View style={styles.attachmentsSection}>
                  <Text style={styles.sectionHeading}>Attached Material</Text>
                  {(post.post_attachments ?? []).map((att) => (
                    <AttachmentViewer key={att.id} attachment={att} />
                  ))}
                </View>
              ) : null}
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
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  container: {
    width: '100%',
    maxWidth: 820,
    alignSelf: 'center',
    gap: 14,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  backText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  teacherActions: {
    flexDirection: 'row',
    gap: 8,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  editBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  deleteBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.danger,
  },
  centerCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 28,
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    gap: 14,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  neutralBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  neutralBadgeText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  title: {
    fontSize: 24,
    lineHeight: 31,
    fontWeight: '800',
    color: colors.text,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  metaDot: {
    fontSize: 13,
    color: colors.textMuted,
  },
  homeworkPanel: {
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    padding: 16,
    gap: 12,
  },
  homeworkHeaderRow: {
    gap: 8,
  },
  homeworkTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  homeworkPanelTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.warning,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  duePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: colors.warningSoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.sm,
  },
  duePillOverdue: {
    backgroundColor: colors.dangerSoft,
  },
  duePillText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.warning,
  },
  bodyPanel: {
    paddingTop: 4,
  },
  bodyText: {
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
  attachmentsSection: {
    gap: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
});
