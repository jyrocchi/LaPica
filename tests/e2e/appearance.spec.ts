import { expect, test } from '@playwright/test';

test('el tema sigue al sistema, permite anularlo y conserva la elección al recargar', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/perfil');
  const root = page.locator('html');
  const selector = page.getByRole('combobox', { name: 'Tema de la aplicación' });
  await expect(selector).toHaveValue('system');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(root).toHaveCSS('color-scheme', 'dark');

  await selector.selectOption('light');
  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'light');
  await expect(selector).toHaveValue('light');

  await selector.selectOption('system');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(root).toHaveAttribute('data-theme', 'light');
});

test('el acceso rápido cambia el tema sin reiniciar el mapa', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/explorar?comuna=molina');
  const map = page.locator('.maplibregl-canvas');
  await expect(page.getByRole('button', { name: 'Buscar en esta zona' })).toBeEnabled();
  await map.evaluate((canvas) => canvas.setAttribute('data-original-canvas', 'true'));
  const toggle = page.getByRole('button', { name: 'Modo noche' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('.explore-results')).toHaveCSS('background-color', 'rgb(33, 27, 24)');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#211b18');
  await expect(map).toHaveAttribute('data-original-canvas', 'true');
  await expect(page.getByRole('button', { name: 'Buscar en esta zona' })).toBeEnabled();
});
