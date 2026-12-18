// تذكير الختمة اليومي (تطبيق أندرويد، الجلسة ٣ أ، ٢٠٢٦-١١-٢٠): لكل ختمة (الورد والحفظ) تذكيرها المستقل بوقت
// يختاره المستخدم (بالساعة والدقيقة) عند إنشائها أو في «تعديل الخطة»، وملغى افتراضيًّا (بقرار صاحب المشروع).
//
// • أندرويد نفسه يُظهر الإشعار في وقته والتطبيق مغلق وبلا إنترنت (إضافة QuranReminders:
//   android/app/src/main/java/com/quranalsalaf/app/reminders/). وفي الموقع لا يظهر الخيار أصلًا: المتصفح لا
//   يجدول إشعارًا على الجهاز.
// • الصفحة تُرسل إلى أندرويد إشعارات الأيام القادمة (REMINDER_DAYS) بنصوصها، وتعيد إرسالها كلما تغيّرت الختمة
//   (إتمام ورد، تعديل، حذف) وكلما فُتح التطبيق أو رجع إليه المستخدم. فمن أتمّ ما عليه قبل الوقت لا يُرسل
//   إشعار يومه (بقرار صاحب المشروع)، ويعود التذكير من الغد.
// • والآيفون كذلك (آيفون ٣ أ، ٢٠٢٦-١٢-١٨ — ios/App/App/Reminders/)، بالأوامر نفسها. وفيه الوقت بالدقيقة، لكنه لا
//   يقبل أكثر من ٦٤ إشعارًا مجدولًا للتطبيق كله، فتُرسل أقرب ٦٤ من كل الختمات بترتيب الوقت (IOS_MAX_REMINDERS).
// • الوقت في أندرويد تقريبي: سياسة جوجل بلاي لا تتيح التوقيت الدقيق إلا لتطبيقات المنبّه والتقويم، فيصل الإشعار في
//   نحو عشر دقائق من وقته، وإن كان الجوال في سبات عميق ظهر حين يستيقظ.
import { registerPlugin } from '@capacitor/core';
import { toArabicDigits } from '../data/quran.js';
import { addDays, dayKey, wirdState } from './khatma.js';
import { hifzState } from './hifz.js';
import { reviewState } from './review.js';
import { DAY_NAMES, STUDY_PARTS, cycleIndexText, dayIndexText, tadabburState } from './tadabbur.js';
import { DAY_NAMES as HT_DAYS, hifzTadabburState, weekIndexText } from './hifzTadabbur.js';
import { verseLabel } from './study.js';
import { hasNative, isIOS } from './native.js';
import { getLang, t } from './i18n.js';

const n = toArabicDigits;

// عدد الأيام المجدولة مسبقًا. ومن لم يفتح التطبيق بعدها تقف التذكيرات حتى يفتحه
export const REMINDER_DAYS = 30;
// أكثر ما يقبله الآيفون من الإشعارات المجدولة للتطبيق كله (قيد آبل)، فتُرسل الأقرب منها (بقرار صاحب المشروع)
export const IOS_MAX_REMINDERS = 64;
// الوقت المقترح حين يفعّل المستخدم التذكير، ويغيّره بمنتقي الوقت
export const DEFAULT_REMINDER = '20:00';

// «HH:MM» صحيح؟
export const isTime = (t) => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

// «٨:٠٠ م» · «٥:٣٠ ص» · «١٢:١٥ م»
export function timeText(t) {
  if (!isTime(t)) return '';
  const [h, m] = t.split(':').map(Number);
  const h12 = h % 12 || 12;
  // وبالإنجليزية AM/PM («اللغات» ١ب)
  const mark = getLang() === 'ar' ? (h < 12 ? 'ص' : 'م') : h < 12 ? 'AM' : 'PM';
  return `${n(h12)}:${n(String(m).padStart(2, '0'))} ${mark}`;
}

// «أ» · «أ وب» · «أ، وب، وج» — وبالإنجليزية «a and b» · «a, b, and c» («اللغات» ١ج)
const joinAnd = (list) =>
  getLang() === 'ar'
    ? list.length <= 2
      ? list.join(' و')
      : `${list.slice(0, -1).join('، و')}، و${list.at(-1)}`
    : list.length <= 2
      ? list.join(' and ')
      : `${list.slice(0, -1).join(', ')}, and ${list.at(-1)}`;

// ---------- نص الإشعار ----------
// ختمة الورد: «الورد ١٢ من ٣٠، من الصفحة ٢٢١ إلى ٢٤٠»
export function wirdText(k, today = dayKey()) {
  const s = wirdState(k, today);
  if (!s.current) return null;
  const [a, b] = s.current;
  const i = n(s.index);
  const total = n(s.total);
  const body =
    a === b
      ? t('الورد {i} من {total}، الصفحة {a}', { i, total, a: n(a) })
      : t('الورد {i} من {total}، من الصفحة {a} إلى {b}', { i, total, a: n(a), b: n(b) });
  return { title: t('حان وقت وردك'), body };
}

