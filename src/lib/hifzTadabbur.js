// ختمة «الحفظ والتدبر» (٢٠٢٦-١٢-٠٩، الجلسة ٥ من الختمات، بقرار صاحب المشروع): يحفظ المستخدم مقدار كل أسبوع من مقررات
// الأسابيع (memos.json ← weeks) ويتدبره، في أسبوع على المقدار نفسه ثم التالي حتى الختم:
//   (١) الحفظ والتسميع — يستمع ويحفظ ويسمّع في صفحة الحفظ (HifzPage)
//   (٢) التفسير · (٣) معاني الكلمات وتسميعها
//   (٤) المراجعة القريبة — مقدار الأسبوعين السابقين (وفي الأسبوع الأول مقداره نفسه، وفي الثاني مقدار الأول وحده)
//   (٥) الفوائد — ويُتخطّى في أسبوع لا فوائد في مقرراته، فيكون ستة أيام
//   (٦) العمل بالآيات (وفيه «عملت به»، سجل العمل: src/lib/amal.js)
//   (٧) المراجعة الكبيرة — دوّارة بمقدار يختاره (ربع حزب إلى ٣ أجزاء، جزء افتراضيًّا)، وحدة بعد وحدة من وحدات
//       المصحف في اتجاه الختمة، ولا يُراجع منها إلا المحفوظ: ما حُفظ في الختمة، وما قبل البداية إن اختاره (known)
// وكل يوم من الثاني إلى السابع فيه سطر «استمع لمقرر الأسبوع» بدائرته، ولا يكتمل اليوم إلا به وبمهمته.
//
// • النطاق والمقدار كختمة التدبر (src/lib/tadabbur.js): الاتجاه والبداية والنهاية على حدود المقررات، و«مقدار كل
//   أسبوع» بعدد المقررات (مقرر افتراضيًّا)، أو «أختم في مدة» بالأشهر (سنة افتراضيًّا، إلى ١٢٠ شهرًا).
// • يتبع الإنجاز لا التاريخ كبقية الختمات. والخطة بترقيم حفص (quran هنا مصحف حفص).
import { addDays, announceTaskDone, bumpDoneCount, dayKey, daysBetween, readKhatmas, saveKhatma } from './khatma.js';
import { beforeRanges, durationDays, farReview, farUnits, mergeRanges } from './hifz.js';
import { UNIT_NAMES, subtractRanges } from './review.js';
import { cycleDays, planUnits, splitCycles, unitRanges } from './tadabbur.js';
import { countText } from './count.js';
import { toArabicDigits } from '../data/quran.js';
import { t } from './i18n.js';

const n = toArabicDigits;

// ---------- الخيارات ----------
export { PER_PRESETS, DEFAULT_PER, MAX_PER, unitsText } from './tadabbur.js';
// المدة بالأشهر: الحفظ مع التدبر أبطأ من التدبر وحده، فتبدأ من ٦ أشهر
export const HT_MONTH_PRESETS = [6, 12, 24, 36, 60];
export const HT_DEFAULT_MONTHS = 12;
export const HT_MAX_MONTHS = 120;
// فوقه تنبيه لطيف: مقدار كبير للحفظ مع التدبر
export const HEAVY_PER = 3;
// مقدار المراجعة الكبيرة
export const BIG_UNITS = ['rub', 'hizb', 'juz', 'juz2', 'juz3'];
export const BIG_NAMES = UNIT_NAMES;
export const DEFAULT_BIG = 'juz';

export const WEEKS = { one: 'أسبوع واحد', two: ['أسبوعان', 'أسبوعين'], plural: 'أسابيع', acc: 'أسبوعا', en: ['week', 'weeks'] };
export const weeksText = (c, nominative = true) => countText(c, WEEKS, n, nominative);

// أيام الأسبوع بترتيبها، ولكلٍّ اسمه
export const DAY_NAMES = {
  hifz: 'الحفظ والتسميع',
  tafsir: 'التفسير',
  meanings: 'معاني الكلمات',
  near: 'المراجعة القريبة',
  fawaid: 'الفوائد',
  actions: 'العمل بالآيات',
  far: 'المراجعة الكبيرة',
};
const ALL_DAYS = ['hifz', 'tafsir', 'meanings', 'near', 'fawaid', 'actions', 'far'];

// أيام أسبوع بمقرراته: سبعة، أو ستة بلا الفوائد إن لم تكن فيها فوائد
export function weekDays(quran, units) {
  const fawaid = cycleDays(quran, units).includes('fawaid');
  return fawaid ? ALL_DAYS : ALL_DAYS.filter((d) => d !== 'fawaid');
}

