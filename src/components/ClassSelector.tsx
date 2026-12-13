import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '@/theme/tokens';
import { CLASS_LIST } from '@/types/database';

interface ClassSelectorProps {
  mode: 'single' | 'multiple';
  selectedIds: number[];
  onChange: (nextIds: number[]) => void;
  availableIds?: number[];
  disabled?: boolean;
}

export function ClassSelector({
  mode,
  selectedIds,
  onChange,
  availableIds,
  disabled = false,
}: ClassSelectorProps) {
  const classes = availableIds
    ? CLASS_LIST.filter((c) => availableIds.includes(c.id))
    : CLASS_LIST;

  function toggleClass(id: number) {
    if (disabled) return;
    if (mode === 'single') {
      onChange([id]);
      return;
    }
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((item) => item !== id));
    } else {
      onChange([...selectedIds, id].sort((a, b) => a - b));
    }
  }

  return (
    <View style={styles.grid}>
      {classes.map((cls) => {
        const selected = selectedIds.includes(cls.id);
        return (
          <Pressable
            key={cls.id}
            accessibilityRole={mode === 'single' ? 'radio' : 'checkbox'}
            accessibilityState={{ selected, checked: selected, disabled }}
            onPress={() => toggleClass(cls.id)}
            style={({ pressed }) => [
              styles.chip,
              selected && styles.chipSelected,
              pressed && !disabled && styles.chipPressed,
              disabled && styles.chipDisabled,
            ]}
          >
            <Ionicons
              name={
                selected
                  ? mode === 'single'
                    ? 'radio-button-on'
                    : 'checkbox'
                  : mode === 'single'
                  ? 'radio-button-off'
                  : 'square-outline'
              }
              size={18}
              color={selected ? colors.surface : colors.textSecondary}
            />
            <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
              {cls.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipPressed: {
    opacity: 0.85,
  },
  chipDisabled: {
    opacity: 0.6,
  },
  chipText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  chipTextSelected: {
    color: colors.surface,
  },
});