// خطوات ختمة الحفظ في يوم: ما عليه منها، وما بقي (لم يُتمّ)، وsteps بترتيبها مع إتمام كلٍّ (لويدجت الختمة).
// quran: مصحف حفص (الخطة بترقيمه)
export function hifzSteps(quran, k, today = dayKey()) {
  const s = hifzState(quran, k, today);
  if (!s.current) return { all: [], left: [], steps: [] };
  const steps = [];
  // الأسماء بلغة الواجهة (للإشعار والويدجت)
  if (s.far) steps.push({ name: t('المراجعة البعيدة'), done: s.farDone });
  if (k.near > 0 && s.near.length) steps.push({ name: t('المراجعة القريبة'), done: s.nearDone });
  steps.push({ name: t('حفظ الورد'), done: s.doneToday });
  return { all: steps.map((x) => x.name), left: steps.filter((x) => !x.done).map((x) => x.name), steps };
}

// ختمة الحفظ: «بقي عليك اليوم: المراجعة القريبة وحفظ الورد» (وفي يوم لم يُبدأ: «عليك اليوم: …»)
export function hifzText(quran, k, today = dayKey()) {
  const { all, left } = hifzSteps(quran, k, today);
  if (!left.length) return null;
  const lead = left.length < all.length ? 'بقي عليك اليوم: {list}' : 'عليك اليوم: {list}';
  return { title: t('حان وقت الحفظ'), body: t(lead, { list: joinAnd(left) }) };
}

// ختمة المراجعة (٢٠٢٦-١٢-٠٩): «المراجعة ٣ من ٣٠، الجزء ٢٨»
export function reviewText(quran, k, today = dayKey()) {
  const s = reviewState(quran, k, today);
  if (!s.current) return null;
  const r = s.current.ranges;
  const what = s.current.unit ?? verseLabel(quran, [r[0][0], r.at(-1)[1]]);
  return { title: t('حان وقت المراجعة'), body: t('{a}، {b}', { a: t('المراجعة {i} من {total}', { i: n(s.index), total: n(s.total) }), b: what }) };
}

// ختمة التدبر (٢٠٢٦-١٢-٠٩): «الدورة ٣ من ١٢٢، اليوم ١ من ٣: التفسير ومعاني الكلمات، الكهف ٩–٢٦»
export function tadabburText(quran, k, today = dayKey()) {
  const s = tadabburState(quran, k, today);
  if (!s.current) return null;
  const sorted = s.ranges.flat().sort((a, b) => a - b);
  const what = verseLabel(quran, [sorted[0], sorted.at(-1)]);
  return { title: t('حان وقت التدبر'), body: dayBody(cycleIndexText(s.index, s.total), dayIndexText(s.step, s.days), DAY_NAMES[s.day], what) };
}

// ختمة «الحفظ والتدبر» (٢٠٢٦-١٢-٠٩): «الأسبوع ٣ من ٥٢، اليوم ٢ من ٧: التفسير، الكهف ٩–٢٦»
export function hifzTadabburText(quran, k, today = dayKey()) {
  const s = hifzTadabburState(quran, k, today);
  if (!s.current) return null;
  const sorted = s.ranges.flat().sort((a, b) => a - b);
  const what = verseLabel(quran, [sorted[0], sorted.at(-1)]);
  return { title: t('حان وقت الحفظ والتدبر'), body: dayBody(weekIndexText(s.index, s.total), dayIndexText(s.step, s.days), HT_DAYS[s.day], what) };
}

// «الدورة ٣ من ١٢٢، اليوم ١ من ٣: التفسير ومعاني الكلمات، الكهف ٩–٢٦» بلغة الواجهة
function dayBody(cycle, day, name, what) {
  return t('{cycle}، {day}: {name}، {what}', { cycle, day, name: t(name), what });
}

// ---------- الجدول ----------
// الدقائق من أول اليوم لوقت «HH:MM»
const minutesOf = (t) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

