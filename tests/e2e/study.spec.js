// صفحات المحتوى: الفتح والإغلاق بكل الطرق، والتبويبات، ومقدارها وإخفاته، واستقلاله عن مقدار الاستماع
import { test, expect } from '@playwright/test';
import { clickDock, copied, downloadedTafsir, isLaptop, openApp, pickVerse, stored, word, waitMushaf } from './helpers.js';

const study = (page) => page.locator('section.study');
const open = async (page) => {
  await clickDock(page, 'التدبر');
  await expect(study(page)).toHaveClass(/study--open/);
};
const closed = (page) => expect(study(page)).not.toHaveClass(/study--open/);

test.beforeEach(async ({ page }) => {
  await openApp(page, { 'hq.page': '1' });
});

test('لوحة متمركزة في اللابتوب وصفحة كاملة في الجوال', async ({ page }, testInfo) => {
  await open(page);
  // بعد اكتمال انزلاقها
  await expect.poll(async () => Math.round((await study(page).boundingBox()).x)).toBe(isLaptop(testInfo) ? 340 : 0);
  const box = await study(page).boundingBox();
  if (isLaptop(testInfo)) {
    await expect(study(page)).toHaveClass(/study--panel/);
    expect(box.width).toBeLessThanOrEqual(760);
    await expect(page.getByRole('button', { name: 'إغلاق' }).and(page.locator('.study__close'))).toBeVisible();
  } else {
    expect(box.width).toBe(390);
    await expect(page.locator('.study__back')).toBeVisible();
  }
});

test('الإغلاق بالزر (رجوع أو ✕)', async ({ page }, testInfo) => {
  await open(page);
  await page.locator(isLaptop(testInfo) ? '.study__close' : '.study__back').click();
  await closed(page);
});

test('الإغلاق بزر الرجوع في المتصفح (زر الرجوع في أندرويد)', async ({ page }) => {
  await open(page);
  await page.goBack();
  await closed(page);
  // والرجوع لا يخرج من التطبيق
  await expect(page.locator('.reader')).toBeVisible();
});

test('الإغلاق بـEsc', async ({ page }) => {
  await open(page);
  await page.keyboard.press('Escape');
  await closed(page);
});

test('الإغلاق بالنقر خارجها (اللابتوب)', async ({ page }, testInfo) => {
  test.skip(!isLaptop(testInfo), 'في الجوال صفحة كاملة لا خارج لها');
  await open(page);
  await page.mouse.click(40, 450);
  await closed(page);
});

test('التبديل بين التبويبات الأربعة ومصادر التفسير', async ({ page }) => {
  await open(page);
  const tabs = study(page).getByRole('tab');
  await expect(tabs).toHaveText(['التفسير', 'معاني الكلمات', 'العمل بالآيات', 'الفوائد']);
  await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true');
  await expect(study(page).locator('.study__item').first()).toBeVisible();
  // الميسر افتراضيًا، بلا مقاصد السورة (للمختصر وحده)
  const picker = study(page).locator('.tpick__btn');
  await expect(picker).toHaveText('الميسر');
  await expect(study(page).locator('.study__credit')).toHaveText('التفسير الميسر');
  await expect(study(page).getByText('من مقاصد السورة')).toHaveCount(0);

  await picker.click();
  const list = study(page).getByRole('listbox', { name: 'مصدر التفسير' });
  await expect(list.getByRole('option')).toHaveCount(6);
  await expect(list.locator('.tpick__name')).toHaveText(['الميسر', 'المختصر', 'السعدي', 'البغوي', 'ابن كثير', 'الطبري']);
  await expect(list.getByRole('option', { selected: true })).toContainText('الميسر');
  await list.getByRole('option', { name: /المختصر/ }).click();
  await expect(list).toHaveCount(0);
  await expect(picker).toHaveText('المختصر');
  await expect(study(page).getByText('من مقاصد السورة').first()).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('hq.tafsir'))).toBe('mukhtasar');

  // السعدي يُحمل بزر (٢٠٢٦-١١-١٥)؛ بعد تحميله يُختار كغيره
  await downloadedTafsir(page, 'saadi');
  await open(page);
  await picker.click();
  await list.getByRole('option', { name: /السعدي/ }).click();
  await expect(picker).toHaveText('السعدي');
  await expect(study(page).locator('.study__box--explain').first()).toContainText('أبتدئ بكل اسم لله تعالى');
  await expect(study(page).locator('.study__credit')).toContainText('تفسير السعدي');
  expect(await page.evaluate(() => localStorage.getItem('hq.tafsir'))).toBe('saadi');

  await tabs.nth(1).click();
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'false');
  await tabs.nth(2).click();
  await expect(tabs.nth(2)).toHaveAttribute('aria-selected', 'true');
  await tabs.nth(3).click();
  await expect(tabs.nth(3)).toHaveAttribute('aria-selected', 'true');

  // يبقى بعد إعادة فتح التطبيق
  await page.reload();
  await open(page);
  await expect(study(page).locator('.tpick__btn')).toHaveText('السعدي');
});