// مهام اليوم: الأول الحفظ وحده (والاستماع فيه)، وما بعده الاستماع ومهمة اليوم
export const dayParts = (day) => (day === 'hifz' ? ['hifz'] : ['listen', day]);

// ---------- التقسيم ----------
const daysOfWeeks = (quran, list) => list.reduce((s, w) => s + weekDays(quran, w).length, 0);

// «أختم في مدة»: أكثر عدد من الأسابيع تسعه days يوما، وأسبوع واحد على الأقل
export function weeksForDays(quran, units, days) {
  const U = units.length;
  if (!U) return 0;
  for (let W = Math.min(U, Math.floor(days / 6)); W > 1; W--) {
    if (daysOfWeeks(quran, splitCycles(units, { mode: 'months', cycles: W })) <= days) return W;
  }
  return 1;
}

// ---------- الحفظ ----------
export const readHifzTadabbur = () => readKhatmas().find((x) => x.type === 'hifzTadabbur') ?? null;
const save = (k) => saveKhatma('hifzTadabbur', k);

function planFields(quran, units, { mode, per, months }, startDay, head = 0, headDays = 0) {
  if (mode === 'months') {
    const days = Math.max(6, durationDays(startDay, months) - headDays);
    return { mode, per: null, months, cycles: weeksForDays(quran, units.slice(head), days) };
  }
  return { mode: 'count', per, months: null, cycles: null };
}

// أفي اتجاه الختمة شيء قبل بدايتها؟ (فيظهر سؤال «ماذا تراجع في المراجعة الكبيرة؟»)
export function hasBefore(quran, dir, start, end) {
  const units = planUnits(quran, dir, start, end);
  if (!units.length) return false;
  return subtractRanges(beforeRanges(quran, dir, start), mergeRanges(unitRanges(quran, units))).length > 0;
}

/*
  ختمة «الحفظ والتدبر» المحفوظة:
    type 'hifzTadabbur' · created يوم الإنشاء
    dir 'forward' | 'reverse' · start وend آيتا البداية والنهاية (بترقيم حفص)
    known أتدخل المراجعة الكبيرة ما قبل البداية
    mode 'count' (مقدار كل أسبوع) | 'months' (أختم في مدة) · per مقررات الأسبوع · months المدة بالأشهر
    cycles عدد الأسابيع المحسوب من المدة (في 'months' وحده، بعد الأسبوع المثبَّت)
    from موضع أول مقرر في الخطة الحالية · head مقررات أسبوع أول مثبَّت (بعد تعديل في وسط أسبوع)
    planStart يوم بداية الخطة الحالية · done الأسابيع المتمة فيها · doneBefore ما قبل آخر تعديل
    step اليوم الجاري من أيام الأسبوع (٠…) · parts ما أُتمّ من مهام اليوم ('listen' ومهمته)
    memo عدد مقررات الخطة المحفوظة (بترتيبها) · recent مقررات آخر الأسابيع المحفوظة (للمراجعة القريبة، آخر ٣)
    far وحدة المراجعة الكبيرة · farNext أول آية في الوحدة التالية منها (null: من أول المحفوظ)
    daysDone الأيام المتمة في الخطة الحالية · lastDone آخر يوم أُتمّ فيه يوم · finished يوم الختم
    reminder وقت التذكير اليومي «HH:MM» أو null (داخل التطبيق الأصلي وحده، src/lib/reminders.js)
*/
export function startHifzTadabbur(quran, { dir, start, end, known = true, mode, per, months, far = DEFAULT_BIG, reminder = null }, today = dayKey()) {
  const units = planUnits(quran, dir, start, end);
  const k = {
    type: 'hifzTadabbur',
    created: today,
    dir,
    start,
    end,
    known: !!known,
    ...planFields(quran, units, { mode, per, months }, today),
    from: 0,
    head: 0,
    planStart: today,
    done: 0,
    doneBefore: 0,
    step: 0,
    parts: [],
    memo: 0,
    recent: [],
    far,
    farNext: null,
    daysDone: 0,
    lastDone: null,
    finished: null,
    reminder,
  };
  save(k);
  return k;
}

// أسابيع الخطة الحالية (من from)
const currentWeeks = (quran, k, units = planUnits(quran, k.dir, k.start, k.end)) => splitCycles(units.slice(k.from), k);
const isMid = (k) => k.step > 0 || (k.parts ?? []).length > 0;

