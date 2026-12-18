// وضع تسميع معاني الكلمات (٢٠٢٦-١٢-٠٩): الدخول من «التدبُّر» ومن بطاقة «معاني»، والمجموعات، والمراحل الثلاث،
// والاختبار بتقييمه وإعادة ما لم يُعرف، والخروج
import { test, expect } from '@playwright/test';
import { clickDock, longPress, openApp } from './helpers.js';

const recite = (page) => page.getByRole('dialog', { name: 'وضع تسميع معاني الكلمات' });
const words = (page) => recite(page).locator('.mrec__word').allTextContents();
const stage = (page, name) => recite(page).getByRole('tab', { name: new RegExp(name) });

async function openFromStudy(page) {
  await clickDock(page, 'التدبُّر');
  await expect(page.locator('section.study')).toHaveClass(/study--open/);
  await page.locator('section.study').getByRole('tab', { name: 'معاني الكلمات' }).click();
  await expect(page.locator('section.study .study__words th').first()).toBeVisible();
  const all = await page.locator('section.study .study__words th').allTextContents();
  await page.locator('section.study').getByRole('button', { name: 'تسميع المعاني' }).click();
  await expect(recite(page)).toBeVisible();
  return all;
}

// يكشف كل المستطيلات في الاختبار، ثم يقيّم: الأول «لم أعرفها» وما سواه «عرفتها» (أو كلها «عرفتها»)
async function answerAll(page, { missFirst }) {
  const box = recite(page);
  const n = await box.locator('tbody tr').count();
  for (let i = 0; i < n; i++) await box.locator('tbody tr').nth(i).locator('.mrec__hidden').click();
  await expect(box.locator('.mrec__hidden')).toHaveCount(0);
  for (let i = 0; i < n; i++) {
    const row = box.locator('tbody tr').nth(i);
    await row.getByRole('button', { name: missFirst && i === 0 ? '✗ لم أعرفها' : '✓ عرفتها' }).click();
  }
  return n;
}

test.beforeEach(async ({ page }) => {
  await openApp(page, { 'hq.page': '1' });
});

test('من «التدبُّر»: مجموعات متساوية، والتعرّف بالترتيب الأصلي والمعاني مخفية', async ({ page }) => {
  const all = await openFromStudy(page);
  const box = recite(page);
  // الفاتحة (١٢ كلمة) في الجوال، والصفحتان ١–٢ (٢٠ كلمة) في اللابتوب: مجموعتان متساويتان
  expect(all.length).toBeGreaterThan(10);
  await expect(box.locator('.mrec__groupName')).toHaveText('المجموعة ١ من ٢');
  const first = await words(page);
  expect(first).toEqual(all.slice(0, Math.ceil(all.length / 2)));

  await expect(stage(page, 'التعرّف')).toHaveAttribute('aria-selected', 'true');
  await expect(box.getByRole('tab')).toHaveText(['١التعرّف', '٢الضبط', '٣الاختبار']);
  // كل المعاني مخفية والكلمات ظاهرة
  await expect(box.getByRole('button', { name: 'اكشف المعنى' })).toHaveCount(first.length);
  await expect(box.getByRole('button', { name: 'اكشف الكلمة' })).toHaveCount(0);
  // اللمس يكشف المعنى، ولمسة ثانية تخفيه
  await box.getByRole('button', { name: 'اكشف المعنى' }).first().click();
  await expect(box.getByRole('button', { name: 'اكشف المعنى' })).toHaveCount(first.length - 1);
  await box.locator('.mrec__open').first().click();
  await expect(box.getByRole('button', { name: 'اكشف المعنى' })).toHaveCount(first.length);

  // المجموعة الثانية بالسهم
  await box.getByRole('button', { name: 'المجموعة اللاحقة' }).click();
  await expect(box.locator('.mrec__groupName')).toHaveText('المجموعة ٢ من ٢');
  expect(await words(page)).toEqual(all.slice(Math.ceil(all.length / 2)));
  await expect(box.getByRole('button', { name: 'المجموعة اللاحقة' })).toBeDisabled();
});

test('الضبط: الكلمات نفسها بترتيب آخر، و«إعادة» تغيّره من جديد', async ({ page }) => {
  await openFromStudy(page);
  const box = recite(page);
  const original = await words(page);
  await box.getByRole('button', { name: 'التالي: الضبط' }).click();
  await expect(stage(page, 'الضبط')).toHaveAttribute('aria-selected', 'true');
  const shuffled = await words(page);
  expect([...shuffled].sort()).toEqual([...original].sort());
  expect(shuffled).not.toEqual(original);
  await expect(box.getByRole('button', { name: 'اكشف المعنى' })).toHaveCount(original.length);

  await box.getByRole('button', { name: 'اكشف المعنى' }).first().click();
  await box.getByRole('button', { name: 'إعادة', exact: true }).click();
  const again = await words(page);
  expect(again).not.toEqual(shuffled);
  expect([...again].sort()).toEqual([...original].sort());
  // «إعادة» تخفي ما كُشف
  await expect(box.getByRole('button', { name: 'اكشف المعنى' })).toHaveCount(original.length);
});

