'use client';

import { useState, useEffect, useCallback } from 'react';
import { logger } from '@/lib/logger';

const STORAGE_KEY = 'offcourselearn:activitySettings';

export interface ActivitySettings {
  lightMaxMinutes: number;
  mediumMaxMinutes: number;
}

const DEFAULT_SETTINGS: ActivitySettings = {
  lightMaxMinutes: 10,
  mediumMaxMinutes: 30,
};

function loadSettings(): ActivitySettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(settings: ActivitySettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function useActivitySettings() {
  const [settings, setSettings] = useState<ActivitySettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    setSettings(loadSettings());
  }, []);

  const setLightMaxMinutes = useCallback((value: number) => {
    setSettings((prev) => {
      const next: ActivitySettings = { ...prev, lightMaxMinutes: Math.max(1, value) };
      saveSettings(next);
      logger.info('SETTINGS', `Activity setting changed: lightMaxMinutes=${next.lightMaxMinutes}`);
      return next;
    });
  }, []);

  const setMediumMaxMinutes = useCallback((value: number) => {
    setSettings((prev) => {
      const next: ActivitySettings = { ...prev, mediumMaxMinutes: Math.max(1, value) };
      saveSettings(next);
      logger.info('SETTINGS', `Activity setting changed: mediumMaxMinutes=${next.mediumMaxMinutes}`);
      return next;
    });
  }, []);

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
