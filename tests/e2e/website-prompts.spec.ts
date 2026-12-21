import { expect, test } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';

let site: string;
test.beforeAll(() => {
  const result = execFileSync(process.execPath, ['scripts/build-website.mjs', '--test-site'], { encoding: 'utf8' });
  const { output } = JSON.parse(result);
  expect(output).toMatch(/[/]dist[/]website-test-\d+$/);
  site = output;
});

test.afterAll(() => {
  if (site) rmSync(site, { recursive: true, force: true });
});

test('sample prompts copy the displayed language and support manual selection', async ({ page }) => {
  await page.addInitScript(() => {
    // Keep the system clipboard untouched.
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async (value: string) => {
        if (document.body.dataset['deny']) throw new Error('Clipboard denied');
        document.body.dataset['copied'] = value;
      }
    } });
  });
  const open = async (file: string) => page.goto(pathToFileURL(resolve(site, file)).href + '?lang=ko');
  await open('index.html');
  await page.locator('a[href="#prompts"]').click();
  const panels = page.locator('.prompt-panel');
  await expect(panels).toHaveCount(4);
  for (const lang of ['ko', 'ja', 'zh-CN', 'en']) {
    await page.selectOption('.language-picker', lang);
    for (const panel of await panels.all()) {
      const text = (await panel.locator('blockquote').innerText()).trim();
      expect(text).toContain('architecture-simulation');
      await panel.locator('button').click();
      await expect(page.locator('body')).toHaveAttribute('data-copied', text);
      await expect(panel.locator('[role=status]')).not.toBeEmpty();
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.selectOption('.language-picker', 'ko');
  await page.evaluate(() => { document.body.dataset['deny'] = '1'; });
  await panels.first().getByRole('button', { name: '프롬프트 복사' }).press('Enter');
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(await panels.first().locator('blockquote').innerText());
  await expect(panels.first().locator('[role=status]')).toContainText('선택');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  for (const file of ['samples.html', 'getting-started.html', 'usage.html']) {
    await open(file);
    const count = await page.locator('blockquote').count();
    expect(count).toBeGreaterThan(0);
    await expect(page.locator('.copy-prompt')).toHaveCount(count);
  }
});
