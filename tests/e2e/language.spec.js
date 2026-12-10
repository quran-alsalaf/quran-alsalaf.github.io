// لغة الواجهة (٢٠٢٦-١٢-١٠، «اللغات» الجلسة ١أ): شاشة اختيار اللغة لأول فتح، والتبديل من الإعدادات،
// والواجهة الإنجليزية من اليسار إلى اليمين بلا نص عربي في شاشاتها المترجمة (إلا المصحف والمحتوى العربي lang="ar")
import { test, expect } from '@playwright/test';
import { longPress, openApp, prepare, showChrome, waitMushaf } from './helpers.js';

const chooser = (page) => page.getByRole('dialog', { name: 'اللغة · Language' });
const EN = { 'hq.lang': 'en', 'hq.page': '3' };

// مستخدم جديد حقًّا: لا مفتاح «hq.» عنده عند أول فتح
async function openFresh(page) {
  await prepare(page);
  await page.addInitScript(() => {
    if (sessionStorage.getItem('__fresh')) return;
    sessionStorage.setItem('__fresh', '1');
    for (const k of Object.keys(localStorage)) if (k.startsWith('hq.')) localStorage.removeItem(k);
  });
  await page.goto('/');
  await expect(page.locator('.splash')).toHaveCount(0);
}

async function topbar(page, name) {
  await showChrome(page);
  await page.locator('.topbar').getByRole('button', { name }).click();
}

async function dock(page, name) {
  await showChrome(page);
  await page.locator('.dock').getByRole('button', { name }).click();
}

/*
  النصوص العربية الظاهرة في عنصر: نصوصه وتسمياته (aria-label وtitle وplaceholder وalt)، بلا ما في عنصر
  lang="ar" (المحتوى العربي: الآيات والتفسير ونحوهما) ولا ما هو مخفي.
*/
function arabicIn(locator) {
  return locator.evaluate((root) => {
    const AR = /[؀-ۿ]/;
    const found = [];
    const skip = (el) => !!el.closest('[lang="ar"]') || el.closest('[aria-hidden="true"]') || el.closest('[hidden]');
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || skip(el) || !el.getClientRects().length) continue;
      if (AR.test(n.textContent)) found.push(n.textContent.trim());
    }
    for (const el of [root, ...root.querySelectorAll('*')]) {
      if (skip(el)) continue;
      for (const a of ['aria-label', 'title', 'placeholder', 'alt']) {
        const v = el.getAttribute(a);
        if (v && AR.test(v)) found.push(`${a}: ${v}`);
      }
    }
    return found;
  });
}

const expectNoArabic = async (locator) => expect(await arabicIn(locator)).toEqual([]);

test.describe('شاشة اختيار اللغة', () => {
  test('مستخدم جديد: أول شاشة، و«العربية» يكمل كما كان (الدليل ثم الرواية) ولا تعود', async ({ page }) => {
    await openFresh(page);
    await expect(chooser(page)).toBeVisible();
    // الدليل بعد اختيار اللغة لا معه
    await expect(page.getByRole('dialog', { name: 'دليل التطبيق' })).toHaveCount(0);
    await expect(chooser(page).getByRole('button')).toHaveText([/العربية/, /English/]);
    await chooser(page).getByRole('button', { name: /العربية/ }).click();
    await expect(chooser(page)).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'دليل التطبيق' })).toBeVisible();
    expect(await page.evaluate(() => [localStorage.getItem('hq.lang'), document.documentElement.dir])).toEqual(['ar', 'rtl']);
    await page.reload();
    await expect(page.locator('.splash')).toHaveCount(0);
    await expect(chooser(page)).toHaveCount(0);
  });

  test('«English»: الواجهة من اليسار إلى اليمين، واختيار الرواية بالإنجليزية بلا الدليل العربي، ولا تعود', async ({ page }) => {
    await openFresh(page);
    await chooser(page).getByRole('button', { name: /English/ }).click();
    await expect(chooser(page)).toHaveCount(0);
    expect(await page.evaluate(() => [localStorage.getItem('hq.lang'), document.documentElement.dir, document.documentElement.lang])).toEqual([
      'en',
      'ltr',
      'en',
    ]);
    // الدليل بشرائحه العربية لا يظهر تلقائيًّا بالإنجليزية (حتى تُترجم شرائحه)
    await expect(page.getByRole('dialog', { name: 'دليل التطبيق' })).toHaveCount(0);
    const riwayah = page.getByRole('dialog', { name: 'Mushaf riwayah' });
    await expect(riwayah).toBeVisible();
    await expectNoArabic(riwayah);
    await riwayah.getByRole('button', { name: /Hafs/ }).click();
    await waitMushaf(page);
    await page.reload();
    await waitMushaf(page);
    await expect(chooser(page)).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.dir)).toBe('ltr');
  });

  test('من اختار روايته قبل هذه الميزة لا تظهر له، ويبقى على العربية', async ({ page }) => {
    await openApp(page, { 'hq.page': '3' });
    await expect(chooser(page)).toHaveCount(0);
    expect(await page.evaluate(() => [localStorage.getItem('hq.lang'), document.documentElement.dir])).toEqual([null, 'rtl']);
  });
});

