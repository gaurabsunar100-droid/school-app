import type { ContentType, PostCategory } from '@/types/database';

export const colors = {
  bg: '#FBF9F5',
  surface: '#FFFFFF',
  surfaceMuted: '#F3EFE6',
  surfaceSoft: '#F7F4ED',
  border: '#E5DFD3',
  borderStrong: '#CFC7B6',
  text: '#1C2630',
  textSecondary: '#5A6775',
  textMuted: '#8692A0',
  primary: '#1B7A6E',
  primaryDark: '#145D54',
  primarySoft: '#E6F4F1',
  primaryBorder: '#B4DDD6',
  danger: '#C8404B',
  dangerSoft: '#FDF0F1',
  dangerBorder: '#F3C2C7',
  success: '#1C7C54',
  successSoft: '#EAF7F1',
  successBorder: '#B7E4CE',
  warning: '#B45309',
  warningSoft: '#FEF6E7',
  warningBorder: '#F6D79A',
};

export const categoryTheme: Record<
  PostCategory,
  {
    label: string;
    shortLabel: string;
    accent: string;
    softBg: string;
    border: string;
    icon: 'book-outline' | 'document-text-outline' | 'megaphone-outline';
    emptyTitle: string;
    emptySubtitle: string;
  }
> = {
  homework: {
    label: 'Homework',
    shortLabel: 'Homework',
    accent: '#B45309',
    softBg: '#FEF6E7',
    border: '#F6D79A',
    icon: 'book-outline',
    emptyTitle: 'No homework assigned yet',
    emptySubtitle: 'New assignments and due dates for your class will appear here.',
  },
  notes: {
    label: 'Notes',
    shortLabel: 'Notes',
    accent: '#2B5EC4',
    softBg: '#EDF3FE',
    border: '#C5D8FA',
    icon: 'document-text-outline',
    emptyTitle: 'No study notes yet',
    emptySubtitle: 'Lesson notes, videos, audio clips, and handouts will appear here.',
  },
  news: {
    label: 'News',
    shortLabel: 'News',
    accent: '#B83D5E',
    softBg: '#FDF0F4',
    border: '#F3C4D1',
    icon: 'megaphone-outline',
    emptyTitle: 'No class news yet',
    emptySubtitle: 'School announcements and class updates will show up here.',
  },
};

export const contentTypeMeta: Record<
  ContentType,
  {
    label: string;
    icon: 'reader-outline' | 'videocam-outline' | 'musical-notes-outline' | 'attach-outline';
    acceptMimeTypes: string[];
    helper: string;
  }
> = {
  text: {
    label: 'Text',
    icon: 'reader-outline',
    acceptMimeTypes: ['text/*', 'application/pdf'],
    helper: 'Written explanation, reading passage, or optional .txt attachment',
  },
  video: {
    label: 'Video',
    icon: 'videocam-outline',
    acceptMimeTypes: ['video/*'],
    helper: 'Lesson clip or recorded walkthrough (MP4, MOV, WebM)',
  },
  audio: {
    label: 'Audio',
    icon: 'musical-notes-outline',
    acceptMimeTypes: ['audio/*'],
    helper: 'Voice note, pronunciation guide, or lecture audio (MP3, M4A, WAV)',
  },
  document: {
    label: 'Documents',
    icon: 'attach-outline',
    acceptMimeTypes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'text/plain',
      'image/*',
    ],
    helper: 'PDFs, worksheets, slides, or reference images',
  },
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
};
