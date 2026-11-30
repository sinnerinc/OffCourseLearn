'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPocketBase, getCurrentUserId, Collections } from '@/lib/pocketbase';
import { generateSlug, ensureUniqueSlug } from '@/lib/slug';
import type { WishlistCourse, CreateWishlistCourseRequest } from '@/types';
import { otherCoursesKeys } from './use-other-courses';

export const wishlistKeys = {
  all: ['wishlist'] as const,
  lists: () => [...wishlistKeys.all, 'list'] as const,
  list: (includeArchived: boolean) => [...wishlistKeys.lists(), { includeArchived }] as const,
  details: () => [...wishlistKeys.all, 'detail'] as const,
  detail: (id: string) => [...wishlistKeys.details(), id] as const,
};

export function useWishlistCourses(includeArchived = false) {
  const pb = getPocketBase();

  return useQuery({
    queryKey: wishlistKeys.list(includeArchived),
    queryFn: async () => {
      const options: any = {
        expand: 'tags,source,currency',
        filter: includeArchived
          ? 'category = "wishlist"'
          : 'category = "wishlist" && status = "active"',
      };

      return pb.collection(Collections.OTHER_COURSES).getFullList<WishlistCourse>(options);
    },
  });
}

export function useWishlistCourse(slug: string) {
  const pb = getPocketBase();

  return useQuery({
    queryKey: wishlistKeys.detail(slug),
    queryFn: async () => {
      return pb.collection(Collections.OTHER_COURSES).getFirstListItem<WishlistCourse>(
        `slug = "${slug}" && category = "wishlist"`,
        { expand: 'tags,source,currency' }
      );
    },
    enabled: !!slug,
  });
}

export function useCreateWishlistCourse() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateWishlistCourseRequest) => {
      const existing = await pb.collection(Collections.OTHER_COURSES).getFullList<WishlistCourse>({
        filter: 'category = "wishlist"',
        fields: 'slug',
      });
      const existingSlugs = new Set(existing.map((c) => c.slug).filter(Boolean));
      const slug = ensureUniqueSlug(generateSlug(data.name), existingSlugs);
      return pb.collection(Collections.OTHER_COURSES).create<WishlistCourse>({
        ...data,
        slug,
        user: getCurrentUserId(),
        status: 'active',
        category: 'wishlist',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: wishlistKeys.lists() });
    },
  });
}

export function useUpdateWishlistCourse() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<WishlistCourse> }) => {
      return pb.collection(Collections.OTHER_COURSES).update<WishlistCourse>(id, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: wishlistKeys.lists() });
      queryClient.invalidateQueries({ queryKey: wishlistKeys.details() });
    },
  });
}

export function useDeleteWishlistCourse() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await pb.collection(Collections.OTHER_COURSES).delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: wishlistKeys.lists() });
    },
  });
}

export function usePromoteToOtherCourse() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      return pb.collection(Collections.OTHER_COURSES).update<WishlistCourse>(id, { category: 'other' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: wishlistKeys.lists() });
      queryClient.invalidateQueries({ queryKey: wishlistKeys.details() });
      queryClient.invalidateQueries({ queryKey: otherCoursesKeys.lists() });
    },
  });
}
