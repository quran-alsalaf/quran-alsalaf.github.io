// الختمة (٢٠٢٦-١١-١٢): ختمة الورد اليومي — يحدد المستخدم مدتها بالأيام أو قدر وردها بالصفحات،
// فيقسم المصحف (٦٠٤ صفحات) أورادا متتابعة، يقرأ كل منها في صفحة الختمة ثم يسجل.
//
// • الورد يتبع الإنجاز لا التاريخ: «ورد اليوم» هو دائما أول ورد لم يتم، فلا يضيع شيء إن فات يوم،
//   ويعرف التأخر والتقدم بمقارنة ما أتم بأيام الخطة.
// • ختمة ورد واحدة فقط في وقت واحد. والختمة تحفظ بنوعها (type) في قائمة، فيضاف لاحقا نوع آخر
//   («ختمة التدبر» بطلب صاحب المشروع) يجتمع مع ختمة الورد دون تغيير طريقة الحفظ.
// • كل شيء على الجهاز وحده (localStorage)، كبقية بيانات المستخدم.
import { useEffect, useState } from 'react';
import { FIRST_PAGE, LAST_PAGE } from './position.js';
import { countText, DAYS, PAGES } from './count.js';
import { getLang } from './i18n.js';

const KEY = 'hq.khatmas';
const DONE_KEY = 'hq.khatmasDone'; // عدد الختمات المتمة لكل نوع: { wird: n, hifz: n }
const EVENT = 'hq-khatma';

export const TOTAL_PAGES = LAST_PAGE - FIRST_PAGE + 1;
// الخيارات الجاهزة عند الإنشاء (ويكتب غيرها باليد)
export const DAY_PRESETS = [7, 10, 15, 30, 60];
export const PAGE_PRESETS = [1, 2, 5, 10, 20];
export const DEFAULT_PLAN = { mode: 'days', value: 30 };

// ---------- التواريخ: يوم محلي بصيغة YYYY-MM-DD ----------
const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDay = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (key, n) => {
  const d = parseDay(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
};
// بعد عدد من الأشهر، واليوم الذي لا يوجد في الشهر الأخير يصير آخر يوم فيه (٣١ يناير + شهر ← ٢٨ أو ٢٩ فبراير)
export const addMonths = (key, n) => {
  const d = parseDay(key);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return dayKey(d);
};
// عدد الأيام من a إلى b (بالتقويم لا بالساعات، فلا يتأثر بالتوقيت الصيفي)
export const daysBetween = (a, b) => {
  const [x, y] = [parseDay(a), parseDay(b)];
  return Math.round((Date.UTC(y.getFullYear(), y.getMonth(), y.getDate()) - Date.UTC(x.getFullYear(), x.getMonth(), x.getDate())) / 864e5);
};

// التاريخ بالميلادي والهجري معا (الهجري بتقويم أم القرى المدمج في المتصفح، بلا إنترنت)
const gregorian = new Intl.DateTimeFormat('ar-u-ca-gregory-nu-arab', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const hijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-arab', { day: 'numeric', month: 'long', year: 'numeric' });
// بالإنجليزية (٢٠٢٦-١٢-١٠): «Thursday, 10 December 2026» و«19 Jumada II 1448 AH»
const gregorianEn = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const hijriEn = new Intl.DateTimeFormat('en-GB-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' });
export function formatDates(key) {
  const d = parseDay(key);
  if (getLang() !== 'ar') return { gregorian: gregorianEn.format(d), hijri: hijriEn.format(d) };
  return {
    gregorian: `${gregorian.format(d).replace('، ', ' ')}م`,
    hijri: hijri.format(d).replace(/\s*هـ$/, 'هـ'),
  };
}

// ---------- تقسيم الأوراد ----------
// يقسم الصفحات من from إلى to أورادا: [[أول صفحة، آخر صفحة], ...]
//  • بالأيام: عدد الأوراد هو عدد الأيام، والصفحات موزعة بالتساوي (يزيد بعضها صفحة على بعض)،
//    فلا يبقى يوم أخير قصير جدا.
//  • بالصفحات: كل ورد بالقدر المختار تماما، والورد الأخير ما بقي.
export function splitWirds(from, to, mode, value) {
  const total = to - from + 1;
  if (total <= 0) return [];
  const n = Math.max(1, Math.floor(value) || 1);
  const out = [];
  if (mode === 'pages') {
    for (let p = from; p <= to; p += n) out.push([p, Math.min(to, p + n - 1)]);
    return out;
  }
  const days = Math.min(n, total);
  for (let i = 0; i < days; i++) {
    const a = from + Math.floor((i * total) / days);
    const b = from + Math.floor(((i + 1) * total) / days) - 1;
    out.push([a, b]);
  }
  return out;
}

// ملخص الخطة قبل اعتمادها: عدد الأيام، وأقل الورد وأكثره بالصفحات، ويوم الختم المتوقع
export function previewPlan(mode, value, from = FIRST_PAGE, start = dayKey()) {
  const wirds = splitWirds(from, LAST_PAGE, mode, value);
  const sizes = wirds.map(([a, b]) => b - a + 1);
  return { days: wirds.length, min: Math.min(...sizes), max: Math.max(...sizes), end: addDays(start, wirds.length - 1) };
}

// ---------- الحفظ ----------
function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function write(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // التخزين غير متاح (تصفح خاص): يبقى التغيير في هذه الجلسة وحدها
  }
  window.dispatchEvent(new Event(EVENT));
}