// تعديل الخطة: الطريقة والمقدار أو المدة ومقدار المراجعة الكبيرة، على ما بقي من أول الأسبوع الحالي، ومن الغد إن
// أتمّ يومًا اليوم. وفي وسط أسبوع يكمل الأسبوع الحالي كما هو، والتقسيم الجديد بعده
export function editHifzTadabbur(quran, { mode, per, months, far }, today = dayKey()) {
  const k = readHifzTadabbur();
  if (!k || k.finished) return null;
  const units = planUnits(quran, k.dir, k.start, k.end);
  const weeks = currentWeeks(quran, k, units);
  const current = weeks[k.done];
  if (!current) return null;
  const from = k.from + weeks.slice(0, k.done).reduce((s, w) => s + w.length, 0);
  const mid = isMid(k);
  const head = mid ? current.length : 0;
  const headDays = mid ? weekDays(quran, current).length - k.step : 0;
  const planStart = k.lastDone === today ? addDays(today, 1) : today;
  const updated = {
    ...k,
    ...planFields(quran, units.slice(from), { mode, per, months }, planStart, head, headDays),
    far: far ?? k.far,
    from,
    head,
    planStart,
    doneBefore: k.doneBefore + k.done,
    done: 0,
    daysDone: 0,
  };
  save(updated);
  return updated;
}

// قطع متتالية بترتيبها: يُضمّ ما يتصل منها بما قبله (المقررات المتتالية في الاتجاه الأول قطعة واحدة)
export function joinRanges(ranges) {
  const out = [];
  for (const [a, b] of ranges) {
    const last = out.at(-1);
    if (last && a === last[1] + 1) last[1] = b;
    else out.push([a, b]);
  }
  return out;
}

// ---------- المراجعتان ----------
// المحفوظ للمراجعة الكبيرة: ما حُفظ من الخطة، وما قبل البداية إن اختاره (بلا ما في الخطة ولم يُحفظ بعد)
export function bigReviewRanges(quran, k, units = planUnits(quran, k.dir, k.start, k.end)) {
  const memo = mergeRanges(unitRanges(quran, units.slice(0, k.memo ?? 0)));
  if (!k.known) return memo;
  const before = subtractRanges(beforeRanges(quran, k.dir, k.start), mergeRanges(unitRanges(quran, units)));
  return mergeRanges([...before, ...memo]);
}

// وحدة المراجعة الكبيرة الجارية: { name, ranges, unit } أو null
export const bigReview = (quran, k, units) => farReview(quran, k, bigReviewRanges(quran, k, units));

// المراجعة القريبة: مقادير الأسبوعين السابقين (بترتيب الخطة)، وفي الأسبوع الأول مقداره نفسه
export function nearUnits(k, current) {
  const recent = k.recent ?? [];
  // مقدار هذا الأسبوع يُضاف إلى recent بإتمام حفظه (اليوم الأول)، فيُستثنى آخره
  const mine = recent.length && current && recent.at(-1).join() === current.join();
  const before = mine ? recent.slice(0, -1) : recent;
  const out = before.slice(-2).flat();
  return out.length ? out : current ?? [];
}

/*
  إتمام مهمة من يوم الأسبوع الجاري: 'hifz'، أو 'listen'، أو مهمة اليوم ('tafsir' … 'far').
  النتيجة: 'part' (بقيت مهمة من اليوم)، 'day' (اليوم التالي)، 'week' (الأسبوع التالي)، 'finished' (ختم)، أو null
*/
export function completeHifzTadabbur(quran, part, today = dayKey()) {
  const k = readHifzTadabbur();
  if (!k || k.finished) return null;
  const units = planUnits(quran, k.dir, k.start, k.end);
  const weeks = currentWeeks(quran, k, units);
  const current = weeks[k.done];
  if (!current) return null;
  const days = weekDays(quran, current);
  const day = days[k.step];
  const need = dayParts(day);
  if (!need.includes(part) || (k.parts ?? []).includes(part)) return null;
  const patch = {};
  if (part === 'hifz') {
    patch.memo = Math.max(k.memo ?? 0, k.from + weeks.slice(0, k.done + 1).reduce((s, w) => s + w.length, 0));
    patch.recent = [...(k.recent ?? []), current].slice(-3);
  }
  if (part === 'far') {
    const r = bigReview(quran, k, units);
    if (r) {
      const [a, b] = farUnits(quran, k.far)[r.unit];
      const after = k.dir === 'forward' ? b + 1 : a - 1;
      patch.farNext = after >= 0 && after < quran.verses.length ? after : null;
    }
  }
  const parts = [...(k.parts ?? []), part];
  if (!need.every((p) => parts.includes(p))) {
    save({ ...k, ...patch, parts });
    announceTaskDone();
    return 'part';
  }
  let step = k.step + 1;
  let done = k.done;
  if (step >= days.length) {
    step = 0;
    done += 1;
  }
  const finished = done >= weeks.length;
  save({ ...k, ...patch, step, done, parts: [], daysDone: (k.daysDone ?? 0) + 1, lastDone: today, finished: finished ? today : null });
  if (finished) bumpDoneCount('hifzTadabbur');
  announceTaskDone();
  return finished ? 'finished' : step === 0 ? 'week' : 'day';
}