test('التبديل من الإعدادات التخصيصية فورًا، ويبقى بعد إعادة الفتح، ثم الرجوع إلى العربية', async ({ page }) => {
  await openApp(page, { 'hq.page': '3' });
  await topbar(page, 'الإعدادات');
  await page.locator('.settings').getByRole('button', { name: 'الإعدادات التخصيصية' }).click();
  const row = page.locator('.settings').getByRole('radiogroup', { name: 'لغة التطبيق' });
  await expect(row.getByRole('radio', { name: 'العربية' })).toHaveAttribute('aria-checked', 'true');
  await row.getByRole('radio', { name: 'English' }).click();
  // الصفحة نفسها بالإنجليزية بلا إغلاق
  await expect(page.locator('.settings .settings__page--in').getByRole('heading', { name: 'Preferences' })).toBeVisible();
  await expect(page.locator('.settings').getByRole('radiogroup', { name: 'App language (اللغة)' }).getByRole('radio', { name: 'English' })).toHaveAttribute(
    'aria-checked',
    'true'
  );
  expect(await page.evaluate(() => document.documentElement.dir)).toBe('ltr');
  await page.reload();
  await waitMushaf(page);
  await topbar(page, 'Settings');
  await expect(page.locator('.settings').getByRole('heading', { name: 'Settings' })).toBeVisible();
  await page.locator('.settings').getByRole('button', { name: 'Preferences' }).click();
  await page.locator('.settings').getByRole('radio', { name: 'العربية' }).click();
  await expect(page.locator('.settings .settings__page--in').getByRole('heading', { name: 'الإعدادات التخصيصية' })).toBeVisible();
  expect(await page.evaluate(() => [localStorage.getItem('hq.lang'), document.documentElement.dir])).toEqual(['ar', 'rtl']);
});

