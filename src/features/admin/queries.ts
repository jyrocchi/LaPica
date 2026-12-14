import { useQuery } from '@tanstack/react-query';
import { useProfile, useRepository } from '../../app/context';

export function useAdmin() {
  const repository = useRepository();
  const profile = useProfile();
  const scope = ['admin', profile.data?.id];
  const enabled = profile.data?.role === 'administrador';
  return {
    suggestions: useQuery({ queryKey: [...scope, 'suggestions'], queryFn: () => repository.suggestions(), enabled }),
    reports: useQuery({ queryKey: [...scope, 'reports'], queryFn: () => repository.reports(), enabled }),
    audit: useQuery({ queryKey: [...scope, 'audit'], queryFn: () => repository.audit(), enabled }),
  };
}
