'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPocketBase, getCurrentUserId, Collections } from '@/lib/pocketbase';
import { generateSlug, ensureUniqueSlug } from '@/lib/slug';
import type { OtherCourse, CreateOtherCourseRequest } from '@/types';

export const otherCoursesKeys = {
  all: ['other-courses'] as const,
  lists: () => [...otherCoursesKeys.all, 'list'] as const,
  list: (includeArchived: boolean) => [...otherCoursesKeys.lists(), { includeArchived }] as const,
  details: () => [...otherCoursesKeys.all, 'detail'] as const,
  detail: (id: string) => [...otherCoursesKeys.details(), id] as const,
};

export function useOtherCourses(includeArchived = false) {
  const pb = getPocketBase();

  return useQuery({
    queryKey: otherCoursesKeys.list(includeArchived),
    queryFn: async () => {
      const options: any = {
        expand: 'tags,source,currency',
        filter: includeArchived
          ? 'category = "other"'
          : 'category = "other" && status = "active"',
      };

      return pb.collection(Collections.OTHER_COURSES).getFullList<OtherCourse>(options);
    },
  });
}

export function useOtherCourse(slug: string) {
  const pb = getPocketBase();

  return useQuery({
    queryKey: otherCoursesKeys.detail(slug),
    queryFn: async () => {
      return pb.collection(Collections.OTHER_COURSES).getFirstListItem<OtherCourse>(
        `slug = "${slug}" && category = "other"`,
        { expand: 'tags,source,currency' }
      );
    },
    enabled: !!slug,
  });
}

export function useCreateOtherCourse() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateOtherCourseRequest) => {
      const existing = await pb.collection(Collections.OTHER_COURSES).getFullList<OtherCourse>({
        filter: 'category = "other"',
        fields: 'slug',
      });
      const existingSlugs = new Set(existing.map((c) => c.slug).filter(Boolean));
      const slug = ensureUniqueSlug(generateSlug(data.name), existingSlugs);
      return pb.collection(Collections.OTHER_COURSES).create<OtherCourse>({
        ...data,
        slug,
        user: getCurrentUserId(),
        status: 'active',
        category: 'other',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: otherCoursesKeys.lists() });
    },
  });
}

export function useUpdateOtherCourse() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<OtherCourse> }) => {
      return pb.collection(Collections.OTHER_COURSES).update<OtherCourse>(id, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: otherCoursesKeys.lists() });
      queryClient.invalidateQueries({ queryKey: otherCoursesKeys.details() });
    },
  });
}

export function useDeleteOtherCourse() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await pb.collection(Collections.OTHER_COURSES).delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: otherCoursesKeys.lists() });
    },
  });
}
