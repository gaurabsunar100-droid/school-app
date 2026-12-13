export type UserRole = 'student' | 'teacher';

export type PostCategory = 'homework' | 'notes' | 'news';

export type ContentType = 'text' | 'video' | 'audio' | 'document';

export type AttachmentFileType = 'video' | 'audio' | 'document' | 'text' | 'image' | 'other';

export interface ClassRoom {
  id: number;
  name: string;
  grade_number: number;
}

export interface Profile {
  id: string;
  full_name: string;
  role: UserRole;
  student_class_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface TeacherClass {
  teacher_id: string;
  class_id: number;
  created_at: string;
}

export interface PostAttachment {
  id: string;
  post_id: string;
  storage_bucket: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  file_type: AttachmentFileType;
  file_size_bytes: number | null;
  created_at: string;
}

export interface Post {
  id: string;
  category: PostCategory;
  content_type: ContentType;
  title: string;
  body: string;
  class_id: number;
  author_id: string;
  author_name: string;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  post_attachments?: PostAttachment[];
}

export const CLASS_LIST: ClassRoom[] = [
  { id: 1, name: 'Class 1', grade_number: 1 },
  { id: 2, name: 'Class 2', grade_number: 2 },
  { id: 3, name: 'Class 3', grade_number: 3 },
  { id: 4, name: 'Class 4', grade_number: 4 },
  { id: 5, name: 'Class 5', grade_number: 5 },
  { id: 6, name: 'Class 6', grade_number: 6 },
  { id: 7, name: 'Class 7', grade_number: 7 },
];

export function formatClassLabel(classId: number | null | undefined): string {
  if (!classId) return 'No class';
  return `Class ${classId}`;
}
