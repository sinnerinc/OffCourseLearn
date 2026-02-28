'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPocketBase, Collections } from '@/lib/pocketbase';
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
    onSuccess: () => {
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: currencyKeys.list() });
    },
  });
}

export function useDeleteCurrency() {
  const pb = getPocketBase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (currencyId: string) => {
      await pb.collection(Collections.CURRENCIES).delete(currencyId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: currencyKeys.list() });
    },
  });
}
