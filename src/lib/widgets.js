// ويدجت «ختمتي اليوم» (تطبيق أندرويد، الجلسة ٣ ج ١، ٢٠٢٦-١١-٢١): على الشاشة الرئيسية للجوال، للعرض فقط
// (لا يُسجل منه شيء، بقرار صاحب المشروع)، والضغط على سطر ختمة يفتح صفحة مهمة يومها كالضغط على إشعارها
// (openTarget في src/lib/reminders.js)، أو تبويب الختمة إن أتمها.
//
// • ويدجت واحد لكل الختمات (الجلسة ٦، ٢٠٢٦-١٢-٠٩)، كل ختمة بسطرها وعلامة ✓ إن أتم يومها، بترتيب تبويب الختمة:
//   الورد بسطره («الورد ١٢ من ٣٠ · من ص ٢٢١ إلى ٢٤٠») وشريط ما أُنجز من الختمة، والحفظ بخطوات يومه وعلامة ✓
//   عند ما أُتم منها، و«الحفظ والتدبر» والتدبر والمراجعة بسطر يومها؛ وبلا ختمة: «ابدأ ختمة».
// • أندرويد نفسه يرسم الويدجت والتطبيق مغلق (android/app/src/main/java/com/quranalsalaf/app/widgets/)، والآيفون
//   والآيباد بامتداد الويدجت (آيفون ٤ أ، ٢٠٢٦-١٢-١٩ — ios/App/QuranWidgets/) بالحال نفسها. والصفحة
//   ترسل إليه حال الأيام القادمة (WIDGET_DAYS) بنصوصها كتذكير الختمة (src/lib/reminders.js)، فيتبدل وحده عند
//   منتصف الليل؛ وتعيد إرسالها كلما تغيرت الختمة أو المظهر وكلما رجع المستخدم إلى التطبيق. ومن لم يفتحه بعدها
//   يظهر له «افتح التطبيق لتحديث ختمتك».
// • ألوانه ألوان التطبيق: خلفية القراءة ولون نص المصحف ولون التطبيق.
// • وفي الموقع لا شيء: المتصفح لا يضع ويدجت على الشاشة الرئيسية.
// • وفي آخره صلة ويدجت «آية اليوم» (الجلسة ٣ ج ٢، src/lib/ayahOfDay.js): ألوان التطبيق وروايته وحدها.
import { registerPlugin } from '@capacitor/core';
import { toArabicDigits } from '../data/quran.js';
import { addDays, dayKey, splitWirds, wirdState } from './khatma.js';
import { LAST_PAGE } from './position.js';
import { hifzSteps } from './reminders.js';
import { reviewState } from './review.js';
import { DAY_NAMES, dayIndexText, tadabburState } from './tadabbur.js';
import { DAY_NAMES as HT_DAYS, hifzTadabburState } from './hifzTadabbur.js';
import { verseLabel } from './study.js';
import { hasNative } from './native.js';
import { getLang, t } from './i18n.js';

const n = toArabicDigits;

// عدد الأيام المرسلة مسبقًا (كالتذكيرات)
export const WIDGET_DAYS = 30;

// «من ص ٢٢١ إلى ٢٤٠» · «ص ٥»
// وبالإنجليزية «p. 221–240» · «p. 5» («اللغات» ١ج)
const pagesLine = ([a, b]) => (a === b ? t('ص {n}', { n: n(a) }) : t('من ص {a} إلى {b}', { a: n(a), b: n(b) }));
// «الورد ١٢ من ٣٠ · من ص ٢٢١ إلى ٢٤٠»
const dotLine = (a, b) => t('{a} · {b}', { a, b });
const wirdIndex = (i, total) => t('الورد {i} من {total}', { i: n(i), total: n(total) });

