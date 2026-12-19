import { expect, test } from '@playwright/test';

test('ページが開き #app が表示される', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#app')).toBeAttached();
});
