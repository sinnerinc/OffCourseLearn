'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPocketBase, Collections } from '@/lib/pocketbase';
import { logger } from '@/lib/logger';
import type { Course, Module, Lesson, Tag, CourseFilters } from '@/types';
import { fetchCourseStatusMap, fetchCourseStatus, withStatus } from './use-course-states';

// Query keys
export const courseKeys = {
  all: ['courses'] as const,
  lists: () => [...courseKeys.all, 'list'] as const,
  list: (filters: CourseFilters) => [...courseKeys.lists(), filters] as const,
  details: () => [...courseKeys.all, 'detail'] as const,
  detail: (slug: string) => [...courseKeys.details(), slug] as const,
  modules: (courseId: string) => [...courseKeys.all, 'modules', courseId] as const,
};

export const tagKeys = {
  all: ['tags'] as const,
  list: () => [...tagKeys.all, 'list'] as const,
};

// Fetch all courses with optional filters
export function useCourses(filters: CourseFilters = {}) {
  const pb = getPocketBase();

  return useQuery({
    queryKey: courseKeys.list(filters),
    queryFn: async () => {
      const filterParts: string[] = [];

      if (filters.search) {
        filterParts.push(`title ~ "${filters.search}"`);
      }

      if (filters.tags && filters.tags.length > 0) {
        const tagFilters = filters.tags.map((tagId) => `tags ~ "${tagId}"`);
        filterParts.push(`(${tagFilters.join(' || ')})`);
      }

      const filter = filterParts.join(' && ');

      const options: any = {
        expand: 'tags,source,currency',
      };

      if (filter) {
        options.filter = filter;
      }

      // Status is per user (course_states), so it's merged in and filtered here.
      const [courses, statuses] = await Promise.all([
        pb.collection(Collections.COURSES).getFullList<Course>({ ...options, requestKey: null }),
        fetchCourseStatusMap(pb),
      ]);

      return courses
        .map((course) => withStatus(course, statuses))
        .filter((course) => {
          if (filters.status === 'archived') return course.status === 'archived';
          if (course.status === 'archived') return false; // default: exclude archived
          if (filters.status && filters.status !== 'all') return course.status === filters.status;
          return true;
        });
    },
  });
}

// Fetch a single course by slug
export function useCourse(courseSlug: string) {
  const pb = getPocketBase();

  return useQuery({
    queryKey: courseKeys.detail(courseSlug),
    queryFn: async () => {
      const course = await pb.collection(Collections.COURSES).getFirstListItem<Course>(
        `slug = "${courseSlug}"`,
        { expand: 'tags,source,currency' }
      );
      const status = await fetchCourseStatus(pb, course.id);

      return { ...course, status };
    },
    enabled: !!courseSlug,
  });
}

// Fetch modules and lessons for a course
export function useCourseModules(courseId: string) {
  const pb = getPocketBase();

  return useQuery({
    queryKey: courseKeys.modules(courseId),
    queryFn: async () => {
      // Fetch modules
      const modules = await pb.collection(Collections.MODULES).getFullList<Module>({
        filter: `course = "${courseId}"`,
        sort: 'sortOrder',
      });

      // Fetch all lessons for these modules
      const moduleIds = modules.map((m) => m.id);
      const lessonFilter = moduleIds.map((id) => `module = "${id}"`).join(' || ');

      const lessons = lessonFilter
        ? await pb.collection(Collections.LESSONS).getFullList<Lesson>({
            filter: lessonFilter,
            sort: 'sortOrder',
          })
        : [];

      // Group lessons by module
      const modulesWithLessons = modules.map((mod) => ({
        ...mod,
        lessons: lessons.filter((l) => l.module === mod.id),
      }));

      return modulesWithLessons;
    },
    enabled: !!courseId,
  });
}

// Update course
export function useUpdateCourse() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      courseId,
      data,
    }: {
      courseId: string;
      data: Partial<Course>;
    }) => {
      return pb.collection(Collections.COURSES).update<Course>(courseId, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: courseKeys.details() });
      queryClient.invalidateQueries({ queryKey: courseKeys.lists() });
    },
  });
}

// Delete course
export function useDeleteCourse() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (courseId: string) => {
      logger.info('COURSE', `Course deleted: ${courseId}`);
      await pb.collection(Collections.COURSES).delete(courseId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: courseKeys.lists() });
    },
  });
}

