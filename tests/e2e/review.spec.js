// ختمة المراجعة (٢٠٢٦-١٢-٠٩، الجلسة ٢ب): ظهورها في شاشة «ختمة جديدة» ومنعها مع ختمة الحفظ، والإنشاء خطوات
// (الاتجاه، والبداية والنهاية، والطريقة، والمقدار بوحدات المصحف أو المدة)، والتسميع على مراجعة اليوم وحدها،
// والدائرة مع «تراجع»، وتعديل الخطة، والختم ثم «ابدأ ختمة مراجعة جديدة»، وورش
import { expect, test } from '@playwright/test';
import { QURAN, clickTopbar, openApp, pickVerse, stored } from './helpers.js';

const side = (page) => page.locator('.sidemenu');
const hpage = (page) => page.locator('.hpage');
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
async function waitHpage(page) {
  await expect(hpage(page).locator('.sheet--current .mushaf-page:not(.mushaf-page--pending)').first()).toBeVisible();
  await page.waitForFunction(() => !document.querySelector('.hpage')?.getAnimations().length);
}
const card = (page) => side(page).locator('.review-card');
const step = (page, name) => side(page).locator('.task').filter({ hasText: name });
const radio = (page, name) => side(page).getByRole('radio', { name, exact: true });
// بالاسم كاملا: «ختمة الحفظ» غير «ختمة الحفظ والتدبر»
const choice = (page, name) => side(page).locator('.chooser__item').filter({ has: page.locator('.chooser__name', { hasText: new RegExp(`^${name}$`) }) });
const choose = (page, name) => choice(page, name).click();
const stepOf = (page) => side(page).locator('.steps');
const question = (page) => side(page).locator('.steps__question');
const summary = (page) => side(page).locator('.khatma__summary');
const next = (page) => side(page).getByRole('button', { name: 'التالي' }).click();
async function nextTo(page, id) {
  for (let i = 0; i < 10 && (await stepOf(page).getAttribute('data-step')) !== id; i++) await next(page);
  await expect(stepOf(page)).toHaveAttribute('data-step', id);
}
const details = (page) => card(page).getByRole('button', { name: 'التفاصيل' }).click();

async function revealAll(page, done) {
  const btn = hpage(page).getByRole('button', { name: done });
  for (let i = 0; i < 120 && !(await btn.isVisible()); i++) await hpage(page).getByRole('button', { name: 'كشف الآية' }).click();
  await expect(btn).toBeVisible();
}

// ختمة مراجعة صغيرة من الناس إلى الإخلاص، ربع حزب كل يوم: مراجعة واحدة
async function createSmall(page) {
  await openTab(page);
  await choose(page, 'ختمة المراجعة');
  await nextTo(page, 'range');
  await side(page).locator('.hifz__pick').nth(1).click();
  await pickVerse(page, at(112, 1));
  await nextTo(page, 'amount');
  await radio(page, 'ربع حزب').click();
  await nextTo(page, 'summary');
  await side(page).getByRole('button', { name: 'ابدأ ختمة المراجعة' }).click();
  await expect(card(page)).toBeVisible();
}

