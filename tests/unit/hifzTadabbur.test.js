// ختمة «الحفظ والتدبر» (٢٠٢٦-١٢-٠٩، الجلسة ٥ من الختمات): أيام الأسبوع وترتيبها (ويُتخطّى يوم الفوائد في أسبوع بلا
// فوائد)، والاستماع اليومي، والمراجعة القريبة (الأسبوعان السابقان) والكبيرة (دوّارة بمقدارها، وما قبل البداية بحسب
// الاختيار)، والتقسيم بالمقدار وبالمدة، والتعديل في وسط الأسبوع، والختم، ونص التذكير — src/lib/hifzTadabbur.js
import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as H from '../../src/lib/hifzTadabbur.js';
import * as K from '../../src/lib/khatma.js';
import { planUnits, unitRanges } from '../../src/lib/tadabbur.js';
import { hifzTadabburText } from '../../src/lib/reminders.js';
import { durationDays } from '../../src/lib/hifz.js';

const load = (f) => JSON.parse(readFileSync(`public/data/${f}.json`, 'utf8'));
const Q = { ...load('quran'), qcf: load('qcf4'), memos: load('memos') };
const at = (s, a) => Q.verses.findIndex((v) => v.s === s && v.a === a);
const LAST = Q.verses.length - 1;
const DAY = '2026-12-09';
const ALL = ['hifz', 'tafsir', 'meanings', 'near', 'fawaid', 'actions', 'far'];

beforeEach(() => localStorage.clear());

// يتمّ اليوم الجاري كله (مهامه بترتيبها)، ويعيد نتيجة آخر مهمة
const finishDay = (day = DAY) => {
  const s = H.hifzTadabburState(Q, H.readHifzTadabbur(), day);
  let result = null;
  for (const p of s.need) result = H.completeHifzTadabbur(Q, p, day);
  return result;
};
const finishWeek = () => {
  let result = null;
  do result = finishDay();
  while (result === 'day');
  return result;
};

describe('أيام الأسبوع', () => {
  it('سبعة أيام بترتيبها، والفوائد تُتخطّى في أسبوع بلا فوائد فيكون ستة', () => {
    expect(H.weekDays(Q, [0])).toEqual(ALL);
    const none = Q.memos.weeksNoFawaid[0];
    expect(H.weekDays(Q, [none])).toEqual(ALL.filter((d) => d !== 'fawaid'));
    // ومقرر بفوائد معه يُبقي يومها
    expect(H.weekDays(Q, [none, none + 1])).toEqual(ALL);
  });

  it('اليوم الأول الحفظ وحده، وكل يوم بعده الاستماع ومهمته', () => {
    expect(H.dayParts('hifz')).toEqual(['hifz']);
    for (const d of ALL.slice(1)) expect(H.dayParts(d)).toEqual(['listen', d]);
  });

  it('أسماء الأيام', () => {
    expect(ALL.map((d) => H.DAY_NAMES[d])).toEqual([
      'الحفظ والتسميع',
      'التفسير',
      'معاني الكلمات',
      'المراجعة القريبة',
      'الفوائد',
      'العمل بالآيات',
      'المراجعة الكبيرة',
    ]);
  });
});

describe('الإنشاء والحال', () => {
  it('الافتراضي: مقرر في الأسبوع، والمراجعة الكبيرة جزء، وأول يوم الحفظ والتسميع', () => {
    const k = H.startHifzTadabbur(Q, { dir: 'forward', start: 0, end: LAST, mode: 'count', per: 1 }, DAY);
    expect(k).toMatchObject({ type: 'hifzTadabbur', far: 'juz', known: true, memo: 0, recent: [], step: 0, parts: [] });
    const s = H.hifzTadabburState(Q, k, DAY);
    expect(s.index).toBe(1);
    expect(s.total).toBe(513);
    expect(s.day).toBe('hifz');
    expect(s.need).toEqual(['hifz']);
    expect(s.current).toEqual([0]);
    expect(s.segments).toEqual([[0, 6]]);
    expect(s.percent).toBe(0);
    expect(H.weekIndexText(s.index, s.total)).toBe('الأسبوع ١ من ٥١٣');
    expect(H.dayIndexText(s.step, s.days)).toBe('اليوم ١ من ٧');
  });

  it('المقررات المتتالية في الأسبوع قطعة واحدة للحفظ والاستماع، وفي العكسي قطع بترتيبها', () => {
    expect(H.joinRanges([[0, 6], [7, 13], [20, 25]])).toEqual([[0, 13], [20, 25]]);
    expect(H.joinRanges([[20, 25], [0, 6]])).toEqual([[20, 25], [0, 6]]);
    const k = H.startHifzTadabbur(Q, { dir: 'forward', start: 0, end: LAST, mode: 'count', per: 3 }, DAY);
    const s = H.hifzTadabburState(Q, k, DAY);
    expect(s.current).toEqual([0, 1, 2]);
    expect(s.segments).toHaveLength(1);
    expect(s.segments[0][0]).toBe(0);
  });

  it('«ماذا تراجع» يظهر إذا كان قبل البداية شيء في اتجاه الختمة', () => {
    expect(H.hasBefore(Q, 'forward', 0, LAST)).toBe(false);
    expect(H.hasBefore(Q, 'forward', at(2, 1), LAST)).toBe(true);
    expect(H.hasBefore(Q, 'reverse', at(114, 1), at(1, 7))).toBe(false);
    expect(H.hasBefore(Q, 'reverse', at(67, 1), at(1, 7))).toBe(true);
  });
});

