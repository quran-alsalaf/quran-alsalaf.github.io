// سجل العمل بالآيات (٢٠٢٦-١٢-٠٩، الجلسة ٤ب من الختمات): «عملت به» تحت كل توجيه مع «كيف عملت به؟» وتاريخه،
// والتعديل والحذف مع «تراجع»، وصفحة «سجل العمل» مرتبة بالسور من «التدبُّر» ومن تفاصيل ختمة التدبر، وتنبيه يوم
// العمل بالآيات في الختمة، وبقاء التسجيلات بعد حذف الختمة، وورش
import { expect, test } from '@playwright/test';
import { QURAN, clickDock, clickTopbar, openApp, stored } from './helpers.js';

const TODAY = new Date('2026-11-16T10:00:00');
const at = (s, a) => QURAN.verses.findIndex((v) => v.s === s && v.a === a);
const study = (page) => page.locator('section.study');
const side = (page) => page.locator('.sidemenu');
const toast = (page) => page.locator('.toast');
const log = (page) => page.getByRole('dialog', { name: 'سجل العمل' });
const action = (scope) => scope.locator('.study__box--action').first();

async function open(page, storage = {}) {
  await page.clock.setFixedTime(TODAY);
  await openApp(page, storage);
}
async function openActions(page) {
  await clickDock(page, 'التدبُّر');
  await study(page).getByRole('tab', { name: 'العمل بالآيات' }).click();
  await expect(action(study(page))).toBeVisible();
}
async function record(box, how) {
  await box.getByRole('button', { name: /^عملت به/ }).click();
  if (how) await box.getByRole('textbox', { name: /كيف عملت به/ }).fill(how);
  await box.getByRole('button', { name: 'حفظ' }).click();
}

// ختمة تدبر من الناس إلى الإخلاص على يومها الثالث (العمل بالآيات)
const actionsDay = {
  type: 'tadabbur', created: '2026-11-16', dir: 'reverse', start: at(114, 1), end: at(112, 1), mode: 'count', per: 1, months: null, cycles: null,
  from: 0, head: 0, planStart: '2026-11-15', done: 0, doneBefore: 0, step: 2, parts: [], daysDone: 2, lastDone: '2026-11-15', finished: null, reminder: null,
};

test('«عملت به» في «التدبُّر»: التسجيل بـ«كيف عملت به؟» وتاريخه، والتعديل، والحذف مع «تراجع»، وتسجيل آخر', async ({ page }) => {
  await open(page);
  await openActions(page);
  const box = action(study(page));
  await expect(box.locator('.amal__list')).toHaveCount(0);

  // «إلغاء» لا يسجّل
  await box.getByRole('button', { name: 'عملت به', exact: true }).click();
  await box.getByRole('button', { name: 'إلغاء' }).click();
  expect(await stored(page, 'hq.amal')).toBeNull();

  await record(box, 'حمدت الله بعد كل صلاة');
  await expect(toast(page)).toHaveText('أحسنت، تم تسجيل العمل');
  await expect(box.locator('.amal__item')).toHaveCount(1);
  await expect(box.locator('.amal__done')).toContainText('عملت به');
  await expect(box.locator('.amal__how')).toHaveText('حمدت الله بعد كل صلاة');
  await expect(box.getByRole('button', { name: 'عملت به مرة أخرى' })).toBeVisible();
  const [r] = await stored(page, 'hq.amal');
  expect([r.at, r.how, r.v]).toEqual(['2026-11-16', 'حمدت الله بعد كل صلاة', [at(1, 2), at(1, 3), at(1, 4)]]);
  expect(r.t).toMatch(/^داوِم على حمد الله/);

  // التعديل
  await box.getByRole('button', { name: 'تعديل' }).click();
  await box.getByRole('textbox', { name: /كيف عملت به/ }).fill('حمدت الله صباحا ومساء');
  await box.getByRole('button', { name: 'حفظ' }).click();
  await expect(toast(page)).toHaveText('تم حفظ التعديل');
  await expect(box.locator('.amal__how')).toHaveText('حمدت الله صباحا ومساء');

  // تسجيل آخر بلا وصف
  await record(box);
  await expect(box.locator('.amal__item')).toHaveCount(2);
  await expect(box.locator('.amal__how')).toHaveCount(1);

  // الحذف ثم «تراجع»
  await box.locator('.amal__item').first().getByRole('button', { name: 'حذف' }).click();
  await expect(box.locator('.amal__item')).toHaveCount(1);
  await expect(toast(page)).toContainText('حذف التسجيل');
  await toast(page).getByRole('button', { name: 'تراجع' }).click();
  await expect(box.locator('.amal__item')).toHaveCount(2);
  expect((await stored(page, 'hq.amal')).length).toBe(2);
});

