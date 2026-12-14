import { useEffect } from 'react';
import type { FieldValues, UseFormWatch } from 'react-hook-form';
import { writeLocal } from '../utils/storage';

export function useDraft<T extends FieldValues>(key: string, watch: UseFormWatch<T>) {
  useEffect(() => {
    const subscription = watch((data) => {
      try { writeLocal(key, data); } catch { /* The current form remains editable. */ }
    });
    return () => subscription.unsubscribe();
  }, [key, watch]);
}
