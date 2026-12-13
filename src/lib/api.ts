import type { DocumentPickerAsset } from 'expo-document-picker';
import {
  STORAGE_BUCKET,
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
  supabase,
} from '@/lib/supabase';
import type {
  AttachmentFileType,
  ClassRoom,
  ContentType,
  Post,
  PostAttachment,
  PostCategory,
  Profile,
  UserRole,
} from '@/types/database';
import { CLASS_LIST } from '@/types/database';

export function inferAttachmentFileType(
  mimeType: string | undefined,
  fallbackContentType: ContentType
): AttachmentFileType {
  const mime = (mimeType ?? '').toLowerCase();
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('text/')) return 'text';
  if (
    mime.includes('pdf') ||
    mime.includes('word') ||
    mime.includes('powerpoint') ||
    mime.includes('presentation') ||
    mime.includes('spreadsheet') ||
    mime.includes('document')
  ) {
    return 'document';
  }
  return fallbackContentType;
}

export function sanitizeFileName(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]/g, '_');
  return cleaned.length > 0 ? cleaned : `file-${Date.now()}`;
}

export async function fetchClasses(): Promise<ClassRoom[]> {
  const { data, error } = await supabase
    .from('classes')
    .select('id, name, grade_number')
    .order('grade_number', { ascending: true });

  if (error || !data || data.length === 0) {
    return CLASS_LIST;
  }
  return data;
}

export async function fetchUserProfileAndClasses(userId: string): Promise<{
  profile: Profile | null;
  teacherClassIds: number[];
}> {
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, full_name, role, student_class_id, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle();

  if (profileError) {
    throw profileError;
  }

  if (!profile) {
    return { profile: null, teacherClassIds: [] };
  }

  if (profile.role === 'teacher') {
    const { data: teacherClasses, error: tcError } = await supabase
      .from('teacher_classes')
      .select('class_id')
      .eq('teacher_id', userId)
      .order('class_id', { ascending: true });

    if (tcError) {
      throw tcError;
    }

    return {
      profile,
      teacherClassIds: (teacherClasses ?? []).map((row) => row.class_id),
    };
  }

  return { profile, teacherClassIds: [] };
}

export async function saveUserProfileAndClasses(params: {
  userId: string;
  fullName: string;
  role: UserRole;
  studentClassId: number | null;
  teacherClassIds: number[];
}): Promise<void> {
  const { userId, fullName, role, studentClassId, teacherClassIds } = params;

  const { data: existing } = await supabase
    .from('profiles')
    .select('id, role')
    .eq('id', userId)
    .maybeSingle();

  if (!existing) {
    const { error: insertError } = await supabase.from('profiles').insert({
      id: userId,
      full_name: fullName.trim(),
      role,
      student_class_id: role === 'student' ? studentClassId : null,
    });
    if (insertError) throw insertError;
  } else {
    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        full_name: fullName.trim(),
        student_class_id: existing.role === 'student' ? studentClassId : null,
      })
      .eq('id', userId);
    if (updateError) throw updateError;
  }

  if ((existing?.role ?? role) === 'teacher') {
    const { data: currentRows, error: fetchError } = await supabase
      .from('teacher_classes')
      .select('class_id')
      .eq('teacher_id', userId);
    if (fetchError) throw fetchError;

    const currentIds = new Set((currentRows ?? []).map((r) => r.class_id));
    const nextIds = new Set(teacherClassIds);

    const toAdd = [...nextIds].filter((id) => !currentIds.has(id));
    const toRemove = [...currentIds].filter((id) => !nextIds.has(id));

    if (toRemove.length > 0) {
      const { error: delError } = await supabase
        .from('teacher_classes')
        .delete()
        .eq('teacher_id', userId)
        .in('class_id', toRemove);
      if (delError) throw delError;
    }

    if (toAdd.length > 0) {
      const { error: addError } = await supabase.from('teacher_classes').insert(
        toAdd.map((classId) => ({
          teacher_id: userId,
          class_id: classId,
        }))
      );
      if (addError) throw addError;
    }
  }
}

