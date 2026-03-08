'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPocketBase, Collections } from '@/lib/pocketbase';
import { logger } from '@/lib/logger';
import type { Source } from '@/types';

export const sourceKeys = {
  all: ['sources'] as const,
  list: () => [...sourceKeys.all, 'list'] as const,
};

export function useSources() {
  const pb = getPocketBase();

  return useQuery({
    queryKey: sourceKeys.list(),
    queryFn: async () => {
      return pb.collection(Collections.SOURCES).getFullList<Source>({
        sort: 'name',
      });
    },
  });
}

export function useCreateSource() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { name: string }) => {
      return pb.collection(Collections.SOURCES).create<Source>(data);
    },
    onSuccess: (_, variables) => {
      logger.info('SETTINGS', `Source created: "${variables.name}"`);
      queryClient.invalidateQueries({ queryKey: sourceKeys.list() });
    },
  });
}

export function useUpdateSource() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ sourceId, data }: { sourceId: string; data: Partial<Source> }) => {
      return pb.collection(Collections.SOURCES).update<Source>(sourceId, data);
    },
    onSuccess: (_, variables) => {
      const label = variables.data.name ? `"${variables.data.name}"` : variables.sourceId;
      logger.info('SETTINGS', `Source updated: ${label}`);
      queryClient.invalidateQueries({ queryKey: sourceKeys.list() });
    },
  });
}

export function useDeleteSource() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (sourceId: string) => {
      logger.info('SETTINGS', `Source deleted: ${sourceId}`);
      await pb.collection(Collections.SOURCES).delete(sourceId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sourceKeys.list() });
    },
  });
}
