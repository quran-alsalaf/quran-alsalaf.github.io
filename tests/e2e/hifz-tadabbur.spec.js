// ختمة «الحفظ والتدبر» (٢٠٢٦-١٢-٠٩، الجلسة ٥ من الختمات): ظهورها في شاشة «ختمة جديدة» وما لا تجتمع معه، والإنشاء
// خطوات (و«ماذا تراجع» إن كان قبل البداية شيء، وتنبيه المقدار الكبير، ومقدار المراجعة الكبيرة)، وأيام الأسبوع السبعة
// بصفحاتها (الحفظ والتسميع، ثم الاستماع مع كل يوم، والتفسير، ومعاني الكلمات، والمراجعة القريبة، والفوائد، والعمل
// بالآيات، والمراجعة الكبيرة)، والاستماع يُسجَّل وحده بانتهاء التشغيل، والقطع غير المتصلة، والدائرة مع «تراجع»،
// وتعديل الخطة، والختم ثم «ابدأ ختمة جديدة»، والأسبوع بلا فوائد ستة أيام
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { QURAN, clickTopbar, openApp, pickVerse, stored } from './helpers.js';

const MEMOS = JSON.parse(readFileSync(new URL('../../public/data/memos.json', import.meta.url), 'utf8'));
const side = (page) => page.locator('.sidemenu');
const hpage = (page) => page.locator('.hpage');
const tpage = (page) => page.locator('.tpage');
const toast = (page) => page.locator('.toast');
const at = (s, a) => QURAN.verses.findIndex((v) => v.s === s && v.a === a);
const TODAY = new Date('2026-11-16T10:00:00');

async function open(page, storage = {}) {
  await page.clock.setFixedTime(TODAY);
  await openApp(page, storage);
}
async function openTab(page) {
  await clickTopbar(page, 'القائمة');
  await expect(side(page)).toHaveClass(/sidemenu--open/);
  await side(page).getByRole('tab', { name: 'الختمة' }).click();
}
const card = (page) => side(page).locator('.ht-card');
const task = (page, name) => side(page).locator('.task').filter({ has: page.locator('.task__title', { hasText: new RegExp(`^${name}`) }) });
const check = (page, name) => task(page, name).getByRole('button', { name: /سجّل أنك أتممت/ }).click();
const radio = (page, name) => side(page).getByRole('radio', { name, exact: true });
// بالاسم كاملا: «ختمة الحفظ» غير «ختمة الحفظ والتدبر»
const choice = (page, name) => side(page).locator('.chooser__item').filter({ has: page.locator('.chooser__name', { hasText: new RegExp(`^${name}$`) }) });
const choose = (page, name) => choice(page, name).click();
const stepOf = (page) => side(page).locator('.steps');
const question = (page) => side(page).locator('.steps__question');
const summary = (page) => side(page).locator('.khatma__summary');
const next = (page) => side(page).getByRole('button', { name: 'التالي' }).click();
async function nextTo(page, id) {
  for (let i = 0; i < 12 && (await stepOf(page).getAttribute('data-step')) !== id; i++) await next(page);
  await expect(stepOf(page)).toHaveAttribute('data-step', id);
}
const details = (page) => card(page).getByRole('button', { name: 'التفاصيل' }).click();
const dayText = (page) => card(page).locator('.tdb__day');
async function waitHpage(page) {
  await expect(hpage(page).locator('.sheet--current .mushaf-page:not(.mushaf-page--pending)').first()).toBeVisible();
  await page.waitForFunction(() => !document.querySelector('.hpage')?.getAnimations().length);
}
// يكشف بزرّ «كشف الآية» حتى يظهر زرّ الإتمام
async function revealAll(page, done) {
  const btn = hpage(page).getByRole('button', { name: done });
  for (let i = 0; i < 150 && !(await btn.isVisible()); i++) await hpage(page).getByRole('button', { name: 'كشف الآية' }).click();
  await btn.click();
  await expect(hpage(page)).toHaveCount(0);
}
const unitOf = (v) => MEMOS.weeks.findIndex(([a, b]) => a <= v && v <= b);

