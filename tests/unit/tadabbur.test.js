// ختمة التدبر (٢٠٢٦-١٢-٠٩، الجلسة ٤أ): المقررات في الاتجاهين وضبطها على حدودها، والتقسيم بالمقدار وبالمدة، وأيام
// الدورة (ويُتخطّى يوم الفوائد في دورة بلا فوائد)، والإتمام والختم، والتعديل في أول الدورة وفي وسطها، والحال —
// src/lib/tadabbur.js، وخطوة البناء scripts/data/21-weeks-fawaid.mjs
import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as T from '../../src/lib/tadabbur.js';
import * as K from '../../src/lib/khatma.js';
import { weeksWithoutFawaid } from '../../scripts/data/21-weeks-fawaid.mjs';

const load = (f) => JSON.parse(readFileSync(`public/data/${f}.json`, 'utf8'));
const Q = { ...load('quran'), qcf: load('qcf4'), memos: load('memos') };
const at = (s, a) => Q.verses.findIndex((v) => v.s === s && v.a === a);
const last = (s) => at(s, Q.suras[s - 1].count);
const LAST = Q.verses.length - 1;
const label = (v) => `${Q.verses[v].s}:${Q.verses[v].a}`;
const unitLabel = (i) => `${label(Q.memos.weeks[i][0])}-${label(Q.memos.weeks[i][1])}`;
const weekAt = (s, a) => Q.memos.weeks.findIndex(([x, y]) => x <= at(s, a) && at(s, a) <= y);
const DAY = '2026-12-09';

beforeEach(() => localStorage.clear());

describe('مقررات الخطة', () => {
  it('المصحف كله من الفاتحة: المقررات الـ٥١٣ بترتيب المصحف', () => {
    const units = T.planUnits(Q, 'forward', 0, LAST);
    expect(units).toHaveLength(513);
    expect(units).toEqual(units.slice().sort((a, b) => a - b));
  });

  it('البداية والنهاية تُضبطان على حدود المقررات فلا يُقطع مقرر', () => {
    const units = T.planUnits(Q, 'forward', at(18, 5), at(18, 30));
    expect(unitLabel(units[0])).toBe('18:1-18:12');
    expect(T.unitRanges(Q, units).flat().every((v) => Q.verses[v])).toBe(true);
    expect(units[0]).toBe(weekAt(18, 5));
    expect(units.at(-1)).toBe(weekAt(18, 30));
  });

  it('العكسي من الناس إلى الملك: السور من الآخر، وكل سورة من أولها، والمقرر الذي يجمع سورًا وحدة واحدة', () => {
    const units = T.planUnits(Q, 'reverse', at(114, 1), last(67));
    expect(unitLabel(units[0])).toBe('112:1-114:6');
    expect(unitLabel(units[1])).toBe('109:1-111:5');
    // الملك آخرها، من أولها
    const mulk = units.filter((i) => Q.verses[Q.memos.weeks[i][0]].s === 67);
    expect(units.slice(-mulk.length)).toEqual(mulk);
    expect(mulk).toEqual(mulk.slice().sort((a, b) => a - b));
    expect(unitLabel(mulk[0])).toMatch(/^67:1-/);
  });
});

describe('المقررات التي بلا فوائد (الخطوة ٢١)', () => {
  it('memos.json يطابق ما تحسبه الخطوة من الفوائد', () => {
    expect(Q.memos.weeksNoFawaid).toEqual(weeksWithoutFawaid(Q.memos.weeks, load('fawaid').items));
    expect(Q.memos.weeksNoFawaid.length).toBeGreaterThan(0);
    expect(Q.memos.weeksNoFawaid.length).toBeLessThan(30);
  });

  it('الفائدة على آية تمسّ مقررها، والعامة في المقرر الذي فيه أول آياتها وحده', () => {
    const weeks = [
      [0, 4],
      [5, 9],
      [10, 14],
    ];
    expect(weeksWithoutFawaid(weeks, [{ v: [4, 5] }])).toEqual([2]);
    expect(weeksWithoutFawaid(weeks, [{ v: [3, 12], all: 1 }])).toEqual([1, 2]);
  });

  it('أيام الدورة: ثلاثة، ويومان إن لم تكن في مقرراتها فوائد', () => {
    const none = Q.memos.weeksNoFawaid[0];
    expect(T.cycleDays(Q, [none])).toEqual(['study', 'actions']);
    expect(T.cycleDays(Q, [0])).toEqual(['study', 'fawaid', 'actions']);
    // ومعه مقرر فيه فوائد: ثلاثة
    expect(T.cycleDays(Q, [none, 0])).toHaveLength(3);
  });
});

