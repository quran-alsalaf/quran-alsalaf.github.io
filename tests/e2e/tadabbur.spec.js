// ختمة التدبر (٢٠٢٦-١٢-٠٩، الجلسة ٤أ): ظهورها في شاشة «ختمة جديدة»، والإنشاء خطوات (الاتجاه، والنطاق على حدود
// المقررات، والطريقة، وعدد المقررات أو المدة)، وأيام الدورة الثلاثة بصفحاتها (التفسير ومعاني الكلمات، ثم الفوائد، ثم
// العمل بالآيات)، و«إنهاء» تسميع المعاني يسجّل سطرها، والدائرة مع «تراجع»، وتعديل الخطة، والختم ثم «ابدأ ختمة تدبر
// جديدة»، والدورة بلا فوائد يومان، وأن مقدار «التدبُّر» المحفوظ لا يتغيّر، وورش
import { expect, test } from '@playwright/test';
import { QURAN, clickTopbar, openApp, pickVerse, stored } from './helpers.js';

const side = (page) => page.locator('.sidemenu');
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
const card = (page) => side(page).locator('.tadabbur-card');
const task = (page, name) => side(page).locator('.task').filter({ has: page.locator('.task__title', { hasText: name }) });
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
const openDay = async (page, name, button) => {
  await task(page, name).getByRole('button', { name: button, exact: true }).click();
  await expect(tpage(page)).toBeVisible();
};

// ختمة تدبر صغيرة من الناس إلى الإخلاص، مقرر واحد في كل دورة: دورة واحدة (الإخلاص–الناس)
async function createSmall(page) {
  await openTab(page);
  await choose(page, 'ختمة التدبر');
  await radio(page, 'من الناس إلى الفاتحة').click();
  await next(page);
  await side(page).locator('.hifz__pick').nth(1).click();
  await pickVerse(page, at(112, 1));
  await expect(side(page).locator('.tdb__units')).toHaveText('مقرر واحد: الإخلاص ١ – الناس ٦');
  await nextTo(page, 'summary');
  await side(page).getByRole('button', { name: 'ابدأ ختمة التدبر' }).click();
  await expect(card(page)).toBeVisible();
}

const recite = (page) => page.getByRole('dialog', { name: 'وضع تسميع معاني الكلمات' });
// يكمل كل المجموعات في الاختبار بـ«عرفتها»، ثم «إنهاء»
async function finishRecite(page) {
  const box = recite(page);
  for (let g = 0; g < 10; g++) {
    await box.getByRole('tab', { name: /الاختبار/ }).click();
    const rows = box.locator('tbody tr');
    const n = await rows.count();
    for (let i = 0; i < n; i++) await rows.nth(i).locator('.mrec__hidden').click();
    for (let i = 0; i < n; i++) await rows.nth(i).getByRole('button', { name: '✓ عرفتها' }).click();
    const end = box.getByRole('button', { name: 'إنهاء' });
    const next = box.getByRole('button', { name: 'المجموعة التالية' });
    // ينتظر ظهور أحدهما قبل الفحص، لئلا يُفحص «إنهاء» قبل أن يُرسم
    await expect(end.or(next).first()).toBeVisible();
    if (await end.isVisible()) return end.click();
    await next.click();
  }
  throw new Error('لم يظهر «إنهاء»');
}

