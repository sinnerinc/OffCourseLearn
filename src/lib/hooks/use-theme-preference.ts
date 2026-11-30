'use client';

import { useCallback, useEffect } from 'react';
import { useTheme } from 'next-themes';
import { logger } from '@/lib/logger';
import { useCurrentUser, saveUserSettings } from './use-auth';

// Theme is a per-user profile setting. next-themes keeps applying it locally
// (no flash on load); this hook additionally saves changes to the profile.
export function useThemePreference() {
  const { theme, setTheme } = useTheme();

  const setThemePreference = useCallback(
    (value: string) => {
      setTheme(value);
      saveUserSettings('theme', value);
      logger.info('SETTINGS', `Theme changed to: ${value}`);
    },
    [setTheme]
  );

  return { theme, setTheme: setThemePreference };
}

// Applies the signed-in user's saved theme (e.g. after signing in on a new
// device, or when another user signs in on this one).
export function useSyncThemeFromProfile() {
  const { user } = useCurrentUser();
  const { theme, setTheme } = useTheme();
  const savedTheme = user?.settings?.theme;

  useEffect(() => {
    if (savedTheme && savedTheme !== theme) {
      setTheme(savedTheme);
    }
    // Only react to the profile value changing, not to local theme changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedTheme, user?.id]);
}