test('ختمة المراجعة في شاشة الاختيار، وإنشاؤها خطوات بالقيم الافتراضية', async ({ page }) => {
  await open(page);
  await openTab(page);
  await expect(side(page).locator('.chooser__name')).toHaveText(['ختمة الورد', 'ختمة الحفظ', 'ختمة الحفظ والتدبر', 'ختمة التدبر', 'ختمة المراجعة']);
  await expect(choice(page, 'ختمة المراجعة')).toContainText('تراجع محفوظك بالتسميع حتى تختمه.');
  await choose(page, 'ختمة المراجعة');
  await expect(side(page).locator('.khatma__title')).toHaveText('ختمة مراجعة جديدة');
  // في الموقع خمس خطوات (لا تذكير)
  await expect(side(page).locator('.steps__count')).toHaveText('الخطوة ١ من ٥');
  await expect(question(page)).toHaveText('بأي اتجاه تراجع؟');
  // الافتراضي من الناس إلى الفاتحة
  await expect(radio(page, 'من الناس إلى الفاتحة')).toHaveAttribute('aria-checked', 'true');
  await next(page);
  await expect(question(page)).toHaveText('ما المحفوظ الذي تراجعه؟');
  await expect(side(page).locator('.hifz__pick').nth(0)).toContainText('الناس ١');
  await expect(side(page).locator('.hifz__pick').nth(1)).toContainText('الفاتحة ٧');
  await next(page);
  await expect(question(page)).toHaveText('كيف تحدد مراجعتك؟');
  await expect(radio(page, 'مقدار كل يوم')).toHaveAttribute('aria-checked', 'true');
  await next(page);
  await expect(question(page)).toHaveText('كم تراجع كل يوم؟');
  await expect(side(page).getByRole('radiogroup', { name: 'مقدار المراجعة' }).getByRole('radio')).toHaveText(['ربع حزب', 'حزب', 'جزء', 'جزءان', '٣ أجزاء']);
  await expect(radio(page, 'جزء')).toHaveAttribute('aria-checked', 'true');
  await expect(summary(page)).toContainText('٣٠ يوما، جزء كل يوم');
  await radio(page, '٣ أجزاء').click();
  await expect(summary(page)).toContainText('١٠ أيام، ٣ أجزاء كل يوم');
  await radio(page, 'جزء').click();
  await next(page);

  await expect(side(page).locator('.steps__count')).toHaveText('الخطوة ٥ من ٥');
  await expect(side(page).locator('.steps__row')).toHaveText([
    /الاتجاه\s*من الناس إلى الفاتحة/,
    /المحفوظ\s*من الناس ١ إلى الفاتحة ٧/,
    /طريقة التحديد\s*مقدار كل يوم/,
    /المقدار\s*جزء كل يوم/,
  ]);
  await expect(summary(page)).toContainText('تختم المراجعة يوم');
  expect(await side(page).locator('.khatma').innerText()).not.toMatch(/[ً-ْ]/);
  await side(page).getByRole('button', { name: 'ابدأ ختمة المراجعة' }).click();

  await expect(card(page)).toContainText('ختمة المراجعة');
  await expect(card(page)).toContainText('المراجعة ١ من ٣٠');
  await expect(step(page, 'مراجعة اليوم')).toContainText('الجزء ٣٠');
  await expect(step(page, 'مراجعة اليوم')).toContainText('النبإ ١ – الناس ٦');
  const [k] = await stored(page, 'hq.khatmas');
  expect([k.type, k.dir, k.mode, k.unit]).toEqual(['review', 'reverse', 'unit', 'juz']);

  // الحفظ لا يجتمع مع المراجعة: مستطيله باهت وتحته السبب، والورد متاح
  await side(page).getByRole('button', { name: 'إضافة ختمة' }).click();
  await expect(choice(page, 'ختمة الحفظ')).toBeDisabled();
  await expect(choice(page, 'ختمة الحفظ')).toContainText('عندك ختمة مراجعة، وفي ختمة الحفظ مراجعة المحفوظ');
  await expect(choice(page, 'ختمة المراجعة')).toBeDisabled();
  await expect(choice(page, 'ختمة الورد')).toBeEnabled();
});

test('مع ختمة حفظ: ختمة المراجعة باهتة وتحتها السبب', async ({ page }) => {
  await open(page);
  await openTab(page);
  await choose(page, 'ختمة الحفظ');
  await nextTo(page, 'summary');
  await side(page).getByRole('button', { name: 'ابدأ ختمة الحفظ' }).click();
  await side(page).getByRole('button', { name: 'إضافة ختمة' }).click();
  await expect(choice(page, 'ختمة المراجعة')).toBeDisabled();
  await expect(choice(page, 'ختمة المراجعة')).toContainText('عندك ختمة حفظ، وفيها مراجعة المحفوظ');
  await expect(choice(page, 'ختمة الورد')).toBeEnabled();
});