/*
  ختمة الورد في يوم: { line, percent, done } أو { finished: true, line }
  • اليوم وقد أتم ورده: سطر الورد الذي أتمه وعلامته (والغد بالورد التالي)
  • ما لم يُتم: الورد الحالي (يتبع الإنجاز لا التاريخ)
*/
export function wirdDay(k, day) {
  if (k.finished) return { finished: true, line: t('أتممت الختمة، تقبل الله منك') };
  const s = wirdState(k, day);
  if (s.doneToday && k.done > 0) {
    const wirds = splitWirds(k.from, LAST_PAGE, k.mode, k.value);
    const prev = wirds[k.done - 1];
    return { line: dotLine(wirdIndex(s.index - 1, s.total), pagesLine(prev)), percent: s.percent, done: true };
  }
  if (!s.current) return { finished: true, line: t('أتممت الختمة، تقبل الله منك') };
  return { line: dotLine(wirdIndex(s.index, s.total), pagesLine(s.current)), percent: s.percent, done: false };
}

// ختمة الحفظ في يوم: { steps: [{ name, done }], done } أو { finished: true, line }. quran: مصحف حفص
export function hifzDay(quran, k, day) {
  if (k.finished) return { finished: true, line: t('أتممت ختمة الحفظ، تقبل الله منك') };
  const { steps } = hifzSteps(quran, k, day);
  if (!steps.length) return { finished: true, line: t('أتممت ختمة الحفظ، تقبل الله منك') };
  return { steps, done: steps.every((x) => x.done) };
}

// المراجعة في يوم: { line, done } أو { finished: true, line }. وقد أتم مراجعة اليوم: «أتممت مراجعة اليوم»
export function reviewDay(quran, k, day) {
  const fin = { finished: true, line: t('أتممت ختمة المراجعة، تقبل الله منك') };
  if (k.finished) return fin;
  const s = reviewState(quran, k, day);
  if (s.doneToday) return { line: t('أتممت مراجعة اليوم'), done: true };
  if (!s.current) return fin;
  const r = s.current.ranges;
  const what = s.current.unit ?? verseLabel(quran, [r[0][0], r.at(-1)[1]]);
  return { line: dotLine(t('المراجعة {i} من {total}', { i: n(s.index), total: n(s.total) }), what), done: false };
}

// التدبر و«الحفظ والتدبر» في يوم: «اليوم ٢ من ٣: الفوائد»، وقد أتمه: «أتممت تدبر اليوم» / «أتممت يومك»
function cycleDay(s, names, doneLine, fin) {
  if (s.doneToday) return { line: doneLine, done: true };
  if (!s.current || !s.day) return fin;
  return { line: t('{a}: {b}', { a: dayIndexText(s.step, s.days), b: t(names[s.day]) }), done: false };
}
export function tadabburDay(quran, k, day) {
  const fin = { finished: true, line: t('أتممت ختمة التدبر، تقبل الله منك') };
  return k.finished ? fin : cycleDay(tadabburState(quran, k, day), DAY_NAMES, t('أتممت تدبر اليوم'), fin);
}
export function hifzTadabburDay(quran, k, day) {
  const fin = { finished: true, line: t('أتممت ختمة الحفظ والتدبر، تقبل الله منك') };
  return k.finished ? fin : cycleDay(hifzTadabburState(quran, k, day), HT_DAYS, t('أتممت يومك'), fin);
}

/*
  أيام الويدجت: [{ day: 'YYYY-MM-DD', wird, hifz, hifzTadabbur, tadabbur, review }] من اليوم، WIDGET_DAYS يومًا
  • اليوم بحاله الآن (ما أُتم منه)، وما بعده بحال يوم لم يُعمل فيه شيء بعد آخر إتمام.
  • لا شيء إن لم تكن ختمة (فيظهر «ابدأ ختمة»).
  quran: مصحف حفص، ولا يلزم إلا لغير ختمة الورد
*/
export function widgetDays({ wird, hifz, review, tadabbur, hifzTadabbur, quran, now = new Date(), days = WIDGET_DAYS }) {
  if (!wird && !hifz && !review && !tadabbur && !hifzTadabbur) return [];
  const today = dayKey(now);
  const of = (k, fn, day) => (k && quran ? fn(quran, k, day) : null);
  const out = [];
  for (let i = 0; i < days; i++) {
    const day = addDays(today, i);
    out.push({
      day,
      wird: wird ? wirdDay(wird, day) : null,
      hifz: of(hifz, hifzDay, day),
      hifzTadabbur: of(hifzTadabbur, hifzTadabburDay, day),
      tadabbur: of(tadabbur, tadabburDay, day),
      review: of(review, reviewDay, day),
    });
  }
  return out;
}

