// الإنجليزية مخفية حتى ما بعد النشر (٢٠٢٦-١٢-١٣، بقرار صاحب المشروع؛ src/data/languages.js): التطبيق عربي فقط —
// لا شاشة لغة للمستخدم الجديد، ولا سطر «لغة التطبيق»، ومن كان اختار الإنجليزية يرى العربية واختياره محفوظ،
// ولا يُحمَّل محتوى إنجليزي. (بلا مفتاح المعاينة الذي تعمل به الإنجليزية في بقية الاختبارات)
import { test, expect } from '@playwright/test';
import { clickDock, longPress, openApp, openCustomSettings, prepare, waitMushaf } from './helpers.js';

const HIDDEN = { 'qs.langPreview': null };

test('مستخدم جديد: لا شاشة لغة، والدليل العربي أولًا كما كان قبل الإنجليزية', async ({ page }) => {
  await prepare(page, HIDDEN);
  await page.addInitScript(() => {
    if (sessionStorage.getItem('__fresh')) return;
    sessionStorage.setItem('__fresh', '1');
    for (const k of Object.keys(localStorage)) if (k.startsWith('hq.')) localStorage.removeItem(k);
  });
  await page.goto('/');
  await expect(page.locator('.splash')).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'دليل التطبيق' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'اللغة · Language' })).toHaveCount(0);
  expect(await page.evaluate(() => [localStorage.getItem('hq.lang'), document.documentElement.lang, document.documentElement.dir])).toEqual([
    null,
    'ar',
    'rtl',
  ]);
});

test('من اختار الإنجليزية من قبل: يرى العربية بلا سطر لغة ولا ترجمة، واختياره محفوظ', async ({ page }) => {
  const requested = [];
  page.on('request', (r) => /translation-en|tafsir-mukhtasar-en/.test(r.url()) && requested.push(r.url()));
  await openApp(page, { ...HIDDEN, 'hq.lang': 'en', 'hq.page': '2' });
  expect(await page.evaluate(() => [document.documentElement.lang, document.documentElement.dir])).toEqual(['ar', 'rtl']);

  // الإعدادات التخصيصية بالعربية بلا قسم «اللغة»
  await openCustomSettings(page);
  await expect(page.locator('.settings').getByRole('radiogroup', { name: 'لغة التطبيق' })).toHaveCount(0);
  await expect(page.locator('.settings').getByRole('radiogroup', { name: 'الرواية' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  // مربع الآية والتدبّر بالعربية: لا ترجمة معانٍ، والتفسير الافتراضي الميسّر
  await longPress(page, 8);
  await expect(page.locator('.vmenu__picker')).toBeVisible();
  await expect(page.locator('.trans')).toHaveCount(0);
  await page.locator('.vbox').getByRole('button', { name: 'إغلاق' }).click();
  await clickDock(page, 'التدبّر');
  await expect(page.locator('.study .tpick__btn')).toHaveText('الميسّر');
  await expect(page.locator('.study__mt')).toHaveCount(0);
  await expect(page.locator('.trans')).toHaveCount(0);

  expect(requested).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('hq.lang'))).toBe('en');
  await page.reload();
  await waitMushaf(page);
  expect(await page.evaluate(() => document.documentElement.dir)).toBe('rtl');
});
