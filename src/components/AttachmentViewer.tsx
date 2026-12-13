import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { getAttachmentSignedUrl } from '@/lib/api';
import { formatBytes } from '@/lib/dates';
import { colors, radius } from '@/theme/tokens';
import type { PostAttachment } from '@/types/database';

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function VideoAttachmentPlayer({ url }: { url: string }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = false;
  });

  return (
    <View style={styles.videoFrame}>
      <VideoView
        player={player}
        style={styles.video}
        contentFit="contain"
        nativeControls
      />
    </View>
  );
}

function AudioAttachmentPlayer({
  url,
  fileName,
}: {
  url: string;
  fileName: string;
}) {
  const player = useAudioPlayer(url, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);

  const duration = status.duration || 0;
  const current = status.currentTime || 0;
  const progressPct = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;

  return (
    <View style={styles.audioCard}>
      <View style={styles.audioHeader}>
        <View style={styles.audioIconWrap}>
          <Ionicons name="musical-notes" size={22} color={colors.surface} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.audioTitle} numberOfLines={1}>
            {fileName}
          </Text>
          <Text style={styles.audioSubtitle}>
            {status.isBuffering
              ? 'Loading audio...'
              : status.playing
              ? 'Playing'
              : 'Ready to play'}
          </Text>
        </View>
      </View>

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
      </View>

      <View style={styles.audioControls}>
        <Text style={styles.timeText}>{formatSeconds(current)}</Text>

        <View style={styles.audioButtons}>
          <Pressable
            onPress={() => player.seekTo(Math.max(0, current - 10))}
            style={styles.smallControlBtn}
          >
            <Ionicons name="play-back" size={18} color={colors.text} />
            <Text style={styles.smallControlText}>10s</Text>
          </Pressable>

          <Pressable
            onPress={() => (status.playing ? player.pause() : player.play())}
            style={styles.playBtn}
          >
            <Ionicons
              name={status.playing ? 'pause' : 'play'}
              size={22}
              color={colors.surface}
            />
          </Pressable>

          <Pressable
            onPress={() => player.seekTo(duration > 0 ? Math.min(duration, current + 10) : current + 10)}
            style={styles.smallControlBtn}
          >
            <Text style={styles.smallControlText}>10s</Text>
            <Ionicons name="play-forward" size={18} color={colors.text} />
          </Pressable>
        </View>

        <Text style={styles.timeText}>{formatSeconds(duration)}</Text>
      </View>
    </View>
  );
}

export function AttachmentViewer({ attachment }: { attachment: PostAttachment }) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [textPreview, setTextPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        setLoading(true);
        setError(null);
        const url = await getAttachmentSignedUrl(attachment);
        if (!mounted) return;
        setSignedUrl(url);

        if (
          attachment.file_type === 'text' ||
          attachment.mime_type.startsWith('text/')
        ) {
          try {
            const resp = await fetch(url);
            if (resp.ok) {
              const txt = await resp.text();
              if (mounted) {
                setTextPreview(txt.slice(0, 6000));
              }
            }
          } catch {
            // Optional inline preview; user can still open link
          }
        }
      } catch (err) {
        if (mounted) {
          setError(
            err instanceof Error
              ? err.message
              : 'Could not load attached file.'
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void load();
    return () => {
      mounted = false;
    };
  }, [attachment]);

  async function openExternal() {
    if (!signedUrl) return;
    try {
      if (Platform.OS === 'web') {
        await Linking.openURL(signedUrl);
      } else {
        await WebBrowser.openBrowserAsync(signedUrl);
      }
    } catch {
      await Linking.openURL(signedUrl);
    }
  }

  if (loading) {
    return (
      <View style={styles.loadingBox}>
        <ActivityIndicator color={colors.primary} />
        <Text style={styles.loadingText}>Preparing attachment...</Text>
      </View>
    );
  }

  if (error || !signedUrl) {
    return (
      <View style={styles.errorBox}>
        <Ionicons name="alert-circle-outline" size={20} color={colors.danger} />
        <Text style={styles.errorText}>
          {error ?? 'Attachment link is unavailable.'}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      {attachment.file_type === 'video' ? (
        <VideoAttachmentPlayer url={signedUrl} />
      ) : null}

      {attachment.file_type === 'audio' ? (
        <AudioAttachmentPlayer url={signedUrl} fileName={attachment.file_name} />
      ) : null}

      {attachment.file_type === 'image' ? (
        <Image
          source={{ uri: signedUrl }}
          style={styles.imagePreview}
          resizeMode="contain"
        />
      ) : null}

      {textPreview ? (
        <View style={styles.textPreviewCard}>
          <Text style={styles.textPreviewLabel}>Text File Preview</Text>
          <Text style={styles.textPreviewBody}>{textPreview}</Text>
        </View>
      ) : null}

      <View style={styles.fileBar}>
        <View style={styles.fileInfo}>
          <Ionicons name="document-attach-outline" size={20} color={colors.primaryDark} />
          <View style={{ flex: 1 }}>
            <Text style={styles.fileName} numberOfLines={1}>
              {attachment.file_name}
            </Text>
            <Text style={styles.fileMeta}>
              {attachment.mime_type}
              {attachment.file_size_bytes
                ? ` · ${formatBytes(attachment.file_size_bytes)}`
                : ''}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={openExternal}
          style={({ pressed }) => [styles.openBtn, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="open-outline" size={16} color={colors.surface} />
          <Text style={styles.openBtnText}>Open / Download</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 12,
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 16,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  loadingText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  errorText: {
    flex: 1,
    fontSize: 14,
    color: colors.danger,
  },
  videoFrame: {
    width: '100%',
    aspectRatio: 16 / 9,
    maxHeight: 420,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: '#111827',
  },
  video: {
    width: '100%',
    height: '100%',
  },
  audioCard: {
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 12,
  },
  audioHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  audioIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  audioSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
  },
  audioControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  audioButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  smallControlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  smallControlText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },
  playBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  imagePreview: {
    width: '100%',
    height: 280,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceMuted,
  },
  textPreviewCard: {
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
  },
  textPreviewLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  textPreviewBody: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.text,
  },
  fileBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radius.md,
    padding: 12,
  },
  fileInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 180,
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
  openBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.sm,
  },
  openBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.surface,
  },
});