describe('التقسيم', () => {
  it('بالمقدار: كل دورة بعدد المقررات، والأخيرة ما بقي', () => {
    const units = [1, 2, 3, 4, 5, 6, 7];
    expect(T.splitCycles(units, { mode: 'count', per: 3 })).toEqual([[1, 2, 3], [4, 5, 6], [7]]);
    expect(T.splitCycles(units, { mode: 'count', per: 1 })).toHaveLength(7);
  });

  it('بالمدة: المقررات على الدورات بالتساوي، يزيد بعضها مقررًا', () => {
    const units = Array.from({ length: 10 }, (_, i) => i);
    const cycles = T.splitCycles(units, { mode: 'months', cycles: 4 });
    expect(cycles.map((c) => c.length)).toEqual([2, 3, 2, 3]);
    expect(cycles.flat()).toEqual(units);
  });

  it('الدورة المثبَّتة (head) أولًا ثم التقسيم الجديد', () => {
    expect(T.splitCycles([1, 2, 3, 4, 5], { mode: 'count', per: 2, head: 3 })).toEqual([[1, 2, 3], [4, 5]]);
  });

  it('المصحف كله بالمدة: كل مدة تختم في أيامها أو قبلها، والأقصر أكبر دورات', () => {
    const units = T.planUnits(Q, 'forward', 0, LAST);
    const sizes = {};
    for (const months of [3, 6, 12, 24, 36]) {
      const p = T.previewCycles(Q, units, { mode: 'months', months }, DAY);
      expect(p.days).toBeLessThanOrEqual(K.daysBetween(DAY, K.addMonths(DAY, months)));
      expect(p.max - p.min).toBeLessThanOrEqual(1);
      sizes[months] = p.max;
    }
    // ٣ أشهر: نحو ١٧ مقررًا في الدورة، وسنة: نحو ٤–٥، و٣ سنوات: ١–٢
    expect(sizes[3]).toBeGreaterThanOrEqual(16);
    expect(sizes[3]).toBeLessThanOrEqual(19);
    expect(sizes[12]).toBeGreaterThanOrEqual(4);
    expect(sizes[12]).toBeLessThanOrEqual(5);
    expect(sizes[36]).toBeLessThanOrEqual(2);
  });

  it('بالمقدار: مقرر واحد في كل دورة للمصحف كله نحو ١٥٣٩ يوما إلا الدورات التي بلا فوائد', () => {
    const p = T.previewTadabbur(Q, { dir: 'forward', start: 0, end: LAST, mode: 'count', per: 1 }, DAY);
    expect(p.count).toBe(513);
    expect(p.days).toBe(513 * 3 - Q.memos.weeksNoFawaid.length);
  });

  it('المعاينة بلا عدد صحيح: null', () => {
    expect(T.previewTadabbur(Q, { dir: 'forward', start: 0, end: LAST, mode: 'count', per: null })).toBeNull();
    expect(T.previewTadabbur(Q, { dir: 'forward', start: 0, end: LAST, mode: 'months', months: null })).toBeNull();
    expect(T.previewTadabbur(Q, { dir: 'forward', start: LAST, end: 0, mode: 'count', per: 1 })).toBeNull();
  });
});

describe('الأيام والإتمام', () => {
  // من الناس إلى الإخلاص: مقرر واحد (الإخلاص–الناس)، دورة واحدة
  const small = { dir: 'reverse', start: at(114, 1), end: at(112, 1), mode: 'count', per: 1 };

  it('اليوم الأول جزآن: لا يكتمل إلا بالتفسير ومعاني الكلمات، ثم الفوائد، ثم العمل بالآيات فالختم', () => {
    T.startTadabbur(Q, small, DAY);
    let k = T.readTadabbur();
    let s = T.tadabburState(Q, k, DAY);
    expect([s.index, s.total, s.day, s.percent]).toEqual([1, 1, 'study', 0]);
    expect(s.days).toEqual(['study', 'fawaid', 'actions']);
    // ليس الفوائد بعد
    expect(T.completeTadabbur(Q, 'fawaid', DAY)).toBeNull();
    expect(T.completeTadabbur(Q, 'tafsir', DAY)).toBe('part');
    k = T.readTadabbur();
    expect(k.parts).toEqual(['tafsir']);
    expect(k.lastDone).toBeNull();
    expect(T.completeTadabbur(Q, 'meanings', DAY)).toBe('day');
    s = T.tadabburState(Q, T.readTadabbur(), DAY);
    expect([s.day, s.doneToday, s.parts]).toEqual(['fawaid', true, []]);
    expect(T.completeTadabbur(Q, 'fawaid', '2026-12-10')).toBe('day');
    expect(T.completeTadabbur(Q, 'actions', '2026-12-11')).toBe('finished');
    k = T.readTadabbur();
    expect(k.finished).toBe('2026-12-11');
    expect(K.readDoneCount('tadabbur')).toBe(1);
    expect(T.tadabburState(Q, k, '2026-12-11')).toMatchObject({ finished: true, percent: 100, current: null });
  });

  it('دورة بلا فوائد يومان: التفسير والمعاني ثم العمل بالآيات', () => {
    const none = Q.memos.weeksNoFawaid[0];
    const [a, b] = Q.memos.weeks[none];
    T.startTadabbur(Q, { dir: 'forward', start: a, end: b, mode: 'count', per: 1 }, DAY);
    T.completeTadabbur(Q, 'meanings', DAY);
    T.completeTadabbur(Q, 'tafsir', DAY);
    const s = T.tadabburState(Q, T.readTadabbur(), DAY);
    expect(s.day).toBe('actions');
    expect(T.completeTadabbur(Q, 'actions', DAY)).toBe('finished');
  });

  it('الدورة التالية بعد آخر يوم، والتأخر والتقدم بالأيام، ويوم الختم المتوقع', () => {
    T.startTadabbur(Q, { dir: 'forward', start: 0, end: last(2), mode: 'count', per: 1 }, DAY);
    let s = T.tadabburState(Q, T.readTadabbur(), DAY);
    const total = s.total;
    const firstDays = s.days.length;
    // لم يعمل يومين: متأخر يومين
    expect(T.tadabburState(Q, T.readTadabbur(), '2026-12-11').behind).toBe(2);
    T.completeTadabbur(Q, 'tafsir', DAY);
    T.completeTadabbur(Q, 'meanings', DAY);
    for (let i = 1; i < firstDays; i++) expect(T.completeTadabbur(Q, s.days[i], DAY)).toBe(i === firstDays - 1 ? 'cycle' : 'day');
    s = T.tadabburState(Q, T.readTadabbur(), DAY);
    expect([s.index, s.step, s.day]).toEqual([2, 0, 'study']);
    expect(s.ahead).toBe(firstDays - 1);
    expect(s.total).toBe(total);
    expect(s.percent).toBe(Math.floor((1 / total) * 100));
  });

  it('«ابدأ ختمة تدبر جديدة» بالإعدادات نفسها، والحذف', () => {
    T.startTadabbur(Q, { ...small, reminder: '07:30' }, DAY);
    T.completeTadabbur(Q, 'tafsir', DAY);
    const k = T.restartTadabbur(Q, '2026-12-20');
    expect([k.dir, k.start, k.end, k.mode, k.per, k.reminder, k.step, k.parts.length, k.created]).toEqual(['reverse', at(114, 1), at(112, 1), 'count', 1, '07:30', 0, 0, '2026-12-20']);
    T.removeTadabbur();
    expect(T.readTadabbur()).toBeNull();
  });
});