test('«أختم في مدة»: المدد بالأيام، والمقدار اليومي ويوم الختم، والعدد غير الصحيح لا يصح', async ({ page }) => {
  await open(page);
  await openTab(page);
  await choose(page, 'ختمة المراجعة');
  await nextTo(page, 'mode');
  await radio(page, 'أختم في مدة').click();
  await next(page);
  await expect(question(page)).toHaveText('في كم يوما تختم المراجعة؟');
  await expect(side(page).getByRole('radiogroup', { name: 'عدد الأيام' }).getByRole('radio')).toHaveText(['٧ أيام', '١٠ أيام', '١٥ يوما', '٣٠ يوما', '٦٠ يوما', 'عدد آخر']);
  await expect(radio(page, '٣٠ يوما')).toHaveAttribute('aria-checked', 'true');
  await expect(summary(page)).toContainText(/يوما، نحو .+ يوميا/);
  await expect(summary(page)).toContainText('تختم المراجعة يوم');
  // عدد آخر: صفر لا يصح
  await radio(page, 'عدد آخر').click();
  await side(page).getByRole('textbox').fill('0');
  await expect(side(page).locator('.khatma__summary--empty')).toHaveText('اكتب عددا صحيحا');
  await expect(side(page).getByRole('button', { name: 'التالي' })).toBeDisabled();
  await side(page).getByRole('textbox').fill('20');
  await expect(summary(page)).toContainText('تختم المراجعة يوم');
  await next(page);
  await nextTo(page, 'summary');
  await expect(side(page).locator('.steps__row').filter({ hasText: 'المدة' })).toContainText('في ٢٠ يوما');
  await side(page).getByRole('button', { name: 'ابدأ ختمة المراجعة' }).click();
  await expect(card(page)).toContainText(/المراجعة ١ من (٢٠|١٩)/);
  const [k] = await stored(page, 'hq.khatmas');
  expect([k.mode, k.days]).toEqual(['days', 20]);
  expect(k.lines).toBeGreaterThan(0);
});

test('التسميع على مراجعة اليوم وحدها، ثم الختم و«ابدأ ختمة مراجعة جديدة»', async ({ page }) => {
  await open(page);
  await createSmall(page);
  await expect(card(page)).toContainText('المراجعة ١ من ١');
  await expect(step(page, 'مراجعة اليوم')).toContainText('الإخلاص ١ – الناس ٦');
  await step(page, 'مراجعة اليوم').getByRole('button', { name: 'تسميع', exact: true }).click();
  await waitHpage(page);
  await expect(hpage(page).locator('.kpage__title h2')).toContainText('مراجعة اليوم');
  await expect.poll(() => hpage(page).locator('.sheet--current .w--hidden').count()).toBeGreaterThan(0);
  await revealAll(page, 'أتممت المراجعة ✓');
  await hpage(page).getByRole('button', { name: 'أتممت المراجعة ✓' }).click();
  await expect(toast(page)).toHaveText('أتممت ختمة المراجعة، تقبل الله منك');

  // التهنئة وعدد ختمات المراجعة
  const done = side(page).locator('.khatma__card--done.review-card');
  await expect(done.locator('.khatma__title')).toHaveText('أتممت ختمة المراجعة');
  await expect(done).toContainText('في هذا التطبيق');
  expect((await stored(page, 'hq.khatmasDone')).review).toBe(1);
  // ختمة جديدة بالإعدادات نفسها، بلا خطوات
  await done.getByRole('button', { name: 'ابدأ ختمة مراجعة جديدة' }).click();
  await expect(card(page)).toContainText('المراجعة ١ من ١');
  await expect(step(page, 'مراجعة اليوم')).toContainText('الإخلاص ١ – الناس ٦');
  const [k] = await stored(page, 'hq.khatmas');
  expect([k.type, k.dir, k.start, k.end, k.unit, k.finished]).toEqual(['review', 'reverse', at(114, 1), at(112, 1), 'rub', null]);
});

