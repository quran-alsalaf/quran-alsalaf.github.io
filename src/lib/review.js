// ختمة المراجعة (٢٠٢٦-١٢-٠٩، الجلسة ٢ب من الختمات، بقرار صاحب المشروع): يراجع المستخدم محفوظه بالتسميع كل يوم
// حتى يختمه، ثم تهنئة وعدد ختمات المراجعة، و«ابدأ ختمة مراجعة جديدة» بالإعدادات نفسها.
//
// • المحفوظ كختمة الحفظ (src/lib/hifz.js): الاتجاه، والبداية والنهاية بترقيم حفص ومصحفه.
// • طريقة التحديد: «مقدار كل يوم» بوحدات المصحف (ربع حزب، حزب، جزء، جزءان، ٣ أجزاء) — وحدة بعد وحدة في اتجاه
//   الخطة (جزء عمّ ثم تبارك في العكسي)، وكل وحدة من أولها، ولا يُراجع منها إلا ما في الخطة؛ أو «أختم في مدة»
//   بالأيام — يُقسم ما بقي بالأسطر بالتساوي، وكل يوم ينتهي عند نهاية آية، بتقسيم الحفظ نفسه (splitBlocks).
// • الموضع: ما بقي من المحفوظ (left: مقادير بترتيب المصحف)، يُطرح منه كل ما يُراجَع. والتقسيم بلا ذاكرة: يُعاد مما
//   بقي فيعطي المراجعات نفسها. ويتبع الإنجاز لا التاريخ كبقية الختمات.
import { addDays, announceTaskDone, bumpDoneCount, dayKey, daysBetween, readKhatmas, saveKhatma } from './khatma.js';
import { FAR_NAMES, farUnits, intersect, linesForBlocks, linesOfRanges, mergeRanges, planBlocks, splitBlocks, suraBounds, totalLines } from './hifz.js';
import { toArabicDigits } from '../data/quran.js';
import { t } from './i18n.js';

const n = toArabicDigits;

// ---------- الخيارات ----------
export const REVIEW_UNITS = ['rub', 'hizb', 'juz', 'juz2', 'juz3'];
export const UNIT_NAMES = { ...FAR_NAMES, juz3: '٣ أجزاء' };
export const DEFAULT_UNIT = 'juz';
export const REVIEW_DAYS = [7, 10, 15, 30, 60];
export const DEFAULT_DAYS = 30;
export const MAX_DAYS = 999;

// ---------- التقسيم ----------
// مقادير الخطة كلها بترتيب المصحف
export const planRanges = (quran, dir, start, end) => mergeRanges(planBlocks(quran, dir, start, end).map(([a, b]) => [a, b]));

// ما بقي بترتيب الخطة قطعًا ([أول آية، آخر آية، أهي سورة كاملة]): في المتقدم كما هو، وفي العكسي سورةً سورة من
// الآخر، وكل سورة من أولها
function leftBlocks(quran, dir, left) {
  if (dir === 'forward') return left.map(([a, b]) => [a, b, false]);
  const { suraFirst, suraLast } = suraBounds(quran);
  const parts = [];
  for (const [a, b] of left) {
    for (let i = a; i <= b; ) {
      const s = quran.verses[i].s;
      const last = Math.min(b, suraLast[s]);
      parts.push([i, last, i === suraFirst[s] && last === suraLast[s]]);
      i = last + 1;
    }
  }
  // السور من الآخر، وما في السورة الواحدة بترتيب المصحف
  return parts.sort((x, y) => quran.verses[y[0]].s - quran.verses[x[0]].s || x[0] - y[0]);
}

// المراجعات الباقية بالترتيب: [{ ranges: [[a, b], ...] بترتيب المصحف، unit: اسم الوحدة أو null }]
export function reviewChunks(quran, k, left = k.left) {
  if (!left?.length) return [];
  if (k.mode === 'days') return splitBlocks(quran, k.dir, leftBlocks(quran, k.dir, left), k.lines).map(([a, b]) => ({ ranges: [[a, b]], unit: null }));
  const units = farUnits(quran, k.unit);
  const order = k.dir === 'forward' ? units : [...units].reverse();
  return order
    .map(([a, b, name]) => ({ ranges: intersect(left, a, b), unit: name }))
    .filter((c) => c.ranges.length);
}

// طرح مقادير من مقادير (كلاهما بترتيب المصحف)
export function subtractRanges(ranges, minus) {
  let out = ranges;
  for (const [x, y] of minus) {
    out = out.flatMap(([a, b]) => {
      if (y < a || x > b) return [[a, b]];
      const keep = [];
      if (a < x) keep.push([a, x - 1]);
      if (y < b) keep.push([y + 1, b]);
      return keep;
    });
  }
  return out;
}

// «أختم في مدة»: أقل مقدار يومي بالأسطر يختم ما بقي في days يوما أو قبلها (بلا حد أعلى: المراجعة أسرع)
export const linesForReview = (quran, dir, left, days) => linesForBlocks(quran, dir, leftBlocks(quran, dir, left), days, Math.max(1, totalLines(quran)));

