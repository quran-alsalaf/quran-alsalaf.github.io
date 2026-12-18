// ترجمة معاني القرآن بالإنجليزية («اللغات» الجلسة ٢، ٢٠٢٦-١٢-١٠): تحت الآية في مربعها وفي تبويب Tafsir في
// «التدبُّر»، في الإنجليزية وحدها، بحواشٍ تُفتح بالضغط على أرقامها، وبلا إنترنت؛ وفي ورش ترجمة ما يقابل الآية؛
// وذكر المصدر في «عن التطبيق»
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { QURAN, longPress, openApp, prepare, showChrome, waitMushaf } from './helpers.js';

const DATA = JSON.parse(readFileSync(new URL('../../public/data/translation-en.json', import.meta.url), 'utf8'));
const at = (s, a) => QURAN.verses.findIndex((v) => v.s === s && v.a === a);
const EN = { 'hq.lang': 'en', 'hq.page': '2' };
// نص الترجمة كما يظهر (بأرقام الحواشي بلا أقواس)
const shown = (t) => t.replace(/\[(\d+)\]/g, '$1');

test('مربع الآية بالإنجليزية: الترجمة تحت رأسه، والحاشية تظهر بالضغط على رقمها وتختفي', async ({ page }) => {
  await openApp(page, EN);
  const v = at(2, 3);
  await longPress(page, v);
  const box = page.locator('.vbox');
  const trans = box.locator('.trans');
  await expect(trans).toHaveText(shown(DATA.verses[v]));
  expect(await trans.evaluate((el) => [el.lang, getComputedStyle(el).direction])).toEqual(['en', 'ltr']);
  // تحت الرأس وفوق المربعات
  const [head, t, tiles] = await Promise.all(['.vbox__head', '.trans', '.vmenu__picker'].map((s) => box.locator(s).boundingBox()));
  expect(t.y).toBeGreaterThanOrEqual(head.y + head.height - 1);
  expect(tiles.y).toBeGreaterThanOrEqual(t.y + t.height - 1);

  const mark = trans.getByRole('button', { name: 'Footnote 2' });
  await expect(trans.locator('.trans__note')).toHaveCount(0);
  await mark.click();
  await expect(mark).toHaveAttribute('aria-expanded', 'true');
  await expect(trans.locator('.trans__note')).toHaveText([`2 ${DATA.notes[v][1]}`]);
  await trans.getByRole('button', { name: 'Footnote 1' }).click();
  await expect(trans.locator('.trans__note')).toHaveCount(2);
  await mark.click();
  await expect(trans.locator('.trans__note')).toHaveText([`1 ${DATA.notes[v][0]}`]);
  // المربعات تعمل كما كانت
  await box.getByRole('menuitem', { name: 'Tafsir' }).click();
  await expect(page.getByRole('dialog', { name: 'Tafsir' })).toBeVisible();
});

test('بالعربية: لا ترجمة في مربع الآية ولا في التدبُّر، ولا يُحمَّل ملفها', async ({ page }) => {
  const requested = [];
  page.on('request', (r) => r.url().includes('translation-en') && requested.push(r.url()));
  await openApp(page, { 'hq.page': '2' });
  await longPress(page, at(2, 3));
  await expect(page.locator('.vmenu__picker')).toBeVisible();
  await expect(page.locator('.trans')).toHaveCount(0);
  await page.locator('.vbox').getByRole('button', { name: 'إغلاق' }).click();
  await showChrome(page);
  await page.locator('.dock').getByRole('button', { name: 'التدبُّر' }).click();
  await expect(page.locator('.study__item').first()).toBeVisible();
  await expect(page.locator('.trans')).toHaveCount(0);
  expect(requested).toEqual([]);
});

test('التدبُّر بالإنجليزية: تحت كل آية ترجمتها قبل تفسيرها، وسطر المصدر', async ({ page }) => {
  await openApp(page, EN);
  await showChrome(page);
  await page.locator('.dock').getByRole('button', { name: 'Reflection' }).click();
  const study = page.locator('.study');
  const items = study.locator('.study__item');
  await expect(items.first().locator('.trans')).toBeVisible();
  const n = await items.count();
  expect(n).toBeGreaterThan(2);
  for (let i = 0; i < n; i++) {
    const item = items.nth(i);
    await expect(item.locator('.trans')).toHaveCount(1);
    // الآية ثم الترجمة ثم التفسير
    const order = await item.evaluate((el) =>
      [...el.querySelectorAll('.study__box--verse, .trans, .study__box--explain')].map((x) => x.className.split(' ')[0] + (x.classList.contains('trans') ? '' : `:${x.classList[1]}`))
    );
    expect(order).toEqual(['study__box:study__box--verse', 'trans', 'study__box:study__box--explain']);
  }
  // ومنها ترجمة أول آية في الصفحة ٢ (البقرة ١؛ وفي اللابتوب الصفحتان ١ و٢ معًا)
  await expect(study.locator('.trans').filter({ hasText: shown(DATA.verses[at(2, 1)]) })).toHaveCount(1);
  await expect(study.locator('.study__credit').first()).toHaveText(`Translation of the meanings: Rowwad Translation Center (QuranEnc.com, v${DATA.version})`);
});

test('ورش بالإنجليزية: أول الفاتحة ترجمة البسملة و«الحمد لله…» معًا', async ({ page }) => {
  await openApp(page, { ...EN, 'hq.page': '1', 'hq.riwayah': 'warsh' });
  await longPress(page, 0);
  await expect(page.locator('.vbox .trans')).toHaveText(`${shown(DATA.verses[0])} ${shown(DATA.verses[1])}`);
});

test.describe('بلا إنترنت', () => {
  test.use({ serviceWorkers: 'allow' });
  test.beforeEach(({}, testInfo) => test.skip(testInfo.project.name !== 'mobile', 'مرة واحدة تكفي'));

  test('تعمل بلا إنترنت بعد أول فتح (يحفظها عامل الخدمة مسبقًا)', async ({ page, context }) => {
    await prepare(page, EN);
    await page.goto('/');
    await waitMushaf(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await waitMushaf(page);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

    await context.setOffline(true);
    await page.reload();
    await waitMushaf(page);
    const v = at(2, 5);
    await longPress(page, v);
    await expect(page.locator('.vbox .trans')).toHaveText(shown(DATA.verses[v]));
    await context.setOffline(false);
  });
});

test('«عن التطبيق» بالإنجليزية: مصدر ترجمة المعاني ورقم نسختها', async ({ page }) => {
  await openApp(page, EN);
  await showChrome(page);
  await page.locator('.topbar').getByRole('button', { name: 'Settings' }).click();
  const settings = page.locator('.settings');
  await settings.getByRole('button', { name: 'About the app', exact: true }).click();
  await expect(settings.locator('.about__source').nth(1)).toHaveText(
    `The English translation of the meanings of the Quran is by Rowwad Translation Center, from the Noble Quran Encyclopedia (QuranEnc.com), version ${DATA.version}.`
  );
});
