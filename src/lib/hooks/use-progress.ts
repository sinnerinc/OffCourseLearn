'use client';

import { useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPocketBase, getCurrentUserId, Collections } from '@/lib/pocketbase';
import { logger } from '@/lib/logger';
import type { Progress, Lesson } from '@/types';
import { courseKeys } from './use-courses';
import { setCourseStatus } from './use-course-states';
import PocketBase from 'pocketbase';

const PROGRESS_FILTER_CHUNK_SIZE = 20;

async function getProgressForLessons(pb: PocketBase, lessonIds: string[]): Promise<Progress[]> {
  const chunks: string[][] = [];
  for (let i = 0; i < lessonIds.length; i += PROGRESS_FILTER_CHUNK_SIZE) {
    chunks.push(lessonIds.slice(i, i + PROGRESS_FILTER_CHUNK_SIZE));
  }
  const results = await Promise.all(
    chunks.map((chunk) => {
      const filter = chunk.map((id) => `lesson = "${id}"`).join(' || ');
      return pb.collection(Collections.PROGRESS).getFullList<Progress>({ filter, requestKey: null } as any);
    })
  );
  return results.flat();
}

// Query keys
export const progressKeys = {
  all: ['progress'] as const,
  lesson: (lessonId: string) => [...progressKeys.all, 'lesson', lessonId] as const,
  course: (courseId: string) => [...progressKeys.all, 'course', courseId] as const,
};

// Fetch progress for a single lesson
export function useLessonProgress(lessonId: string) {
  const pb = getPocketBase();

  return useQuery({
    queryKey: progressKeys.lesson(lessonId),
    queryFn: async () => {
      try {
        const result = await pb.collection(Collections.PROGRESS).getList<Progress>(1, 1, {
          filter: `lesson = "${lessonId}"`,
        });
        return result.items[0] || null;
      } catch {
        return null;
      }
    },
    enabled: !!lessonId,
  });
}

// Fetch progress for all lessons in a course
export function useCourseProgress(courseId: string) {
  const pb = getPocketBase();

  return useQuery({
    queryKey: progressKeys.course(courseId),
    queryFn: async () => {
      // First get all modules for the course
      const modules = await pb.collection(Collections.MODULES).getFullList({
        filter: `course = "${courseId}"`,
        requestKey: null,
      } as any);

      if (modules.length === 0) {
        return { progress: [], totalLessons: 0, completedLessons: 0 };
      }

      // Get all lessons for these modules
      const moduleIds = modules.map((m) => m.id);
      const lessonFilter = moduleIds.map((id) => `module = "${id}"`).join(' || ');

      const lessons = await pb.collection(Collections.LESSONS).getFullList<Lesson>({
        filter: lessonFilter,
        requestKey: null,
      } as any);

      if (lessons.length === 0) {
        return { progress: [], totalLessons: 0, completedLessons: 0 };
      }

      // Get progress for all lessons (batched to avoid filter length limits)
      const lessonIds = lessons.map((l) => l.id);
      const progress = await getProgressForLessons(pb, lessonIds);

      const completedLessons = progress.filter((p) => p.completed).length;

      return {
        progress,
        totalLessons: lessons.length,
        completedLessons,
      };
    },
    enabled: !!courseId,
  });
}

// Update or create progress (caches record ID to avoid duplicate lookups)
export function useUpdateProgress() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();
  const cachedRecordIds = useRef<Record<string, string>>({});

  return useMutation({
    mutationFn: async ({
      lessonId,
      watchedSeconds,
      completed,
    }: {
      lessonId: string;
      watchedSeconds?: number;
      completed?: boolean;
    }) => {
      const data: Partial<Progress> = {
        lesson: lessonId,
        lastWatched: new Date().toISOString(),
      };

      if (watchedSeconds !== undefined) {
        data.watchedSeconds = watchedSeconds;
      }

      if (completed !== undefined) {
        data.completed = completed;
      }

      // Try cached record ID first
      const cachedId = cachedRecordIds.current[lessonId];
      if (cachedId) {
        try {
          return await pb.collection(Collections.PROGRESS).update<Progress>(cachedId, data);
        } catch {
          // Record may have been deleted; clear cache and fall through to lookup
          delete cachedRecordIds.current[lessonId];
        }
      }

      // Lookup existing record
      const result = await pb.collection(Collections.PROGRESS).getList<Progress>(1, 1, {
        filter: `lesson = "${lessonId}"`,
      });
      const existing = result.items;

      if (existing.length > 0) {
        cachedRecordIds.current[lessonId] = existing[0].id;
        return pb.collection(Collections.PROGRESS).update<Progress>(existing[0].id, data);
      } else {
        const created = await pb.collection(Collections.PROGRESS).create<Progress>({
          ...data,
          user: getCurrentUserId(),
          completed: completed ?? false,
          watchedSeconds: watchedSeconds ?? 0,
        });
        cachedRecordIds.current[lessonId] = created.id;
        return created;
      }
    },
    onSuccess: (_, { lessonId, watchedSeconds }) => {
      if (watchedSeconds !== undefined) {
        logger.debug('WATCH', `Progress saved: ${watchedSeconds}s (lesson: ${lessonId})`);
      }
      queryClient.invalidateQueries({ queryKey: progressKeys.lesson(lessonId) });
    },
  });
}