test('الاختبار: مزيج من إخفاء المعنى وإخفاء الكلمة، والتقييم، وإعادة ما لم يُعرف وحده، ثم المجموعة التالية', async ({ page }) => {
  await openFromStudy(page);
  const box = recite(page);
  const n = (await words(page)).length;
  await stage(page, 'الاختبار').click();
  const hideWord = await box.getByRole('button', { name: 'اكشف الكلمة' }).count();
  const hideMeaning = await box.getByRole('button', { name: 'اكشف المعنى' }).count();
  expect(hideWord + hideMeaning).toBe(n);
  expect(hideWord).toBeGreaterThanOrEqual(1);
  expect(hideMeaning).toBeGreaterThanOrEqual(1);
  await expect(box.locator('.mrec__status')).toHaveText(`قيّمت ٠ من ${['', '', '', '', '', '٥', '٦', '', '', '', '١٠'][n]}`);

  // التقييم يظهر بعد الكشف وحده
  await expect(box.getByRole('button', { name: '✓ عرفتها' })).toHaveCount(0);
  await answerAll(page, { missFirst: true });
  await expect(box.getByRole('status')).toContainText('عرفت');
  await expect(box.locator('.mrec__row--missed')).toHaveCount(1);
  await box.getByRole('button', { name: 'أعِد ما لم أعرفه' }).click();
  // الكلمة التي لم يعرفها وحدها
  await expect(box.locator('tbody tr')).toHaveCount(1);
  await answerAll(page, { missFirst: false });
  await expect(box.getByRole('status')).toHaveText('أحسنت، عرفت ١ من ١');
  await box.getByRole('button', { name: 'المجموعة التالية' }).click();
  await expect(box.locator('.mrec__groupName')).toHaveText('المجموعة ٢ من ٢');
  await expect(stage(page, 'التعرّف')).toHaveAttribute('aria-selected', 'true');

  // الأخيرة: تخطّي ما لم يُعرف ينهي المجموعة، و«إنهاء» يرجع إلى «التدبُّر»
  await stage(page, 'الاختبار').click();
  await answerAll(page, { missFirst: true });
  await box.getByRole('button', { name: 'تخطَّ' }).click();
  await expect(box.getByRole('status')).toHaveText('انتهت هذه المجموعة، وأتممت المجموعات كلها');
  await box.getByRole('button', { name: 'ابدأ من الأول' }).click();
  await expect(box.locator('.mrec__groupName')).toHaveText('المجموعة ١ من ٢');
  await stage(page, 'الاختبار').click();
  await box.getByRole('button', { name: 'المجموعة اللاحقة' }).click();
  await stage(page, 'الاختبار').click();
  await answerAll(page, { missFirst: false });
  await box.getByRole('button', { name: 'إنهاء' }).click();
  await expect(recite(page)).toHaveCount(0);
  await expect(page.locator('section.study')).toHaveClass(/study--open/);
});

test('«خروج» وEsc يرجعان إلى «التدبُّر» من أي مرحلة', async ({ page }) => {
  await openFromStudy(page);
  await stage(page, 'الضبط').click();
  await recite(page).getByRole('button', { name: 'خروج' }).click();
  await expect(recite(page)).toHaveCount(0);
  await expect(page.locator('section.study')).toHaveClass(/study--open/);

  await page.locator('section.study').getByRole('button', { name: 'تسميع المعاني' }).click();
  await stage(page, 'الاختبار').click();
  await page.keyboard.press('Escape');
  await expect(recite(page)).toHaveCount(0);
  await expect(page.locator('section.study')).toHaveClass(/study--open/);
  // ويبدأ من جديد كل مرة
  await page.locator('section.study').getByRole('button', { name: 'تسميع المعاني' }).click();
  await expect(stage(page, 'التعرّف')).toHaveAttribute('aria-selected', 'true');
});

test('من بطاقة «معاني» في مربع الآية: كلمات الآية وحدها، والخروج يرجع إلى البطاقة', async ({ page }) => {
  await longPress(page, 0);
  await page.getByRole('menuitem', { name: 'معاني' }).click();
  const card = page.getByRole('dialog', { name: 'معاني الكلمات' });
  const all = await card.locator('.study__words th').allTextContents();
  await card.getByRole('button', { name: 'تسميع المعاني' }).click();
  await expect(recite(page)).toBeVisible();
  expect(await words(page)).toEqual(all);
  // مجموعة واحدة: بلا أسهم المجموعات
  await expect(recite(page).locator('.mrec__groups')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(recite(page)).toHaveCount(0);
  await expect(card).toBeVisible();
});

test('آية بكلمة واحدة: التعرّف ثم الاختبار، بلا ضبط', async ({ page }) => {
  // الفاتحة ٤ ﴿مَٰلِكِ يَوۡمِ ٱلدِّينِ﴾: معنى واحد
  await longPress(page, 3);
  await page.getByRole('menuitem', { name: 'معاني' }).click();
  await page.getByRole('dialog', { name: 'معاني الكلمات' }).getByRole('button', { name: 'تسميع المعاني' }).click();
  const box = recite(page);
  await expect(box.getByRole('tab')).toHaveText(['١التعرّف', '٢الاختبار']);
  await box.getByRole('button', { name: 'التالي: الاختبار' }).click();
  await answerAll(page, { missFirst: false });
  await expect(box.getByRole('status')).toHaveText('أحسنت، عرفت ١ من ١');
  await expect(box.getByRole('button', { name: 'ابدأ من جديد' })).toBeVisible();
});