/*
  إشعارات ختمة في الأيام القادمة: [{ day: 'YYYY-MM-DD', time: 'HH:MM', title, body }]
  • لا شيء إن لم يكن لها تذكير، أو خُتمت.
  • اليوم داخلٌ إن لم يمضِ وقته ولم يُتمّ ما عليه فيه (وفي الحفظ: نصه بما بقي من خطواته)؛ وإلا فمن الغد.
  • ما بعد اليوم بنصّ يومٍ لم يُعمل فيه شيء: الورد الحالي نفسه (يتبع الإنجاز لا التاريخ)، وخطوات الحفظ كلها.
  now: الوقت الحالي (Date). quran: مصحف حفص، ولا يلزم لختمة الورد
*/
export function reminderItems(type, k, quran, now = new Date(), days = REMINDER_DAYS) {
  if (!k || k.finished || !isTime(k.reminder)) return [];
  if (type !== 'wird' && !quran) return [];
  const today = dayKey(now);
  const textOf = (day) =>
    type === 'wird'
      ? wirdText(k, day)
      : type === 'review'
        ? reviewText(quran, k, day)
        : type === 'tadabbur'
          ? tadabburText(quran, k, day)
          : type === 'hifzTadabbur'
            ? hifzTadabburText(quran, k, day)
            : hifzText(quran, k, day);
  // نص يوم بلا عمل فيه: حالة الختمة في يوم بعد آخر إتمام
  const fresh = textOf(addDays(today, 1));
  if (!fresh) return [];
  const passed = now.getHours() * 60 + now.getMinutes() >= minutesOf(k.reminder);
  const todayText = passed || doneToday(type, k, quran, now) ? null : textOf(today);
  const out = [];
  if (todayText) out.push({ day: today, time: k.reminder, ...todayText });
  for (let i = 1; out.length < days; i++) out.push({ day: addDays(today, i), time: k.reminder, ...fresh });
  return out;
}

// هل أتمّ ما عليه اليوم؟ (فيُزال إشعار يومه إن كان ظاهرًا)
export function doneToday(type, k, quran, now = new Date()) {
  if (!k || k.finished) return true;
  const today = dayKey(now);
  if (type === 'wird' || type === 'review' || type === 'tadabbur' || type === 'hifzTadabbur') return k.lastDone === today;
  return !!quran && hifzSteps(quran, k, today).left.length === 0;
}

// ---------- ما يفتحه الضغط على الإشعار أو سطر الويدجت ----------
/*
  ويدجت لكل الختمات (الجلسة ٦، ٢٠٢٦-١٢-٠٩، بقرار صاحب المشروع): الضغط على إشعار ختمة أو على سطرها في ويدجت
  «ختمتي اليوم» يفتح صفحة مهمة يومها مباشرة، بحسب حالها ساعة الضغط:
    • عليها مهمة لم تُتمّ ← أول ما بقي منها (الحفظ: البعيدة ثم القريبة ثم الحفظ، كترتيب بطاقته)
    • أتمّ ما عليه اليوم، أو خُتمت، أو لا ختمة ← null: تبويب «الختمة»
  type: wird · hifz · review · tadabbur · hifzTadabbur (وغيرها: khatma ← null)
  khatmas: { wird, hifz, review, tadabbur, hifzTadabbur } كما تُحفظ، وhafs مصحف حفص (لغير الورد)
  الناتج: { page: 'wird' } · { page: 'hifz', kind } · { page: 'tadabbur', kind } · { page: 'ht', part } · null
*/
export function openTarget(type, khatmas, hafs, today = dayKey()) {
  const k = khatmas?.[type];
  if (!k || k.finished) return null;
  if (type === 'wird') {
    const s = wirdState(k, today);
    return s.current && !s.doneToday ? { page: 'wird' } : null;
  }
  if (!hafs) return null;
  if (type === 'hifz') {
    const s = hifzState(hafs, k, today);
    if (!s.current) return null;
    if (s.far && !s.farDone) return { page: 'hifz', kind: 'far' };
    if (k.near > 0 && s.near.length && !s.nearDone) return { page: 'hifz', kind: 'near' };
    return s.doneToday ? null : { page: 'hifz', kind: 'learn' };
  }
  if (type === 'review') {
    const s = reviewState(hafs, k, today);
    return s.current && !s.doneToday ? { page: 'hifz', kind: 'review' } : null;
  }
  if (type === 'tadabbur') {
    const s = tadabburState(hafs, k, today);
    if (!s.current || s.doneToday || !s.day) return null;
    const part = (s.day === 'study' ? STUDY_PARTS : [s.day]).find((p) => !s.parts.includes(p));
    return part ? { page: 'tadabbur', kind: part } : null;
  }
  if (type === 'hifzTadabbur') {
    const s = hifzTadabburState(hafs, k, today);
    if (!s.current || s.doneToday || !s.day) return null;
    // مهمة اليوم نفسها أولًا، ثم الاستماع
    const part = [s.day, ...s.need.filter((p) => p !== s.day)].find((p) => !s.parts.includes(p));
    return part ? { page: 'ht', part } : null;
  }
  return null;
}

