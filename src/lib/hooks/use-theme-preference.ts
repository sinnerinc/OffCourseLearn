'use client';

import { useCallback, useEffect } from 'react';
import { useTheme } from 'next-themes';
import { logger } from '@/lib/logger';
import { applyColorTheme, resolveColorTheme, type ThemeMode } from '@/lib/themes';
import { useCurrentUser, saveUserSettings } from './use-auth';

// Light/dark/system is a per-user profile setting. next-themes keeps applying it locally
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

// The colour themes used in light and in dark mode, also per-user settings.
// useSyncThemeFromProfile applies them to the page.
export function useColorThemes() {
  const { user } = useCurrentUser();

  const setColorTheme = useCallback((mode: ThemeMode, value: string) => {
    saveUserSettings(mode === 'light' ? 'lightTheme' : 'darkTheme', value);
    logger.info('SETTINGS', `Colour theme for ${mode} mode changed to: ${value}`);
  }, []);

  return {
    lightTheme: resolveColorTheme('light', user?.settings?.lightTheme),
    darkTheme: resolveColorTheme('dark', user?.settings?.darkTheme),
    setColorTheme,
  };
}

// Applies the signed-in user's saved themes (e.g. after signing in on a new
// device, or when another user signs in on this one).
export function useSyncThemeFromProfile() {
  const { user } = useCurrentUser();
  const { theme, setTheme } = useTheme();
  const { lightTheme, darkTheme } = useColorThemes();
  const savedTheme = user?.settings?.theme;

  useEffect(() => {
    if (savedTheme && savedTheme !== theme) {
      setTheme(savedTheme);
    }
    // Only react to the profile value changing, not to local theme changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedTheme, user?.id]);

  // Signed out, the page keeps the last themes used in this browser.
  useEffect(() => {
    if (!user?.id) return;
    applyColorTheme('light', lightTheme);
    applyColorTheme('dark', darkTheme);
  }, [user?.id, lightTheme, darkTheme]);
}