test.describe('الواجهة الإنجليزية', () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page, EN);
  });

  test('الأزرار العائمة والمصحف: أسماء إنجليزية، والمصحف عربي من اليمين كما هو', async ({ page }) => {
    await showChrome(page);
    await expectNoArabic(page.locator('.topbar'));
    await expectNoArabic(page.locator('.dock'));
    await expect(page.locator('.dock').getByRole('button', { name: 'Reflection' })).toBeVisible();
    // المصحف نفسه عربي من اليمين، وترويسته باسم السورة والجزء بالإنجليزية ورقم الصفحة عربي كالمطبوع
    await expect(page.locator('.reader')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('.sheet--current').first()).toContainText('Al-Baqarah');
    await expect(page.locator('.sheet--current').first()).toContainText('Juz 1');
  });

  test('القائمة الجانبية من اليسار بتبويباتها كلها، بلا نص عربي', async ({ page }) => {
    await showChrome(page);
    await page.locator('.topbar button').first().click();
    const menu = page.locator('.sidemenu');
    await expect(menu).toHaveClass(/sidemenu--open/);
    await expect.poll(async () => Math.round((await page.locator('.sidemenu__card').boundingBox()).x)).toBe(0);
    await expect(menu.getByText('Surah Al-Baqarah')).toBeVisible();
    await expectNoArabic(menu);
    // تبويب «الختمة» يُترجم في الجلسة ١ب
    for (const tab of ['Bookmarks', 'Notes']) {
      await menu.getByRole('tab', { name: tab }).click();
      await expect(menu.getByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true');
      await expectNoArabic(menu);
    }
  });

  test('الإعدادات من اليمين بصفحاتها المترجمة، بلا نص عربي', async ({ page }) => {
    await topbar(page, 'Settings');
    const settings = page.locator('.settings');
    const vp = page.viewportSize();
    await expect.poll(async () => {
      const b = await page.locator('.settings__card').boundingBox();
      return Math.round(b.x + b.width);
    }).toBe(vp.width);
    await expectNoArabic(settings.locator('.settings__page').first());
    for (const [link, back] of [
      ['Reading mode', true],
      ['Recitation test mode', true],
      ['Preferences', false],
    ]) {
      await settings.getByRole('button', { name: link, exact: true }).click();
      const sub = settings.locator('.settings__page--in:not(.settings__page--behind)');
      await expect(sub.getByRole('heading', { name: link })).toBeVisible();
      // سطر اللغة وحده فيه «اللغة» بالعربية بجانب اسمه، ليجده من اختار الإنجليزية خطأً
      const found = (await arabicIn(sub)).filter((s) => !/^App language \(اللغة\)$|^aria-label: App language \(اللغة\)$|^\(اللغة\)$|^العربية$/.test(s));
      expect(found).toEqual([]);
      if (back) await sub.getByRole('button', { name: 'Back' }).click();
    }
    await settings.getByRole('button', { name: 'Backup', exact: true }).click();
    await expectNoArabic(settings.locator('.settings__page--in:not(.settings__page--behind)'));
  });

  test('البحث بالإنجليزية: «Baqarah 255» يجد الآية وسورتها', async ({ page }) => {
    await topbar(page, /Search/);
    const box = page.getByRole('dialog', { name: 'Search the Mushaf' });
    await page.keyboard.type('Baqarah 255');
    await expect(box.getByText('Al-Baqarah 255')).toBeVisible();
    await expect(box.getByText('Surah Al-Baqarah')).toBeVisible();
    await expectNoArabic(box);
  });

  test('نافذة الاستماع واختيار القارئ بلا نص عربي', async ({ page }) => {
    await dock(page, 'Listen');
    const sheet = page.getByRole('dialog', { name: 'Listen' });
    await expect(sheet).toBeVisible();
    await expectNoArabic(sheet);
    await sheet.getByRole('button', { name: /Reciter/ }).click();
    await expectNoArabic(page.locator('.rpicker, [role="dialog"]').last());
  });

  test('مربع الآية: المربعات والعلامة والتشغيل والملاحظة بلا نص عربي، والتفسير عربي من اليمين', async ({ page }) => {
    await longPress(page, 12);
    const menu = page.locator('.vmenu');
    await expect(menu.getByRole('menuitem', { name: 'Tafsir' })).toBeVisible();
    await expectNoArabic(menu);
    for (const tile of ['Bookmark', 'Play']) {
      await menu.getByRole('menuitem', { name: tile }).click();
      await expectNoArabic(menu);
      await menu.getByRole('button', { name: 'Back' }).click();
    }
    await menu.getByRole('menuitem', { name: 'Note' }).click();
    await expectNoArabic(page.locator('.vcard--note'));
    await page.locator('.vcard--note').getByRole('button', { name: 'Back' }).click();
    await menu.getByRole('menuitem', { name: 'Tafsir' }).click();
    const card = page.getByRole('dialog', { name: 'Tafsir' });
    await expect(card.locator('.vcard__tafsir p[lang="ar"]').first()).toBeVisible();
    expect(await card.locator('.vcard__tafsir p[lang="ar"]').first().evaluate((el) => getComputedStyle(el).direction)).toBe('rtl');
    await expectNoArabic(card);
  });

  test('التدبّر: العنوان والتبويبات وأدواتها بالإنجليزية، والمحتوى عربي', async ({ page }) => {
    await dock(page, 'Reflection');
    const study = page.locator('.study');
    await expect(study.locator('.study__item').first()).toBeVisible();
    await expect(study.getByRole('tab')).toHaveText(['Tafsir', 'Word meanings', 'Acting on the verses', 'Benefits']);
    await expectNoArabic(study);
    for (const tab of ['Word meanings', 'Benefits']) {
      await study.getByRole('tab', { name: tab }).click();
      await expect(study.getByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true');
      await expectNoArabic(study);
    }
  });
});