describe('الإتمام', () => {
  it('اليوم لا يكتمل إلا بالاستماع ومهمته، ومهمة من غير اليوم أو مكررة لا تُسجَّل', () => {
    H.startHifzTadabbur(Q, { dir: 'forward', start: 0, end: LAST, mode: 'count', per: 1 }, DAY);
    expect(H.completeHifzTadabbur(Q, 'listen', DAY)).toBe(null); // اليوم الأول بلا سطر استماع
    expect(H.completeHifzTadabbur(Q, 'tafsir', DAY)).toBe(null);
    expect(H.completeHifzTadabbur(Q, 'hifz', DAY)).toBe('day');
    expect(H.completeHifzTadabbur(Q, 'tafsir', DAY)).toBe('part');
    expect(H.completeHifzTadabbur(Q, 'tafsir', DAY)).toBe(null);
    expect(H.readHifzTadabbur().parts).toEqual(['tafsir']);
    expect(H.completeHifzTadabbur(Q, 'listen', DAY)).toBe('day');
    const k = H.readHifzTadabbur();
    expect(k.step).toBe(2);
    expect(k.parts).toEqual([]);
    expect(k.daysDone).toBe(2);
    expect(k.lastDone).toBe(DAY);
  });

  it('الحفظ يسجّل المحفوظ، وآخر يوم ينقل إلى الأسبوع التالي', () => {
    H.startHifzTadabbur(Q, { dir: 'forward', start: 0, end: LAST, mode: 'count', per: 1 }, DAY);
    finishDay();
    expect(H.readHifzTadabbur()).toMatchObject({ memo: 1, recent: [[0]] });
    expect(finishWeek()).toBe('week');
    const s = H.hifzTadabburState(Q, H.readHifzTadabbur(), DAY);
    expect(s.index).toBe(2);
    expect(s.current).toEqual([1]);
    expect(s.day).toBe('hifz');
  });

  it('أسبوع بلا فوائد: ستة أيام', () => {
    const none = Q.memos.weeksNoFawaid[0];
    const [a, b] = Q.memos.weeks[none];
    H.startHifzTadabbur(Q, { dir: 'forward', start: a, end: b, mode: 'count', per: 1 }, DAY);
    const s = H.hifzTadabburState(Q, H.readHifzTadabbur(), DAY);
    expect(s.days).toHaveLength(6);
    let days = 0;
    let result;
    do {
      result = finishDay();
      days++;
    } while (result === 'day');
    expect(result).toBe('finished');
    expect(days).toBe(6);
  });
});

