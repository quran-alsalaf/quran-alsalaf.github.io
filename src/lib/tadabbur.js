// ختمة التدبر (٢٠٢٦-١٢-٠٩، الجلسة ٤أ من الختمات، بقرار صاحب المشروع): يتدبر المستخدم القرآن مقررًا بعد مقرر
// من مقررات الأسابيع (memos.json ← weeks)، في دورة من ثلاثة أيام على المقدار نفسه ثم التالي حتى الختم:
//   (١) التفسير ومعاني الكلمات — سطران في البطاقة: «التفسير» و«معاني الكلمات»، ولا يكتمل اليوم إلا بهما
//   (٢) الفوائد — ويُتخطّى في دورة لا فوائد في مقرراتها، فتكون يومين (memos.json ← weeksNoFawaid، الخطوة ٢١)
//   (٣) العمل بالآيات
//
// • النطاق كختمة الحفظ: الاتجاه والبداية والنهاية، وتُضبط على حدود المقررات: من أول المقرر الذي فيه آية البداية
//   إلى آخر المقرر الذي فيه آية النهاية، فلا يُقطع مقرر. وفي العكسي السور من الآخر وكل سورة من أولها، والمقرر الذي
//   يجمع سورًا قصارًا وحدة واحدة.
// • طريقة التحديد: «مقدار كل دورة» بعدد المقررات (مقرر واحد افتراضيًّا)، أو «أختم في مدة» بالأشهر (سنة افتراضيًّا)
//   فيُحسب عدد الدورات من المدة: أكثر عدد من الدورات تسعه أيامها، والمقررات عليها بالتساوي (يزيد بعضها مقررًا).
// • الدورة والأيام تتبع الإنجاز لا التاريخ كبقية الختمات. والخطة بترقيم حفص (quran هنا مصحف حفص).
import { addDays, announceTaskDone, bumpDoneCount, dayKey, daysBetween, readKhatmas, saveKhatma } from './khatma.js';
import { DEFAULT_MONTHS, MAX_MONTHS, MONTH_PRESETS, durationDays, linesOfRanges, mergeRanges } from './hifz.js';
import { planRanges } from './review.js';
import { countText } from './count.js';
import { toArabicDigits } from '../data/quran.js';
import { t } from './i18n.js';

const n = toArabicDigits;

// ---------- الخيارات ----------
export const PER_PRESETS = [1, 2, 3];
export const DEFAULT_PER = 1;
export const MAX_PER = 99;
export { MONTH_PRESETS, DEFAULT_MONTHS, MAX_MONTHS };

export const UNITS = { one: 'مقرر واحد', two: ['مقرران', 'مقررين'], plural: 'مقررات', acc: 'مقررا', en: ['portion', 'portions'] };
export const CYCLES = { one: 'دورة واحدة', two: ['دورتان', 'دورتين'], plural: 'دورات', acc: 'دورة', en: ['cycle', 'cycles'] };
// «مقرر واحد» · «مقرران» · «٣ مقررات» · «١٥ مقررا»
export const unitsText = (c, nominative = true) => countText(c, UNITS, n, nominative);
export const cyclesText = (c, nominative = true) => countText(c, CYCLES, n, nominative);

// أيام الدورة: 'study' (التفسير ومعاني الكلمات)، 'fawaid'، 'actions'
export const DAY_NAMES = { study: 'التفسير ومعاني الكلمات', fawaid: 'الفوائد', actions: 'العمل بالآيات' };
// أجزاء اليوم الأول: كلٌّ سطر في البطاقة بدائرته، ولا يكتمل اليوم إلا بهما
export const STUDY_PARTS = ['tafsir', 'meanings'];

// ---------- المقررات ----------
const weeksOf = (quran) => quran.memos?.weeks ?? [];
const noFawaidCache = new WeakMap();
function noFawaid(quran) {
  let set = noFawaidCache.get(quran);
  if (!set) {
    set = new Set(quran.memos?.weeksNoFawaid ?? []);
    noFawaidCache.set(quran, set);
  }
  return set;
}

