// لقطات المتجرين بالترتيب الذي تُعرض به (store/playwright.config.js): كل لقطة ملف في مجلد مقاسها —
// جوجل بلاي (phone) في store/screenshots، وآب ستور في store/screenshots/app-store/iphone وipad
import { test, expect } from '@playwright/test';
import { QURAN, clickDock, clickTopbar, longPress, openApp } from '../tests/e2e/helpers.js';

const DIRS = { phone: 'screenshots', iphone: 'screenshots/app-store/iphone', ipad: 'screenshots/app-store/ipad' };
const OUT = (name) => new URL(`./${DIRS[test.info().project.name]}/${name}.png`, import.meta.url).pathname;
const at = (s, a) => QURAN.verses.findIndex((v) => v.s === s && v.a === a);

async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
}

// الخلفية البيج ولون التطبيق «ذهبي عنبري» (بقرار صاحب المشروع ٢٠٢٦-١٢-٢٠)، والمصحف الداكن باللون نفسه
const LIGHT = { 'hq.bg': 'beige', 'hq.accent': 'amber' };

test('١ المصحف', async ({ page }) => {
  await openApp(page, { ...LIGHT, 'hq.page': '2' });
  await settle(page);
  await page.screenshot({ path: OUT('1-mushaf') });
});

test('٢ مربع الآية', async ({ page }) => {
  await openApp(page, { ...LIGHT, 'hq.page': '42' });
  await longPress(page, at(2, 255));
  await expect(page.locator('.vmenu__picker')).toBeVisible();
  await settle(page);
  await page.screenshot({ path: OUT('2-verse') });
});

test('٣ التدبر', async ({ page }) => {
  await openApp(page, { ...LIGHT, 'hq.page': '3' });
  await clickDock(page, 'التدبر');
  await expect(page.locator('.study .study__item').first()).toBeVisible();
  await page.locator('.dock').evaluate((el) => el.classList.remove('dock--open'));
  await settle(page);
  await page.screenshot({ path: OUT('3-study') });
});

test('٤ الاستماع', async ({ page }) => {
  await openApp(page, { ...LIGHT, 'hq.page': '3' });
  await clickDock(page, 'الاستماع للآيات');
  await page.waitForTimeout(800);
  await settle(page);
  await page.screenshot({ path: OUT('4-listen') });
});

test('٥ الختمة', async ({ page }) => {
  await openApp(page, { ...LIGHT, 'hq.page': '3' });
  await clickTopbar(page, 'القائمة');
  await expect.poll(async () => Math.round((await page.locator('.sidemenu__card').boundingBox()).x)).toBeGreaterThanOrEqual(0);
  await page.locator('.sidemenu').getByRole('tab', { name: 'الختمة' }).click();
  await expect(page.locator('.sidemenu .chooser__item')).toHaveCount(5);
  await settle(page);
  await page.screenshot({ path: OUT('5-khatma') });
});

test('٦ السور', async ({ page }) => {
  await openApp(page, { ...LIGHT, 'hq.page': '3' });
  await clickTopbar(page, 'القائمة');
  await page.locator('.sidemenu').getByRole('tab', { name: 'السور' }).click();
  await page.waitForTimeout(600);
  await settle(page);
  await page.screenshot({ path: OUT('6-surahs') });
});

test('٧ المصحف الداكن', async ({ page }) => {
  await openApp(page, { 'hq.bg': 'gray', 'hq.accent': 'amber', 'hq.page': '582' });
  await settle(page);
  await page.screenshot({ path: OUT('7-mushaf-dark') });
});

// صورة الواجهة (Feature graphic) 1024×500: تُرسم فوق التطبيق نفسه ليُستعمل خطه، بلون ستارة الإقلاع وأيقونة التطبيق
test.describe('صورة الواجهة', () => {
  test.use({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1, hasTouch: false, isMobile: false });
  // لجوجل بلاي وحده: آب ستور بلا صورة واجهة
  test.skip(() => test.info().project.name !== 'phone', 'لجوجل بلاي وحده');
  test('٠ صورة الواجهة', async ({ page }) => {
    await openApp(page, { ...LIGHT, 'hq.page': '3' });
    await page.evaluate(() => {
      const el = document.createElement('div');
      el.style.cssText =
        'position:fixed;inset:0;z-index:9999;background:#1a0165;display:flex;align-items:center;justify-content:center;gap:56px;direction:rtl;font-family:var(--font-ui);color:#fff';
      el.innerHTML = `
        <img src="icons/icon-512.png" style="width:220px;height:220px;border-radius:48px;box-shadow:0 12px 40px rgba(0,0,0,.35)">
        <div style="display:grid;gap:18px;max-width:640px">
          <div style="font-size:84px;font-weight:700;line-height:1.1">قرآن السلف</div>
          <div style="font-family:var(--font-sub);font-size:31px;line-height:1.5;opacity:.92;white-space:nowrap">المصحف كاملًا للقراءة والاستماع، مع ما يعين على تدبره</div>
          <div style="font-family:var(--font-sub);font-size:26px;opacity:.75">بلا إعلانات · المصحف بلا إنترنت</div>
        </div>`;
      document.body.append(el);
    });
    await page.locator('img[src="icons/icon-512.png"]').evaluate((img) => img.decode());
    await settle(page);
    await page.screenshot({ path: OUT('0-feature-graphic') });
  });
});
