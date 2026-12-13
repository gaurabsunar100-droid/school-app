import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import {
  createPostWithOptionalAttachment,
  fetchPostById,
  updatePostWithOptionalAttachment,
} from '@/lib/api';
import {
  formatBytes,
  makePresetDueInput,
  parseDueDateInput,
  toDueInputValue,
} from '@/lib/dates';
import { categoryTheme, colors, contentTypeMeta, radius } from '@/theme/tokens';
import type { ContentType, PostAttachment, PostCategory } from '@/types/database';

const CATEGORIES: PostCategory[] = ['homework', 'notes', 'news'];
const CONTENT_TYPES: ContentType[] = ['text', 'video', 'audio', 'document'];

export default function CreatePostScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    category?: string;
    classId?: string;
    editId?: string;
  }>();

  const { session, profile, teacherClassIds, loading: authLoading } = useAuth();

  const isEditing = Boolean(params.editId);

  const initialCategory: PostCategory =
    params.category === 'homework' ||
    params.category === 'notes' ||
    params.category === 'news'
      ? params.category
      : 'homework';

  const [category, setCategory] = useState<PostCategory>(initialCategory);
  const [contentType, setContentType] = useState<ContentType>('text');
  const [selectedClassIds, setSelectedClassIds] = useState<number[]>(() => {
    const requested = Number(params.classId);
    if (requested && teacherClassIds.includes(requested)) return [requested];
    return teacherClassIds.length > 0 ? [teacherClassIds[0]] : [];
  });

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [dueInput, setDueInput] = useState('');

  const [pickedAsset, setPickedAsset] =
    useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [existingAttachment, setExistingAttachment] =
    useState<PostAttachment | null>(null);
  const [removeExistingAttachment, setRemoveExistingAttachment] = useState(false);

  const [loadingPost, setLoadingPost] = useState(isEditing);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isEditing && selectedClassIds.length === 0 && teacherClassIds.length > 0) {
      setSelectedClassIds([teacherClassIds[0]]);
    }
  }, [isEditing, selectedClassIds.length, teacherClassIds]);

  useEffect(() => {
    if (!params.editId) return;
    let active = true;

    async function loadExisting() {
      try {
        setLoadingPost(true);
        const existing = await fetchPostById(params.editId!);
        if (!active) return;
        if (!existing) {
          setErrorMsg('Post could not be found.');
          return;
        }
        setCategory(existing.category);
        setContentType(existing.content_type);
        setSelectedClassIds([existing.class_id]);
        setTitle(existing.title);
        setBody(existing.body);
        setDueInput(toDueInputValue(existing.due_date));
        setExistingAttachment(existing.post_attachments?.[0] ?? null);
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Unable to load post for editing.'
          );
        }
      } finally {
        if (active) setLoadingPost(false);
      }
    }

    void loadExisting();
    return () => {
      active = false;
    };
  }, [params.editId]);

  if (!authLoading && !session) {
    return <Redirect href="/(auth)" />;
  }

  if (!authLoading && profile && profile.role !== 'teacher') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.guardBox}>
          <StatusBanner
            tone="error"
            message="Only teachers can publish or edit class posts."
            actionLabel="Back"
            onAction={() => router.replace('/(app)')}
          />
        </View>
      </SafeAreaView>
    );
  }

  async function pickFile(allowAny = false) {
    try {
      setErrorMsg(null);
      const mimeFilter = allowAny ? '*/*' : contentTypeMeta[contentType].acceptMimeTypes;
      const result = await DocumentPicker.getDocumentAsync({
        type: mimeFilter,
        multiple: false,
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const asset = result.assets[0];
      if (asset.size && asset.size > 50 * 1024 * 1024) {
        setErrorMsg('Please choose a file smaller than 50 MB.');
        return;
      }

      setPickedAsset(asset);
      setRemoveExistingAttachment(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not open file picker.'
      );
    }
  }

  async function handlePublish() {
    if (!profile) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (selectedClassIds.length !== 1) {
      setErrorMsg('Please select a class you teach.');
      return;
    }
    if (!title.trim()) {
      setErrorMsg('Please enter a title for this post.');
      return;
    }

    const hasFile =
      Boolean(pickedAsset) || Boolean(existingAttachment && !removeExistingAttachment);

    if (contentType !== 'text' && !hasFile && !body.trim()) {
      setErrorMsg(
        `Please attach a ${contentTypeMeta[contentType].label.toLowerCase()} file or add written content.`
      );
      return;
    }
    if (contentType === 'text' && !body.trim() && !hasFile) {
      setErrorMsg('Please enter text content or attach a file.');
      return;
    }

    let dueDateIso: string | null = null;
    if (category === 'homework' && dueInput.trim()) {
      const parsed = parseDueDateInput(dueInput);
      if (parsed.error) {
        setErrorMsg(parsed.error);
        return;
      }
      dueDateIso = parsed.iso;
    }

    try {
      setSubmitting(true);
      setUploadProgress(pickedAsset ? 0 : null);

      if (isEditing && params.editId) {
        await updatePostWithOptionalAttachment({
          postId: params.editId,
          authorId: profile.id,
          classId: selectedClassIds[0],
          category,
          contentType,
          title,
          body,
          dueDateIso,
          existingAttachment,
          removeExistingAttachment,
          newAsset: pickedAsset,
          onUploadProgress: (pct) => setUploadProgress(pct),
        });
        setSuccessMsg('Post updated!');
        router.replace(`/post/${params.editId}`);
      } else {
        const created = await createPostWithOptionalAttachment({
          authorId: profile.id,
          authorName: profile.full_name || 'Teacher',
          classId: selectedClassIds[0],
          category,
          contentType,
          title,
          body,
          dueDateIso,
          asset: pickedAsset,
          onUploadProgress: (pct) => setUploadProgress(pct),
        });
        setSuccessMsg('Published to your class!');
        router.replace(`/post/${created.id}`);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to publish this post. Please try again.'
      );
    } finally {
      setSubmitting(false);
      setUploadProgress(null);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.container}>
            <View style={styles.topBar}>
              <Pressable
                onPress={() =>
                  router.canGoBack() ? router.back() : router.replace('/(app)')
                }
                style={styles.backBtn}
              >
                <Ionicons name="arrow-back" size={20} color={colors.text} />
                <Text style={styles.backText}>Cancel</Text>
              </Pressable>
              <Text style={styles.pageTitle}>
                {isEditing ? 'Edit Class Post' : 'Publish to Class'}
              </Text>
              <View style={{ width: 70 }} />
            </View>

            {loadingPost ? (
              <View style={styles.loadingCard}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={styles.helperText}>Loading post details...</Text>
              </View>
            ) : (
              <View style={styles.formCard}>
                {errorMsg ? <StatusBanner tone="error" message={errorMsg} /> : null}
                {successMsg ? <StatusBanner tone="success" message={successMsg} /> : null}

                {/* Category */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Category</Text>
                  <View style={styles.optionRow}>
                    {CATEGORIES.map((cat) => {
                      const meta = categoryTheme[cat];
                      const active = category === cat;
                      return (
                        <Pressable
                          key={cat}
                          onPress={() => setCategory(cat)}
                          style={[
                            styles.optionPill,
                            active && {
                              backgroundColor: meta.softBg,
                              borderColor: meta.accent,
                            },
                          ]}
                        >
                          <Ionicons
                            name={meta.icon}
                            size={17}
                            color={active ? meta.accent : colors.textSecondary}
                          />
                          <Text
                            style={[
                              styles.optionText,
                              active && { color: meta.accent, fontWeight: '700' },
                            ]}
                          >
                            {meta.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Target Class */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Class</Text>
                  <ClassSelector
                    mode="single"
                    availableIds={teacherClassIds}
                    selectedIds={selectedClassIds}
                    onChange={setSelectedClassIds}
                  />
                </View>

                {/* Content Type */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Content Type</Text>
                  <View style={styles.optionRow}>
                    {CONTENT_TYPES.map((typeKey) => {
                      const meta = contentTypeMeta[typeKey];
                      const active = contentType === typeKey;
                      return (
                        <Pressable
                          key={typeKey}
                          onPress={() => setContentType(typeKey)}
                          style={[
                            styles.optionPill,
                            active && styles.optionPillActive,
                          ]}
                        >
                          <Ionicons
                            name={meta.icon}
                            size={17}
                            color={active ? colors.primaryDark : colors.textSecondary}
                          />
                          <Text
                            style={[
                              styles.optionText,
                              active && { color: colors.primaryDark, fontWeight: '700' },
                            ]}
                          >
                            {meta.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={styles.helperText}>
                    {contentTypeMeta[contentType].helper}
                  </Text>
                </View>

                {/* Title */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Title</Text>
                  <TextInput
                    value={title}
                    onChangeText={setTitle}
                    placeholder={
                      category === 'homework'
                        ? 'e.g., Chapter 4 Fractions Practice'
                        : category === 'notes'
                        ? 'e.g., Water Cycle Diagram & Summary'
                        : 'e.g., Science Fair Registration Opens Friday'
                    }
                    placeholderTextColor={colors.textMuted}
                    style={styles.input}
                  />
                </View>

                {/* Instructions / Body */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>
                    {category === 'homework'
                      ? 'Homework Instructions & Description'
                      : 'Description / Text Content'}
                  </Text>
                  <TextInput
                    value={body}
                    onChangeText={setBody}
                    placeholder={
                      category === 'homework'
                        ? 'Write clear step-by-step instructions for students...'
                        : 'Write notes, summary, or announcement details...'
                    }
                    placeholderTextColor={colors.textMuted}
                    multiline
                    numberOfLines={5}
                    textAlignVertical="top"
                    style={[styles.input, styles.textArea]}
                  />
                </View>

                {/* Due Date for Homework */}
                {category === 'homework' ? (
                  <View style={styles.dueSection}>
                    <Text style={styles.label}>Due Date (Optional)</Text>
                    <View style={styles.presetRow}>
                      <Pressable
                        onPress={() => setDueInput(makePresetDueInput(1, 9, 0))}
                        style={styles.presetChip}
                      >
                        <Text style={styles.presetText}>Tomorrow 9 AM</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setDueInput(makePresetDueInput(3, 17, 0))}
                        style={styles.presetChip}
                      >
                        <Text style={styles.presetText}>In 3 days</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setDueInput(makePresetDueInput(7, 9, 0))}
                        style={styles.presetChip}
                      >
                        <Text style={styles.presetText}>Next week</Text>
                      </Pressable>
                      {dueInput ? (
                        <Pressable
                          onPress={() => setDueInput('')}
                          style={styles.presetChip}
                        >
                          <Text style={[styles.presetText, { color: colors.danger }]}>
                            Clear
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                    <TextInput
                      value={dueInput}
                      onChangeText={setDueInput}
                      placeholder="YYYY-MM-DD HH:MM (e.g., 2026-12-15 09:00)"
                      placeholderTextColor={colors.textMuted}
                      autoCapitalize="none"
                      style={styles.input}
                    />
                  </View>
                ) : null}

                {/* Optional File Attachment */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>File Attachment (Optional)</Text>

                  {pickedAsset ? (
                    <View style={styles.fileChip}>
                      <Ionicons
                        name={contentTypeMeta[contentType].icon}
                        size={20}
                        color={colors.primaryDark}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.fileName} numberOfLines={1}>
                          {pickedAsset.name}
                        </Text>
                        <Text style={styles.fileMeta}>
                          {pickedAsset.mimeType || 'File'}{' '}
                          {pickedAsset.size ? `· ${formatBytes(pickedAsset.size)}` : ''}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => setPickedAsset(null)}
                        style={styles.removeFileBtn}
                      >
                        <Ionicons name="close" size={18} color={colors.danger} />
                      </Pressable>
                    </View>
                  ) : existingAttachment && !removeExistingAttachment ? (
                    <View style={styles.fileChip}>
                      <Ionicons
                        name="document-attach-outline"
                        size={20}
                        color={colors.primaryDark}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.fileName} numberOfLines={1}>
                          {existingAttachment.file_name}
                        </Text>
                        <Text style={styles.fileMeta}>Current attachment</Text>
                      </View>
                      <Pressable
                        onPress={() => setRemoveExistingAttachment(true)}
                        style={styles.removeFileBtn}
                      >
                        <Ionicons name="trash-outline" size={17} color={colors.danger} />
                      </Pressable>
                    </View>
                  ) : null}

                  <View style={styles.pickerRow}>
                    <Pressable
                      onPress={() => void pickFile(false)}
                      disabled={submitting}
                      style={styles.pickBtn}
                    >
                      <Ionicons name="cloud-upload-outline" size={20} color={colors.primary} />
                      <Text style={styles.pickBtnText}>
                        Choose {contentTypeMeta[contentType].label} File
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => void pickFile(true)}
                      disabled={submitting}
                      style={styles.pickAltBtn}
                    >
                      <Text style={styles.pickAltText}>Any File</Text>
                    </Pressable>
                  </View>
                </View>

                {/* Upload Progress State */}
                {submitting && uploadProgress !== null ? (
                  <View style={styles.progressBox}>
                    <View style={styles.progressHeader}>
                      <Text style={styles.progressLabel}>Uploading file to Supabase...</Text>
                      <Text style={styles.progressPct}>{uploadProgress}%</Text>
                    </View>
                    <View style={styles.progressTrack}>
                      <View
                        style={[styles.progressFill, { width: `${uploadProgress}%` }]}
                      />
                    </View>
                  </View>
                ) : null}

                <Pressable
                  onPress={() => void handlePublish()}
                  disabled={submitting}
                  style={({ pressed }) => [
                    styles.submitBtn,
                    submitting && { opacity: 0.7 },
                    pressed && !submitting && { opacity: 0.9 },
                  ]}
                >
                  {submitting ? (
                    <ActivityIndicator color={colors.surface} />
                  ) : (
                    <>
                      <Ionicons name="send-outline" size={18} color={colors.surface} />
                      <Text style={styles.submitText}>
                        {isEditing ? 'Save Changes' : 'Publish to Class'}
                      </Text>
                    </>
                  )}
                </Pressable>
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  guardBox: {
    padding: 24,
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  container: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    gap: 14,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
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
  pageTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  loadingCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 32,
    alignItems: 'center',
    gap: 12,
  },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    gap: 18,
  },
  fieldGroup: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  helperText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  optionPillActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  optionText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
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
  textArea: {
    minHeight: 120,
  },
  dueSection: {
    gap: 8,
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    padding: 14,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  presetText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },
  fileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radius.md,
    padding: 12,
  },
  fileName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  fileMeta: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  removeFileBtn: {
    padding: 6,
  },
  pickerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  pickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 12,
  },
  pickBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  pickAltBtn: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickAltText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  progressBox: {
    gap: 6,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primaryDark,
  },
  progressPct: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 50,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    marginTop: 4,
  },
  submitText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.surface,
  },
});