test('قائمة التفاسير بلوحة المفاتيح: الأسهم وEnter، وEsc يغلقها وحدها، والنقر خارجها', async ({ page }) => {
  await downloadedTafsir(page, 'saadi');
  await open(page);
  const picker = study(page).locator('.tpick__btn');
  await picker.click();
  const list = study(page).getByRole('listbox', { name: 'مصدر التفسير' });
  await expect(list.getByRole('option', { selected: true })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(list.getByRole('option', { name: /السعدي/ })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(picker).toHaveText('السعدي');
  await expect(picker).toBeFocused();

  // Esc يغلق القائمة وتبقى صفحات المحتوى مفتوحة، ثم Esc ثانٍ يغلقها
  await picker.click();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
  await expect(picker).toHaveText('السعدي');
  await expect(study(page)).toHaveClass(/study--open/);

  await picker.click();
  await study(page).locator('.study__item').first().click({ position: { x: 5, y: 5 } });
  await expect(list).toHaveCount(0);
  await expect(study(page)).toHaveClass(/study--open/);
  await page.keyboard.press('Escape');
  await closed(page);
});

test('السعدي: الآية التي لا كلام خاصًا بها تنبيه بدل التفسير (النساء ٦١)', async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem('hq.tafsir', 'saadi');
    localStorage.setItem('hq.page', '88');
  });
  await downloadedTafsir(page, 'saadi');
  await open(page);
  await expect(study(page).locator('.study__shared')).toHaveCount(1);
  await expect(study(page).locator('.study__shared')).toHaveText(/لم يُفرد السعدي لهذه الآية كلامًا/);
  // ونسخ المحتوى (٢٠٢٦-١١-١٤) يكتبها مع الآية التي قبلها ثم تفسيرهما، بلا التنبيه
  await study(page).getByRole('button', { name: 'نسخ المحتوى' }).click();
  const text = await copied(page);
  expect(text).toMatch(/\[النساء: ٦٠–٦١\]\nيعجب تعالى عباده من حالة المنافقين/);
  // تفسير ٦٠ تليه الآية ٦٢ ثم تفسيرها
  expect(text).toMatch(/عن الحق\.\n\n﴿[^\n]+﴾ \[النساء: ٦٢\]\n﴿فَكَيْفَ﴾ يكون حال هؤلاء الضالين/);
  expect(text).not.toContain('لم يُفرد');
});

// معاني الكلمات من الميسر للسور التي لا مذكرات فيها (٢٠٢٦-١١-٢٥): الأعراف ١–١١ في الصفحة ١٥١
test('معاني الكلمات في الأعراف من الميسر، بلا ذكر مصدرها، والنسخ يشملها', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('hq.page', '151'));
  await page.reload();
  await open(page);
  await study(page).getByRole('tab', { name: 'معاني الكلمات' }).click();
  await expect(study(page).locator('.study__words tr').first()).toBeVisible();
  await expect(study(page).locator('.study__note')).toHaveCount(0);
  // لا يُذكر المصدر تحت المعاني (٢٠٢٦-١٢-٠٧): مذكور في «عن التطبيق»
  await expect(study(page).locator('.study__credit')).toHaveCount(0);
  // الأعراف ٢: «حَرَجٞ» ← ضِيقٌ وشكٌّ
  await expect(study(page).locator('.study__words').getByText(/ضِيقٌ/).first()).toBeVisible();
  await study(page).getByRole('button', { name: 'نسخ المحتوى' }).click();
  const text = await copied(page);
  expect(text).toMatch(/^معاني الكلمات\n/);
  expect(text).toContain('ضِيقٌ منه لتبليغِه.');
});

