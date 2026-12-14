import { expect, test, type Page } from '@playwright/test';

const slug = '/local/el-italiano-del-maule';
const firstLocal = 'El Italiano del Maule';
const burger = 'La Esquina Burger';
async function demo(page: Page, role: 'Usuario' | 'Propietario' | 'Administrador', direct = '/perfil') {
  await page.goto(direct);
  await page.getByRole('button', { name: `${role} DEMO`, exact: true }).click();
}

test('navega de inicio a ficha y carga la misma URL directamente', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '¿Qué se te antoja hoy?' })).toBeVisible();
  await page.getByRole('link', { name: firstLocal, exact: true }).first().click();
  await expect(page).toHaveURL(new RegExp(`${slug}$`));
  await expect(page.getByRole('heading', { level: 1, name: firstLocal })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Ubicación y contacto' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cómo llegar' })).toBeVisible();
});

test('muestra los planes públicos y lleva el plan gratuito a Aportar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('contentinfo')).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Falta tu picá favorita/ })).toHaveAttribute('href', '/aportar');
  await page.getByRole('link', { name: /Tienes un negocio.*Contáctanos para promocionar tu Negocio!/ }).click();
  await expect(page).toHaveURL(/\/planes$/);
  const free = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Plan gratuito' }) }).last();
  const business = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Plan Negocio' }) }).last();
  await expect(free.getByText('Ubicación del carrito')).toBeVisible();
  await expect(free.getByText(/Información de contacto|Fotografías|Horarios/)).toHaveCount(0);
  await expect(business.getByText(/\$2\.999/)).toBeVisible();
  await expect(business.getByText('Información de contacto')).toBeVisible();
  await expect(business.getByText('Horarios de atención')).toBeVisible();
  await expect(business.getByText('Fotografías del local')).toBeVisible();
  await expect(business.getByRole('button', { name: 'Contáctame' })).toBeDisabled();
  await free.getByRole('link', { name: 'Elegir plan gratuito' }).click();
  await expect(page).toHaveURL(/\/aportar$/);
  await expect(page.getByRole('heading', { name: 'Envía una solicitud' })).toBeVisible();
});

test('busca desde inicio con acentos omitidos y desde el listado con debounce', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Busca una picá' }).fill('CAFE Encuentro Curico');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Café del Encuentro Curicó', exact: true })).toBeVisible();
  await expect(page.getByText('1 establecimiento', { exact: true })).toBeVisible();
  await page.getByRole('textbox', { name: 'Buscar establecimientos' }).fill('miga y canela talca');
  await expect(page.getByRole('link', { name: 'Miga y Canela Talca', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/q=miga\+y\+canela\+talca/);
});