// مقررات الخطة (أرقامها في weeks) بترتيبها: كل مقرر يمسّ النطاق كاملًا
export function planUnits(quran, dir, start, end) {
  const ranges = planRanges(quran, dir, start, end);
  if (!ranges.length) return [];
  const weeks = weeksOf(quran);
  const units = [];
  weeks.forEach(([a, b], i) => {
    if (ranges.some(([x, y]) => x <= b && y >= a)) units.push(i);
  });
  if (dir === 'forward') return units;
  // العكسي: السور من الآخر، وما في السورة الواحدة بترتيب المصحف
  const sura = (i) => quran.verses[weeks[i][0]].s;
  return units.sort((x, y) => sura(y) - sura(x) || x - y);
}

// آيات مقررات (بترقيم حفص): مقادير بترتيبها [[أول آية، آخر آية], ...]
export const unitRanges = (quran, units) => units.map((i) => [...weeksOf(quran)[i]]);

// أيام دورة بمقرراتها: ثلاثة، أو يومان إن لم تكن فيها فوائد
export function cycleDays(quran, units) {
  const none = noFawaid(quran);
  return units.some((i) => !none.has(i)) ? ['study', 'fawaid', 'actions'] : ['study', 'actions'];
}

// ---------- التقسيم ----------
// الدورات من مقررات بترتيب الخطة: [[مقررات الدورة], ...]
//  • head: دورة أولى مثبَّتة بعدد مقرراتها (تعديل الخطة في وسط دورة: تكمل الدورة الحالية كما هي)
//  • 'count': كل دورة per مقررًا، والأخيرة ما بقي
//  • 'months': cycles دورة، والمقررات عليها بالتساوي
export function splitCycles(units, { mode, per, cycles, head = 0 }) {
  const out = [];
  if (head) out.push(units.slice(0, head));
  const rest = units.slice(head);
  if (!rest.length) return out;
  if (mode === 'months') {
    const U = rest.length;
    const C = Math.min(Math.max(1, cycles || 1), U);
    for (let i = 0; i < C; i++) out.push(rest.slice(Math.floor((i * U) / C), Math.floor(((i + 1) * U) / C)));
    return out;
  }
  const size = Math.max(1, Math.floor(per) || 1);
  for (let i = 0; i < rest.length; i += size) out.push(rest.slice(i, i + size));
  return out;
}

const daysOfCycles = (quran, list) => list.reduce((s, c) => s + cycleDays(quran, c).length, 0);

// «أختم في مدة»: أكثر عدد من الدورات تسعه days يوما (فتكون الدورات أصغر ما يمكن)، ودورة واحدة على الأقل
export function cyclesForDays(quran, units, days) {
  const U = units.length;
  if (!U) return 0;
  for (let C = Math.min(U, Math.floor(days / 2)); C > 1; C--) {
    if (daysOfCycles(quran, splitCycles(units, { mode: 'months', cycles: C })) <= days) return C;
  }
  return 1;
}

// ---------- الحفظ ----------
export const readTadabbur = () => readKhatmas().find((x) => x.type === 'tadabbur') ?? null;
const save = (k) => saveKhatma('tadabbur', k);

// خطة على مقررات units من يوم startDay: الحقول التي تُحفظ بحسب الطريقة (و cycles للمدة: من أيامها، بعد دورة head)
function planFields(quran, units, { mode, per, months }, startDay, head = 0, headDays = 0) {
  if (mode === 'months') {
    const days = Math.max(2, durationDays(startDay, months) - headDays);
    return { mode, per: null, months, cycles: cyclesForDays(quran, units.slice(head), days) };
  }
  return { mode: 'count', per, months: null, cycles: null };
}

