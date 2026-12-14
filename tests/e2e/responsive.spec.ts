import { expect, test } from '@playwright/test';

for (const [width, height] of [[360, 800], [390, 844], [430, 932], [768, 1024], [1366, 768], [1920, 1080]]) {
  test(`inicio, mapa y navegación en ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const desktop = width >= 900;
    const nav = page.getByRole('navigation', { name: desktop ? 'Navegación principal' : 'Navegación móvil' });
    await expect(nav).toBeVisible();
    if (!desktop) {
      await expect(nav.getByRole('link')).toHaveCount(4);
      await expect(nav.getByRole('link', { name: 'Perfil' })).toHaveCount(0);
      const logo = await page.getByRole('banner').getByRole('link', { name: 'LaPicá, inicio' }).boundingBox();
      const profile = await page.getByRole('button', { name: 'Perfil', exact: true }).boundingBox();
      const location = await page.getByRole('button', { name: /Cambiar ubicación/ }).boundingBox();
      expect(logo!.x + logo!.width).toBeLessThan(location!.x);
      expect(location!.x + location!.width).toBeLessThan(profile!.x);
      expect(profile!.x).toBeGreaterThan(width / 2);
    }
    await expect(page.getByRole('heading', { name: '¿Qué se te antoja hoy?' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await nav.getByRole('link', { name: 'Explorar' }).click();
    if (!desktop) {
      const expand = page.getByRole('button', { name: 'Expandir resultados' });
      await expect(expand).toBeVisible();
      await expand.click();
      await expect(expand).toBeDisabled();
      await page.getByRole('button', { name: 'Contraer resultados' }).click();
      await page.getByRole('button', { name: 'Contraer resultados' }).click();
      await expect(page.getByRole('textbox', { name: 'Buscar establecimientos' })).toBeHidden();
      await expand.click();
    }
    await expect(page.getByRole('textbox', { name: 'Buscar establecimientos' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('el perfil móvil abre la tarjeta de cuenta, instala en el navegador y permite cerrar sesión', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/perfil');
  await page.getByRole('button', { name: 'Administrador DEMO' }).click();
  await page.goto('/');
  const avatar = page.getByRole('button', { name: 'Perfil', exact: true });
  const panel = page.getByRole('region', { name: 'Opciones de perfil' });
  await expect(avatar).toHaveText('D');
  await avatar.click();
  await expect(panel.getByText('Dani', { exact: true })).toBeVisible();
  const avatarBox = (await avatar.boundingBox())!;
  const panelBox = (await panel.boundingBox())!;
  expect(panelBox.x).toBeGreaterThanOrEqual(0);
  expect(panelBox.x + panelBox.width).toBeCloseTo(avatarBox.x + avatarBox.width);
  await expect(panel.getByText('dani@example.invalid')).toBeVisible();
  await expect(panel.getByText('Administrador', { exact: true })).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Mi negocio' })).toHaveAttribute('href', '/negocio');
  await expect(panel.getByRole('link', { name: 'Administración' })).toHaveAttribute('href', '/admin');
  await expect(panel.getByRole('button', { name: 'Instalar LaPicá' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(avatar).toBeFocused();

  await page.evaluate(() => {
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => { document.documentElement.dataset.installPrompt = 'shown'; },
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    });
    window.dispatchEvent(event);
  });
  await avatar.click();
  await panel.getByRole('button', { name: 'Instalar LaPicá' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-install-prompt', 'shown');
  await expect(panel.getByRole('button', { name: 'Instalar LaPicá' })).toHaveCount(0);
  await panel.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(panel).toBeHidden();
  await avatar.click();
  await expect(panel.getByRole('link', { name: 'Iniciar sesión' })).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Administración' })).toHaveCount(0);
});

test('el perfil móvil oculta la instalación en modo app y respeta los permisos del propietario', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  await page.goto('/perfil');
  await page.getByRole('button', { name: 'Propietario DEMO' }).click();
  const avatar = page.getByRole('button', { name: 'Perfil', exact: true });
  await expect(avatar).toHaveText('A');
  await avatar.click();
  const panel = page.getByRole('region', { name: 'Opciones de perfil' });
  await expect(panel.getByText('Propietario', { exact: true })).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Mi negocio' })).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Administración' })).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Instalar LaPicá' })).toHaveCount(0);
  await panel.getByRole('link', { name: 'Mi negocio' }).click();
  await expect(page).toHaveURL(/\/negocio$/);
  await expect(panel).toBeHidden();
});
