'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPocketBase, Collections } from '@/lib/pocketbase';
import { logger } from '@/lib/logger';
import type { Note, Bookmark } from '@/types';

// Query keys
export const noteKeys = {
  all: ['notes'] as const,
  lesson: (lessonId: string) => [...noteKeys.all, 'lesson', lessonId] as const,
};

export const bookmarkKeys = {
  all: ['bookmarks'] as const,
  lesson: (lessonId: string) => [...bookmarkKeys.all, 'lesson', lessonId] as const,
};

// Fetch note for a lesson
export function useLessonNote(lessonId: string) {
  const pb = getPocketBase();

  return useQuery({
    queryKey: noteKeys.lesson(lessonId),
    queryFn: async () => {
      try {
        const records = await pb.collection(Collections.NOTES).getFullList<Note>({
          filter: `lesson = "${lessonId}"`,
          limit: 1,
        });
        return records[0] || null;
      } catch {
        return null;
      }
    },
    enabled: !!lessonId,
  });
}

// Update or create note
export function useUpdateNote() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      lessonId,
      content,
    }: {
      lessonId: string;
      content: string;
    }) => {
      // Check if note exists
      const existing = await pb.collection(Collections.NOTES).getFullList<Note>({
        filter: `lesson = "${lessonId}"`,
        limit: 1,
      });

      if (existing.length > 0) {
        const result = await pb.collection(Collections.NOTES).update<Note>(existing[0].id, { content });
        logger.info('WATCH', `Note updated for lesson: ${lessonId}`);
        return result;
      } else {
        const result = await pb.collection(Collections.NOTES).create<Note>({
          lesson: lessonId,
          content,
        });
        logger.info('WATCH', `Note created for lesson: ${lessonId}`);
        return result;
      }
    },
    onSuccess: (_, { lessonId }) => {
      queryClient.invalidateQueries({ queryKey: noteKeys.lesson(lessonId) });
    },
  });
}

// Fetch bookmarks for a lesson
export function useLessonBookmarks(lessonId: string) {
  const pb = getPocketBase();

  return useQuery({
    queryKey: bookmarkKeys.lesson(lessonId),
    queryFn: async () => {
      return pb.collection(Collections.BOOKMARKS).getFullList<Bookmark>({
        filter: `lesson = "${lessonId}"`,
        sort: 'timestamp',
      });
    },
    enabled: !!lessonId,
  });
}

// Add bookmark
export function useAddBookmark() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      lessonId,
      timestamp,
      label,
    }: {
      lessonId: string;
      timestamp: number;
      label: string;
    }) => {
      return pb.collection(Collections.BOOKMARKS).create<Bookmark>({
        lesson: lessonId,
        timestamp,
        label,
      });
    },
    onSuccess: (_, { lessonId, timestamp, label }) => {
      logger.info('WATCH', `Bookmark added: "${label}" at ${timestamp}s (lesson: ${lessonId})`);
      queryClient.invalidateQueries({ queryKey: bookmarkKeys.lesson(lessonId) });
    },
  });
}

// Delete bookmark
export function useDeleteBookmark() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      bookmarkId,
      lessonId,
    }: {
      bookmarkId: string;
      lessonId: string;
    }) => {
      await pb.collection(Collections.BOOKMARKS).delete(bookmarkId);
      return lessonId;
    },
    onSuccess: (lessonId, { bookmarkId }) => {
      logger.info('WATCH', `Bookmark deleted: ${bookmarkId} (lesson: ${lessonId})`);
      queryClient.invalidateQueries({ queryKey: bookmarkKeys.lesson(lessonId) });
    },
  });
}
