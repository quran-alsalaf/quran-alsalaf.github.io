// صفحة سياسة الخصوصية تُفتح من رابطها في المتجر (لا يأخذ التطبيقُ مكانها)
import { test, expect } from '@playwright/test';

test('سياسة الخصوصية: صفحة مستقلة عربية', async ({ page }) => {
  await page.goto('/privacy.html');
  await expect(page.getByRole('heading', { level: 1, name: 'سياسة الخصوصية' })).toBeVisible();
  await expect(page).toHaveTitle('سياسة الخصوصية — قرآن السلف');
  expect(await page.evaluate(() => getComputedStyle(document.body).direction)).toBe('rtl');
  await expect(page.locator('.splash')).toHaveCount(0);
});
