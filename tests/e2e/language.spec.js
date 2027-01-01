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
    // الدليل بشرائحه العربية لا يظهر تلقائيًا بالإنجليزية (حتى تُترجم شرائحه)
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

test('التبديل من الإعدادات فورًا، ويبقى بعد إعادة الفتح، ثم الرجوع إلى العربية', async ({ page }) => {
  await openApp(page, { 'hq.page': '3' });
  await topbar(page, 'الإعدادات');
  const row = page.locator('.settings').getByRole('radiogroup', { name: 'لغة التطبيق' });
  await expect(row.getByRole('radio', { name: 'العربية' })).toHaveAttribute('aria-checked', 'true');
  await row.getByRole('radio', { name: 'English' }).click();
  // الصفحة نفسها بالإنجليزية بلا إغلاق
  await expect(page.locator('.settings').getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect(page.locator('.settings').getByRole('radiogroup', { name: 'App language (اللغة)' }).getByRole('radio', { name: 'English' })).toHaveAttribute(
    'aria-checked',
    'true'
  );
  expect(await page.evaluate(() => document.documentElement.dir)).toBe('ltr');
  await page.reload();
  await waitMushaf(page);
  await topbar(page, 'Settings');
  await expect(page.locator('.settings').getByRole('heading', { name: 'Settings' })).toBeVisible();
  await page.locator('.settings').getByRole('radio', { name: 'العربية' }).click();
  await expect(page.locator('.settings').getByRole('heading', { name: 'الإعدادات' })).toBeVisible();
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
    // سطر اللغة وحده فيه «اللغة» بالعربية بجانب اسمه، ليجده من اختار الإنجليزية خطأً (وهو في الإعدادات نفسها منذ ٢٠٢٦-١٢-١٨)
    const LANG_ROW = /^App language \(اللغة\)$|^aria-label: App language \(اللغة\)$|^\(اللغة\)$|^العربية$/;
    expect((await arabicIn(settings.locator('.settings__page').first())).filter((s) => !LANG_ROW.test(s))).toEqual([]);
    for (const [link, back] of [
      ['Reading mode', true],
      ['Recitation test mode', true],
    ]) {
      await settings.getByRole('button', { name: link, exact: true }).click();
      const sub = settings.locator('.settings__page--in:not(.settings__page--behind)');
      await expect(sub.getByRole('heading', { name: link })).toBeVisible();
      await expectNoArabic(sub);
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
    // تفسير عربي (الميسر) مختار في الإنجليزية؛ والافتراضي فيها المختصر الإنجليزي منذ «اللغات» ٣أ (يختبره mukhtasar-en.spec.js)
    await page.evaluate(() => localStorage.setItem('hq.tafsir.en', 'muyassar'));
    await page.reload();
    await waitMushaf(page);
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

  // «اللغات» ١ج: «عن التطبيق» و«الملاحظات والاقتراحات» و«الأسئلة الشائعة» (مفتوحةً كلها) ورسالة واتساب الجاهزة
  test('«عن التطبيق» و«الأسئلة الشائعة» و«الملاحظات والاقتراحات» بلا نص عربي، وواتساب بالرقم نفسه ورسالة إنجليزية', async ({ page }) => {
    await topbar(page, 'Settings');
    const settings = page.locator('.settings');
    const sub = settings.locator('.settings__page--in:not(.settings__page--behind)');

    await settings.getByRole('button', { name: 'About the app', exact: true }).click();
    await expect(sub.getByRole('heading', { name: 'Quran AlSalaf' })).toBeVisible();
    await expect(sub.getByRole('button', { name: 'App guide' })).toBeVisible();
    await expect(sub).toContainText('King Fahd Glorious Quran Printing Complex');
    await expectNoArabic(sub);
    await sub.getByRole('button', { name: 'Back' }).click();

    await settings.getByRole('button', { name: 'Frequently asked questions', exact: true }).click();
    await expect(sub.getByRole('heading', { name: 'Frequently asked questions' })).toBeVisible();
    await expect(sub.locator('.faq__sectionTitle')).toHaveText(['Reading and the Mushaf', 'Listening', 'Khatma and memorization', 'My data', 'General']);
    await sub.locator('details.faq__item').evaluateAll((els) => els.forEach((d) => (d.open = true)));
    await expect(sub.locator('.faq__a').first()).toBeVisible();
    await expectNoArabic(sub);
    await sub.getByRole('button', { name: 'Back' }).click();

    await settings.getByRole('button', { name: 'Feedback & suggestions', exact: true }).click();
    await expect(sub.getByRole('heading', { name: 'Feedback & suggestions' })).toBeVisible();
    await expectNoArabic(sub);
    const wa = sub.getByRole('link', { name: 'Message us on WhatsApp' });
    const text = new URL(await wa.getAttribute('href')).searchParams.get('text');
    expect(new URL(await wa.getAttribute('href')).pathname).toBe('/966548470724');
    // «السلام عليكم،» وحدها بلغة الواجهة (بلا سطر الجهاز والنسخة والرواية منذ ٢٠٢٦-١٢-١٨)
    expect(text).toBe('Assalamu alaikum,');
  });

  test('التدبر: العنوان والتبويبات وأدواتها بالإنجليزية، والمحتوى عربي', async ({ page }) => {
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

/*
  الختمات بالإنجليزية («اللغات» ١ب، ٢٠٢٦-١٢-١٠): كل ختمة تُنشأ بخطواتها الافتراضية من الواجهة الإنجليزية، ثم
  بطاقتها وتفاصيلها وصفحات مهامها بلا نص عربي (إلا المصحف داخل الصفحة: ترويسته برقم الصفحة العربي كالمطبوع).
  والحفظ لا يجتمع مع المراجعة ولا مع «الحفظ والتدبر»، والتدبر لا يجتمع مع «الحفظ والتدبر»: فمجموعتان.
*/
test.describe('الختمات بالإنجليزية', () => {
  const TODAY = new Date('2026-11-16T10:00:00');
  const side = (page) => page.locator('.sidemenu');
  // صفحة المهمة بلا المصحف الذي فيها
  const outsideMushaf = (page, sel) =>
    page.locator(sel).evaluate((root) => {
      const AR = /[؀-ۿ]/;
      const found = [];
      const skip = (el) => !!el.closest('[lang="ar"], .reader, [aria-hidden="true"]');
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement;
        if (!el || skip(el) || !el.getClientRects().length) continue;
        if (AR.test(n.textContent)) found.push(n.textContent.trim());
      }
      for (const el of root.querySelectorAll('*')) {
        if (skip(el)) continue;
        for (const a of ['aria-label', 'title', 'placeholder']) {
          const v = el.getAttribute(a);
          if (v && AR.test(v)) found.push(`${a}: ${v}`);
        }
      }
      return found;
    });

  async function openKhatmaTab(page) {
    await page.clock.setFixedTime(TODAY);
    await openApp(page, EN);
    await topbar(page, 'Menu');
    await expect(side(page)).toHaveClass(/sidemenu--open/);
    await side(page).getByRole('tab', { name: 'Khatma' }).click();
  }

  // ينشئ الختمة من شاشة «New khatma» بالخيارات الافتراضية، ويفحص كل خطوة
  async function create(page, type) {
    const add = side(page).getByRole('button', { name: 'Add khatma' });
    if (await add.count()) await add.click();
    await side(page).locator(`.chooser__item[data-type="${type}"]`).click();
    for (let i = 0; i < 12; i++) {
      await expect(side(page).locator('.steps, .khatma__summary').first()).toBeVisible();
      await expectNoArabic(side(page));
      const start = side(page).getByRole('button', { name: /^Start (khatma|the )/ });
      if (await start.count()) {
        await start.click();
        return;
      }
      await side(page).getByRole('button', { name: 'Next', exact: true }).click();
    }
    throw new Error(`لم تظهر «Start» في ختمة ${type}`);
  }

  // البطاقات بتفاصيلها، ثم كل صفحة مهمة فيها
  async function checkCards(page, count) {
    await expect(side(page).locator('.khatma__card')).toHaveCount(count);
    for (const toggle of await side(page).getByRole('button', { name: 'Details' }).all()) await toggle.click();
    await expect(side(page).getByRole('button', { name: 'Hide details' })).toHaveCount(count);
    await expectNoArabic(side(page));
    const actions = side(page).locator('.task__action');
    const n = await actions.count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      await actions.nth(i).click();
      const opened = page.locator('.kpage, .hpage, .tpage').last();
      await expect(opened).toBeVisible();
      expect(await outsideMushaf(page, '.kpage, .hpage, .tpage >> nth=-1')).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(page.locator('.kpage, .hpage, .tpage')).toHaveCount(0);
    }
  }

  test('شاشة «New khatma» وأسماؤها وأسباب المنع بالإنجليزية', async ({ page }) => {
    await openKhatmaTab(page);
    const chooser = side(page).locator('.chooser');
    await expect(chooser.getByRole('heading', { name: 'Which khatma would you like to start?' })).toBeVisible();
    await expect(chooser.locator('.chooser__name')).toHaveText([
      'Daily Reading Khatma',
      'Memorization Khatma',
      'Memorize & Reflect Khatma',
      'Reflection Khatma',
      'Revision Khatma',
    ]);
    await expectNoArabic(side(page));
    await create(page, 'hifz');
    await side(page).getByRole('button', { name: 'Add khatma' }).click();
    // سبب المنع بالإنجليزية تحت الختمة الباهتة
    await expect(side(page).locator('.chooser__item[data-type="review"]')).toBeDisabled();
    await expect(side(page).locator('.chooser__item[data-type="review"] .chooser__hint--reason')).toHaveText(/^You already have a Memorization Khatma/);
    await expectNoArabic(side(page));
  });

  test('الورد والحفظ والتدبر: الخطوات والبطاقات وصفحات المهام', async ({ page }) => {
    await openKhatmaTab(page);
    for (const type of ['wird', 'hifz', 'tadabbur']) await create(page, type);
    await checkCards(page, 3);
  });

  test('«الحفظ والتدبر» والمراجعة: الخطوات والبطاقات وصفحات المهام', async ({ page }) => {
    await openKhatmaTab(page);
    for (const type of ['hifzTadabbur', 'review']) await create(page, type);
    await checkCards(page, 2);
  });

  test('سجل العمل وتسميع معاني الكلمات بالإنجليزية، ومحتواهما عربي من اليمين', async ({ page }) => {
    await page.clock.setFixedTime(TODAY);
    await openApp(page, EN);
    await dock(page, 'Reflection');
    const study = page.locator('section.study');
    await study.getByRole('tab', { name: 'Acting on the verses' }).click();
    const box = study.locator('.study__box--action').first();
    await box.getByRole('button', { name: /^I acted on it/ }).click();
    await box.getByRole('textbox', { name: /How did you act on it/ }).fill('Test');
    await box.getByRole('button', { name: 'Save' }).click();
    await expectNoArabic(study);
    await study.getByRole('button', { name: /^Action log/ }).click();
    const log = page.getByRole('dialog', { name: 'Action log' });
    await expect(log).toBeVisible();
    expect(await log.locator('[lang="ar"]').first().evaluate((el) => getComputedStyle(el).direction)).toBe('rtl');
    await expectNoArabic(log);
    await page.keyboard.press('Escape');
    await expect(log).toHaveCount(0);

    await study.getByRole('tab', { name: 'Word meanings' }).click();
    await study.getByRole('button', { name: 'Test the meanings' }).click();
    const recite = page.getByRole('dialog', { name: 'Word meanings test mode' });
    await expect(recite).toBeVisible();
    await expectNoArabic(recite);
    expect(await recite.locator('.mrec__word').first().evaluate((el) => getComputedStyle(el).direction)).toBe('rtl');
  });
});