// ختمة محفوظة جاهزة (بترقيم حفص)
const seed = (over = {}) => ({
  type: 'hifzTadabbur', created: '2026-11-16', dir: 'reverse', start: at(114, 1), end: at(112, 4), known: false,
  mode: 'count', per: 1, months: null, cycles: null, from: 0, head: 0, planStart: '2026-11-16', done: 0, doneBefore: 0,
  step: 0, parts: [], memo: 0, recent: [], far: 'rub', farNext: null, daysDone: 0, lastDone: null, finished: null, reminder: null,
  ...over,
});

test('في شاشة الاختيار، وإنشاؤها خطوات بالقيم الافتراضية، ولا تجتمع مع الحفظ ولا التدبر', async ({ page }) => {
  await open(page);
  await openTab(page);
  await expect(choice(page, 'ختمة الحفظ والتدبر')).toContainText('تحفظ مقدار كل أسبوع وتتدبره');
  await choose(page, 'ختمة الحفظ والتدبر');
  await expect(side(page).locator('.khatma__title')).toHaveText('ختمة حفظ وتدبر جديدة');
  // من الفاتحة لا شيء قبل البداية: ست خطوات في الموقع (بلا «ماذا تراجع» ولا تذكير)
  await expect(side(page).locator('.steps__count')).toHaveText('الخطوة ١ من ٦');
  await expect(question(page)).toHaveText('بأي اتجاه تحفظ؟');
  await expect(radio(page, 'من الفاتحة إلى الناس')).toHaveAttribute('aria-checked', 'true');
  await next(page);
  await expect(question(page)).toHaveText('ما الذي تحفظه؟');
  await expect(side(page).locator('.tdb__units')).toContainText('٥١٣ مقررا');
  // البداية من البقرة: قبلها الفاتحة، فيظهر «ماذا تراجع في المراجعة الكبيرة؟»
  await side(page).locator('.hifz__pick').nth(0).click();
  await pickVerse(page, at(2, 1));
  await expect(side(page).locator('.steps__count')).toHaveText('الخطوة ٢ من ٧');
  await next(page);
  await expect(question(page)).toHaveText('ماذا تراجع في المراجعة الكبيرة؟');
  await expect(radio(page, 'ما حفظته قبل البداية وما تحفظه في الختمة')).toHaveAttribute('aria-checked', 'true');
  await radio(page, 'ما تحفظه في الختمة وحده').click();
  await next(page);
  await expect(question(page)).toHaveText('كيف تحدد ختمتك؟');
  await expect(radio(page, 'مقدار كل أسبوع')).toHaveAttribute('aria-checked', 'true');
  await next(page);
  await expect(question(page)).toHaveText('كم مقررا في كل أسبوع؟');
  await expect(radio(page, 'مقرر واحد')).toHaveAttribute('aria-checked', 'true');
  await expect(summary(page)).toContainText('٥١٢ أسبوعا، مقرر واحد في كل أسبوع');
  await expect(side(page).locator('.ht__heavy')).toHaveCount(0);
  // أكثر من ٣ مقررات في الأسبوع: تنبيه لطيف
  await radio(page, 'عدد آخر').click();
  await side(page).locator('.khatma__custom input').fill('٤');
  await expect(side(page).locator('.ht__heavy')).toHaveText('مقدار كبير للحفظ مع التدبر، فإن شق عليك فاختر مدة أطول');
  await radio(page, 'مقرر واحد').click();
  await next(page);
  await expect(question(page)).toHaveText('كم تراجع في المراجعة الكبيرة؟');
  await expect(side(page).getByRole('radiogroup', { name: 'مقدار المراجعة الكبيرة' }).getByRole('radio')).toHaveText(['ربع حزب', 'حزب', 'جزء', 'جزءان', '٣ أجزاء']);
  await expect(radio(page, 'جزء')).toHaveAttribute('aria-checked', 'true');
  await next(page);
  await expect(side(page).locator('.steps__row')).toHaveText([
    /الاتجاه\s*من الفاتحة إلى الناس/,
    /النطاق\s*من البقرة ١ إلى الناس ٦/,
    /المراجعة الكبيرة تشمل\s*ما تحفظه في الختمة وحده/,
    /طريقة التحديد\s*مقدار كل أسبوع/,
    /المقدار\s*مقرر واحد في كل أسبوع/,
    /المراجعة الكبيرة\s*جزء كل أسبوع/,
  ]);
  expect(await side(page).locator('.khatma').innerText()).not.toMatch(/[ً-ْ]/);
  await side(page).getByRole('button', { name: 'ابدأ ختمة الحفظ والتدبر' }).click();

  await expect(card(page)).toContainText('ختمة الحفظ والتدبر');
  await expect(card(page)).toContainText('الأسبوع ١ من ٥١٢');
  await expect(dayText(page)).toHaveText('اليوم ١ من ٧، الحفظ والتسميع');
  await expect(card(page).locator('.tdb__range')).toContainText('البقرة ١–٧');
  await expect(task(page, 'الحفظ والتسميع')).toBeVisible();
  await expect(task(page, 'الاستماع')).toHaveCount(0);
  const [k] = await stored(page, 'hq.khatmas');
  expect([k.type, k.dir, k.start, k.known, k.mode, k.per, k.far]).toEqual(['hifzTadabbur', 'forward', at(2, 1), false, 'count', 1, 'juz']);

  // لا تجتمع مع الحفظ ولا مع التدبر، وتجتمع مع المراجعة والورد
  await side(page).getByRole('button', { name: 'إضافة ختمة' }).click();
  await expect(choice(page, 'ختمة الحفظ والتدبر')).toBeDisabled();
  await expect(choice(page, 'ختمة الحفظ')).toBeDisabled();
  await expect(choice(page, 'ختمة التدبر')).toBeDisabled();
  await expect(choice(page, 'ختمة المراجعة')).toBeEnabled();
  await expect(choice(page, 'ختمة الورد')).toBeEnabled();
});