test('combina filtros, restaura la URL al recargar y limpia filtros', async ({ page }) => {
  await page.goto('/explorar?comuna=molina');
  await page.getByRole('button', { name: 'Filtros', exact: true }).click();
  await page.getByRole('combobox', { name: 'Tipo de comida', exact: true }).selectOption('completos');
  await page.getByLabel('Presupuesto máximo (CLP)').fill('5000');
  await expect(page.getByText('1 establecimiento', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/presupuesto=5000/);
  await page.reload();
  await expect(page.getByText('1 establecimiento', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(page.getByText('57 establecimientos', { exact: true })).toBeVisible();
});

test('selecciona un marcador de MapLibre y sincroniza vista previa y listado', async ({ page }) => {
  await page.goto('/explorar?comuna=molina&q=El+Italiano+del+Maule');
  await expect(page.getByRole('button', { name: 'Buscar en esta zona' })).toBeEnabled();
  const canvas = page.locator('.maplibregl-canvas');
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  if (!box) throw new Error('El canvas no tiene dimensiones');
  const preview = page.getByRole('article', { name: 'Vista previa del local' });
  await expect(async () => {
    await page.mouse.click(box.x + box.width / 2 + 1, box.y + box.height / 2 - 15);
    await expect(preview.getByRole('heading', { name: firstLocal })).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 10_000 });
  await expect(page.getByRole('button', { name: 'Seleccionado en el mapa' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Buscar en esta zona' }).click();
  await expect(page.getByText('1 establecimiento en esta zona', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Ver en el mapa' }).click();
  await expect(preview.getByRole('link', { name: 'Ver ficha' })).toBeVisible();
});

test('agrega, persiste y elimina un favorito', async ({ page }) => {
  await demo(page, 'Usuario');
  await page.goto(slug);
  await page.getByRole('button', { name: `Guardar local: ${firstLocal}` }).click();
  await expect(page.getByRole('button', { name: `Quitar de guardados: ${firstLocal}` })).toBeVisible();
  await page.goto('/guardados');
  await expect(page.getByRole('link', { name: firstLocal, exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: `Quitar de guardados: ${firstLocal}` }).click();
  await expect(page.getByRole('heading', { name: 'Aún no tienes picadas guardadas' })).toBeVisible();
});

test('usa geolocalización solo tras una acción explícita', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: -35.115, longitude: -71.282, accuracy: 20 });
  await page.goto('/');
  await expect(page.getByText('Ubicación seleccionada', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cambiar ubicación' }).click();
  await page.getByRole('button', { name: 'Usar mi ubicación actual' }).click();
  await expect(page.getByText('Ubicación del dispositivo', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Ubicación seleccionada', { exact: true })).toBeVisible();
});

test('si se rechaza el GPS, conserva la selección manual de comuna al recargar', async ({ page }) => {
  await page.addInitScript(() => {
    Geolocation.prototype.getCurrentPosition = (_, error) => error?.({ code: 1, message: 'denied', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Cambiar ubicación' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Usar mi ubicación actual' }).click();
  await expect(dialog.getByRole('alert')).toContainText('No autorizaste la ubicación');
  await dialog.getByLabel('Comuna o ciudad').selectOption('talca');
  await dialog.getByRole('button', { name: 'Usar ubicación seleccionada' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Picadas cerca de Talca' })).toBeVisible();
});

test('envía una solicitud sin sesión y solo administración puede revisarla', async ({ page }) => {
  await page.goto('/aportar');
  const form = page.locator('main form');
  await expect(form.getByRole('textbox')).toHaveCount(4);
  await form.getByLabel('RUT').fill('12.345.678-4');
  await form.getByLabel('Nombre').fill('Persona de prueba');
  await form.getByLabel('Empresa').fill('Empresa ficticia');
  await form.getByLabel('¿Por qué?').fill('Queremos que la comunidad descubra este local.');
  const send = form.getByRole('button', { name: 'Enviar solicitud' });
  await send.click();
  await expect(form.getByText('Ingresa un RUT válido.')).toBeVisible();
  await form.getByLabel('RUT').fill('12.345.678-5');
  await send.click();
  await expect(page.getByRole('heading', { name: 'Solicitud recibida' })).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage).includes('123456785'))).toBe(false);
  await page.getByRole('link', { name: 'Perfil', exact: true }).click();
  await page.getByRole('button', { name: 'Administrador DEMO' }).click();
  await page.getByRole('link', { name: 'Administración', exact: true }).click();
  await page.getByRole('link', { name: 'Revisar solicitudes de aporte' }).click();
  const request = page.getByRole('article').filter({ hasText: 'Empresa ficticia' });
  await expect(request.getByText('Persona de prueba · RUT 12345678-5')).toBeVisible();
  await request.getByRole('button', { name: 'Marcar como revisada' }).click();
  await expect(request.getByText('Revisada', { exact: true })).toBeVisible();
});

test('retira el registro público y mantiene el ingreso a cuentas existentes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/registro');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
  await page.getByRole('button', { name: 'Perfil', exact: true }).click();
  const panel = page.getByRole('region', { name: 'Opciones de perfil' });
  await expect(panel.getByRole('link', { name: 'Iniciar sesión' })).toBeVisible();
  await expect(page.getByText(/Crear cuenta|Quiero registrarme/)).toHaveCount(0);
});

test('comienza y finaliza la jornada de un carrito y actualiza la ficha', async ({ page }) => {
  await demo(page, 'Propietario', '/negocio');
  await page.goto('/negocio/ubicacion?id=demo-0-0');
  await page.getByRole('button', { name: 'Finalizar jornada' }).click();
  await expect(page.getByText('Cerrado', { exact: true })).toBeVisible();
  await page.getByLabel('Longitud activa').fill('-71.284');
  await page.getByRole('button', { name: 'Publicar ubicación activa' }).click();
  await expect(page.getByText('Atendiendo', { exact: true })).toBeVisible();
  await page.goto(slug);
  await expect(page.locator('p').filter({ hasText: 'Ubicación activa:' })).toContainText('-71.28400');
  await page.goto('/negocio/ubicacion?id=demo-0-0');
  await page.getByRole('button', { name: 'Finalizar jornada' }).click();
  await expect(page.getByText('Cerrado', { exact: true })).toBeVisible();
});

test('edita la información del establecimiento y la persiste', async ({ page }) => {
  await demo(page, 'Propietario', '/negocio');
  await page.goto('/negocio/editar?id=demo-0-1');
  await page.getByLabel('Nombre del local').fill(`${burger} de Prueba`);
  await page.getByLabel('Dirección o referencia').fill('Nueva dirección de referencia');
  await page.getByRole('button', { name: 'Guardar establecimiento' }).click();
  await expect(page.getByRole('heading', { name: `${burger} de Prueba` })).toBeVisible();
  await page.goto('/local/la-esquina-burger');
  await expect(page.getByRole('heading', { level: 1, name: `${burger} de Prueba` })).toBeVisible();
  await expect(page.getByText(/Nueva dirección de referencia/)).toBeVisible();
});

test('protege rutas privadas y las restringe por rol', async ({ page }) => {
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole('button', { name: 'Usuario DEMO', exact: true }).click();
  await expect(page).toHaveURL(/\/perfil$/);
  await expect(page.getByRole('alert')).toContainText('no tiene permiso');
  await page.goto('/ruta-inexistente');
  await expect(page.getByRole('heading', { name: 'Esta picá no está en el mapa' })).toBeVisible();
});

test('sirve interfaz y fichas guardadas sin conexión después de la primera visita', async ({ page, context }) => {
  await demo(page, 'Usuario');
  await page.goto(slug);
  await page.getByRole('button', { name: `Guardar local: ${firstLocal}` }).click();
  await expect(page.getByRole('button', { name: `Quitar de guardados: ${firstLocal}` })).toBeVisible();
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true);
  await page.goto('/guardados');
  await expect(page.getByText(/Sin conexión ·/)).toBeVisible();
  await page.getByRole('link', { name: firstLocal }).click();
  await expect(page.getByRole('heading', { level: 1, name: firstLocal })).toBeVisible();
});

test('mantiene el listado cuando WebGL falla y muestra un placeholder si falla la imagen', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value(contextType: string, options: unknown) {
        if (contextType.startsWith('webgl')) return null;
        return Reflect.apply(original, this, [contextType, options]);
      },
    });
  });
  await page.route(/\/images\/burger(?:-360)?\.webp$/, (route) => route.abort('connectionfailed'));
  await page.goto('/explorar?q=La+Esquina+Burger');
  await expect(page.getByRole('heading', { name: 'El mapa no está disponible' })).toBeVisible();
  const item = page.getByRole('article').filter({ has: page.getByRole('heading', { name: burger, exact: true }) });
  await expect(item.getByRole('link', { name: burger })).toBeVisible();
  await expect(item.locator('img')).toHaveAttribute('src', /\/illustrations\/food.svg$/);
  expect(requests.some((url) => !url.startsWith('http://127.0.0.1:4173/') && !url.startsWith('blob:'))).toBe(false);
});
