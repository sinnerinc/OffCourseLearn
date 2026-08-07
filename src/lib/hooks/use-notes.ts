'use client';

import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPocketBase, Collections } from '@/lib/pocketbase';
import { logger } from '@/lib/logger';
import type { Note, Bookmark, Lesson } from '@/types';

// Query keys
export const noteKeys = {
  all: ['notes'] as const,
  lesson: (lessonId: string) => [...noteKeys.all, 'lesson', lessonId] as const,
};

export const bookmarkKeys = {
  all: ['bookmarks'] as const,
  lesson: (lessonId: string) => [...bookmarkKeys.all, 'lesson', lessonId] as const,
};

// Broadcasts note saves across browser tabs/windows (e.g. a lesson tab and
// its "popped out" notes window) so both stay in sync without polling.
const NOTES_SYNC_CHANNEL = 'offcourselearn:notes-sync';
let notesChannel: BroadcastChannel | null = null;

function getNotesChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null;
  }
  if (!notesChannel) {
    notesChannel = new BroadcastChannel(NOTES_SYNC_CHANNEL);
  }
  return notesChannel;
}

// Fetch note for a lesson
export function useLessonNote(lessonId: string) {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  // Refetch if another tab/window (e.g. a popped-out notes window) saves this lesson's note
  useEffect(() => {
    const channel = getNotesChannel();
    if (!channel || !lessonId) return;

    const handleMessage = (event: MessageEvent<{ lessonId: string }>) => {
      if (event.data?.lessonId === lessonId) {
        queryClient.invalidateQueries({ queryKey: noteKeys.lesson(lessonId) });
      }
    };

    channel.addEventListener('message', handleMessage);
    return () => channel.removeEventListener('message', handleMessage);
  }, [lessonId, queryClient]);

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
      getNotesChannel()?.postMessage({ lessonId });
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
      note,
    }: {
      lessonId: string;
      timestamp: number;
      label: string;
      note?: string;
    }) => {
      return pb.collection(Collections.BOOKMARKS).create<Bookmark>({
        lesson: lessonId,
        timestamp,
        label,
        note,
      });
    },
    onSuccess: (_, { lessonId, timestamp, label }) => {
      logger.info('WATCH', `Bookmark added: "${label}" at ${timestamp}s (lesson: ${lessonId})`);
      queryClient.invalidateQueries({ queryKey: bookmarkKeys.lesson(lessonId) });
    },
  });
}

// Update bookmark (label and/or note)
export function useUpdateBookmark() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      bookmarkId,
      lessonId,
      label,
      note,
    }: {
      bookmarkId: string;
      lessonId: string;
      label: string;
      note?: string;
    }) => {
      return pb.collection(Collections.BOOKMARKS).update<Bookmark>(bookmarkId, { label, note });
    },
    onSuccess: (_, { lessonId, bookmarkId }) => {
      logger.info('WATCH', `Bookmark updated: ${bookmarkId} (lesson: ${lessonId})`);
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

// Fetch notes + bookmarks for a set of lessons in one batch (used for the course-level progress overview)
export interface LessonNotesAndBookmarks {
  note: Note | null;
  bookmarks: Bookmark[];
}

export function useLessonsNotesAndBookmarks(lessonIds: string[]) {
  const pb = getPocketBase();
  const sortedIds = [...lessonIds].sort();

  return useQuery({
    queryKey: ['lessons-notes-bookmarks', sortedIds],
    queryFn: async () => {
      const chunkSize = 20;
      const chunks: string[][] = [];
      for (let i = 0; i < sortedIds.length; i += chunkSize) {
        chunks.push(sortedIds.slice(i, i + chunkSize));
      }

      const [notesChunks, bookmarksChunks] = await Promise.all([
        Promise.all(
          chunks.map((chunk) => {
            const filter = chunk.map((id) => `lesson = "${id}"`).join(' || ');
            return pb.collection(Collections.NOTES).getFullList<Note>({ filter, requestKey: null } as any);
          })
        ),
        Promise.all(
          chunks.map((chunk) => {
            const filter = chunk.map((id) => `lesson = "${id}"`).join(' || ');
            return pb.collection(Collections.BOOKMARKS).getFullList<Bookmark>({
              filter,
              sort: 'timestamp',
              requestKey: null,
            } as any);
          })
        ),
      ]);

      const notes = notesChunks.flat();
      const bookmarks = bookmarksChunks.flat();

      const result: Record<string, LessonNotesAndBookmarks> = {};
      for (const lessonId of sortedIds) {
        result[lessonId] = {
          note: notes.find((n) => n.lesson === lessonId) || null,
          bookmarks: bookmarks.filter((b) => b.lesson === lessonId),
        };
      }
      return result;
    },
    enabled: sortedIds.length > 0,
  });
}

// Check if a course has any notes or bookmarks (used before deletion)
export function useCourseNotesAndBookmarks(courseId: string, enabled: boolean) {
  const pb = getPocketBase();

  return useQuery({
    queryKey: ['course-notes-bookmarks', courseId],
    queryFn: async () => {
      const modules = await pb.collection(Collections.MODULES).getFullList({
        filter: `course = "${courseId}"`,
        requestKey: null,
      } as any);

      if (modules.length === 0) {
        return { hasNotes: false, hasBookmarks: false };
      }

      const moduleIds = modules.map((m) => m.id);
      const lessonFilter = moduleIds.map((id) => `module = "${id}"`).join(' || ');
      const lessons = await pb.collection(Collections.LESSONS).getFullList<Lesson>({
        filter: lessonFilter,
        requestKey: null,
      } as any);

      if (lessons.length === 0) {
        return { hasNotes: false, hasBookmarks: false };
      }

      const lessonIds = lessons.map((l) => l.id);
      const chunkSize = 20;
      const chunks: string[][] = [];
      for (let i = 0; i < lessonIds.length; i += chunkSize) {
        chunks.push(lessonIds.slice(i, i + chunkSize));
      }

      const [notesResults, bookmarksResults] = await Promise.all([
        Promise.all(
          chunks.map((chunk) => {
            const filter = chunk.map((id) => `lesson = "${id}"`).join(' || ');
            return pb.collection(Collections.NOTES).getList<Note>(1, 1, { filter, requestKey: null } as any);
          })
        ),
        Promise.all(
          chunks.map((chunk) => {
            const filter = chunk.map((id) => `lesson = "${id}"`).join(' || ');
            return pb.collection(Collections.BOOKMARKS).getList<Bookmark>(1, 1, { filter, requestKey: null } as any);
          })
        ),
      ]);

      const hasNotes = notesResults.some((r) => r.totalItems > 0);
      const hasBookmarks = bookmarksResults.some((r) => r.totalItems > 0);

      return { hasNotes, hasBookmarks };
    },
    enabled: !!courseId && enabled,
  });
}