test('ختمة التدبر في شاشة الاختيار، وإنشاؤها خطوات بالقيم الافتراضية', async ({ page }) => {
  await open(page);
  await openTab(page);
  await expect(choice(page, 'ختمة التدبر')).toContainText('تتدبر القرآن مقدارا مقدارا: التفسير، ومعاني الكلمات، والفوائد، والعمل بالآيات.');
  await choose(page, 'ختمة التدبر');
  await expect(side(page).locator('.khatma__title')).toHaveText('ختمة تدبر جديدة');
  // في الموقع خمس خطوات (لا تذكير)
  await expect(side(page).locator('.steps__count')).toHaveText('الخطوة ١ من ٥');
  await expect(question(page)).toHaveText('بأي اتجاه تتدبر؟');
  // الافتراضي المصحف كله من الفاتحة إلى الناس
  await expect(radio(page, 'من الفاتحة إلى الناس')).toHaveAttribute('aria-checked', 'true');
  await next(page);
  await expect(question(page)).toHaveText('ما الذي تتدبره؟');
  await expect(side(page).locator('.hifz__pick').nth(0)).toContainText('الفاتحة ١');
  await expect(side(page).locator('.hifz__pick').nth(1)).toContainText('الناس ٦');
  await expect(side(page).locator('.tdb__units')).toHaveText('من مقرر الفاتحة ١–٧ إلى مقرر الإخلاص ١ – الناس ٦، ٥١٣ مقررا');
  // البداية تُضبط على أول مقررها: الكهف ٥ ⇐ مقرر الكهف ١–١٢
  await side(page).locator('.hifz__pick').nth(0).click();
  await pickVerse(page, at(18, 5));
  await expect(side(page).locator('.tdb__units')).toContainText('من مقرر الكهف ١–١٢ إلى مقرر الإخلاص ١ – الناس ٦');
  await side(page).locator('.hifz__pick').nth(0).click();
  await pickVerse(page, 0);
  await next(page);
  await expect(question(page)).toHaveText('كيف تحدد ختمتك؟');
  await expect(radio(page, 'مقدار كل دورة')).toHaveAttribute('aria-checked', 'true');
  await next(page);
  await expect(question(page)).toHaveText('كم مقررا في كل دورة؟');
  await expect(side(page).getByRole('radiogroup', { name: 'المقررات في كل دورة' }).getByRole('radio')).toHaveText(['مقرر واحد', 'مقرران', '٣ مقررات', 'عدد آخر']);
  await expect(radio(page, 'مقرر واحد')).toHaveAttribute('aria-checked', 'true');
  await expect(summary(page)).toContainText('٥١٣ دورة، مقرر واحد في كل دورة');
  await radio(page, '٣ مقررات').click();
  await expect(summary(page)).toContainText('١٧١ دورة، ٣ مقررات في كل دورة');
  await radio(page, 'مقرر واحد').click();
  await next(page);

  await expect(side(page).locator('.steps__count')).toHaveText('الخطوة ٥ من ٥');
  await expect(side(page).locator('.steps__row')).toHaveText([
    /الاتجاه\s*من الفاتحة إلى الناس/,
    /النطاق\s*من الفاتحة ١ إلى الناس ٦/,
    /طريقة التحديد\s*مقدار كل دورة/,
    /المقدار\s*مقرر واحد في كل دورة/,
  ]);
  await expect(summary(page)).toContainText('تختم يوم');
  expect(await side(page).locator('.khatma').innerText()).not.toMatch(/[ً-ْ]/);
  await side(page).getByRole('button', { name: 'ابدأ ختمة التدبر' }).click();

  await expect(card(page)).toContainText('ختمة التدبر');
  await expect(card(page)).toContainText('الدورة ١ من ٥١٣');
  await expect(card(page).locator('.tdb__day')).toHaveText('اليوم ١ من ٣، التفسير ومعاني الكلمات');
  await expect(card(page).locator('.tdb__range')).toContainText('الفاتحة ١–٧');
  await expect(task(page, 'التفسير')).toBeVisible();
  await expect(task(page, 'معاني الكلمات')).toBeVisible();
  expect(await side(page).locator('.khatma').innerText()).not.toMatch(/[ً-ْ]/);
  const [k] = await stored(page, 'hq.khatmas');
  expect([k.type, k.dir, k.start, k.end, k.mode, k.per]).toEqual(['tadabbur', 'forward', 0, QURAN.verses.length - 1, 'count', 1]);

  // ختمة التدبر قائمة: مستطيلها باهت، والورد والحفظ متاحان
  await side(page).getByRole('button', { name: 'إضافة ختمة' }).click();
  await expect(choice(page, 'ختمة التدبر')).toBeDisabled();
  await expect(choice(page, 'ختمة الحفظ')).toBeEnabled();
  await expect(choice(page, 'ختمة الورد')).toBeEnabled();
});

