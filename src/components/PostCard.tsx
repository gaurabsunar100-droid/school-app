import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatDueBadge, formatRelativeOrDate } from '@/lib/dates';
import { categoryTheme, colors, contentTypeMeta, radius } from '@/theme/tokens';
import type { Post } from '@/types/database';
import { formatClassLabel } from '@/types/database';

interface PostCardProps {
  post: Post;
  onPress: () => void;
  showClassBadge?: boolean;
}

export function PostCard({ post, onPress, showClassBadge = true }: PostCardProps) {
  const cat = categoryTheme[post.category];
  const typeInfo = contentTypeMeta[post.content_type];
  const dueBadge = post.category === 'homework' ? formatDueBadge(post.due_date) : null;
  const attachment = post.post_attachments?.[0] ?? null;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.topRow}>
        <View style={styles.badgesRow}>
          <View
            style={[
              styles.badge,
              { backgroundColor: cat.softBg, borderColor: cat.border },
            ]}
          >
            <Ionicons name={cat.icon} size={13} color={cat.accent} />
            <Text style={[styles.badgeText, { color: cat.accent }]}>{cat.label}</Text>
          </View>

          {showClassBadge ? (
            <View style={styles.neutralBadge}>
              <Text style={styles.neutralBadgeText}>{formatClassLabel(post.class_id)}</Text>
            </View>
          ) : null}

          <View style={styles.neutralBadge}>
            <Ionicons name={typeInfo.icon} size={13} color={colors.textSecondary} />
            <Text style={styles.neutralBadgeText}>{typeInfo.label}</Text>
          </View>
        </View>

        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {post.title}
      </Text>

      {post.category === 'homework' ? (
        <View style={styles.homeworkBox}>
          <View style={styles.homeworkHeader}>
            <Ionicons name="clipboard-outline" size={15} color={colors.warning} />
            <Text style={styles.homeworkLabel}>Homework Instructions</Text>
          </View>
          <Text style={styles.bodyPreview} numberOfLines={3}>
            {post.body || 'Open to view assignment details and attached materials.'}
          </Text>
          <View
            style={[
              styles.dueChip,
              dueBadge?.isOverdue
                ? styles.dueChipOverdue
                : dueBadge
                ? styles.dueChipActive
                : styles.dueChipNeutral,
            ]}
          >
            <Ionicons
              name="calendar-outline"
              size={14}
              color={
                dueBadge?.isOverdue
                  ? colors.danger
                  : dueBadge
                  ? colors.warning
                  : colors.textSecondary
              }
            />
            <Text
              style={[
                styles.dueText,
                dueBadge?.isOverdue && { color: colors.danger },
              ]}
            >
              {dueBadge ? dueBadge.label : 'No due date set'}
            </Text>
          </View>
        </View>
      ) : post.body ? (
        <Text style={styles.bodyPreview} numberOfLines={3}>
          {post.body}
        </Text>
      ) : null}

      {attachment ? (
        <View style={styles.attachmentRow}>
          <Ionicons name={typeInfo.icon} size={15} color={colors.primaryDark} />
          <Text style={styles.attachmentName} numberOfLines={1}>
            {attachment.file_name}
          </Text>
        </View>
      ) : null}

      <View style={styles.footerRow}>
        <Text style={styles.metaText}>By {post.author_name || 'Teacher'}</Text>
        <Text style={styles.metaText}>{formatRelativeOrDate(post.created_at)}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
    shadowColor: '#1C2630',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  cardPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.995 }],
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  neutralBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  neutralBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  title: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
    color: colors.text,
  },
  bodyPreview: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.textSecondary,
  },
  homeworkBox: {
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    padding: 12,
    gap: 8,
  },
  homeworkHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  homeworkLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    color: colors.warning,
  },
  dueChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
  },
  dueChipActive: {
    backgroundColor: colors.warningSoft,
  },
  dueChipOverdue: {
    backgroundColor: colors.dangerSoft,
  },
  dueChipNeutral: {
    backgroundColor: colors.surfaceMuted,
  },
  dueText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.warning,
  },
  attachmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  attachmentName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.primaryDark,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceMuted,
  },
  metaText: {
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: '500',
  },
});
