'use client';

import { useQuery } from '@tanstack/react-query';
import { getPocketBase, Collections } from '@/lib/pocketbase';
import type { Lesson, Module, Course } from '@/types';

// Query keys
export const lessonKeys = {
  all: ['lessons'] as const,
  detail: (courseId: string, slug: string) => [...lessonKeys.all, 'detail', courseId, slug] as const,
  navigation: (id: string) => [...lessonKeys.all, 'navigation', id] as const,
};

// Fetch a single lesson by slug within a course
export function useLesson(lessonSlug: string, courseId: string) {
  const pb = getPocketBase();

  return useQuery({
    queryKey: lessonKeys.detail(courseId, lessonSlug),
    queryFn: async () => {
      const lesson = await pb.collection(Collections.LESSONS).getFirstListItem<Lesson>(
        `slug = "${lessonSlug}" && module.course = "${courseId}"`,
        { expand: 'module.course' }
      );

      return lesson;
    },
    enabled: !!lessonSlug && !!courseId,
  });
}

// Get prev/next lessons for navigation
export function useLessonNavigation(lessonId: string, moduleId: string, courseId: string) {
  const pb = getPocketBase();

  return useQuery({
    queryKey: lessonKeys.navigation(lessonId),
    queryFn: async () => {
      // Get all modules in the course
      const modules = await pb.collection(Collections.MODULES).getFullList<Module>({
        filter: `course = "${courseId}"`,
        sort: 'sortOrder',
        requestKey: null,
      } as any);

      // Get all lessons in these modules
      const moduleIds = modules.map((m) => m.id);
      const lessonFilter = moduleIds.map((id) => `module = "${id}"`).join(' || ');

      const allLessons = await pb.collection(Collections.LESSONS).getFullList<Lesson>({
        filter: lessonFilter,
        sort: 'sortOrder',
        requestKey: null,
      } as any);

      // Sort lessons by module order, then lesson order
      const sortedLessons = allLessons.sort((a, b) => {
        const moduleAIdx = moduleIds.indexOf(a.module);
        const moduleBIdx = moduleIds.indexOf(b.module);

        if (moduleAIdx !== moduleBIdx) {
          return moduleAIdx - moduleBIdx;
        }
        return a.sortOrder - b.sortOrder;
      });

      // Find current lesson index
      const currentIdx = sortedLessons.findIndex((l) => l.id === lessonId);

      return {
        prev: currentIdx > 0 ? sortedLessons[currentIdx - 1] : null,
        next: currentIdx < sortedLessons.length - 1 ? sortedLessons[currentIdx + 1] : null,
        current: sortedLessons[currentIdx] || null,
        total: sortedLessons.length,
        position: currentIdx + 1,
      };
    },
    enabled: !!lessonId && !!moduleId && !!courseId,
  });
}