test('«أختم في مدة»: المدد بالأشهر، ومقررات كل دورة ويوم الختم، والعدد غير الصحيح لا يصح', async ({ page }) => {
  await open(page);
  await openTab(page);
  await choose(page, 'ختمة التدبر');
  await nextTo(page, 'mode');
  await radio(page, 'أختم في مدة').click();
  await next(page);
  await expect(question(page)).toHaveText('في كم تختم؟');
  await expect(side(page).getByRole('radiogroup', { name: 'المدة' }).getByRole('radio')).toHaveText(['٣ أشهر', '٦ أشهر', 'سنة', 'سنتان', '٣ سنوات', 'مدة أخرى']);
  await expect(radio(page, 'سنة')).toHaveAttribute('aria-checked', 'true');
  await expect(summary(page)).toContainText(/دورة، ٤–٥ مقررات في كل دورة/);
  await radio(page, '٣ سنوات').click();
  await expect(summary(page)).toContainText('مقرر أو مقرران في كل دورة');
  await radio(page, 'مدة أخرى').click();
  await expect(side(page).getByRole('button', { name: 'التالي' })).toBeDisabled();
  await expect(side(page).locator('.khatma__summary--empty')).toHaveText('اكتب عددا صحيحا');
  await side(page).locator('.khatma__custom input').fill('٣');
  await expect(summary(page)).toContainText('في كل دورة');
  await nextTo(page, 'summary');
  await expect(side(page).locator('.steps__row').nth(3)).toContainText('في ٣ أشهر');
  await side(page).getByRole('button', { name: 'ابدأ ختمة التدبر' }).click();
  const [k] = await stored(page, 'hq.khatmas');
  expect([k.mode, k.months, k.per]).toEqual(['months', 3, null]);
  expect(k.cycles).toBeGreaterThan(20);
});