// ألوان التطبيق الحالية (index.html يضعها على الصفحة): الخلفية، ونص المصحف، ولون التطبيق، ولونه للنصوص
export function widgetTheme(root = document.documentElement) {
  const css = getComputedStyle(root);
  const v = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
  return {
    bg: v('--bg', '#F5EDDC'),
    ink: v('--ink', '#2E2A24'),
    accent: v('--accent', '#8A6110'),
    accentText: v('--accent-text', v('--accent', '#8A6110')),
    dark: root.dataset.theme === 'dark',
  };
}

// ---------- الصلة بأندرويد والآيفون ----------
/*
  إضافة QuranWidgets (android/app/src/main/java/com/quranalsalaf/app/widgets/QuranWidgetsPlugin.java، وفي الآيفون
  ios/App/App/Widgets/QuranWidgetsPlugin.swift):
    setKhatma({ data: { theme, lang, days } }) يحفظ حال الأيام ويعيد رسم كل ويدجت «ختمتي اليوم» على الشاشة.
    والضغط على الويدجت يفتح التطبيق بحدث «open» في QuranReminders (src/lib/reminders.js) بنوع الختمة
    (wird · hifz · hifzTadabbur · tadabbur · review)، أو khatma خارج أسطرها. وفي الآيفون برابط الويدجت
    (quranalsalaf://open?type=…) إلى الحدث نفسه؛ والصغير وشاشة القفل رابط واحد: مع ختمة واحدة نوعها، وإلا khatma
*/
let plugin = null;
const P = () => (plugin ??= registerPlugin('QuranWidgets'));

// ويدجت «ختمتي اليوم» (أندرويد، والآيفون منذ آيفون ٤ أ)
export const khatmaWidgetAvailable = () => hasNative('khatmaWidget');
// الويدجتان معًا: ويدجت «آية اليوم» وسؤال الويدجت في الأسئلة الشائعة (أندرويد، والآيفون في آيفون ٤ ب)
export const widgetsAvailable = () => hasNative('widgets');

// آخر ما أُرسل في هذه الجلسة، فلا يُعاد إرسال الحال نفسها
let sent = null;
export function syncWidgets({ wird, hifz, review, tadabbur, hifzTadabbur, hafs, now = new Date(), theme }) {
  if (!khatmaWidgetAvailable()) return;
  if ([hifz, review, tadabbur, hifzTadabbur].some((k) => k && !k.finished) && !hafs) return; // ينتظر مصحف حفص
  const data = { theme: theme ?? widgetTheme(), lang: getLang(), days: widgetDays({ wird, hifz, review, tadabbur, hifzTadabbur, quran: hafs, now }) };
  const key = JSON.stringify(data);
  if (sent === key) return;
  sent = key;
  Promise.resolve(P().setKhatma({ data })).catch(() => {
    sent = null;
  });
}
// للاختبارات: يُنسي ما أُرسل
export const resetWidgetsSent = () => {
  sent = null;
};

// ---------- ويدجت «آية اليوم» (الجلسة ٣ ج ٢) ----------
/*
  آياته ونصوصها مبنية مع التطبيق (src/lib/ayahOfDay.js)، فلا يُرسل إليه إلا ألوان التطبيق وروايته:
    setAyah({ data: { theme, riwayah, lang } }) — riwayah: 'hafs' أو 'warsh' (وما لم تُختر رواية: حفص)
    lang: لغة الواجهة ('ar' | 'en')، بها يكتب أندرويد عناوين الويدجت وسورة الآية («اللغات» ١ج)
  كلما تغيرت الرواية أو المظهر وكلما رجع المستخدم إلى التطبيق، ولا يُعاد إرسال الحال نفسها.
*/
let sentAyah = null;
export function syncAyahWidget({ riwayah, theme }) {
  if (!widgetsAvailable()) return;
  const data = { theme: theme ?? widgetTheme(), riwayah: riwayah === 'warsh' ? 'warsh' : 'hafs', lang: getLang() };
  const key = JSON.stringify(data);
  if (sentAyah === key) return;
  sentAyah = key;
  Promise.resolve(P().setAyah({ data })).catch(() => {
    sentAyah = null;
  });
}
export const resetAyahSent = () => {
  sentAyah = null;
};