// «ابدأ ختمة جديدة»: الإعدادات نفسها من أولها
export function restartHifzTadabbur(quran, today = dayKey()) {
  const k = readHifzTadabbur();
  if (!k) return null;
  const { dir, start, end, known, mode, per, months, far, reminder } = k;
  return startHifzTadabbur(quran, { dir, start, end, known, mode, per, months, far, reminder: reminder ?? null }, today);
}

export const removeHifzTadabbur = () => save(null);

// ---------- حال الختمة ----------
export function hifzTadabburState(quran, k, today = dayKey()) {
  const units = planUnits(quran, k.dir, k.start, k.end);
  const weeks = k.finished ? [] : currentWeeks(quran, k, units);
  const current = weeks[k.done] ?? null;
  const days = current ? weekDays(quran, current) : [];
  const day = days[k.step] ?? null;
  const done = k.finished ? units.length : k.from + weeks.slice(0, k.done).reduce((s, w) => s + w.length, 0);
  const remaining = current ? days.length - k.step + daysOfWeeks(quran, weeks.slice(k.done + 1)) : 0;
  const doneToday = k.lastDone === today;
  const dayIndex = daysBetween(k.planStart, today);
  const daysDone = k.daysDone ?? 0;
  return {
    weeks,
    current, // مقررات الأسبوع الحالي
    ranges: current ? unitRanges(quran, current) : [], // آياته بترتيب الخطة
    days,
    day,
    step: k.step,
    parts: k.parts ?? [],
    need: day ? dayParts(day) : [],
    segments: current ? joinRanges(unitRanges(quran, current)) : [], // قطعه للحفظ والاستماع
    near: day === 'near' ? joinRanges(unitRanges(quran, nearUnits(k, current))) : [],
    far: day === 'far' ? bigReview(quran, k, units) : null,
    index: k.doneBefore + k.done + 1,
    total: k.doneBefore + weeks.length,
    percent: units.length ? Math.floor((done / units.length) * 100) : 100,
    doneToday,
    behind: Math.max(0, dayIndex - daysDone),
    ahead: Math.max(0, daysDone - (dayIndex + 1)),
    end: k.finished ?? addDays(today, doneToday ? remaining : remaining - 1),
    finished: !!k.finished,
  };
}

// المعاينة قبل الإنشاء أو التعديل: { count: عدد الأسابيع، min وmax: مقررات الأسبوع، days } أو null
export function previewWeeks(quran, units, { mode, per, months }, startDay = dayKey(), head = 0, headDays = 0) {
  if (!units.length) return null;
  if (mode === 'months' && !(months >= 1)) return null;
  if (mode !== 'months' && !(per >= 1)) return null;
  const fields = planFields(quran, units, { mode, per, months }, startDay, head, headDays);
  const list = splitCycles(units, { ...fields, head });
  const sizes = list.slice(head ? 1 : 0).map((w) => w.length);
  const days = (head ? headDays : 0) + daysOfWeeks(quran, list.slice(head ? 1 : 0));
  return { count: list.length, min: sizes.length ? Math.min(...sizes) : 0, max: sizes.length ? Math.max(...sizes) : 0, days };
}

export const previewHifzTadabbur = (quran, { dir, start, end, ...amount }, startDay = dayKey()) =>
  previewWeeks(quran, planUnits(quran, dir, start, end), amount, startDay);

export function previewEdit(quran, k, amount, startDay) {
  const units = planUnits(quran, k.dir, k.start, k.end);
  const weeks = currentWeeks(quran, k, units);
  const current = weeks[k.done];
  if (!current) return null;
  const from = k.from + weeks.slice(0, k.done).reduce((s, w) => s + w.length, 0);
  const mid = isMid(k);
  return previewWeeks(quran, units.slice(from), amount, startDay, mid ? current.length : 0, mid ? weekDays(quran, current).length - k.step : 0);
}

// «الأسبوع ٣ من ٥٢»
export const weekIndexText = (i, total) => t('الأسبوع {i} من {total}', { i: n(i), total: n(total) });
// «اليوم ١ من ٧»
export const dayIndexText = (step, days) => t('اليوم {i} من {total}', { i: n(step + 1), total: n(days.length) });