test('الدائرة تسجّل مراجعة اليوم ومعها «تراجع»، وتعديل الخطة، وحذف الختمة', async ({ page }) => {
  await open(page);
  await openTab(page);
  await choose(page, 'ختمة المراجعة');
  await nextTo(page, 'summary');
  await side(page).getByRole('button', { name: 'ابدأ ختمة المراجعة' }).click();
  await expect(card(page)).toContainText('المراجعة ١ من ٣٠');

  await step(page, 'مراجعة اليوم').getByRole('button', { name: /سجّل أنك أتممت/ }).click();
  await expect(toast(page)).toContainText('أحسنت، تمت مراجعة اليوم');
  await expect(card(page)).toContainText('أتممت مراجعة اليوم ✓');
  await expect(step(page, 'المراجعة التالية')).toContainText('الجزء ٢٩');
  await toast(page).getByRole('button', { name: 'تراجع' }).click();
  await expect(step(page, 'مراجعة اليوم')).toContainText('الجزء ٣٠');
  await step(page, 'مراجعة اليوم').getByRole('button', { name: /سجّل أنك أتممت/ }).click();
  await expect(step(page, 'المراجعة التالية')).toContainText('الجزء ٢٩');

  // تعديل الخطة على ما بقي: جزءان كل يوم
  await details(page);
  await side(page).getByRole('button', { name: 'تعديل الخطة' }).click();
  await expect(side(page).locator('.khatma__title')).toHaveText('تعديل خطة المراجعة');
  await expect(side(page).locator('.steps')).toHaveCount(0);
  await expect(radio(page, 'من الناس إلى الفاتحة')).toHaveCount(0);
  await expect(radio(page, 'جزء')).toHaveAttribute('aria-checked', 'true');
  await radio(page, 'جزءان').click();
  await expect(summary(page)).toContainText('جزءان كل يوم');
  await side(page).getByRole('button', { name: 'حفظ الخطة' }).click();
  await expect(toast(page)).toHaveText('تم تعديل الخطة');
  // الوحدة من أولها في المصحف: الجزءان ٢٩ و٣٠، وفيها ما بقي وحده (الجزء ٣٠ روجع)
  await expect(step(page, 'المراجعة التالية')).toContainText('الجزءان ٢٩ و٣٠');
  await expect(step(page, 'المراجعة التالية')).toContainText('الملك ١ – المرسلات ٥٠');
  const [k] = await stored(page, 'hq.khatmas');
  expect([k.unit, k.done, k.doneBefore]).toEqual(['juz2', 0, 1]);

  await details(page);
  await side(page).getByRole('button', { name: 'حذف الختمة' }).click();
  await side(page).getByRole('button', { name: 'نعم، احذفها' }).click();
  await expect(choice(page, 'ختمة المراجعة')).toBeEnabled();
  expect(await stored(page, 'hq.khatmas')).toEqual([]);
});

test('ورش: المراجعة بترقيمه، والتسميع على مراجعة اليوم وحدها', async ({ page }) => {
  await open(page, { 'hq.riwayah': 'warsh' });
  await openTab(page);
  await choose(page, 'ختمة المراجعة');
  await nextTo(page, 'summary');
  await side(page).getByRole('button', { name: 'ابدأ ختمة المراجعة' }).click();
  await expect(step(page, 'مراجعة اليوم')).toContainText('الجزء ٣٠');
  await expect(step(page, 'مراجعة اليوم')).toContainText('الناس');
  await step(page, 'مراجعة اليوم').getByRole('button', { name: 'تسميع', exact: true }).click();
  await waitHpage(page);
  await expect(hpage(page).locator('.kpage__title h2')).toHaveText('مراجعة اليوم، الجزء ٣٠');
  await expect.poll(() => hpage(page).locator('.sheet--current .w--hidden').count()).toBeGreaterThan(0);
});
