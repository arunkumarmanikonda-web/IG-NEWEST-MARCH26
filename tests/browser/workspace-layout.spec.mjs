import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

const tasks = ['Property listings', 'Product catalogue', 'Procurement requests', 'HORECA operations',
  'Collection status', 'Assigned data rooms', 'My account', 'Sample files and payment records'];
const sheets = ['globals', 'portal', 'brand-workspace'];

test('every staff task can be tapped on a narrow phone without horizontal scrolling', async ({ browser }) => {
  const styles = await Promise.all(sheets.map(name => readFile(new URL('../../app/' + name + '.css', import.meta.url), 'utf8')));
  for (const width of [320, 375, 390, 430]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: true, isMobile: true });
    try {
      const page = await context.newPage();
      await page.setContent(`<meta name="viewport" content="width=device-width, initial-scale=1">
        <main class="auth-page account-dashboard"><div><section class="portal-form"><h1>Staff workspace</h1>
        <nav class="module-tabs" aria-label="Staff tasks">${tasks.map((name, i) => '<a href="#task-' + i + '">' + name + '</a>').join('')}</nav>
        </section><section class="workspace-card"><h2>Property listings</h2></section></div></main>`);
      for (const content of styles) await page.addStyleTag({ content });
      const links = page.getByRole('navigation', { name: 'Staff tasks' }).getByRole('link');
      for (const [index, name] of tasks.entries()) {
        const link = links.nth(index);
        const bounds = await link.boundingBox();
        expect(bounds.x, name).toBeGreaterThanOrEqual(0);
        expect(bounds.x + bounds.width, name).toBeLessThanOrEqual(width + 1);
        await link.tap();
        await expect(page).toHaveURL(new RegExp('#task-' + index + '$'));
      }
    } finally {
      await context.close();
    }
  }
});