export async function fetchPosts(params: {
  category: PostCategory;
  classId?: number | null;
}): Promise<Post[]> {
  let query = supabase
    .from('posts')
    .select(
      'id, category, content_type, title, body, class_id, author_id, author_name, due_date, created_at, updated_at, post_attachments(id, post_id, storage_bucket, storage_path, file_name, mime_type, file_type, file_size_bytes, created_at)'
    )
    .eq('category', params.category)
    .order('created_at', { ascending: false });

  if (params.classId) {
    query = query.eq('class_id', params.classId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Post[];
}

export async function fetchPostById(postId: string): Promise<Post | null> {
  const { data, error } = await supabase
    .from('posts')
    .select(
      'id, category, content_type, title, body, class_id, author_id, author_name, due_date, created_at, updated_at, post_attachments(id, post_id, storage_bucket, storage_path, file_name, mime_type, file_type, file_size_bytes, created_at)'
    )
    .eq('id', postId)
    .maybeSingle();

  if (error) throw error;
  return data as Post | null;
}

export async function getAttachmentSignedUrl(
  attachment: Pick<PostAttachment, 'storage_bucket' | 'storage_path'>
): Promise<string> {
  const { data, error } = await supabase.storage
    .from(attachment.storage_bucket || STORAGE_BUCKET)
    .createSignedUrl(attachment.storage_path, 3600);

  if (error || !data?.signedUrl) {
    throw error ?? new Error('Unable to generate a temporary link for this file.');
  }
  return data.signedUrl;
}

export async function uploadAttachmentWithProgress(params: {
  asset: DocumentPickerAsset;
  classId: number;
  teacherId: string;
  onProgress?: (percent: number) => void;
}): Promise<{
  storagePath: string;
  mimeType: string;
  fileName: string;
  fileSize: number | null;
}> {
  const { asset, classId, teacherId, onProgress } = params;

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error('Your session expired. Please sign in again before uploading.');
  }

  const fileName = asset.name || `upload-${Date.now()}`;
  const safeName = sanitizeFileName(fileName);
  const storagePath = `class-${classId}/${teacherId}/${Date.now()}-${safeName}`;
  const mimeType = asset.mimeType || 'application/octet-stream';

  let blob: Blob;
  if (asset.file) {
    blob = asset.file;
  } else {
    const response = await fetch(asset.uri);
    if (!response.ok) {
      throw new Error('Could not read the selected file from your device.');
    }
    blob = await response.blob();
  }

  const uploadUrl = `${SUPABASE_URL}/storage/v1/object/${STORAGE_BUCKET}/${storagePath
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`;

  onProgress?.(5);

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', uploadUrl);
    xhr.setRequestHeader('apikey', SUPABASE_PUBLISHABLE_KEY);
    xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
    xhr.setRequestHeader('Content-Type', mimeType);
    xhr.setRequestHeader('x-upsert', 'false');

    if (xhr.upload) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          const pct = Math.min(99, Math.max(5, Math.round((event.loaded / event.total) * 100)));
          onProgress?.(pct);
        }
      };
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        let message = `Upload failed (${xhr.status})`;
        try {
          const parsed = JSON.parse(xhr.responseText);
          if (parsed?.message || parsed?.error) {
            message = parsed.message || parsed.error;
          }
        } catch {
          // keep fallback message
        }
        reject(new Error(message));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading file. Please try again.'));
    };

    xhr.send(blob);
  });

  return {
    storagePath,
    mimeType,
    fileName,
    fileSize: asset.size ?? (blob.size || null),
  };
}