// Mark lesson as complete
export function useMarkLessonComplete() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      lessonId,
      completed,
    }: {
      lessonId: string;
      completed: boolean;
    }) => {
      // Check if progress exists
      const result = await pb.collection(Collections.PROGRESS).getList<Progress>(1, 1, {
        filter: `lesson = "${lessonId}"`,
      });

      const data = {
        lesson: lessonId,
        completed,
        lastWatched: new Date().toISOString(),
      };

      if (result.items.length > 0) {
        return pb.collection(Collections.PROGRESS).update<Progress>(result.items[0].id, data);
      } else {
        return pb.collection(Collections.PROGRESS).create<Progress>({
          ...data,
          user: getCurrentUserId(),
          watchedSeconds: 0,
        });
      }
    },
    onSuccess: (_, { lessonId, completed }) => {
      logger.info('WATCH', `Lesson ${completed ? 'completed' : 'marked as incomplete'}: ${lessonId}`);
      queryClient.invalidateQueries({ queryKey: progressKeys.lesson(lessonId) });
      queryClient.invalidateQueries({ queryKey: progressKeys.all });
      queryClient.invalidateQueries({ queryKey: courseKeys.all });
    },
  });
}

// Reset all progress for a course (deletes all progress records, resets status to not_started)
export function useResetCourseProgress() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (courseId: string) => {
      const modules = await pb.collection(Collections.MODULES).getFullList({
        filter: `course = "${courseId}"`,
      });
      if (modules.length === 0) {
        await setCourseStatus(pb, courseId, 'not_started');
        return;
      }

      const moduleIds = modules.map((m) => m.id);
      const lessonFilter = moduleIds.map((id) => `module = "${id}"`).join(' || ');
      const lessons = await pb.collection(Collections.LESSONS).getFullList<Lesson>({
        filter: lessonFilter,
      });

      if (lessons.length > 0) {
        const lessonIds = lessons.map((l) => l.id);
        const progress = await getProgressForLessons(pb, lessonIds);
        await Promise.all(progress.map((p) => pb.collection(Collections.PROGRESS).delete(p.id)));
      }

      await setCourseStatus(pb, courseId, 'not_started');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: progressKeys.all });
      queryClient.invalidateQueries({ queryKey: courseKeys.all });
    },
  });
}

// Auto-update course status based on progress
export function useUpdateCourseStatus() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (courseId: string) => {
      // Get course progress
      const modules = await pb.collection(Collections.MODULES).getFullList({
        filter: `course = "${courseId}"`,
      });

      if (modules.length === 0) return;

      const moduleIds = modules.map((m) => m.id);
      const lessonFilter = moduleIds.map((id) => `module = "${id}"`).join(' || ');

      const lessons = await pb.collection(Collections.LESSONS).getFullList<Lesson>({
        filter: lessonFilter,
      });

      if (lessons.length === 0) return;

      const lessonIds = lessons.map((l) => l.id);
      const progress = await getProgressForLessons(pb, lessonIds);

      const completedCount = progress.filter((p) => p.completed).length;
      const totalCount = lessons.length;

      let status: 'not_started' | 'in_progress' | 'completed';
      if (completedCount === 0) {
        status = 'not_started';
      } else if (completedCount === totalCount) {
        status = 'completed';
      } else {
        status = 'in_progress';
      }

      await setCourseStatus(pb, courseId, status);

      if (status === 'completed') {
        logger.info('WATCH', `Course completed: ${courseId} (${completedCount}/${totalCount} lessons)`);
      } else {
        logger.debug('WATCH', `Course status updated: ${status} (${completedCount}/${totalCount} lessons, course: ${courseId})`);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: courseKeys.all });
    },
  });
}