describe('المراجعة القريبة', () => {
  const nearOf = () => {
    while (H.hifzTadabburState(Q, H.readHifzTadabbur(), DAY).day !== 'near') finishDay();
    return H.hifzTadabburState(Q, H.readHifzTadabbur(), DAY).near;
  };
  const ranges = (units) => H.joinRanges(unitRanges(Q, units));

  it('الأسبوع الأول مقداره نفسه، والثاني مقدار الأول، ثم الأسبوعان السابقان', () => {
    H.startHifzTadabbur(Q, { dir: 'forward', start: 0, end: LAST, mode: 'count', per: 1 }, DAY);
    expect(nearOf()).toEqual(ranges([0]));
    finishWeek();
    expect(nearOf()).toEqual(ranges([0]));
    finishWeek();
    expect(nearOf()).toEqual(ranges([0, 1]));
    finishWeek();
    expect(nearOf()).toEqual(ranges([1, 2]));
  });

  it('بمقررين في الأسبوع: مقدار الأسبوعين السابقين كاملا', () => {
    H.startHifzTadabbur(Q, { dir: 'forward', start: 0, end: LAST, mode: 'count', per: 2 }, DAY);
    finishWeek();
    finishWeek();
    expect(nearOf()).toEqual(ranges([0, 1, 2, 3]));
  });

  it('nearUnits: لا يدخل مقدار الأسبوع الجاري بعد حفظه', () => {
    expect(H.nearUnits({ recent: [] }, [0])).toEqual([0]);
    expect(H.nearUnits({ recent: [[0]] }, [0])).toEqual([0]);
    expect(H.nearUnits({ recent: [[0], [1]] }, [1])).toEqual([0]);
    expect(H.nearUnits({ recent: [[0], [1], [2]] }, [2])).toEqual([0, 1]);
    expect(H.nearUnits({ recent: [[0], [1]] }, [2])).toEqual([0, 1]);
  });
});

describe('المراجعة الكبيرة', () => {
  it('ما حُفظ في الختمة وحده، أو معه ما قبل البداية بحسب الاختيار', () => {
    const start = at(2, 1);
    const base = { dir: 'forward', start, end: LAST, mode: 'count', per: 1 };
    const withKnown = H.bigReviewRanges(Q, { ...base, known: true, memo: 1 });
    expect(withKnown[0][0]).toBe(0); // الفاتحة قبل البداية
    const alone = H.bigReviewRanges(Q, { ...base, known: false, memo: 1 });
    expect(alone).toEqual(unitRanges(Q, planUnits(Q, 'forward', start, LAST).slice(0, 1)));
    expect(H.bigReviewRanges(Q, { ...base, known: false, memo: 0 })).toEqual([]);
  });

  it('دوّارة بالمقدار المختار: تكمل من حيث وقفت، وتعود إلى أول المحفوظ', () => {
    // المحفوظ قبل البداية: الأجزاء ١–٣ (البداية أول الجزء ٤)، والمراجعة جزء
    const start = Q.verses.findIndex((v) => v.j === 4);
    H.startHifzTadabbur(Q, { dir: 'forward', start, end: LAST, known: true, mode: 'count', per: 1, far: 'juz' }, DAY);
    const names = [];
    for (let w = 0; w < 5; w++) {
      while (H.hifzTadabburState(Q, H.readHifzTadabbur(), DAY).day !== 'far') finishDay();
      names.push(H.hifzTadabburState(Q, H.readHifzTadabbur(), DAY).far.name);
      finishWeek();
    }
    expect(names).toEqual(['الجزء ١', 'الجزء ٢', 'الجزء ٣', 'الجزء ٤', 'الجزء ١']);
  });

  it('بربع حزب: وحدة أصغر', () => {
    H.startHifzTadabbur(Q, { dir: 'forward', start: 0, end: LAST, mode: 'count', per: 1, far: 'rub' }, DAY);
    while (H.hifzTadabburState(Q, H.readHifzTadabbur(), DAY).day !== 'far') finishDay();
    const far = H.hifzTadabburState(Q, H.readHifzTadabbur(), DAY).far;
    expect(far.ranges).toEqual([[0, 6]]); // المحفوظ الفاتحة وحدها من الربع الأول
  });

  it('خيارات المقدار: ربع حزب إلى ٣ أجزاء، والافتراضي جزء', () => {
    expect(H.BIG_UNITS.map((u) => H.BIG_NAMES[u])).toEqual(['ربع حزب', 'حزب', 'جزء', 'جزءان', '٣ أجزاء']);
    expect(H.DEFAULT_BIG).toBe('juz');
  });
});

