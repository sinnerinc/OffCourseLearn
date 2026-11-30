'use client';

import { useCallback, useMemo } from 'react';
import { logger } from '@/lib/logger';
import { useCurrentUser, saveUserSettings } from './use-auth';
import { readLegacyLocalSettings } from './legacy-settings';
import type { ActivitySettings } from '@/types';

export type { ActivitySettings };

// Formerly stored in localStorage; now per user (see use-watch-settings.ts).
const LEGACY_STORAGE_KEY = 'offcourselearn:activitySettings';

const DEFAULT_SETTINGS: ActivitySettings = {
  lightMaxMinutes: 10,
  mediumMaxMinutes: 30,
};

export function useActivitySettings() {
  const { user } = useCurrentUser();
  const stored = user?.settings?.activity;

  const settings = useMemo<ActivitySettings>(
    () => ({
      ...DEFAULT_SETTINGS,
      ...(stored ? {} : readLegacyLocalSettings<ActivitySettings>(LEGACY_STORAGE_KEY)),
      ...(stored ?? {}),
    }),
    [stored]
  );

  const setLightMaxMinutes = useCallback(
    (value: number) => {
      const next: ActivitySettings = { ...settings, lightMaxMinutes: Math.max(1, value) };
      logger.info('SETTINGS', `Activity setting changed: lightMaxMinutes=${next.lightMaxMinutes}`);
      void saveUserSettings('activity', next);
    },
    [settings]
  );

  const setMediumMaxMinutes = useCallback(
    (value: number) => {
      const next: ActivitySettings = { ...settings, mediumMaxMinutes: Math.max(1, value) };
      logger.info('SETTINGS', `Activity setting changed: mediumMaxMinutes=${next.mediumMaxMinutes}`);
      void saveUserSettings('activity', next);
    },
    [settings]
  );

  return { settings, setLightMaxMinutes, setMediumMaxMinutes };
}

// 0 -> empty, 0 < m < light -> light green, < medium -> medium green, >= medium -> dark green
export function getActivityBucket(seconds: number, settings: ActivitySettings): 0 | 1 | 2 | 3 {
  const minutes = seconds / 60;
  if (minutes <= 0) return 0;
  if (minutes < settings.lightMaxMinutes) return 1;
  if (minutes < settings.mediumMaxMinutes) return 2;
  return 3;
}
