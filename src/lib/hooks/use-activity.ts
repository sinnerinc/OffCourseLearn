'use client';

import { useCallback, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getPocketBase, getCurrentUserId, Collections } from '@/lib/pocketbase';
import { getLocalDateString } from '@/lib/utils';
import { logger } from '@/lib/logger';
import type { Activity } from '@/types';

export const activityKeys = {
  all: ['activity'] as const,
  range: (start: string, end: string, courseIds?: string[]) =>
    [...activityKeys.all, 'range', start, end, courseIds ?? null] as const,
};

function cacheKey(courseId: string, date: string) {
  return `${courseId}:${date}`;
}

// Tracks actual watch-time seconds per course/day, backed by an in-memory
// record-id cache so repeated ticks avoid a lookup round-trip.
export function useTrackActivity() {
  const pb = getPocketBase();
  const cachedRecordIds = useRef<Record<string, string>>({});

  const trackSeconds = useCallback(
    async (courseId: string, seconds: number) => {
      if (!courseId || seconds <= 0) return;
      const date = getLocalDateString();
      const key = cacheKey(courseId, date);

      const cachedId = cachedRecordIds.current[key];
      if (cachedId) {
        try {
          await pb.collection(Collections.ACTIVITY).update(cachedId, { 'seconds+': seconds } as any);
          return;
        } catch {
          delete cachedRecordIds.current[key];
        }
      }

      try {
        const result = await pb.collection(Collections.ACTIVITY).getList<Activity>(1, 1, {
          filter: `course = "${courseId}" && date = "${date}"`,
        });
        const existing = result.items[0];
        if (existing) {
          cachedRecordIds.current[key] = existing.id;
          await pb.collection(Collections.ACTIVITY).update(existing.id, { 'seconds+': seconds } as any);
        } else {
          const created = await pb.collection(Collections.ACTIVITY).create<Activity>({
            user: getCurrentUserId(),
            course: courseId,
            date,
            seconds,
          });
          cachedRecordIds.current[key] = created.id;
        }
      } catch (e) {
        logger.debug('WATCH', `Failed to track activity: ${e}`);
      }
    },
    [pb]
  );

  // Best-effort flush for beforeunload — only works if we already have a
  // cached record id (mirrors saveProgressDirect's tradeoff in the lesson page).
  const trackSecondsDirect = useCallback(
    (courseId: string, seconds: number) => {
      if (!courseId || seconds <= 0) return;
      const date = getLocalDateString();
      const key = cacheKey(courseId, date);
      const cachedId = cachedRecordIds.current[key];
      if (!cachedId) return;

      const url = `${pb.baseUrl}/api/collections/${Collections.ACTIVITY}/records/${cachedId}`;
      fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: pb.authStore.token },
        body: JSON.stringify({ 'seconds+': seconds }),
        keepalive: true,
      }).catch(() => {});
    },
    [pb]
  );

  return { trackSeconds, trackSecondsDirect };
}

async function fetchActivity(start: string, end: string, courseIds?: string[]): Promise<Activity[]> {
  const pb = getPocketBase();
  const filterParts = [`date >= "${start}"`, `date <= "${end}"`];
  if (courseIds && courseIds.length > 0) {
    filterParts.push('(' + courseIds.map((id) => `course = "${id}"`).join(' || ') + ')');
  }

  return pb.collection(Collections.ACTIVITY).getFullList<Activity>({
    filter: filterParts.join(' && '),
    expand: 'course',
    requestKey: null,
  } as any);
}

// Fetch raw activity records for a date range, optionally scoped to a set of courses.
export function useActivityRange(start: string, end: string, courseIds?: string[]) {
  return useQuery({
    queryKey: activityKeys.range(start, end, courseIds),
    queryFn: () => fetchActivity(start, end, courseIds),
    enabled: !!start && !!end,
  });
}

// Fetch raw activity records for a single course over a date range.
export function useCourseActivity(courseId: string, start: string, end: string) {
  return useQuery({
    queryKey: activityKeys.range(start, end, [courseId]),
    queryFn: () => fetchActivity(start, end, [courseId]),
    enabled: !!courseId && !!start && !!end,
  });
}
