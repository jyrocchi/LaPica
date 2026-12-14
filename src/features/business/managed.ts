import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { useProfile, useRepository } from '../../app/context';

export function useManaged() {
  const repository = useRepository();
  const profile = useProfile();
  return useQuery({
    queryKey: ['managed', profile.data?.id, profile.data?.role],
    queryFn: () => repository.managed(),
    enabled: Boolean(profile.data && profile.data.role !== 'usuario'),
  });
}
export function useManagedSelection(mobile = false) {
  const managed = useManaged();
  const [params, setParams] = useSearchParams();
  const items = (managed.data ?? []).filter((item) => !mobile || item.mobile);
  const selectedId = params.get('id');
  return {
    managed, items, item: selectedId ? items.find((item) => item.id === selectedId) : items[0],
    select: (id: string) => setParams({ id }),
  };
}
