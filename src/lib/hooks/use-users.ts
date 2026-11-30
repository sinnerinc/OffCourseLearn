'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPocketBase, Collections } from '@/lib/pocketbase';
import { logger } from '@/lib/logger';
import type { AppUser, UserRole } from '@/types';

// Admin user management. PocketBase API rules make these admin-only (and
// stop an admin from changing their own role or deleting themselves).

export const userKeys = {
  all: ['users'] as const,
  list: () => [...userKeys.all, 'list'] as const,
};

export function useUsers(enabled = true) {
  const pb = getPocketBase();

  return useQuery({
    queryKey: userKeys.list(),
    queryFn: async () => {
      return pb.collection(Collections.USERS).getFullList<AppUser>({ sort: 'email' });
    },
    enabled,
  });
}

export function useCreateUser() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { email: string; name?: string; password: string; role: UserRole }) => {
      return pb.collection(Collections.USERS).create<AppUser>({
        email: data.email,
        name: data.name ?? '',
        password: data.password,
        passwordConfirm: data.password,
        role: data.role,
        verified: true,
      });
    },
    onSuccess: (user) => {
      logger.info('SETTINGS', `User created: ${user.email} (${user.role})`);
      queryClient.invalidateQueries({ queryKey: userKeys.list() });
    },
  });
}

export function useUpdateUser() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      userId,
      data,
    }: {
      userId: string;
      data: { role?: UserRole; name?: string; password?: string };
    }) => {
      const payload: Record<string, unknown> = {};
      if (data.role !== undefined) payload.role = data.role;
      if (data.name !== undefined) payload.name = data.name;
      if (data.password) {
        payload.password = data.password;
        payload.passwordConfirm = data.password;
      }
      return pb.collection(Collections.USERS).update<AppUser>(userId, payload);
    },
    onSuccess: (user, { data }) => {
      const changes = [
        data.role !== undefined ? `role=${data.role}` : null,
        data.password ? 'password reset' : null,
      ].filter(Boolean);
      logger.info('SETTINGS', `User updated: ${user.email}${changes.length ? ` (${changes.join(', ')})` : ''}`);
      queryClient.invalidateQueries({ queryKey: userKeys.list() });
    },
  });
}

export function useDeleteUser() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (userId: string) => {
      await pb.collection(Collections.USERS).delete(userId);
    },
    onSuccess: (_, userId) => {
      logger.info('SETTINGS', `User deleted: ${userId}`);
      queryClient.invalidateQueries({ queryKey: userKeys.list() });
    },
  });
}