describe('تعديل الخطة', () => {
  const plan = { dir: 'forward', start: 0, end: last(2), mode: 'count', per: 1 };

  it('في أول دورة: يعاد التقسيم من أولها بالطريقة الجديدة', () => {
    T.startTadabbur(Q, plan, DAY);
    const before = T.tadabburState(Q, T.readTadabbur(), DAY).total;
    T.editTadabbur(Q, { mode: 'count', per: 3 }, DAY);
    const s = T.tadabburState(Q, T.readTadabbur(), DAY);
    expect(s.total).toBe(Math.ceil(before / 3));
    expect(s.current).toHaveLength(3);
  });

  it('في وسط دورة: تكمل الدورة الحالية كما هي، والتقسيم الجديد بعدها، ولا يضيع ما أُتمّ', () => {
    T.startTadabbur(Q, plan, DAY);
    T.completeTadabbur(Q, 'tafsir', DAY);
    const cur = T.tadabburState(Q, T.readTadabbur(), DAY).current;
    T.editTadabbur(Q, { mode: 'count', per: 2 }, DAY);
    const k = T.readTadabbur();
    expect(k.head).toBe(cur.length);
    expect(k.parts).toEqual(['tafsir']);
    const s = T.tadabburState(Q, k, DAY);
    expect(s.current).toEqual(cur);
    expect(s.cycles[1]).toHaveLength(2);
  });

  it('بعد إتمام يوم اليوم تبدأ الخطة الجديدة من الغد، وبالمدة يُحسب عدد الدورات', () => {
    T.startTadabbur(Q, plan, DAY);
    T.completeTadabbur(Q, 'tafsir', DAY);
    T.completeTadabbur(Q, 'meanings', DAY);
    const k = T.editTadabbur(Q, { mode: 'months', months: 3 }, DAY);
    expect(k.planStart).toBe('2026-12-10');
    expect([k.mode, k.months, k.per]).toEqual(['months', 3, null]);
    expect(k.cycles).toBeGreaterThan(1);
    const p = T.previewEdit(Q, T.readTadabbur(), { mode: 'months', months: 3 }, '2026-12-10');
    expect(p.days).toBeLessThanOrEqual(K.daysBetween('2026-12-10', K.addMonths('2026-12-10', 3)));
  });
});

describe('النصوص', () => {
  it('صيغ العدد', () => {
    expect([1, 2, 3, 15].map((c) => T.unitsText(c))).toEqual(['مقرر واحد', 'مقرران', '٣ مقررات', '١٥ مقررا']);
    expect([1, 2, 5, 122].map((c) => T.cyclesText(c))).toEqual(['دورة واحدة', 'دورتان', '٥ دورات', '١٢٢ دورة']);
    expect(T.cycleIndexText(3, 122)).toBe('الدورة ٣ من ١٢٢');
    expect(T.dayIndexText(0, ['study', 'fawaid', 'actions'])).toBe('اليوم ١ من ٣');
  });
});