export async function createPostWithOptionalAttachment(params: {
  authorId: string;
  authorName: string;
  classId: number;
  category: PostCategory;
  contentType: ContentType;
  title: string;
  body: string;
  dueDateIso: string | null;
  asset: DocumentPickerAsset | null;
  onUploadProgress?: (percent: number) => void;
}): Promise<Post> {
  const { data: createdPost, error: postError } = await supabase
    .from('posts')
    .insert({
      author_id: params.authorId,
      author_name: params.authorName,
      class_id: params.classId,
      category: params.category,
      content_type: params.contentType,
      title: params.title.trim(),
      body: params.body.trim(),
      due_date: params.dueDateIso,
    })
    .select(
      'id, category, content_type, title, body, class_id, author_id, author_name, due_date, created_at, updated_at'
    )
    .single();

  if (postError || !createdPost) {
    throw postError ?? new Error('Could not save post.');
  }

  if (params.asset) {
    let uploadedPath: string | null = null;
    try {
      const uploaded = await uploadAttachmentWithProgress({
        asset: params.asset,
        classId: params.classId,
        teacherId: params.authorId,
        onProgress: params.onUploadProgress,
      });
      uploadedPath = uploaded.storagePath;

      const { error: attachError } = await supabase.from('post_attachments').insert({
        post_id: createdPost.id,
        storage_bucket: STORAGE_BUCKET,
        storage_path: uploaded.storagePath,
        file_name: uploaded.fileName,
        mime_type: uploaded.mimeType,
        file_type: inferAttachmentFileType(uploaded.mimeType, params.contentType),
        file_size_bytes: uploaded.fileSize,
      });

      if (attachError) {
        throw attachError;
      }
    } catch (err) {
      if (uploadedPath) {
        await supabase.storage.from(STORAGE_BUCKET).remove([uploadedPath]);
      }
      await supabase.from('posts').delete().eq('id', createdPost.id);
      throw err;
    }
  }

  return createdPost as Post;
}

export async function updatePostWithOptionalAttachment(params: {
  postId: string;
  authorId: string;
  classId: number;
  category: PostCategory;
  contentType: ContentType;
  title: string;
  body: string;
  dueDateIso: string | null;
  existingAttachment: PostAttachment | null;
  removeExistingAttachment: boolean;
  newAsset: DocumentPickerAsset | null;
  onUploadProgress?: (percent: number) => void;
}): Promise<void> {
  const { error: updateError } = await supabase
    .from('posts')
    .update({
      class_id: params.classId,
      category: params.category,
      content_type: params.contentType,
      title: params.title.trim(),
      body: params.body.trim(),
      due_date: params.dueDateIso,
    })
    .eq('id', params.postId)
    .eq('author_id', params.authorId);

  if (updateError) throw updateError;

  if (params.existingAttachment && (params.removeExistingAttachment || params.newAsset)) {
    await supabase.storage
      .from(params.existingAttachment.storage_bucket || STORAGE_BUCKET)
      .remove([params.existingAttachment.storage_path]);

    const { error: delAttachError } = await supabase
      .from('post_attachments')
      .delete()
      .eq('id', params.existingAttachment.id);
    if (delAttachError) throw delAttachError;
  }

  if (params.newAsset) {
    const uploaded = await uploadAttachmentWithProgress({
      asset: params.newAsset,
      classId: params.classId,
      teacherId: params.authorId,
      onProgress: params.onUploadProgress,
    });

    const { error: attachError } = await supabase.from('post_attachments').insert({
      post_id: params.postId,
      storage_bucket: STORAGE_BUCKET,
      storage_path: uploaded.storagePath,
      file_name: uploaded.fileName,
      mime_type: uploaded.mimeType,
      file_type: inferAttachmentFileType(uploaded.mimeType, params.contentType),
      file_size_bytes: uploaded.fileSize,
    });

    if (attachError) {
      await supabase.storage.from(STORAGE_BUCKET).remove([uploaded.storagePath]);
      throw attachError;
    }
  }
}

export async function deletePostWithAttachments(post: Post): Promise<void> {
  const attachments = post.post_attachments ?? [];
  if (attachments.length > 0) {
    const paths = attachments.map((a) => a.storage_path);
    await supabase.storage.from(STORAGE_BUCKET).remove(paths);
  }

  const { error } = await supabase.from('posts').delete().eq('id', post.id);
  if (error) throw error;
}