export const readKhatmas = () => read(KEY, []);
export const readWird = () => readKhatmas().find((k) => k.type === 'wird') ?? null;
export const readDoneCount = (type = 'wird') => read(DONE_KEY, {})[type] ?? 0;
export const bumpDoneCount = (type) => write(DONE_KEY, { ...read(DONE_KEY, {}), [type]: readDoneCount(type) + 1 });

// حفظ ختمة من نوع (أو حذفها بـnull) دون مساس بختمات الأنواع الأخرى (ختمة الحفظ: src/lib/hifz.js)
export function saveKhatma(type, k) {
  const others = readKhatmas().filter((x) => x.type !== type);
  write(KEY, k ? [...others, k] : others);
}
const saveWird = (k) => saveKhatma('wird', k);

/*
  ختمة الورد المحفوظة:
    type 'wird' · created يوم الإنشاء
    mode 'days' | 'pages' · value عدد الأيام أو صفحات الورد
    from أول صفحة في الخطة الحالية (تتغير عند تعديل الخطة إلى أول صفحة لم تقرأ)
    planStart يوم بداية الخطة الحالية · done الأوراد المتمة في الخطة الحالية
    doneBefore الأوراد المتمة قبل آخر تعديل للخطة · lastDone آخر يوم أتم فيه ورد
    finished يوم الختم (إن ختمت، وتبقى حتى «ابدأ ختمة جديدة» أو الحذف)
    reminder وقت التذكير اليومي «HH:MM» أو null (داخل التطبيق الأصلي وحده، src/lib/reminders.js)
*/
export function startWird(mode, value, today = dayKey(), reminder = null) {
  const k = { type: 'wird', created: today, mode, value, from: FIRST_PAGE, planStart: today, done: 0, doneBefore: 0, lastDone: null, finished: null, reminder };
  saveWird(k);
  return k;
}

// تعديل الخطة أثناء الختمة: يعاد التقسيم من أول صفحة لم تقرأ، دون أن يضيع ما قرئ. وإن كان ورد
// اليوم قد أتم بدأت الخطة الجديدة من الغد
export function editWird(mode, value, today = dayKey()) {
  const k = readWird();
  if (!k || k.finished) return null;
  const { next } = wirdState(k, today);
  const updated = {
    ...k,
    mode,
    value,
    from: next,
    planStart: k.lastDone === today ? addDays(today, 1) : today,
    doneBefore: k.doneBefore + k.done,
    done: 0,
  };
  saveWird(updated);
  return updated;
}

// إتمام الورد الحالي. والنتيجة: 'next' (بقي ورد) أو 'finished' (ختم المصحف)
export function completeWird(today = dayKey()) {
  const k = readWird();
  if (!k || k.finished) return null;
  const wirds = splitWirds(k.from, LAST_PAGE, k.mode, k.value);
  const done = k.done + 1;
  const finished = done >= wirds.length;
  saveWird({ ...k, done, lastDone: today, finished: finished ? today : null });
  if (finished) bumpDoneCount('wird');
  announceTaskDone();
  return finished ? 'finished' : 'next';
}

export const removeWird = () => saveWird(null);