test('صفحة «سجل العمل»: من «التدبُّر»، مرتبة بالسور، والتعديل منها، وتُغلق بالرجوع وEsc', async ({ page }) => {
  await open(page);
  await openActions(page);
  await study(page).getByRole('button', { name: 'سجل العمل' }).click();
  await expect(log(page)).toBeVisible();
  await expect(log(page).locator('.kpage__title span')).toHaveText('لا أعمال بعد');
  await expect(log(page).locator('.amallog__empty')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(log(page)).toHaveCount(0);
  await expect(study(page)).toHaveClass(/study--open/);

  await record(action(study(page)), 'حمدت الله');
  await record(study(page).locator('.study__box--action').nth(1));
  await expect(study(page).getByRole('button', { name: 'سجل العمل (٢)' })).toBeVisible();

  await study(page).getByRole('button', { name: 'سجل العمل (٢)' }).click();
  await expect(log(page).locator('.kpage__title span')).toHaveText('عملان');
  await expect(log(page).locator('.amallog__sura h3')).toHaveText(['سورة الفاتحة']);
  await expect(log(page).locator('.study__box--action')).toHaveCount(2);
  await expect(log(page).locator('.study__box--action').first()).toContainText('حمدت الله');
  // وفيها «عملت به مرة أخرى» كما تحت التوجيه
  await log(page).locator('.study__box--action').nth(1).getByRole('button', { name: 'عملت به مرة أخرى' }).click();
  await log(page).getByRole('button', { name: 'حفظ' }).click();
  await expect(log(page).locator('.kpage__title span')).toHaveText('٣ أعمال');
  await log(page).getByRole('button', { name: 'رجوع' }).click();
  await expect(log(page)).toHaveCount(0);
  // وما سُجّل في الصفحة ظاهر تحت التوجيه
  await expect(study(page).locator('.study__box--action').nth(1).locator('.amal__item')).toHaveCount(2);
});

test('ختمة التدبر: يوم العمل بالآيات بـ«عملت به» وتنبيهه، و«سجل العمل» في التفاصيل، والتسجيلات تبقى بعد حذف الختمة', async ({ page }) => {
  await open(page, { 'hq.khatmas': [actionsDay] });
  await clickTopbar(page, 'القائمة');
  await side(page).getByRole('tab', { name: 'الختمة' }).click();
  const card = side(page).locator('.tadabbur-card');
  await expect(card.locator('.tdb__day')).toHaveText('اليوم ٣ من ٣، العمل بالآيات');

  await card.locator('.task').filter({ hasText: 'العمل بالآيات' }).getByRole('button', { name: 'اقرأ', exact: true }).click();
  const tpage = page.locator('.tpage');
  await expect(tpage).toBeVisible();
  await expect(tpage.locator('.tpage__nudge')).toHaveText('اختر توجيها واحدا على الأقل واعمل به، ثم اضغط «عملت به» تحته.');
  await record(action(tpage), 'قرأت المعوذتين قبل النوم');
  await expect(tpage.locator('.tpage__nudge')).toHaveCount(0);
  const [r] = await stored(page, 'hq.amal');
  expect(QURAN.verses[r.v[0]].s).toBeGreaterThanOrEqual(112);
  await tpage.getByRole('button', { name: 'أتممت العمل بالآيات ✓' }).click();
  await expect(toast(page)).toHaveText('أتممت ختمة التدبر، تقبل الله منك');

  // ختمة جديدة، ثم «سجل العمل» من تفاصيلها
  await side(page).getByRole('button', { name: 'ابدأ ختمة تدبر جديدة' }).click();
  await card.getByRole('button', { name: 'التفاصيل' }).click();
  await card.getByRole('button', { name: 'سجل العمل (١)' }).click();
  await expect(log(page)).toBeVisible();
  await expect(log(page).locator('.amallog__sura h3')).toHaveText([/سورة (الإخلاص|الفلق|الناس)/]);
  await expect(log(page).locator('.amal__how')).toHaveText('قرأت المعوذتين قبل النوم');
  await page.keyboard.press('Escape');
  await expect(log(page)).toHaveCount(0);
  await expect(side(page)).toHaveClass(/sidemenu--open/);

  // حذف الختمة لا يحذف التسجيلات
  await card.getByRole('button', { name: 'حذف الختمة' }).click();
  await side(page).getByRole('button', { name: 'نعم، احذفها' }).click();
  expect(await stored(page, 'hq.khatmas')).toEqual([]);
  expect((await stored(page, 'hq.amal')).length).toBe(1);
});

test('ورش: التسجيل بآيات حفص، ويظهر في السجل بترقيم ورش', async ({ page }) => {
  await open(page, { 'hq.riwayah': 'warsh' });
  await openActions(page);
  await record(action(study(page)), 'حمدت الله');
  const [r] = await stored(page, 'hq.amal');
  expect(r.v).toEqual([at(1, 2), at(1, 3), at(1, 4)]);
  const ref = await action(study(page)).locator('.study__ref').textContent();
  await study(page).getByRole('button', { name: 'سجل العمل (١)' }).click();
  await expect(log(page).locator('.study__ref')).toHaveText(ref);
});