test('أيام الدورة بصفحاتها: التفسير ومعاني الكلمات، ثم الفوائد، ثم العمل بالآيات، فالختم و«ابدأ ختمة تدبر جديدة»', async ({ page }) => {
  await open(page);
  await createSmall(page);
  await expect(card(page)).toContainText('الدورة ١ من ١');
  await expect(card(page).locator('.tdb__range')).toContainText('الإخلاص ١ – الناس ٦');

  // التفسير: آيات المقدار وتفسيرها، و«أتممت» يرجع إلى تبويب الختمة
  await openDay(page, 'التفسير', 'اقرأ');
  await expect(tpage(page).locator('.kpage__title h2')).toHaveText('التفسير');
  await expect(tpage(page).locator('.kpage__title span')).toHaveText('الإخلاص ١ – الناس ٦');
  await expect(tpage(page).locator('.study__box--verse')).toHaveCount(4 + 5 + 6);
  await expect(tpage(page).locator('.study__box--explain').first()).not.toBeEmpty();
  await tpage(page).getByRole('button', { name: 'أتممت التفسير ✓' }).click();
  await expect(tpage(page)).toHaveCount(0);
  await expect(toast(page)).toHaveText('أحسنت، بقيت معاني الكلمات');
  await expect(task(page, 'التفسير')).toHaveClass(/task--done/);
  await expect(card(page).locator('.tdb__day')).toHaveText('اليوم ١ من ٣، التفسير ومعاني الكلمات');

  // معاني الكلمات: الجدول وتسميعه على كلمات المقدار، و«إنهاء» بعد آخر مجموعة يسجّل السطر
  await openDay(page, 'معاني الكلمات', 'تسميع');
  await expect(tpage(page).locator('.kpage__title h2')).toHaveText('معاني الكلمات');
  await expect(tpage(page).locator('.study__words th').first()).toBeVisible();
  const words = await tpage(page).locator('.study__words th').count();
  await tpage(page).getByRole('button', { name: 'تسميع المعاني' }).click();
  await expect(recite(page)).toBeVisible();
  // كلمات المقدار وحده
  await expect(recite(page).locator('.mrec__word').first()).toBeVisible();
  expect(words).toBeGreaterThan(0);
  await finishRecite(page);
  await expect(tpage(page)).toHaveCount(0);
  await expect(toast(page)).toHaveText('أحسنت، تم تسجيل تدبر اليوم');
  await expect(card(page)).toContainText('أتممت تدبر اليوم ✓');
  await expect(card(page).locator('.tdb__day')).toHaveText('التالي: اليوم ٢ من ٣، الفوائد');

  // الفوائد: فوائد آيات المقدار
  await openDay(page, 'الفوائد', 'اقرأ');
  await expect(tpage(page).locator('.kpage__title h2')).toHaveText('الفوائد');
  await expect(tpage(page).locator('.faida').first()).toBeVisible();
  await tpage(page).getByRole('button', { name: 'أتممت الفوائد ✓' }).click();
  await expect(card(page).locator('.tdb__day')).toHaveText('التالي: اليوم ٣ من ٣، العمل بالآيات');

  // العمل بالآيات: التوجيهات، وآخرها يختم
  await openDay(page, 'العمل بالآيات', 'اقرأ');
  await expect(tpage(page).locator('.study__box--action').first()).toBeVisible();
  await tpage(page).getByRole('button', { name: 'أتممت العمل بالآيات ✓' }).click();
  await expect(toast(page)).toHaveText('أتممت ختمة التدبر، تقبل الله منك');
  const done = side(page).locator('.khatma__card--done.tadabbur-card');
  await expect(done.locator('.khatma__title')).toHaveText('أتممت ختمة التدبر');
  expect((await stored(page, 'hq.khatmasDone')).tadabbur).toBe(1);
  // مقدار «التدبُّر» المحفوظ لم يتغيّر بصفحات الختمة
  expect(await stored(page, 'hq.contentRange')).toBeNull();

  await done.getByRole('button', { name: 'ابدأ ختمة تدبر جديدة' }).click();
  await expect(card(page)).toContainText('الدورة ١ من ١');
  const [k] = await stored(page, 'hq.khatmas');
  expect([k.type, k.dir, k.start, k.end, k.step, k.finished]).toEqual(['tadabbur', 'reverse', at(114, 1), at(112, 1), 0, null]);
});

test('صفحة اليوم تُغلق بالرجوع وEsc فتعود إلى تبويب الختمة بلا تسجيل', async ({ page }) => {
  await open(page);
  await createSmall(page);
  await openDay(page, 'التفسير', 'اقرأ');
  await tpage(page).getByRole('button', { name: 'رجوع' }).click();
  await expect(tpage(page)).toHaveCount(0);
  await expect(side(page)).toHaveClass(/sidemenu--open/);
  await openDay(page, 'التفسير', 'اقرأ');
  await page.keyboard.press('Escape');
  await expect(tpage(page)).toHaveCount(0);
  await expect(side(page)).toHaveClass(/sidemenu--open/);
  await openDay(page, 'التفسير', 'اقرأ');
  await page.goBack();
  await expect(tpage(page)).toHaveCount(0);
  await expect(side(page)).toHaveClass(/sidemenu--open/);
  const [k] = await stored(page, 'hq.khatmas');
  expect(k.parts).toEqual([]);
});

