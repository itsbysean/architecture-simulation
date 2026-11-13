import type { Page } from '@playwright/test';

/** Follow the actual Studio disclosure/navigation path before operating a moved control. */
export async function toolbarMenu(page: Page, name: 'More' | 'Export'): Promise<void> {
  const menu = page.locator('.toolbar-menu').filter({ has: page.locator('summary').getByText(name, { exact: true }) });
  if (!await menu.evaluate(node => (node as HTMLDetailsElement).open)) await menu.locator(':scope > summary').click();
}
export async function clickMore(page: Page, selector: string): Promise<void> {
  await toolbarMenu(page, 'More'); await page.locator(selector).click();
}
export async function setMotion(page: Page, value: string): Promise<void> {
  await toolbarMenu(page, 'More'); await page.getByLabel('Motion', { exact: true }).selectOption(value);
}
export async function studioSection(page: Page, name: string): Promise<void> {
  if (!await page.locator('#studio-sidebar').isVisible()) {
    const launcher = page.locator('.panel-launchers').getByRole('button', { name: 'Simulation', exact: true });
    if (await launcher.isVisible()) await launcher.click(); else await page.getByRole('button', { name: 'Expand Simulation', exact: true }).click();
  }
  await page.getByRole('navigation', { name: 'Simulation', exact: true }).getByRole('button', { name, exact: true }).click();
}
export async function playbackDetails(page: Page): Promise<void> {
  const details = page.locator('.canvas-disclosure').filter({ has: page.getByText('Playback details', { exact: true }) });
  if (!await details.evaluate(node => (node as HTMLDetailsElement).open)) await details.locator('summary').click();
}