test('«أختم في مدة»: من ٦ أشهر إلى ٥ سنوات، ومقررات كل أسبوع ويوم الختم', async ({ page }) => {
  await open(page);
  await openTab(page);
  await choose(page, 'ختمة الحفظ والتدبر');
  await nextTo(page, 'mode');
  await radio(page, 'أختم في مدة').click();
  await next(page);
  await expect(question(page)).toHaveText('في كم تختم؟');
  await expect(side(page).getByRole('radiogroup', { name: 'المدة' }).getByRole('radio')).toHaveText(['٦ أشهر', 'سنة', 'سنتان', '٣ سنوات', '٥ سنوات', 'مدة أخرى']);
  await expect(radio(page, 'سنة')).toHaveAttribute('aria-checked', 'true');
  await expect(summary(page)).toContainText(/أسبوعا، \S+–\S+ مقررات في كل أسبوع/);
  await expect(summary(page)).toContainText('تختم يوم');
  await expect(side(page).locator('.ht__heavy')).toBeVisible();
  await radio(page, 'مدة أخرى').click();
  await side(page).locator('.khatma__custom input').fill('١٢٠');
  await expect(summary(page)).toContainText('مقرر واحد في كل أسبوع');
  await expect(side(page).locator('.ht__heavy')).toHaveCount(0);
  await nextTo(page, 'summary');
  await side(page).getByRole('button', { name: 'ابدأ ختمة الحفظ والتدبر' }).click();
  const [k] = await stored(page, 'hq.khatmas');
  expect([k.mode, k.months, k.per]).toEqual(['months', 120, null]);
});

