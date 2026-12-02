import { test, expect, type Page } from '@playwright/test';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';

async function capture(page: Page, path: string) {
  await page.evaluate(async () => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    window.scrollTo(0, 0);
    await document.fonts.ready;
  });
  const dismiss = page.getByRole('button', { name: 'Закрыть уведомление', exact: true });
  if (await dismiss.isVisible()) await dismiss.click();
  await page.screenshot({ path, fullPage: true, animations: 'disabled' });
}

test('single QR persists, exports SVG and its actual rendered image decodes', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Куда ведёт QR-код').fill('https://example.org/qr?keep=1#section');
  await page.getByLabel('Название проекта').fill('Тестовая кампания');
  await page.getByRole('button', { name: 'Создать QR', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Тестовая кампания', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Без меток', exact: true }).click();
  const image = page.getByRole('dialog').getByRole('img', { name: 'QR-код «Без меток»' });
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  const png = PNG.sync.read(await image.screenshot());
  const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  expect(decoded?.data).toBe('https://example.org/qr?keep=1#section');
  await page.getByRole('button', { name: 'Отмена', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Скачать SVG Без меток', exact: true }).click();
  expect((await download).suggestedFilename()).toMatch(/^Без-меток-.+\.svg$/);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Без меток', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Статистика' }).click();
  await expect(page.getByRole('heading', { name: 'Статистика требует сервера' })).toBeVisible();
});

test('combinations, custom tags, edited destination, XLSX archive and immutable read-only share', async ({ page, browser }, testInfo) => {
  await page.goto('/');
  await page.getByLabel('Куда ведёт QR-код').fill('https://example.org/start?keep=1');
  await page.getByLabel('Название проекта').fill('Городская кампания');
  await page.getByRole('button', { name: 'Создать набор с метками', exact: true }).click();
  await page.getByLabel('Локация', { exact: true }).fill('Парк, Метро');
  await page.getByLabel('Креатив', { exact: true }).fill('Плакат, Афиша');
  await page.getByRole('button', { name: 'Своё поле' }).click();
  await page.getByLabel('Название поля', { exact: true }).fill('Район');
  await page.getByLabel('Ключ в ссылке', { exact: true }).fill('district');
  await page.getByRole('button', { name: 'Добавить', exact: true }).click();
  await page.getByLabel('Район', { exact: true }).fill('Центр');
  await capture(page, `test-results/${testInfo.project.name}-generator.png`);
  await page.getByRole('button', { name: 'Проверить комбинации' }).click();
  await expect(page.getByRole('heading', { name: /Комбинации/ })).toBeVisible();
  await page.getByRole('button', { name: 'Парк · Плакат · Центр', exact: true }).click();
  await page.getByLabel('Название QR-кода').fill('Плакат в парке');
  await page.getByLabel('Индивидуальная ссылка').fill('https://special.example/path#anchor');
  await page.getByRole('button', { name: 'Сохранить изменения', exact: true }).click();
  await page.getByRole('button', { name: 'Сохранить 4 QR', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Поделиться', exact: true })).toBeEnabled();
  await capture(page, `test-results/${testInfo.project.name}-campaign.png`);
  if (testInfo.project.name === 'chromium') {
    for (const width of [768, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1024 });
      await capture(page, `test-results/campaign-${width}.png`);
      const geometry = await page.evaluate(() => ({ viewport: window.innerWidth, width: document.documentElement.scrollWidth, scrollX: window.scrollX, bodyWidth: document.body.scrollWidth, outside: [...document.querySelectorAll('body *')].filter(el => el.getBoundingClientRect().right > window.innerWidth + 1).map(el => ({ tag: el.tagName, className: el.className, right: el.getBoundingClientRect().right, width: el.clientWidth, scroll: el.scrollWidth })).slice(0, 16) }));
      expect(geometry.width <= geometry.viewport, JSON.stringify(geometry)).toBe(true);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  await page.getByRole('button', { name: 'Поделиться', exact: true }).click();
  const sharedUrl = await page.getByLabel('Ссылка на снимок проекта').inputValue();
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await page.getByRole('tab', { name: 'Настройки' }).click();
  await page.getByLabel('Целевой адрес', { exact: true }).fill('https://updated.example/page');
  await page.getByRole('button', { name: 'Сохранить изменения', exact: true }).click();
  await page.getByRole('tab', { name: /QR-коды/ }).click();
  await expect(page.getByRole('link', { name: /special.example\/path/ }).first()).toHaveAttribute('href', /special\.example\/path\?.*#anchor/);
  await page.getByRole('button', { name: 'Парк · Афиша · Центр', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('link', { name: /https:\/\/updated.example/ })).toBeVisible();
  await page.getByRole('button', { name: 'Отмена', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Скачать архив', exact: true }).click();
  // Linux WebKit replaces spaces in suggested download names with underscores.
  expect((await download).suggestedFilename()).toMatch(/^Городская[ _]кампания\.zip$/);

  const context = await browser.newContext();
  const viewer = await context.newPage();
  await viewer.goto(sharedUrl);
  await expect(viewer.getByRole('heading', { name: 'Городская кампания', exact: true })).toBeVisible();
  await expect(viewer.getByRole('button', { name: 'Добавить QR' })).toHaveCount(0);
  await expect(viewer.getByRole('tab', { name: 'Статистика' })).toHaveCount(0);
  await expect(viewer.getByRole('button', { name: 'Поделиться', exact: true })).toHaveCount(0);
  await expect(viewer.getByRole('link', { name: 'https://example.org/start?keep=1', exact: true })).toBeVisible();
  await viewer.getByRole('button', { name: 'Плакат в парке', exact: true }).click();
  await expect(viewer.getByLabel('Название QR-кода')).toHaveAttribute('readonly', '');
  await expect(viewer.getByLabel('Район', { exact: true })).toHaveValue('Центр');
  await context.close();
});

test('invalid URLs and broken shares show useful errors without saving data', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Куда ведёт QR-код').fill('javascript:alert(1)');
  await page.getByRole('button', { name: 'Создать QR', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('https://');
  await page.goto('/#/share/invalid');
  await expect(page.getByRole('heading', { name: 'Не удалось открыть проект' })).toBeVisible();
});

test('home and campaign remain within viewport and retain their main controls', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Создать QR', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await capture(page, `test-results/${testInfo.project.name}-home.png`);
  if (testInfo.project.name === 'chromium') {
    for (const width of [768, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1024 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await capture(page, `test-results/home-${width}.png`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  await page.getByLabel('Куда ведёт QR-код').fill('https://example.org/');
  await page.getByRole('button', { name: 'Создать QR', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Скачать архив', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await capture(page, `test-results/${testInfo.project.name}-project.png`);
});