/*
  ختمة التدبر المحفوظة:
    type 'tadabbur' · created يوم الإنشاء
    dir 'forward' | 'reverse' · start وend آيتا البداية والنهاية (بترقيم حفص)
    mode 'count' (مقدار كل دورة) | 'months' (أختم في مدة) · per مقررات الدورة · months المدة بالأشهر
    cycles عدد الدورات المحسوب من المدة (في 'months' وحده، بعد الدورة المثبَّتة)
    from موضع أول مقرر في الخطة الحالية من مقررات الختمة كلها · head مقررات دورة أولى مثبَّتة (بعد تعديل في وسط دورة)
    planStart يوم بداية الخطة الحالية · done الدورات المتمة فيها · doneBefore ما قبل آخر تعديل
    step اليوم الجاري من أيام الدورة (٠…) · parts ما أُتمّ من اليوم الأول ('tafsir'، 'meanings')
    daysDone الأيام المتمة في الخطة الحالية · lastDone آخر يوم أُتمّ فيه يوم من الدورة · finished يوم الختم
    reminder وقت التذكير اليومي «HH:MM» أو null (داخل التطبيق الأصلي وحده، src/lib/reminders.js)
*/
export function startTadabbur(quran, { dir, start, end, mode, per, months, reminder = null }, today = dayKey()) {
  const units = planUnits(quran, dir, start, end);
  const k = {
    type: 'tadabbur',
    created: today,
    dir,
    start,
    end,
    ...planFields(quran, units, { mode, per, months }, today),
    from: 0,
    head: 0,
    planStart: today,
    done: 0,
    doneBefore: 0,
    step: 0,
    parts: [],
    daysDone: 0,
    lastDone: null,
    finished: null,
    reminder,
  };
  save(k);
  return k;
}

// دورات الخطة الحالية (من from)
const currentCycles = (quran, k, units = planUnits(quran, k.dir, k.start, k.end)) => splitCycles(units.slice(k.from), k);

