'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { getPocketBase, Collections, clearRememberMeCookie } from '@/lib/pocketbase';
import { logger } from '@/lib/logger';
import type { AppUser, UserSettings } from '@/types';

// The PocketBase LocalAuthStore re-parses localStorage on every `.model` read,
// returning a new object each time. useSyncExternalStore needs a stable
// snapshot, so cache the user and refresh it only when the auth store changes.
let cachedUser: AppUser | null | undefined;
let cacheListening = false;

function readUser(): AppUser | null {
  return (getPocketBase().authStore.model as AppUser | null) ?? null;
}

function ensureCacheListener() {
  if (cacheListening) return;
  cacheListening = true;
  // Registered before any subscriber's listener, so the cache is fresh by
  // the time React re-reads the snapshot.
  getPocketBase().authStore.onChange(() => {
    cachedUser = readUser();
  });
}

function subscribe(onStoreChange: () => void) {
  ensureCacheListener();
  return getPocketBase().authStore.onChange(() => onStoreChange());
}

function getSnapshot(): AppUser | null {
  ensureCacheListener();
  if (cachedUser === undefined) cachedUser = readUser();
  return cachedUser;
}

function getServerSnapshot(): AppUser | null {
  return null;
}

// The signed-in user, kept in sync with the PocketBase auth store (login,
// token refresh, profile updates all flow through it).
export function useCurrentUser() {
  const user = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return { user, isAdmin: user?.role === 'admin' };
}

export function getUserDisplayName(user: Pick<AppUser, 'name' | 'email'> | null | undefined): string {
  if (!user) return '';
  return user.name?.trim() || user.email || '';
}

export function getUserAvatarUrl(user: AppUser | null | undefined, thumb = '64x64'): string | null {
  if (!user?.avatar) return null;
  return getPocketBase().files.getUrl(user, user.avatar, { thumb });
}

const SETTINGS_SAVE_DELAY_MS = 400;
let settingsSaveTimer: ReturnType<typeof setTimeout> | null = null;

// Saves one section of the signed-in user's profile settings (stored as JSON
// on their user record). The auth store is updated immediately so the UI
// reacts at once; the server write is debounced so typing into a number
// field doesn't fire a request per keystroke (the latest value always wins).
export function saveUserSettings<K extends keyof UserSettings>(key: K, value: UserSettings[K]) {
  const pb = getPocketBase();
  const current = pb.authStore.model as AppUser | null;
  if (!current) return;

  const settings: UserSettings = { ...(current.settings ?? {}), [key]: value };
  pb.authStore.save(pb.authStore.token, { ...current, settings });

  if (settingsSaveTimer) clearTimeout(settingsSaveTimer);
  settingsSaveTimer = setTimeout(() => {
    settingsSaveTimer = null;
    const latest = pb.authStore.model as AppUser | null;
    if (!latest) return;
    pb.collection(Collections.USERS)
      .update(latest.id, { settings: latest.settings ?? {} }, { requestKey: null })
      .catch((e) => {
        logger.warn('SETTINGS', `Failed to save profile settings: ${e instanceof Error ? e.message : e}`);
      });
  }, SETTINGS_SAVE_DELAY_MS);
}

export function useSignOut() {
  return useCallback(() => {
    const pb = getPocketBase();
    pb.authStore.clear();
    document.cookie = 'pb_auth=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
    clearRememberMeCookie();
    // Full navigation so no cached data from this user survives in memory.
    window.location.href = '/login';
  }, []);
}
