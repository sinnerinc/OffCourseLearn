'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type PocketBase from 'pocketbase';
import { getPocketBase, getCurrentUserId, Collections } from '@/lib/pocketbase';
import { logger } from '@/lib/logger';
import type { Course, CourseState, CourseStatus } from '@/types';
import { courseKeys } from './use-courses';

// Course status is per user: each user has (at most) one course_states record
// per course. API rules scope every query below to the signed-in user.

export async function fetchCourseStatusMap(pb: PocketBase): Promise<Record<string, CourseStatus>> {
  const states = await pb
    .collection(Collections.COURSE_STATES)
    .getFullList<CourseState>({ fields: 'course,status', requestKey: null } as any);
  const map: Record<string, CourseStatus> = {};
  for (const s of states) map[s.course] = s.status;
  return map;
}

export async function fetchCourseStatus(pb: PocketBase, courseId: string): Promise<CourseStatus> {
  const result = await pb.collection(Collections.COURSE_STATES).getList<CourseState>(1, 1, {
    filter: pb.filter('course = {:courseId}', { courseId }),
    requestKey: null,
  } as any);
  return result.items[0]?.status ?? 'not_started';
}

export function withStatus<T extends Course>(course: T, statuses: Record<string, CourseStatus>): T {
  return { ...course, status: statuses[course.id] ?? 'not_started' };
}

export async function setCourseStatus(pb: PocketBase, courseId: string, status: CourseStatus) {
  const existing = await pb.collection(Collections.COURSE_STATES).getList<CourseState>(1, 1, {
    filter: pb.filter('course = {:courseId}', { courseId }),
    requestKey: null,
  } as any);

  if (existing.items.length > 0) {
    if (existing.items[0].status === status) return existing.items[0];
    return pb.collection(Collections.COURSE_STATES).update<CourseState>(existing.items[0].id, { status });
  }
  return pb.collection(Collections.COURSE_STATES).create<CourseState>({
    user: getCurrentUserId(),
    course: courseId,
    status,
  });
}

export function useSetCourseStatus() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ courseId, status }: { courseId: string; status: CourseStatus }) => {
      return setCourseStatus(pb, courseId, status);
    },
    onSuccess: (_, { courseId, status }) => {
      logger.info('COURSE', `Course status set to ${status}: ${courseId}`);
      queryClient.invalidateQueries({ queryKey: courseKeys.all });
      queryClient.invalidateQueries({ queryKey: ['courseStats'] });
    },
  });
}
