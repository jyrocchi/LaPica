import { createContext, useContext } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { catalog } from '../data/catalog';
import type { Repository } from '../repositories/repository';
import { useAppStore } from '../stores/app';
import type { Profile } from '../types/domain';
import { useOnline } from '../hooks/useOnline';

export const RepositoryContext = createContext<Repository | null>(null);
export function useRepository() {
  const repository = useContext(RepositoryContext);
  if (!repository) throw new Error('Repositorio no disponible.');
  return repository;
}
export function useCatalog() {
  const repository = useRepository();
  return useQuery({ queryKey: ['catalog'], queryFn: () => repository.catalog(), placeholderData: catalog, staleTime: 300_000 }).data ?? catalog;
}
export function useProfile() {
  const repository = useRepository();
  return useQuery<Profile | null>({ queryKey: ['profile'], queryFn: () => repository.profile(), staleTime: Infinity });
}
export function useAction<T>(action: (input: T) => Promise<void>, success?: string) {
  const repository = useRepository();
  const queryClient = useQueryClient();
  const notify = useAppStore((state) => state.notify);
  return useMutation({
    networkMode: 'always',
    mutationFn: async (input: T) => {
      if (repository.mode === 'live' && !navigator.onLine) throw new Error('Necesitas conexión para guardar cambios.');
      await action(input);
    },
    onSuccess: async () => {
      if (success) notify(success);
      await queryClient.invalidateQueries();
    },
    onError: (error) => notify(error instanceof Error ? error.message : 'No pudimos guardar los cambios.', 'error'),
  });
}
export function useCanWrite() {
  const repository = useRepository();
  const online = useOnline();
  return repository.mode === 'demo' || online;
}
