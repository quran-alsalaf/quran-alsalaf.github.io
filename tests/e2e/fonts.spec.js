// خطا الواجهة (٢٠٢٦-١٢-٣٠، بقرار صاحب المشروع): Noto Kufi Arabic للعناوين والأسماء والأزرار، وNoto Naskh Arabic
// للعناوين الصغيرة والشرح والأرقام؛ ولا «أميري» إلا في ترويسة صفحة المصحف. وشاشة الختمة تظهر كلها بلا تمرير
import { test, expect } from '@playwright/test';
import { clickDock, clickTopbar, openApp, openSettingsPanel } from './helpers.js';

const font = (loc) => loc.first().evaluate((el) => getComputedStyle(el).fontFamily);
const KUFI = /^"UI Digits", "Noto Kufi Arabic"/;
const NASKH = /^"Noto Naskh Arabic"/;
const side = (page) => page.locator('.sidemenu');

// كل نص ظاهر داخل العنصر: أول خطه (بلا «أرقام الواجهة»)
const families = (loc) =>
  loc.evaluate((root) => {
    const out = new Set();
    for (const el of [root, ...root.querySelectorAll('*')]) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) continue;
      out.add(getComputedStyle(el).fontFamily.replace('"UI Digits", ', '').split(',')[0].replaceAll('"', ''));
    }
    return [...out].sort();
  });

async function khatmaTab(page) {
  await clickTopbar(page, 'القائمة');
  await side(page).getByRole('tab', { name: 'الختمة' }).click();
}

const day = (d) => new Date(Date.now() - d * 864e5).toLocaleDateString('en-CA');
const WIRD = { type: 'wird', created: day(6), mode: 'days', value: 30, from: 1, planStart: day(6), done: 6, doneBefore: 0, lastDone: day(1), finished: null };

test('الخطان في الإعدادات والقائمة والاستماع والتدبر، ولا أميري فيها', async ({ page }) => {
  await openApp(page);
  await openSettingsPanel(page);
  const settings = page.locator('.settings');
  expect(await font(settings.locator('.settings__head h2'))).toMatch(KUFI);
  expect(await font(settings.locator('.settings__label'))).toMatch(KUFI);
  expect(await font(settings.locator('.settings__sectionTitle'))).toMatch(NASKH);
  expect(await families(settings)).toEqual(['Noto Kufi Arabic', 'Noto Naskh Arabic']);
  await page.keyboard.press('Escape');

  await khatmaTab(page);
  expect(await font(side(page).locator('.chooser__name'))).toMatch(KUFI);
  expect(await font(side(page).locator('.chooser__hint'))).toMatch(NASKH);
  expect(await font(side(page).getByRole('tab', { name: 'السور' }))).toMatch(NASKH);
  await side(page).getByRole('tab', { name: 'السور' }).click();
  expect(await families(side(page))).toEqual(['Noto Kufi Arabic', 'Noto Naskh Arabic']);
  await page.keyboard.press('Escape');

  await clickDock(page, 'الاستماع للآيات');
  expect(await families(page.locator('.listen'))).toEqual(['Noto Kufi Arabic', 'Noto Naskh Arabic']);
  await page.keyboard.press('Escape');

  // خط التفسير وترويسة المصحف كما كانا
  expect(await font(page.locator('.sheet__meta'))).toMatch(/^Amiri|^"Amiri"/);
  await clickDock(page, 'التدبر');
  expect(await font(page.locator('.study .study__box--explain'))).toMatch(/^"Scheherazade New"/);
});

test('ملفات الخطين من التطبيق نفسه لا من الشبكة، ومحملة فعلا', async ({ page }) => {
  const outside = [];
  page.on('request', (r) => {
    if (r.resourceType() === 'font' && !r.url().startsWith('http://localhost') && !r.url().startsWith('data:')) outside.push(r.url());
  });
  await openApp(page);
  await khatmaTab(page);
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() => [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replaceAll('"', '')))]);
  expect(loaded).toEqual(expect.arrayContaining(['Noto Kufi Arabic', 'Noto Naskh Arabic']));
  expect(outside).toEqual([]);
});

for (const size of [null, { width: 360, height: 640 }]) test(`الختمات الخمس تظهر كلها بلا تمرير، ولا ينقص منها نص${size ? ' (الجوال القصير)' : ''}`, async ({ page }, testInfo) => {
  test.skip(!!size && testInfo.project.name !== 'mobile', 'مقاسات الجوال');
  if (size) await page.setViewportSize(size);
  await openApp(page);
  await khatmaTab(page);
  const items = side(page).locator('.chooser__item');
  await expect(items).toHaveCount(5);
  const body = side(page).locator('.sidemenu__body');
  expect(await body.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
  for (const item of await items.all()) {
    await expect(item).toBeInViewport({ ratio: 1 });
    expect(await item.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    // سطر الشرح سطر واحد
    const hint = item.locator('.chooser__hint');
    expect(await hint.evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)))).toBe(1);
  }
});

for (const width of [390, 360, 320]) {
  test(`بطاقة الورد: «من الصفحة … إلى …» في سطر واحد (عرض ${width})`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'مقاسات الجوال');
    await page.setViewportSize({ width, height: 740 });
    await openApp(page, { 'hq.khatmas': [WIRD] });
    await khatmaTab(page);
    const detail = side(page).locator('.task__detail').first();
    await expect(detail).toHaveText('من الصفحة ١٢١ إلى ١٤٠');
    await page.evaluate(() => document.fonts.ready);
    expect(await detail.evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)))).toBe(1);
  });
}