test('أيام الأسبوع بصفحاتها، والاستماع يُسجَّل بانتهاء التشغيل، فالختم و«ابدأ ختمة جديدة»', async ({ page }) => {
  await open(page, { 'hq.khatmas': [seed()] });
  await openTab(page);
  await expect(card(page)).toContainText('الأسبوع ١ من ١');
  await expect(card(page).locator('.tdb__range')).toContainText('الإخلاص ١ – الناس ٦');

  // اليوم ١: الحفظ والتسميع في صفحة الحفظ
  await task(page, 'الحفظ والتسميع').getByRole('button', { name: 'احفظ', exact: true }).click();
  await waitHpage(page);
  await expect(hpage(page).locator('.kpage__title h2')).toHaveText('حفظ الورد');
  await expect(hpage(page).locator('.kpage__title span')).toHaveText('الإخلاص ١ – الناس ٦');
  await hpage(page).getByRole('button', { name: 'تسميع الورد' }).click();
  await revealAll(page, 'أتممت حفظ الورد ✓');
  await expect(toast(page)).toHaveText('أحسنت، تم تسجيل اليوم');
  await expect(card(page)).toContainText('أتممت يومك ✓');
  await expect(dayText(page)).toHaveText('التالي: اليوم ٢ من ٧، التفسير');

  // اليوم ٢: الاستماع (يُسجَّل وحده إذا انتهى التشغيل إلى آخر المقدار) والتفسير
  await expect(task(page, 'الاستماع')).toBeVisible();
  await task(page, 'الاستماع').getByRole('button', { name: 'استمع', exact: true }).click();
  await waitHpage(page);
  await expect(hpage(page).locator('.kpage__title h2')).toHaveText('الاستماع لمقرر الأسبوع');
  await expect(hpage(page).getByRole('button', { name: 'تسميع الورد' })).toHaveCount(0);
  await hpage(page).getByRole('button', { name: 'تشغيل', exact: true }).click();
  await expect(hpage(page).getByRole('button', { name: 'إيقاف مؤقت' })).toBeVisible();
  for (let i = 0; i < 60 && (await hpage(page).count()); i++) {
    await page.evaluate(() => window.__audio.end());
    await page.waitForTimeout(30);
  }
  await expect(hpage(page)).toHaveCount(0);
  await expect(toast(page)).toHaveText('أحسنت، بقيت مهمة اليوم');
  await expect(task(page, 'الاستماع')).toHaveClass(/task--done/);
  await task(page, 'التفسير').getByRole('button', { name: 'اقرأ', exact: true }).click();
  await expect(tpage(page).locator('.kpage__title h2')).toHaveText('التفسير');
  await expect(tpage(page).locator('.kpage__title span')).toHaveText('الإخلاص ١ – الناس ٦');
  await tpage(page).getByRole('button', { name: 'أتممت التفسير ✓' }).click();
  await expect(toast(page)).toHaveText('أحسنت، تم تسجيل اليوم');
  await expect(dayText(page)).toHaveText('التالي: اليوم ٣ من ٧، معاني الكلمات');

  // اليوم ٣ بالدائرتين
  await check(page, 'معاني الكلمات');
  await expect(toast(page)).toContainText('أحسنت، بقي الاستماع لمقرر الأسبوع');
  await check(page, 'الاستماع');
  await expect(dayText(page)).toHaveText('التالي: اليوم ٤ من ٧، المراجعة القريبة');

  // اليوم ٤: المراجعة القريبة (الأسبوع الأول: مقداره نفسه) بالتسميع
  await expect(task(page, 'المراجعة القريبة')).toContainText('الإخلاص ١ – الناس ٦');
  await task(page, 'المراجعة القريبة').getByRole('button', { name: 'تسميع', exact: true }).click();
  await waitHpage(page);
  await expect(hpage(page).locator('.kpage__title h2')).toHaveText('المراجعة القريبة');
  await revealAll(page, 'أتممت المراجعة ✓');
  await expect(toast(page)).toHaveText('أحسنت، بقي الاستماع لمقرر الأسبوع');
  await check(page, 'الاستماع');
  await expect(dayText(page)).toHaveText('التالي: اليوم ٥ من ٧، الفوائد');

  // اليوم ٥: الفوائد في صفحة يوم التدبر
  await task(page, 'الفوائد').getByRole('button', { name: 'اقرأ', exact: true }).click();
  await expect(tpage(page).locator('.kpage__title h2')).toHaveText('الفوائد');
  await tpage(page).getByRole('button', { name: 'أتممت الفوائد ✓' }).click();
  await check(page, 'الاستماع');
  await expect(dayText(page)).toHaveText('التالي: اليوم ٦ من ٧، العمل بالآيات');

  // اليوم ٦: العمل بالآيات، وفيه «عملت به»
  await task(page, 'العمل بالآيات').getByRole('button', { name: 'اقرأ', exact: true }).click();
  await expect(tpage(page).locator('.study__box--action').first()).toBeVisible();
  await expect(tpage(page).getByRole('button', { name: 'عملت به' }).first()).toBeVisible();
  await tpage(page).getByRole('button', { name: 'أتممت العمل بالآيات ✓' }).click();
  await check(page, 'الاستماع');
  await expect(dayText(page)).toHaveText('التالي: اليوم ٧ من ٧، المراجعة الكبيرة');

  // اليوم ٧: المراجعة الكبيرة بوحدتها، ثم الختم
  await task(page, 'المراجعة الكبيرة').getByRole('button', { name: 'تسميع', exact: true }).click();
  await waitHpage(page);
  await expect(hpage(page).locator('.kpage__title h2')).toContainText('المراجعة الكبيرة، ');
  await revealAll(page, 'أتممت المراجعة ✓');
  await check(page, 'الاستماع');
  await expect(toast(page)).toContainText('أتممت ختمة الحفظ والتدبر، تقبل الله منك');
  const done = side(page).locator('.khatma__card--done.ht-card');
  await expect(done.locator('.khatma__title')).toHaveText('أتممت ختمة الحفظ والتدبر');
  expect((await stored(page, 'hq.khatmasDone')).hifzTadabbur).toBe(1);
  // مقدارا الاستماع و«التدبُّر» المحفوظان لم يتغيّرا
  expect(await stored(page, 'hq.contentRange')).toBeNull();
  expect(await stored(page, 'hq.range')).toBeNull();

  await done.getByRole('button', { name: 'ابدأ ختمة حفظ وتدبر جديدة' }).click();
  await expect(card(page)).toContainText('الأسبوع ١ من ١');
  const [k] = await stored(page, 'hq.khatmas');
  expect([k.dir, k.start, k.known, k.far, k.step, k.memo, k.finished]).toEqual(['reverse', at(114, 1), false, 'rub', 0, 0, null]);
});