// Fetch all tags
export function useTags() {
  const pb = getPocketBase();

  return useQuery({
    queryKey: tagKeys.list(),
    queryFn: async () => {
      return pb.collection(Collections.TAGS).getFullList<Tag>({
        sort: 'name',
      });
    },
  });
}

// Create tag
export function useCreateTag() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { name: string; color: string }) => {
      return pb.collection(Collections.TAGS).create<Tag>(data);
    },
    onSuccess: (_, variables) => {
      logger.info('SETTINGS', `Tag created: "${variables.name}" (${variables.color})`);
      queryClient.invalidateQueries({ queryKey: tagKeys.list() });
    },
  });
}

// Update tag
export function useUpdateTag() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      tagId,
      data,
    }: {
      tagId: string;
      data: Partial<Tag>;
    }) => {
      return pb.collection(Collections.TAGS).update<Tag>(tagId, data);
    },
    onSuccess: (_, variables) => {
      const label = variables.data.name ? `"${variables.data.name}"` : variables.tagId;
      logger.info('SETTINGS', `Tag updated: ${label}`);
      queryClient.invalidateQueries({ queryKey: tagKeys.list() });
      queryClient.invalidateQueries({ queryKey: courseKeys.lists() });
    },
  });
}

// Delete tag
export function useDeleteTag() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (tagId: string) => {
      logger.info('SETTINGS', `Tag deleted: ${tagId}`);
      await pb.collection(Collections.TAGS).delete(tagId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tagKeys.list() });
      queryClient.invalidateQueries({ queryKey: courseKeys.lists() });
    },
  });
}

// Get module, lesson, and progress counts for all courses
export function useCourseCounts() {
  const pb = getPocketBase();

  return useQuery({
    queryKey: ['courseCounts'],
    queryFn: async () => {
      const modules = await pb.collection(Collections.MODULES).getFullList<Module>();
      const lessons = await pb.collection(Collections.LESSONS).getFullList<Lesson>();

      const moduleIdToCourseId: Record<string, string> = {};
      const modulesByCourse: Record<string, number> = {};
      for (const mod of modules) {
        moduleIdToCourseId[mod.id] = mod.course;
        modulesByCourse[mod.course] = (modulesByCourse[mod.course] || 0) + 1;
      }

      const lessonIdToCourseId: Record<string, string> = {};
      const lessonsByCourse: Record<string, number> = {};
      for (const lesson of lessons) {
        const courseId = moduleIdToCourseId[lesson.module];
        if (courseId) {
          lessonIdToCourseId[lesson.id] = courseId;
          lessonsByCourse[courseId] = (lessonsByCourse[courseId] || 0) + 1;
        }
      }

      const progress = await pb.collection(Collections.PROGRESS).getFullList({
        filter: 'completed = true',
      } as any);

      const completedByCourse: Record<string, number> = {};
      for (const p of progress) {
        const courseId = lessonIdToCourseId[p.lesson];
        if (courseId) {
          completedByCourse[courseId] = (completedByCourse[courseId] || 0) + 1;
        }
      }

      const counts: Record<string, { modulesCount: number; lessonsCount: number; completedLessons: number }> = {};
      for (const courseId of Object.keys(modulesByCourse)) {
        counts[courseId] = {
          modulesCount: modulesByCourse[courseId],
          lessonsCount: lessonsByCourse[courseId] || 0,
          completedLessons: completedByCourse[courseId] || 0,
        };
      }

      return counts;
    },
  });
}

// Get course stats
export function useCourseStats() {
  const pb = getPocketBase();

  return useQuery({
    queryKey: ['courseStats'],
    queryFn: async () => {
      const [rawCourses, statuses] = await Promise.all([
        pb.collection(Collections.COURSES).getFullList<Course>({ fields: 'id', requestKey: null } as any),
        fetchCourseStatusMap(pb),
      ]);
      const courses = rawCourses.map((c) => withStatus(c, statuses));

      const stats = {
        totalCourses: courses.length,
        notStarted: courses.filter((c) => c.status === 'not_started').length,
        inProgress: courses.filter((c) => c.status === 'in_progress').length,
        completed: courses.filter((c) => c.status === 'completed').length,
      };

      return stats;
    },
  });
}
