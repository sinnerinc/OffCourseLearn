'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPocketBase, Collections } from '@/lib/pocketbase';
import { logger } from '@/lib/logger';
import type { Currency } from '@/types';

export const currencyKeys = {
  all: ['currencies'] as const,
  list: () => [...currencyKeys.all, 'list'] as const,
};

export function useCurrencies() {
  const pb = getPocketBase();

  return useQuery({
    queryKey: currencyKeys.list(),
    queryFn: async () => {
      return pb.collection(Collections.CURRENCIES).getFullList<Currency>({
        sort: 'code',
      });
    },
  });
}

export function useCreateCurrency() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { code: string; symbol?: string; name?: string }) => {
      return pb.collection(Collections.CURRENCIES).create<Currency>(data);
    },
    onSuccess: (_, variables) => {
      logger.info('SETTINGS', `Currency created: ${variables.code}${variables.name ? ` (${variables.name})` : ''}`);
      queryClient.invalidateQueries({ queryKey: currencyKeys.list() });
    },
  });
}

export function useUpdateCurrency() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ currencyId, data }: { currencyId: string; data: Partial<Currency> }) => {
      return pb.collection(Collections.CURRENCIES).update<Currency>(currencyId, data);
    },
    onSuccess: (_, variables) => {
      const label = variables.data.code ?? variables.currencyId;
      logger.info('SETTINGS', `Currency updated: ${label}`);
      queryClient.invalidateQueries({ queryKey: currencyKeys.list() });
    },
  });
}

export function useDeleteCurrency() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (currencyId: string) => {
      logger.info('SETTINGS', `Currency deleted: ${currencyId}`);
      await pb.collection(Collections.CURRENCIES).delete(currencyId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: currencyKeys.list() });
    },
  });
}