// إتمام مهمة ختمة (ورد، حفظ، مراجعة): يُعلَن بحدث، فتُطلب نافذة التقييم أول مرة (src/lib/feedback.js)
export const TASK_DONE = 'hq:task-done';
export function announceTaskDone() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(TASK_DONE));
}

// «تراجع» بعد تسجيل مهمة من بطاقة الختمة (٢٠٢٦-١١-٢٠): صورة الختمات وعدد المتمّ قبل التسجيل، ثم إعادتها كما كانت
export const snapshotKhatmas = () => ({ list: readKhatmas(), done: read(DONE_KEY, {}) });
export function restoreKhatmas(snap) {
  if (!snap) return;
  try {
    localStorage.setItem(DONE_KEY, JSON.stringify(snap.done));
  } catch {
    // بلا تخزين
  }
  write(KEY, snap.list);
}

// وقت التذكير اليومي لختمة من نوع (wird أو hifz): «HH:MM» أو null، دون مساس بخطتها
export function setReminder(type, reminder) {
  const k = readKhatmas().find((x) => x.type === type);
  if (k && (k.reminder ?? null) !== reminder) saveKhatma(type, { ...k, reminder });
}

// ---------- حال الختمة ----------
// كل ما تعرضه الواجهة عن الختمة في يوم معين
export function wirdState(k, today = dayKey()) {
  const wirds = splitWirds(k.from, LAST_PAGE, k.mode, k.value);
  const current = k.finished ? null : wirds[k.done] ?? null;
  const next = current ? current[0] : LAST_PAGE + 1;
  const read = next - FIRST_PAGE; // الصفحات المقروءة
  const remaining = wirds.length - k.done;
  const doneToday = k.lastDone === today;
  // اليوم من الخطة (٠ = يوم بدايتها): ما قبله من أيامها كان ينبغي أن تتم أوراده
  const day = daysBetween(k.planStart, today);
  const behind = Math.max(0, day - k.done);
  const ahead = Math.max(0, k.done - (day + 1));
  // يوم الختم المتوقع بحسب ما بقي: ورد كل يوم من اليوم (أو من الغد إن أتم ورد اليوم)
  const end = k.finished ?? addDays(today, doneToday ? remaining : remaining - 1);
  return {
    wirds,
    current, // [أول صفحة، آخر صفحة] للورد الحالي
    next,
    read,
    percent: Math.floor((read / TOTAL_PAGES) * 100),
    index: k.doneBefore + k.done + 1, // رقم الورد الحالي من أوراد الختمة كلها
    total: k.doneBefore + wirds.length,
    doneToday,
    behind,
    ahead,
    end,
    finished: !!k.finished,
  };
}

// «يوم واحد» · «يومان/يومين» · «٣ أيام» · «١١ يوما» · «١٠٠ يوم» (بأرقام عربية) — src/lib/count.js
// nominative: المثنى مرفوعًا حين يأتي العدد مستقلًا («يومان، صفحتان يوميا»)
export const daysText = (n, digits, nominative) => countText(n, DAYS, digits, nominative);

// «صفحة واحدة» · «صفحتان/صفحتين» · «٥ صفحات» · «٢٠ صفحة» · «١٠٣ صفحات»
export const pagesText = (n, digits, nominative) => countText(n, PAGES, digits, nominative);

// تتحدث عند أي تغيير في الختمة
const snapshot = () => {
  const list = readKhatmas();
  return {
    wird: list.find((k) => k.type === 'wird') ?? null,
    hifz: list.find((k) => k.type === 'hifz') ?? null,
    review: list.find((k) => k.type === 'review') ?? null,
    tadabbur: list.find((k) => k.type === 'tadabbur') ?? null,
    hifzTadabbur: list.find((k) => k.type === 'hifzTadabbur') ?? null,
    doneCount: readDoneCount('wird'),
    hifzDoneCount: readDoneCount('hifz'),
    reviewDoneCount: readDoneCount('review'),
    tadabburDoneCount: readDoneCount('tadabbur'),
    hifzTadabburDoneCount: readDoneCount('hifzTadabbur'),
  };
};
export function useKhatma() {
  const [data, setData] = useState(snapshot);
  useEffect(() => {
    const update = () => setData(snapshot());
    window.addEventListener(EVENT, update);
    return () => window.removeEventListener(EVENT, update);
  }, []);
  return data;
}
