// المختصر الإنجليزي («اللغات» الجلسة ٣أ، ٢٠٢٦-١٢-١١): في الإنجليزية التفسير الافتراضي وأول القائمة، بوسم «Machine translation»،
// ومعه مقاصد السورة وفوائد الآيات بالإنجليزية، والتفاسير العربية متاحة؛ وفي العربية لا يظهر؛ والاختيار محفوظ لكل لغة
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { QURAN, clickDock, longPress, openApp } from './helpers.js';

const EN_DATA = JSON.parse(readFileSync(new URL('../../public/data/tafsir-mukhtasar-en.json', import.meta.url), 'utf8'));
const at = (s, a) => QURAN.verses.findIndex((v) => v.s === s && v.a === a);
const EN = { 'hq.lang': 'en', 'hq.page': '2' };
const firstSentence = (s) => s.split(/(?<=[.;:])\s/)[0];
const study = (page) => page.locator('.study');

test('التدبُّر بالإنجليزية: المختصر الإنجليزي افتراضيًّا بوسمه، ومقاصد السورة وفوائد الآيات بالإنجليزية', async ({ page }) => {
  await openApp(page, EN);
  await clickDock(page, 'Reflection');
  const picker = study(page).locator('.tpick__btn');
  await expect(picker).toHaveText('Al-Mukhtasar (English)');
  await expect(study(page).locator('.study__mt')).toHaveText('Machine translation');

  // تفسير البقرة ١ بالإنجليزية، من اليسار إلى اليمين بخط الواجهة
  const explain = study(page).locator('.study__box--explain').filter({ hasText: firstSentence(EN_DATA.verses[at(2, 1)]) });
  await expect(explain).toHaveCount(1);
  expect(await explain.evaluate((el) => [el.lang, getComputedStyle(el).direction])).toEqual(['en', 'ltr']);
  await expect(study(page).locator('.study__box--explain[lang="ar"]')).toHaveCount(0);

  // قد تظهر في الورقة مقاصد أكثر من سورة (الفاتحة والبقرة في الحاسوب)، فيُعيَّن صندوق البقرة بنصه
  const aims = study(page).locator('.study__box--note').filter({ hasText: EN_DATA.maqasid['2'] });
  await expect(aims).toHaveCount(1);
  await expect(aims).toContainText('Aims of the Surah');
  const benefits = study(page).locator('.study__box--note').filter({ hasText: 'Benefits of the Verses' }).filter({ hasText: EN_DATA.fawaid['2'][0] });
  await expect(benefits).toHaveCount(1);
  // في الحاسوب تُعرض الصفحتان ١ و٢ معًا، فقد تسبقها فوائد الفاتحة
  await expect(benefits.locator('li').filter({ hasText: EN_DATA.fawaid['2'][0] })).toHaveText([EN_DATA.fawaid['2'][0]]);
  await expect(study(page).locator('.study__credit').last()).toHaveText('Al-Mukhtasar fi Tafsir Al-Quran Al-Karim — English machine translation');
  // النسخ متاح، والمشاركة بالصور (عربية من اليمين) غير متاحة للتفسير المترجم بعدُ
  await expect(study(page).locator('.study__copy').getByRole('button', { name: 'Copy content' })).toBeEnabled();
  await expect(study(page).locator('.study__copy').getByRole('button', { name: 'Share' })).toBeDisabled();
});

test('قائمة التفاسير بالإنجليزية: المختصر الإنجليزي أولها ثم العربية، والاختيار للإنجليزية وحدها', async ({ page }) => {
  await openApp(page, EN);
  await clickDock(page, 'Reflection');
  const picker = study(page).locator('.tpick__btn');
  await picker.click();
  const list = study(page).getByRole('listbox');
  await expect(list.locator('.tpick__name')).toHaveText(['Al-Mukhtasar (English)', 'Al-Muyassar', 'Al-Mukhtasar', 'As-Sa\'di', 'Al-Baghawi', 'Ibn Kathir', 'At-Tabari']);
  await list.getByRole('option', { name: /Al-Muyassar/ }).click();
  await expect(picker).toHaveText('Al-Muyassar');
  await expect(study(page).locator('.study__mt')).toHaveCount(0);
  await expect(study(page).locator('.study__box--explain[lang="ar"]').first()).toBeVisible();
  expect(await page.evaluate(() => [localStorage.getItem('hq.tafsir.en'), localStorage.getItem('hq.tafsir')])).toEqual(['muyassar', null]);
});

test('بالعربية: لا يظهر المختصر الإنجليزي في القائمة، والافتراضي الميسّر', async ({ page }) => {
  await openApp(page, { 'hq.page': '2', 'hq.tafsir.en': 'mukhtasar-en' });
  await clickDock(page, 'التدبُّر');
  const picker = study(page).locator('.tpick__btn');
  await expect(picker).toHaveText('الميسّر');
  await expect(study(page).locator('.study__mt')).toHaveCount(0);
  await picker.click();
  await expect(study(page).getByRole('listbox').locator('.tpick__name')).toHaveText(['الميسّر', 'المختصر', 'السعدي', 'البغوي', 'ابن كثير', 'الطبري']);
});

test('بطاقة التفسير من مربع الآية بالإنجليزية: المختصر الإنجليزي بوسمه', async ({ page }) => {
  await openApp(page, EN);
  const v = at(2, 3);
  await longPress(page, v);
  await page.locator('.vbox').getByRole('menuitem', { name: 'Tafsir' }).click();
  const card = page.getByRole('dialog', { name: 'Tafsir' });
  await expect(card.locator('.tpick__btn')).toHaveText('Al-Mukhtasar (English)');
  await expect(card.locator('.study__mt')).toHaveText('Machine translation');
  const body = card.locator('.vcard__tafsir');
  await expect(body).toContainText(firstSentence(EN_DATA.verses[v]));
  expect(await body.evaluate((el) => [el.lang, getComputedStyle(el).direction])).toEqual(['en', 'ltr']);
});