test('الإيقاف قبل آخر المقدار لا يسجّل الاستماع', async ({ page }) => {
  await open(page, { 'hq.khatmas': [seed({ step: 1, memo: 1, recent: [[unitOf(at(112, 1))]], daysDone: 1 })] });
  await openTab(page);
  await task(page, 'الاستماع').getByRole('button', { name: 'استمع', exact: true }).click();
  await waitHpage(page);
  await hpage(page).getByRole('button', { name: 'تشغيل', exact: true }).click();
  await page.evaluate(() => window.__audio.end());
  await hpage(page).getByRole('button', { name: 'إيقاف', exact: true }).click();
  await expect(hpage(page).getByRole('button', { name: 'تشغيل', exact: true })).toBeVisible();
  await expect(hpage(page)).toBeVisible();
  await hpage(page).getByRole('button', { name: 'أتممت الاستماع ✓' }).click();
  await expect(hpage(page)).toHaveCount(0);
  await expect(toast(page)).toHaveText('أحسنت، بقيت مهمة اليوم');
  const [k] = await stored(page, 'hq.khatmas');
  expect(k.parts).toEqual(['listen']);
});

test('مقدار غير متصل (الاتجاه العكسي بمقررين): قطعتان يُتنقَّل بينهما، والتسميع قطعة بعد قطعة', async ({ page }) => {
  await open(page, { 'hq.khatmas': [seed({ end: at(109, 1), per: 2 })] });
  await openTab(page);
  // في البطاقة مقدار الأسبوع متصلا بترتيب المصحف، وفي صفحة الحفظ بترتيب الخطة: الإخلاص–الناس ثم الكافرون–المسد
  await expect(card(page).locator('.tdb__range')).toContainText('الكافرون ١ – الناس ٦');
  await task(page, 'الحفظ والتسميع').getByRole('button', { name: 'احفظ', exact: true }).click();
  await waitHpage(page);
  const segs = hpage(page).getByRole('radiogroup', { name: 'القطع' }).getByRole('radio');
  await expect(segs).toHaveText(['القطعة ١', 'القطعة ٢']);
  await expect(hpage(page).locator('.kpage__title span')).toHaveText('القطعة ١ من ٢: الإخلاص ١ – الناس ٦');
  await segs.nth(1).click();
  await expect(hpage(page).locator('.kpage__title span')).toHaveText('القطعة ٢ من ٢: الكافرون ١ – المسد ٥');
  await hpage(page).getByRole('button', { name: 'تسميع الورد' }).click();
  // التسميع من القطعة الأولى
  await expect(hpage(page).locator('.kpage__title span')).toHaveText('القطعة ١ من ٢: الإخلاص ١ – الناس ٦');
  await revealAll(page, 'أتممت حفظ الورد ✓');
  const [k] = await stored(page, 'hq.khatmas');
  expect([k.step, k.memo]).toEqual([1, 2]);
});

