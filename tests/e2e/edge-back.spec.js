// سحب الرجوع في الآيفون (الآيفون ١، ٢٠٢٦-١٢-١٦ — src/lib/edgeBack.js): بأحداث لمس حقيقية (Input.dispatchTouchEvent)
// كما في touch.spec.js. يعمل في الآيفون وحده، وفي متصفح الاختبار بمفتاح qs.edgeBack.
//   • من الحافة اليمنى نحو اليسار وطبقة مفتوحة ⇐ تُغلق
//   • ما بدأ داخل الشاشة، أو سحبة قصيرة بطيئة، أو سحب رأسي ⇐ لا شيء
//   • بلا طبقة مفتوحة ⇐ يبقى السحب على المصحف تقليبًا كما هو
//   • بلا المفتاح (الموقع وأندرويد) ⇐ لا سحب رجوع
import { test, expect } from '@playwright/test';
import { clickDock, clickTopbar, openApp, savedPage } from './helpers.js';

test.beforeEach(({}, testInfo) => test.skip(testInfo.project.name !== 'mobile', 'اللمس للجوال'));

const W = 390;
const IOS = { 'qs.edgeBack': '1' };

async function finger(page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type, pts, timestamp) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts, timestamp });
  return async function swipe(x1, y1, x2, y2, ms = 300, steps = 12) {
    const t0 = Date.now() / 1000;
    await send('touchStart', [{ x: x1, y: y1 }], t0);
    for (let i = 1; i <= steps; i++) {
      await send('touchMove', [{ x: x1 + ((x2 - x1) * i) / steps, y: y1 + ((y2 - y1) * i) / steps }], t0 + (ms * i) / steps / 1000);
      await page.waitForTimeout(ms / steps);
    }
    await send('touchEnd', [], t0 + ms / 1000);
  };
}

const settingsOpen = (page) => page.locator('.settings.settings--open');

async function openSettings(page) {
  await clickTopbar(page, 'الإعدادات');
  await expect(settingsOpen(page)).toHaveCount(1);
  await page.waitForTimeout(400);
}

test('من الحافة اليمنى نحو اليسار: تُغلق الإعدادات', async ({ page }) => {
  await openApp(page, IOS);
  await openSettings(page);
  const swipe = await finger(page);
  await swipe(W - 6, 420, W - 160, 424);
  await expect(settingsOpen(page)).toHaveCount(0);
});

test('السهم يظهر أثناء السحب ويختفي بعده', async ({ page }) => {
  await openApp(page, IOS);
  await openSettings(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: W - 6, y: 420 }] });
  for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: W - 6 - i * 10, y: 420 }] });
  await expect(page.locator('.edge-back.edge-back--ready')).toHaveCount(1);
  expect(Number(await page.locator('.edge-back').evaluate((e) => e.style.opacity))).toBeGreaterThan(0.9);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(settingsOpen(page)).toHaveCount(0);
  expect(await page.locator('.edge-back').evaluate((e) => e.style.opacity)).toBe('0');
});

test('تُغلق صفحة المحتوى (التدبُّر) أيضًا', async ({ page }) => {
  await openApp(page, IOS);
  await clickDock(page, 'التدبُّر');
  const study = page.locator('.study .study__item').first();
  await expect(study).toBeVisible();
  await page.waitForTimeout(400);
  const swipe = await finger(page);
  await swipe(W - 6, 500, W - 170, 502);
  await expect(study).toBeHidden();
});

// (بصفحة المحتوى: لوحة الإعدادات نفسها تُغلق بسحبها نحو جهتها، فلا تصلح لهذا)
test('ما بدأ داخل الشاشة لا يُعدّ رجوعًا', async ({ page }) => {
  await openApp(page, IOS);
  await clickDock(page, 'التدبُّر');
  const study = page.locator('.study .study__item').first();
  await expect(study).toBeVisible();
  await page.waitForTimeout(400);
  const swipe = await finger(page);
  await swipe(W - 60, 500, W - 220, 502);
  await page.waitForTimeout(400);
  await expect(study).toBeVisible();
  await expect(page.locator('.edge-back')).toHaveCount(0);
});

test('سحبة قصيرة بطيئة أو رأسية لا ترجع', async ({ page }) => {
  await openApp(page, IOS);
  await openSettings(page);
  const swipe = await finger(page);
  await swipe(W - 6, 420, W - 40, 421, 900);
  await swipe(W - 6, 300, W - 20, 600);
  await page.waitForTimeout(400);
  await expect(settingsOpen(page)).toHaveCount(1);
});

test('بلا طبقة مفتوحة: السحب من الحافة على المصحف تقليب كما هو', async ({ page }) => {
  await openApp(page, { ...IOS, 'hq.page': '151' });
  const swipe = await finger(page);
  await swipe(W - 6, 500, 80, 505);
  await expect.poll(() => savedPage(page)).toBe(150);
  await expect(page.locator('.edge-back')).toHaveCount(0);
});

test('في الموقع وأندرويد لا سحب رجوع', async ({ page }) => {
  await openApp(page);
  await openSettings(page);
  const swipe = await finger(page);
  await swipe(W - 6, 420, W - 160, 424);
  await page.waitForTimeout(400);
  await expect(settingsOpen(page)).toHaveCount(1);
  await expect(page.locator('.edge-back')).toHaveCount(0);
});
