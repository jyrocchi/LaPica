import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { QuickSearch } from '../../src/components/filters/Filters';
import { MockRepository } from '../../src/repositories/mock';
import { emptyFilters } from '../../src/utils/discovery';

afterEach(() => { cleanup(); localStorage.clear(); });

it('publica una búsqueda con debounce y permite limpiarla al instante', async () => {
  const submit = vi.fn();
  render(<QuickSearch value="" onSearch={submit} />);
  fireEvent.change(screen.getByRole('textbox', { name: 'Buscar establecimientos' }), { target: { value: 'Curicó' } });
  expect(submit).not.toHaveBeenCalled();
  await waitFor(() => expect(submit).toHaveBeenCalledWith('Curicó'), { timeout: 1000 });
  fireEvent.click(screen.getByRole('button', { name: 'Limpiar búsqueda' }));
  expect(submit).toHaveBeenLastCalledWith('');
});

it('persiste favoritos por cuenta y bloquea edición sin rol autorizado', async () => {
  const repository = new MockRepository();
  const item = (await repository.search({ filters: emptyFilters })).items[0];
  await expect(repository.setFavorite(item.id, true)).rejects.toThrow('permiso');
  await repository.simulateRole('usuario');
  await repository.setFavorite(item.id, true);
  expect((await new MockRepository().favorites())[0].id).toBe(item.id);
  await expect(repository.setPublication(item.id, 'disabled')).rejects.toThrow('permiso');
  await repository.simulateRole('propietario');
  expect(await repository.favorites()).toHaveLength(0);
  await repository.reset();
  expect(await repository.profile()).toBeNull();
});