test('الدائرة تسجّل ومعها «تراجع»، وتعديل الخطة في وسط الدورة، وحذف الختمة', async ({ page }) => {
  await open(page);
  await openTab(page);
  await choose(page, 'ختمة التدبر');
  await nextTo(page, 'summary');
  await side(page).getByRole('button', { name: 'ابدأ ختمة التدبر' }).click();
  await expect(card(page)).toContainText('الدورة ١ من ٥١٣');

  await task(page, 'التفسير').getByRole('button', { name: /سجّل أنك أتممت/ }).click();
  await expect(toast(page)).toContainText('أحسنت، بقيت معاني الكلمات');
  await expect(task(page, 'التفسير')).toHaveClass(/task--done/);
  await toast(page).getByRole('button', { name: 'تراجع' }).click();
  await expect(task(page, 'التفسير')).not.toHaveClass(/task--done/);
  await task(page, 'التفسير').getByRole('button', { name: /سجّل أنك أتممت/ }).click();
  await expect(task(page, 'التفسير')).toHaveClass(/task--done/);

  // تعديل الخطة في وسط الدورة: تكمل الحالية كما هي
  await details(page);
  await side(page).getByRole('button', { name: 'تعديل الخطة' }).click();
  await expect(side(page).locator('.khatma__title')).toHaveText('تعديل خطة التدبر');
  await expect(side(page).locator('.khatma__hint').first()).toContainText('وتكمل الدورة الحالية كما هي');
  await expect(radio(page, 'مقرر واحد')).toHaveAttribute('aria-checked', 'true');
  await radio(page, '٣ مقررات').click();
  await expect(summary(page)).toContainText('١٧٢ دورة');
  await side(page).getByRole('button', { name: 'حفظ الخطة' }).click();
  await expect(toast(page)).toHaveText('تم تعديل الخطة');
  await expect(card(page)).toContainText('الدورة ١ من ١٧٢');
  await expect(task(page, 'التفسير')).toHaveClass(/task--done/);
  const [k] = await stored(page, 'hq.khatmas');
  expect([k.per, k.head, k.parts]).toEqual([3, 1, ['tafsir']]);

  await details(page);
  await side(page).getByRole('button', { name: 'حذف الختمة' }).click();
  await side(page).getByRole('button', { name: 'نعم، احذفها' }).click();
  await expect(choice(page, 'ختمة التدبر')).toBeEnabled();
  expect(await stored(page, 'hq.khatmas')).toEqual([]);
});

test('دورة بلا فوائد يومان: «لا فوائد في هذا المقدار»، ثم العمل بالآيات', async ({ page }) => {
  // الانشقاق ١٦–٢٥: مقرر لا فوائد فيه
  const k = {
    type: 'tadabbur', created: '2026-11-16', dir: 'forward', start: at(84, 16), end: at(84, 25), mode: 'count', per: 1, months: null, cycles: null,
    from: 0, head: 0, planStart: '2026-11-16', done: 0, doneBefore: 0, step: 0, parts: [], daysDone: 0, lastDone: null, finished: null, reminder: null,
  };
  await open(page, { 'hq.khatmas': [k] });
  await openTab(page);
  await expect(card(page).locator('.tdb__day')).toHaveText('اليوم ١ من ٢، التفسير ومعاني الكلمات');
  await expect(card(page).locator('.tdb__note')).toHaveText('لا فوائد في هذا المقدار');
  await task(page, 'التفسير').getByRole('button', { name: /سجّل أنك أتممت/ }).click();
  await task(page, 'معاني الكلمات').getByRole('button', { name: /سجّل أنك أتممت/ }).click();
  await expect(card(page).locator('.tdb__day')).toHaveText('التالي: اليوم ٢ من ٢، العمل بالآيات');
});

test('ورش: المقدار بترقيمه، وصفحة اليوم على آياته', async ({ page }) => {
  await open(page, { 'hq.riwayah': 'warsh' });
  await openTab(page);
  await choose(page, 'ختمة التدبر');
  await nextTo(page, 'summary');
  await side(page).getByRole('button', { name: 'ابدأ ختمة التدبر' }).click();
  await expect(card(page).locator('.tdb__range')).toContainText('الفاتحة');
  await openDay(page, 'التفسير', 'اقرأ');
  await expect(tpage(page).locator('.kpage__title span')).toContainText('الفاتحة');
  await expect.poll(() => tpage(page).locator('.study__box--verse').count()).toBeGreaterThan(0);
});