describe('التقسيم بالمدة وبالمقدار', () => {
  it('سنة للمصحف كله: تقع الختمة فيها، والأسابيع متقاربة', () => {
    const p = H.previewHifzTadabbur(Q, { dir: 'forward', start: 0, end: LAST, mode: 'months', months: 12 }, DAY);
    expect(p.days).toBeLessThanOrEqual(durationDays(DAY, 12));
    expect(p.count).toBeGreaterThanOrEqual(50);
    expect(p.max - p.min).toBeLessThanOrEqual(1);
    expect(p.max).toBeGreaterThan(H.HEAVY_PER); // فيظهر تنبيه المقدار الكبير
  });

  it('خيارات المدة من ٦ أشهر إلى ٥ سنوات، والافتراضي سنة، وحدها ١٢٠ شهرا', () => {
    expect(H.HT_MONTH_PRESETS).toEqual([6, 12, 24, 36, 60]);
    expect(H.HT_DEFAULT_MONTHS).toBe(12);
    expect(H.HT_MAX_MONTHS).toBe(120);
  });

  it('مقرران في الأسبوع: عدد الأسابيع نصف المقررات', () => {
    const p = H.previewHifzTadabbur(Q, { dir: 'forward', start: 0, end: LAST, mode: 'count', per: 2 }, DAY);
    expect(p.count).toBe(257);
    expect(p.max).toBe(2);
  });

  it('مدة أطول من الحاجة: أسبوع لكل مقرر', () => {
    const p = H.previewHifzTadabbur(Q, { dir: 'forward', start: at(78, 1), end: LAST, mode: 'months', months: 60 }, DAY);
    expect(p.max).toBe(1);
  });
});

describe('تعديل الخطة', () => {
  it('في أول الأسبوع: يعاد التقسيم من الأسبوع الحالي', () => {
    H.startHifzTadabbur(Q, { dir: 'forward', start: 0, end: LAST, mode: 'count', per: 1 }, DAY);
    finishWeek();
    H.editHifzTadabbur(Q, { mode: 'count', per: 2, far: 'hizb' }, '2026-12-20');
    const k = H.readHifzTadabbur();
    expect(k).toMatchObject({ per: 2, far: 'hizb', from: 1, head: 0, doneBefore: 1, done: 0 });
    const s = H.hifzTadabburState(Q, k, '2026-12-20');
    expect(s.current).toEqual([1, 2]);
    expect(s.index).toBe(2);
  });

  it('في وسط الأسبوع: يكمل الأسبوع الحالي كما هو، والتقسيم الجديد بعده', () => {
    H.startHifzTadabbur(Q, { dir: 'forward', start: 0, end: LAST, mode: 'count', per: 1 }, DAY);
    finishDay();
    finishDay();
    H.editHifzTadabbur(Q, { mode: 'count', per: 3 }, DAY);
    let s = H.hifzTadabburState(Q, H.readHifzTadabbur(), DAY);
    expect(s.current).toEqual([0]);
    expect(s.step).toBe(2);
    finishWeek();
    s = H.hifzTadabburState(Q, H.readHifzTadabbur(), DAY);
    expect(s.current).toEqual([1, 2, 3]);
  });
});

describe('الختم', () => {
  it('آخر يوم من آخر أسبوع يختم، ويزيد العدد، و«ابدأ ختمة جديدة» بالإعدادات نفسها', () => {
    H.startHifzTadabbur(Q, { dir: 'reverse', start: at(114, 1), end: at(112, 4), known: false, mode: 'count', per: 1, far: 'rub' }, DAY);
    expect(finishWeek()).toBe('finished');
    const k = H.readHifzTadabbur();
    expect(k.finished).toBe(DAY);
    expect(H.hifzTadabburState(Q, k, DAY).percent).toBe(100);
    expect(K.readDoneCount('hifzTadabbur')).toBe(1);
    const again = H.restartHifzTadabbur(Q, '2026-12-20');
    expect(again).toMatchObject({ dir: 'reverse', known: false, far: 'rub', finished: null, memo: 0, step: 0 });
  });

  it('الحذف', () => {
    H.startHifzTadabbur(Q, { dir: 'forward', start: 0, end: LAST, mode: 'count', per: 1 }, DAY);
    H.removeHifzTadabbur();
    expect(H.readHifzTadabbur()).toBe(null);
  });
});

describe('التذكير', () => {
  it('«الأسبوع ١ من ٥١٣، اليوم ١ من ٧: الحفظ والتسميع، …»', () => {
    const k = H.startHifzTadabbur(Q, { dir: 'forward', start: 0, end: LAST, mode: 'count', per: 1 }, DAY);
    const t = hifzTadabburText(Q, k, DAY);
    expect(t.title).toBe('حان وقت الحفظ والتدبر');
    expect(t.body).toMatch(/^الأسبوع ١ من ٥١٣، اليوم ١ من ٧: الحفظ والتسميع، /);
  });
});
