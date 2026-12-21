import { expect, test } from '@playwright/test';
import { single } from '../helpers/visualization';

test('language switches preserve labels, model data and the active run', async ({ page }) => {
  await page.goto('/?lang=ko');
  const picker = page.locator('.language-picker');
  await expect(picker).toHaveAccessibleName('언어');
  await expect(page.locator('#run')).toHaveText('실행');
  const model = single();
  model.components[0]!.label = 'Run';
  await page.locator('#import-model').setInputFiles({ name: 'model.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(model)) });
  await expect(page.locator('.node-label').first()).toHaveText('Run');
  await page.locator('#run').click();
  await expect(page.locator('.run-outcome')).toBeVisible();
  for (const lang of ['ja', 'en', 'zh-CN']) {
    await picker.selectOption(lang);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('.node-label').first()).toHaveText('Run');
    await expect(page.locator('.run-outcome')).toBeVisible();
  }
  const downloaded = page.waitForEvent('download');
  await page.locator('#export-model').evaluate((el: HTMLButtonElement) => el.click());
  const data = await (await downloaded).createReadStream();
  let json = '';
  for await (const chunk of data) json += chunk;
  expect(JSON.parse(json).components).toEqual(model.components);
  await page.goto('/');
  await expect(picker).toHaveValue('zh-CN');
  await expect(page.locator('#run')).toHaveText('运行');
});

test('browser language selects Simplified Chinese with no Traditional Chinese option', async ({ browser }) => {
  const page = await browser.newPage({ locale: 'zh-Hans-SG', viewport: { width: 390, height: 844 } });
  await page.goto('/');
  await expect(page.locator('.language-picker')).toHaveValue('zh-CN');
  await expect(page.locator('.language-picker option')).toHaveCount(4);
  await page.close();
});
