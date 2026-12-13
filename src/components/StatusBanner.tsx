import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '@/theme/tokens';

interface StatusBannerProps {
  tone: 'error' | 'success' | 'info' | 'warning';
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

const toneMap = {
  error: {
    bg: colors.dangerSoft,
    border: colors.dangerBorder,
    text: colors.danger,
    icon: 'alert-circle' as const,
  },
  success: {
    bg: colors.successSoft,
    border: colors.successBorder,
    text: colors.success,
    icon: 'checkmark-circle' as const,
  },
  warning: {
    bg: colors.warningSoft,
    border: colors.warningBorder,
    text: colors.warning,
    icon: 'time' as const,
  },
  info: {
    bg: colors.primarySoft,
    border: colors.primaryBorder,
    text: colors.primaryDark,
    icon: 'information-circle' as const,
  },
};

export function StatusBanner({
  tone,
  message,
  actionLabel,
  onAction,
}: StatusBannerProps) {
  const palette = toneMap[tone];
  return (
    <View
      style={[
        styles.container,
        { backgroundColor: palette.bg, borderColor: palette.border },
      ]}
    >
      <Ionicons name={palette.icon} size={20} color={palette.text} style={styles.icon} />
      <Text style={[styles.message, { color: palette.text }]}>{message}</Text>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          style={[styles.actionBtn, { borderColor: palette.border }]}
        >
          <Text style={[styles.actionText, { color: palette.text }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  icon: {
    flexShrink: 0,
  },
  message: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  actionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    borderWidth: 1,
    backgroundColor: colors.surface,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