// «العمل بالآيات» من الأعراف إلى التحريم (٢٠٢٦-١٢-٠٧، ملف صاحب المشروع): الأعراف ١–١١ في الصفحة ١٥١
test('العمل بالآيات في الأعراف من ملف صاحب المشروع، بلا رابط يوتيوب، والنسخ يشمله', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('hq.page', '151'));
  await page.reload();
  await open(page);
  await study(page).getByRole('tab', { name: 'العمل بالآيات' }).click();
  await expect(study(page).locator('.study__box--action').first()).toBeVisible();
  await expect(study(page).locator('.study__note')).toHaveCount(0);
  await expect(study(page).getByText(/اعلم أن القرآن الذي تتلوه مؤلَّف من جنس الحروف/)).toBeVisible();
  await expect(study(page).locator('.study__link')).toHaveCount(0);
  await study(page).getByRole('button', { name: 'نسخ المحتوى' }).click();
  const text = await copied(page);
  expect(text).toMatch(/^العمل بالآيات\n/);
  expect(text).toContain('فاستحضر عظمة كلام ربك');
});

test('معاني الكلمات في سور المذكرات بلا سطر الميسر (الفاتحة)', async ({ page }) => {
  await open(page);
  await study(page).getByRole('tab', { name: 'معاني الكلمات' }).click();
  await expect(study(page).locator('.study__words tr').first()).toBeVisible();
  await expect(study(page).getByText('الميسر في غريب القرآن')).toHaveCount(0);
});

test('بلا مقدار: المحتوى لآيات الصفحة أو الصفحتين الظاهرتين', async ({ page }, testInfo) => {
  await open(page);
  // الصفحة ١ سبع آيات (الفاتحة)، والصفحتان ١–٢ اثنتا عشرة
  await expect(study(page).locator('.study__item')).toHaveCount(isLaptop(testInfo) ? 12 : 7);
});

test('تحديد مقدار صفحات المحتوى يُخفت ما خارجه، وإلغاؤه يزيل الإخفات', async ({ page }) => {
  await open(page);
  const bar = study(page).locator('.rbar');
  await bar.getByRole('button', { name: /البداية/ }).click();
  await pickVerse(page, 1);
  await bar.getByRole('button', { name: /النهاية/ }).click();
  await pickVerse(page, 3);
  expect(await stored(page, 'hq.contentRange')).toEqual([1, 3]);
  await expect(study(page).locator('.study__item')).toHaveCount(3);

  await page.keyboard.press('Escape');
  await expect(word(page, 0)).toHaveClass(/w--out/);
  await expect(word(page, 4)).toHaveClass(/w--out/);
  await expect(word(page, 2)).not.toHaveClass(/w--out/);
  const dim = await word(page, 0).evaluate((el) => getComputedStyle(el).opacity);
  expect(Number(dim)).toBeLessThan(1);

  // يبقى بعد إعادة الفتح
  await page.reload();
  await expect(word(page, 0)).toHaveClass(/w--out/);

  await open(page);
  await study(page).getByRole('button', { name: 'إلغاء المقدار' }).click();
  expect(await stored(page, 'hq.contentRange')).toBeNull();
  await page.keyboard.press('Escape');
  await expect(page.locator('.sheet--current .w--out')).toHaveCount(0);
});

test('مقدار الاستماع مستقل عن مقدار صفحات المحتوى ولا يُخفت شيئًا', async ({ page }) => {
  // مقدار الاستماع
  await clickDock(page, 'الاستماع للآيات');
  const listen = page.getByRole('dialog', { name: 'الاستماع للآيات' });
  await listen.getByRole('button', { name: /البداية/ }).click();
  await pickVerse(page, 2);
  await listen.getByRole('button', { name: /النهاية/ }).click();
  await pickVerse(page, 5);
  expect(await stored(page, 'hq.range')).toEqual([2, 5]);
  await expect(listen.locator('.listen__head span')).toContainText('الفاتحة');
  await listen.getByRole('button', { name: 'إغلاق' }).click();
  await expect(page.locator('.sheet--current .w--out')).toHaveCount(0);

  // مقدار صفحات المحتوى لا يتأثر به، ولا العكس
  await open(page);
  await expect(study(page).locator('.rbar')).toContainText('اختر الآية');
  await study(page).locator('.rbar').getByRole('button', { name: /البداية/ }).click();
  await pickVerse(page, 0);
  await study(page).locator('.rbar').getByRole('button', { name: /النهاية/ }).click();
  await pickVerse(page, 1);
  expect(await stored(page, 'hq.contentRange')).toEqual([0, 1]);
  expect(await stored(page, 'hq.range')).toEqual([2, 5]);
  await study(page).getByRole('button', { name: 'إلغاء المقدار' }).click();
  expect(await stored(page, 'hq.range')).toEqual([2, 5]);
});