// ---------- الحفظ ----------
export const readReview = () => readKhatmas().find((x) => x.type === 'review') ?? null;
const save = (k) => saveKhatma('review', k);

/*
  ختمة المراجعة المحفوظة:
    type 'review' · created يوم الإنشاء
    dir 'forward' | 'reverse' · start وend آيتا البداية والنهاية (بترقيم حفص)
    mode 'unit' (مقدار كل يوم) | 'days' (أختم في مدة) · unit وحدة المقدار · days عدد الأيام
    lines المقدار اليومي بالأسطر المحسوب من الأيام (في 'days' وحده)
    left ما بقي للمراجعة: مقادير بترتيب المصحف
    planStart يوم بداية الخطة الحالية · done المراجعات المتمة فيها · doneBefore ما قبل آخر تعديل
    lastDone آخر يوم أُتمّت فيه مراجعة · finished يوم الختم
    reminder وقت التذكير اليومي «HH:MM» أو null (داخل التطبيق الأصلي وحده، src/lib/reminders.js)
*/
export function startReview(quran, { dir, start, end, mode, unit, days, reminder = null }, today = dayKey()) {
  const left = planRanges(quran, dir, start, end);
  const lines = mode === 'days' ? linesForReview(quran, dir, left, days) : null;
  const k = {
    type: 'review',
    created: today,
    dir,
    start,
    end,
    mode,
    unit: mode === 'unit' ? unit : null,
    days: mode === 'days' ? days : null,
    lines,
    left,
    planStart: today,
    done: 0,
    doneBefore: 0,
    lastDone: null,
    finished: null,
    reminder,
  };
  save(k);
  return k;
}

// تعديل الخطة: الطريقة والمقدار أو المدة، على ما بقي، ومن الغد إن راجع اليوم
export function editReview(quran, { mode, unit, days }, today = dayKey()) {
  const k = readReview();
  if (!k || k.finished) return null;
  const updated = {
    ...k,
    mode,
    unit: mode === 'unit' ? unit : null,
    days: mode === 'days' ? days : null,
    lines: mode === 'days' ? linesForReview(quran, k.dir, k.left, days) : null,
    planStart: k.lastDone === today ? addDays(today, 1) : today,
    doneBefore: k.doneBefore + k.done,
    done: 0,
  };
  save(updated);
  return updated;
}

// إتمام مراجعة اليوم: 'next' أو 'finished'
export function completeReviewDay(quran, today = dayKey()) {
  const k = readReview();
  if (!k || k.finished) return null;
  const [current] = reviewChunks(quran, k);
  if (!current) return null;
  const left = subtractRanges(k.left, current.ranges);
  const finished = left.length === 0;
  save({ ...k, left, done: k.done + 1, lastDone: today, finished: finished ? today : null });
  if (finished) bumpDoneCount('review');
  announceTaskDone();
  return finished ? 'finished' : 'next';
}

// «ابدأ ختمة مراجعة جديدة»: الإعدادات نفسها (البداية والنهاية والمقدار والتذكير) من أولها
export function restartReview(quran, today = dayKey()) {
  const k = readReview();
  if (!k) return null;
  return startReview(quran, { dir: k.dir, start: k.start, end: k.end, mode: k.mode, unit: k.unit, days: k.days, reminder: k.reminder ?? null }, today);
}

export const removeReview = () => save(null);

// ---------- حال الختمة ----------
export function reviewState(quran, k, today = dayKey()) {
  const chunks = k.finished ? [] : reviewChunks(quran, k);
  const plan = linesOfRanges(quran, planRanges(quran, k.dir, k.start, k.end));
  const left = k.finished ? 0 : linesOfRanges(quran, k.left);
  const doneToday = k.lastDone === today;
  const day = daysBetween(k.planStart, today);
  return {
    chunks,
    current: chunks[0] ?? null,
    index: k.doneBefore + k.done + 1,
    total: k.doneBefore + k.done + chunks.length,
    percent: plan ? Math.floor(((plan - left) / plan) * 100) : 100,
    doneToday,
    behind: Math.max(0, day - k.done),
    ahead: Math.max(0, k.done - (day + 1)),
    end: k.finished ?? addDays(today, doneToday ? chunks.length : chunks.length - 1),
    finished: !!k.finished,
  };
}

// عدد المراجعات وأيام الخطة قبل إنشائها: { count, lines } أو null
export function previewReview(quran, { dir, start, end, mode, unit, days }) {
  const left = planRanges(quran, dir, start, end);
  if (!left.length) return null;
  const lines = mode === 'days' ? linesForReview(quran, dir, left, days) : null;
  if (mode === 'days' && !lines) return null;
  const count = reviewChunks(quran, { dir, mode, unit, lines }, left).length;
  return { count, lines };
}

// «المراجعة ٣ من ٣٠»
export const reviewIndexText = (i, total) => t('المراجعة {i} من {total}', { i: n(i), total: n(total) });