// تعديل الخطة: الطريقة والمقدار أو المدة، على ما بقي من أول الدورة الحالية، ومن الغد إن أتمّ يومًا اليوم.
// وفي وسط دورة (بعد يوم منها أو جزء من يومها الأول) تكمل الدورة الحالية كما هي، والتقسيم الجديد بعدها
export function editTadabbur(quran, { mode, per, months }, today = dayKey()) {
  const k = readTadabbur();
  if (!k || k.finished) return null;
  const units = planUnits(quran, k.dir, k.start, k.end);
  const cycles = currentCycles(quran, k, units);
  const current = cycles[k.done];
  if (!current) return null;
  const from = k.from + cycles.slice(0, k.done).reduce((s, c) => s + c.length, 0);
  const mid = k.step > 0 || (k.parts ?? []).length > 0;
  const head = mid ? current.length : 0;
  const headDays = mid ? cycleDays(quran, current).length - k.step : 0;
  const planStart = k.lastDone === today ? addDays(today, 1) : today;
  const updated = {
    ...k,
    ...planFields(quran, units.slice(from), { mode, per, months }, planStart, head, headDays),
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

/*
  إتمام مهمة من يوم الدورة الجاري: part 'tafsir' أو 'meanings' (اليوم الأول)، أو 'fawaid'، أو 'actions'.
  النتيجة: 'part' (أُتمّ جزء من اليوم الأول وبقي الآخر)، 'day' (اليوم التالي من الدورة)، 'cycle' (الدورة التالية)،
  'finished' (ختم)، أو null إن لم تكن المهمة مهمة اليوم الجاري
*/
export function completeTadabbur(quran, part, today = dayKey()) {
  const k = readTadabbur();
  if (!k || k.finished) return null;
  const cycles = currentCycles(quran, k);
  const current = cycles[k.done];
  if (!current) return null;
  const days = cycleDays(quran, current);
  const day = days[k.step];
  if (day === 'study') {
    if (!STUDY_PARTS.includes(part)) return null;
    const parts = [...new Set([...(k.parts ?? []), part])];
    if (!STUDY_PARTS.every((p) => parts.includes(p))) {
      save({ ...k, parts });
      return 'part';
    }
  } else if (part !== day) return null;
  let step = k.step + 1;
  let done = k.done;
  if (step >= days.length) {
    step = 0;
    done += 1;
  }
  const finished = done >= cycles.length;
  save({ ...k, step, done, parts: [], daysDone: (k.daysDone ?? 0) + 1, lastDone: today, finished: finished ? today : null });
  if (finished) bumpDoneCount('tadabbur');
  announceTaskDone();
  return finished ? 'finished' : step === 0 ? 'cycle' : 'day';
}

// «ابدأ ختمة تدبر جديدة»: الإعدادات نفسها (النطاق والطريقة والتذكير) من أولها
export function restartTadabbur(quran, today = dayKey()) {
  const k = readTadabbur();
  if (!k) return null;
  return startTadabbur(quran, { dir: k.dir, start: k.start, end: k.end, mode: k.mode, per: k.per, months: k.months, reminder: k.reminder ?? null }, today);
}

export const removeTadabbur = () => save(null);

// ---------- حال الختمة ----------
export function tadabburState(quran, k, today = dayKey()) {
  const units = planUnits(quran, k.dir, k.start, k.end);
  const cycles = k.finished ? [] : currentCycles(quran, k, units);
  const current = cycles[k.done] ?? null;
  const days = current ? cycleDays(quran, current) : [];
  const done = k.finished ? units.length : k.from + cycles.slice(0, k.done).reduce((s, c) => s + c.length, 0);
  const remaining = current ? days.length - k.step + daysOfCycles(quran, cycles.slice(k.done + 1)) : 0;
  const doneToday = k.lastDone === today;
  const dayIndex = daysBetween(k.planStart, today);
  const daysDone = k.daysDone ?? 0;
  return {
    cycles,
    current, // مقررات الدورة الحالية
    ranges: current ? unitRanges(quran, current) : [], // آياتها بترتيب الخطة
    days, // أيام الدورة الحالية
    day: days[k.step] ?? null, // اليوم الجاري
    step: k.step,
    parts: k.parts ?? [],
    index: k.doneBefore + k.done + 1, // رقم الدورة الحالية من دورات الختمة كلها
    total: k.doneBefore + cycles.length,
    percent: units.length ? Math.floor((done / units.length) * 100) : 100,
    doneToday,
    behind: Math.max(0, dayIndex - daysDone),
    ahead: Math.max(0, daysDone - (dayIndex + 1)),
    end: k.finished ?? addDays(today, doneToday ? remaining : remaining - 1),
    finished: !!k.finished,
  };
}

// المعاينة قبل الإنشاء أو التعديل: { count: عدد الدورات، min وmax: مقررات الدورة، days: أيام الخطة كلها } أو null
//   units: مقررات الخطة (من أولها، أو ما بقي منها في التعديل)، head وheadDays كما في editTadabbur
export function previewCycles(quran, units, { mode, per, months }, startDay = dayKey(), head = 0, headDays = 0) {
  if (!units.length) return null;
  if (mode === 'months' && !(months >= 1)) return null;
  if (mode !== 'months' && !(per >= 1)) return null;
  const fields = planFields(quran, units, { mode, per, months }, startDay, head, headDays);
  const list = splitCycles(units, { ...fields, head });
  const sizes = list.slice(head ? 1 : 0).map((c) => c.length);
  const days = (head ? headDays : 0) + daysOfCycles(quran, list.slice(head ? 1 : 0));
  return { count: list.length, min: sizes.length ? Math.min(...sizes) : 0, max: sizes.length ? Math.max(...sizes) : 0, days };
}

// معاينة ختمة جديدة
export const previewTadabbur = (quran, { dir, start, end, ...amount }, startDay = dayKey()) =>
  previewCycles(quran, planUnits(quran, dir, start, end), amount, startDay);

// معاينة تعديل الخطة القائمة: على ما بقي من أول الدورة الحالية (والدورة الحالية مثبَّتة إن كانت في وسطها)
export function previewEdit(quran, k, amount, startDay) {
  const units = planUnits(quran, k.dir, k.start, k.end);
  const cycles = currentCycles(quran, k, units);
  const current = cycles[k.done];
  if (!current) return null;
  const from = k.from + cycles.slice(0, k.done).reduce((s, c) => s + c.length, 0);
  const mid = k.step > 0 || (k.parts ?? []).length > 0;
  return previewCycles(quran, units.slice(from), amount, startDay, mid ? current.length : 0, mid ? cycleDays(quran, current).length - k.step : 0);
}

// الصفحات تقريبًا لمقادير (بالأسطر، ١٥ سطرًا في الصفحة)، ولا تقل عن صفحة
export const pagesOf = (quran, ranges) => Math.max(1, Math.round(linesOfRanges(quran, mergeRanges(ranges)) / 15));

// «الدورة ٣ من ١٢٢»
export const cycleIndexText = (i, total) => t('الدورة {i} من {total}', { i: n(i), total: n(total) });
// «اليوم ١ من ٣»
export const dayIndexText = (step, days) => t('اليوم {i} من {total}', { i: n(step + 1), total: n(days.length) });