test('نهاية المقدار قبل بدايته تُقلب، ولا تُفتح النهاية قبل البداية', async ({ page }) => {
  await open(page);
  const bar = study(page).locator('.rbar');
  await expect(bar.getByRole('button', { name: /النهاية/ })).toBeDisabled();
  await bar.getByRole('button', { name: /البداية/ }).click();
  await pickVerse(page, 4);
  await bar.getByRole('button', { name: /النهاية/ }).click();
  // منتقي النهاية لا يعرض ما قبل البداية
  await expect(page.locator('.rpick__verse').first().locator('.rpick__num')).toHaveText('٥');
  await page.getByRole('dialog', { name: 'اختر آية النهاية' }).getByRole('button', { name: 'إغلاق' }).click();
  expect(await stored(page, 'hq.contentRange')).toEqual([4]);
});

test('خط المحتوى Scheherazade New (كخط تطبيق «آية»): في التفسير وفي بطاقة «تفسير»، ومحمَّل مع التطبيق', async ({ page }) => {
  await open(page);
  const box = study(page).locator('.study__box--explain').first();
  await expect(box).toBeVisible();
  expect(await box.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/^"?Scheherazade New"?,/);
  // الخط نفسه مُنزَّل من ملفات التطبيق، لا بديل النظام
  await expect.poll(() => page.evaluate(async () => (await document.fonts.load('16px "Scheherazade New"', 'بسم')).length)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.fonts.check('16px "Scheherazade New"', 'بسم'))).toBe(true);
});

test('صف التبويب: اختيار التفسير في اليمين، وزرّا النسخ والمشاركة أيقونتان كبيرتان في أقصى اليسار', async ({ page }) => {
  await openApp(page, { 'hq.page': '3' });
  await clickDock(page, 'التدبر');
  const row = page.locator('.study__copy').first();
  const picker = row.locator('.tpick__btn');
  await expect(picker).toBeVisible();
  // القياس بعد انتهاء انزلاق الصفحة، وإلا قيس الصف في موضع والزر في آخر
  await study(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const r = await row.boundingBox();
  const p = await picker.boundingBox();
  const [copy, share] = [await row.getByRole('button', { name: 'نسخ المحتوى' }).boundingBox(), await row.getByRole('button', { name: 'مشاركة' }).boundingBox()];
  expect(Math.abs(p.x + p.width - (r.x + r.width))).toBeLessThan(2);
  expect(Math.abs(share.x - r.x)).toBeLessThan(2);
  expect(copy.x).toBeGreaterThan(share.x);
  for (const b of [copy, share, p]) expect(b.height).toBeGreaterThanOrEqual(44);
  // وقائمة التفاسير كلها داخل الشاشة
  await picker.click();
  const list = await row.getByRole('listbox').boundingBox();
  expect(list.x).toBeGreaterThanOrEqual(0);
  expect(list.x + list.width).toBeLessThanOrEqual(page.viewportSize().width);
});

for (const [lang, name] of [['ar', 'التدبر'], ['en', 'Reflection']]) {
  test(`أسماء التبويبات كلها داخل الشاشة الضيقة (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    // الملف يفتح التطبيق قبل كل اختبار، فتُبدل اللغة ثم يعاد الفتح
    await page.evaluate((l) => localStorage.setItem('hq.lang', l), lang);
    await page.reload();
    await waitMushaf(page);
    await clickDock(page, name);
    const bar = page.locator('.study__tabs');
    await expect(bar).toBeVisible();
    expect(await bar.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  });
}