// ---------- حدّ الآيفون ----------
/*
  أقرب max إشعارًا من كل الأنواع معًا بترتيب لحظتها (اليوم ثم الوقت)، ويُترك ما بعدها. lists: { type: items }،
  والناتج بالشكل نفسه وكل قائمة بترتيبها. فصاحب الختمة الواحدة يأخذ أيامه الثلاثين كلها، وصاحب الختمات الكثيرة
  أيامًا أقل، تتجدد كلما فتح التطبيق. وعند التساوي في اللحظة يُقدَّم النوع الأسبق في lists.
*/
export function capReminders(lists, max = IOS_MAX_REMINDERS) {
  const all = [];
  for (const [type, items] of Object.entries(lists)) items.forEach((it, i) => all.push({ type, i, at: `${it.day} ${it.time}` }));
  if (all.length <= max) return lists;
  const kept = new Set(
    all
      .map((x, order) => ({ ...x, order }))
      .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.order - b.order))
      .slice(0, max)
      .map((x) => `${x.type}:${x.i}`)
  );
  return Object.fromEntries(Object.entries(lists).map(([type, items]) => [type, items.filter((_, i) => kept.has(`${type}:${i}`))]));
}

// ---------- الصلة بأندرويد والآيفون ----------
/*
  إضافة QuranReminders (android/app/src/main/java/com/quranalsalaf/app/reminders/QuranRemindersPlugin.java،
  وفي الآيفون ios/App/App/Reminders/QuranRemindersPlugin.swift بالأوامر والحدث نفسها):
    set({ type, items, dismiss }) يستبدل إشعارات النوع كلها بـitems (وفارغةً يلغيها)، وdismiss يزيل إشعاره الظاهر
    checkPermission() / requestPermission() ← { granted } · openSettings(): إعدادات إشعارات التطبيق في الجهاز
    والحدث «open» { type } عند الضغط على الإشعار (ولو فُتح التطبيق به من الإغلاق)
*/
let plugin = null;
const P = () => (plugin ??= registerPlugin('QuranReminders'));

// هل التذكير متاح؟ (داخل التطبيق وحده)
export const remindersAvailable = () => hasNative('reminders');

export async function notificationsAllowed() {
  try {
    return !!(await P().checkPermission()).granted;
  } catch {
    return false;
  }
}

// يطلب إذن الإشعارات (أندرويد ١٣ فأحدث يسأل المستخدم). النتيجة: true إن صار مسموحًا
export async function askNotifications() {
  try {
    return !!(await P().requestPermission()).granted;
  } catch {
    return false;
  }
}

export const openNotificationSettings = () => Promise.resolve(P().openSettings()).catch(() => {});

// آخر ما أُرسل لكل نوع في هذه الجلسة، فلا يُعاد إرسال الجدول نفسه
const sent = {};
export function syncReminders({ wird, hifz, review, tadabbur, hifzTadabbur, hafs, now = new Date() }) {
  if (!remindersAvailable()) return;
  const lists = {};
  const dismissOf = {};
  for (const [type, k] of [
    ['wird', wird],
    ['hifz', hifz],
    ['review', review],
    ['tadabbur', tadabbur],
    ['hifzTadabbur', hifzTadabbur],
  ]) {
    if (type !== 'wird' && k && !k.finished && isTime(k.reminder) && !hafs) continue; // ينتظر مصحف حفص
    lists[type] = reminderItems(type, k, hafs, now);
    dismissOf[type] = !!k && isTime(k.reminder) ? doneToday(type, k, hafs, now) : true;
  }
  // الآيفون: أقرب ٦٤ من كل الختمات معًا (والإضافة تحدّها كذلك، فيدخل فيها ما أُرسل لنوع ينتظر مصحف حفص)
  const capped = isIOS() ? capReminders(lists) : lists;
  for (const [type, items] of Object.entries(capped)) {
    const dismiss = dismissOf[type];
    const key = JSON.stringify([items, dismiss]);
    if (sent[type] === key) continue;
    sent[type] = key;
    Promise.resolve(P().set({ type, items, dismiss })).catch(() => {
      delete sent[type];
    });
  }
}
// للاختبارات: يُنسي ما أُرسل
export const resetSent = () => Object.keys(sent).forEach((k) => delete sent[k]);

// الضغط على الإشعار أو سطر في الويدجت: handler(type). وفي الموقع لا إشعار ولا ويدجت، فيُسمع الحدث نفسه من الصفحة
// (window ← 'hq:open' { detail: type }) لتجربته في اختبارات المتصفح وحدها
export function listenReminderOpen(handler) {
  if (!remindersAvailable()) {
    const onOpen = (e) => handler(e.detail);
    window.addEventListener('hq:open', onOpen);
    return () => window.removeEventListener('hq:open', onOpen);
  }
  let remove = () => {};
  let cancelled = false;
  Promise.resolve(P().addListener('open', (e) => handler(e?.type)))
    .then((h) => {
      if (cancelled) h?.remove?.();
      else remove = () => h?.remove?.();
    })
    .catch(() => {});
  return () => {
    cancelled = true;
    remove();
  };
}
