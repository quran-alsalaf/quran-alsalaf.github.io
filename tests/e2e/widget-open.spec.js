// ويدجت لكل الختمات (الجلسة ٦، ٢٠٢٦-١٢-٠٩): الضغط على إشعار ختمة أو سطرها في ويدجت «ختمتي اليوم» يفتح صفحة مهمة
// يومها، أو تبويب «الختمة» إن أتمّها أو لا ختمة (openTarget في src/lib/reminders.js). في المتصفح يُحاكى الضغط
// بحدث 'hq:open' نفسه الذي يرسله أندرويد
import { expect, test } from '@playwright/test';
import { QURAN, openApp } from './helpers.js';

const at = (s, a) => QURAN.verses.findIndex((v) => v.s === s && v.a === a);
const TODAY = new Date('2026-11-16T10:00:00');
const side = (page) => page.locator('.sidemenu');

const wird = (over = {}) => ({
  type: 'wird', created: '2026-11-12', mode: 'days', value: 30, from: 1, planStart: '2026-11-12', done: 0, doneBefore: 0, lastDone: null, finished: null, ...over,
});
const hifz = {
  type: 'hifz', created: '2026-11-12', dir: 'forward', start: 0, end: 6235, known: true, lines: 15, near: 3, far: 'hizb', next: 0, recent: [],
  planStart: '2026-11-12', done: 0, doneBefore: 0, lastDone: null, farNext: null, reviewed: null, lastFar: null, hintDismissed: null, finished: null,
};
// ختمة تدبر من الناس إلى الإخلاص على يومها الثالث (العمل بالآيات)
const tadabbur = (over = {}) => ({
  type: 'tadabbur', created: '2026-11-16', dir: 'reverse', start: at(114, 1), end: at(112, 1), mode: 'count', per: 1, months: null, cycles: null,
  from: 0, head: 0, planStart: '2026-11-15', done: 0, doneBefore: 0, step: 2, parts: [], daysDone: 2, lastDone: '2026-11-15', finished: null, reminder: null, ...over,
});
const ht = {
  type: 'hifzTadabbur', created: '2026-11-16', dir: 'reverse', start: at(114, 1), end: at(112, 4), known: false,
  mode: 'count', per: 1, months: null, cycles: null, from: 0, head: 0, planStart: '2026-11-16', done: 0, doneBefore: 0,
  step: 0, parts: [], memo: 0, recent: [], far: 'rub', farNext: null, daysDone: 0, lastDone: null, finished: null, reminder: null,
};

async function open(page, khatmas) {
  await page.clock.setFixedTime(TODAY);
  await openApp(page, { 'hq.khatmas': khatmas });
}
const tap = (page, type) => page.evaluate((t) => window.dispatchEvent(new CustomEvent('hq:open', { detail: t })), type);
async function expectTab(page) {
  await expect(side(page)).toHaveClass(/sidemenu--open/);
  await expect(side(page).getByRole('tab', { name: 'الختمة' })).toHaveAttribute('aria-selected', 'true');
}

test('الورد: صفحة ورد اليوم', async ({ page }) => {
  await open(page, [wird()]);
  await tap(page, 'wird');
  await expect(page.locator('.kpage')).toBeVisible();
  await expect(page.locator('.kpage__title')).toContainText('ورد اليوم');
});

test('الورد وقد أتمّه اليوم: تبويب الختمة لا صفحة الورد', async ({ page }) => {
  await open(page, [wird({ done: 1, lastDone: '2026-11-16' })]);
  await tap(page, 'wird');
  await expectTab(page);
  await expect(page.locator('.kpage')).toHaveCount(0);
});

test('الحفظ: صفحة حفظ ورد اليوم', async ({ page }) => {
  await open(page, [hifz]);
  await tap(page, 'hifz');
  await expect(page.locator('.hpage')).toBeVisible();
  await expect(page.locator('.hpage .kpage__title h2')).toHaveText('حفظ الورد');
});

test('التدبر: صفحة يومه (العمل بالآيات)، وقد أتمّه: تبويب الختمة', async ({ page }) => {
  await open(page, [wird(), tadabbur()]);
  await tap(page, 'tadabbur');
  await expect(page.locator('.tpage')).toBeVisible();
  await expect(page.locator('.tpage')).toContainText('العمل بالآيات');
});

test('التدبر وقد أتمّ يومه: تبويب الختمة', async ({ page }) => {
  await open(page, [tadabbur({ lastDone: '2026-11-16' })]);
  await tap(page, 'tadabbur');
  await expectTab(page);
  await expect(page.locator('.tpage')).toHaveCount(0);
});

test('الحفظ والتدبر: صفحة الحفظ والتسميع في يومه الأول', async ({ page }) => {
  await open(page, [ht]);
  await tap(page, 'hifzTadabbur');
  await expect(page.locator('.hpage')).toBeVisible();
  await expect(page.locator('.hpage .kpage__title h2')).toHaveText('حفظ الورد');
});

test('لا ختمة، أو خارج أسطر الختمات: تبويب الختمة', async ({ page }) => {
  await open(page, []);
  await tap(page, 'khatma');
  await expectTab(page);
});