test('الدائرة ومعها «تراجع»، وتعديل الخطة في وسط الأسبوع، وحذف الختمة', async ({ page }) => {
  await open(page);
  await openTab(page);
  await choose(page, 'ختمة الحفظ والتدبر');
  await nextTo(page, 'summary');
  await side(page).getByRole('button', { name: 'ابدأ ختمة الحفظ والتدبر' }).click();
  await expect(card(page)).toContainText('الأسبوع ١ من ٥١٣');

  await check(page, 'الحفظ والتسميع');
  await expect(toast(page)).toContainText('أحسنت، تم تسجيل اليوم');
  await expect(dayText(page)).toHaveText('التالي: اليوم ٢ من ٧، التفسير');
  await toast(page).getByRole('button', { name: 'تراجع' }).click();
  await expect(dayText(page)).toHaveText('اليوم ١ من ٧، الحفظ والتسميع');
  await check(page, 'الحفظ والتسميع');
  await expect(dayText(page)).toHaveText('التالي: اليوم ٢ من ٧، التفسير');

  // تعديل الخطة في وسط الأسبوع: يكمل الحالي كما هو، ومعه مقدار المراجعة الكبيرة
  await details(page);
  await expect(card(page)).toContainText('المراجعة الكبيرة: جزء كل أسبوع');
  await side(page).getByRole('button', { name: 'تعديل الخطة' }).click();
  await expect(side(page).locator('.khatma__title')).toHaveText('تعديل خطة الحفظ والتدبر');
  await expect(side(page).locator('.khatma__hint').first()).toContainText('ويكمل الأسبوع الحالي كما هو');
  await radio(page, 'مقرران').click();
  await expect(summary(page)).toContainText('٢٥٧ أسبوعا');
  await radio(page, 'حزب').click();
  await side(page).getByRole('button', { name: 'حفظ الخطة' }).click();
  await expect(toast(page)).toHaveText('تم تعديل الخطة');
  await expect(card(page)).toContainText('الأسبوع ١ من ٢٥٧');
  const [k] = await stored(page, 'hq.khatmas');
  expect([k.per, k.far, k.head, k.step]).toEqual([2, 'hizb', 1, 1]);

  await details(page);
  await side(page).getByRole('button', { name: 'حذف الختمة' }).click();
  await side(page).getByRole('button', { name: 'نعم، احذفها' }).click();
  await expect(choice(page, 'ختمة الحفظ والتدبر')).toBeEnabled();
  expect(await stored(page, 'hq.khatmas')).toEqual([]);
});

test('أسبوع بلا فوائد ستة أيام: «لا فوائد في هذا المقدار»، وبعد العمل بالآيات المراجعة الكبيرة', async ({ page }) => {
  // الانشقاق ١٦–٢٥: مقرر لا فوائد فيه
  await open(page, { 'hq.khatmas': [seed({ dir: 'forward', start: at(84, 16), end: at(84, 25), step: 4, memo: 1, daysDone: 4 })] });
  await openTab(page);
  await expect(dayText(page)).toHaveText('اليوم ٥ من ٦، العمل بالآيات');
  await expect(card(page).locator('.tdb__note')).toHaveText('لا فوائد في هذا المقدار');
  await check(page, 'الاستماع');
  await check(page, 'العمل بالآيات');
  await expect(dayText(page)).toHaveText('التالي: اليوم ٦ من ٦، المراجعة الكبيرة');
});

test('ورش: المقدار بترقيمه، وصفحة الحفظ على آياته', async ({ page }) => {
  await open(page, { 'hq.riwayah': 'warsh', 'hq.khatmas': [seed()] });
  await openTab(page);
  await expect(card(page).locator('.tdb__range')).toContainText('الإخلاص');
  await task(page, 'الحفظ والتسميع').getByRole('button', { name: 'احفظ', exact: true }).click();
  await waitHpage(page);
  await expect(hpage(page).locator('.kpage__title span')).toContainText('الإخلاص');
});
