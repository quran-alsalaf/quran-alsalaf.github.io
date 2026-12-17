// ويدجت «ختمتي اليوم» (تطبيق أندرويد، الجلسة ٣ ج ١): حال كل يوم من الأيام المرسلة — سطر الورد وشريطه وعلامة
// إتمامه، وخطوات الحفظ وما أُتمّ منها، وبلا ختمة — والإرسال إلى أندرويد وحده — src/lib/widgets.js
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import * as H from '../../src/lib/hifz.js';
import * as K from '../../src/lib/khatma.js';
import * as W from '../../src/lib/widgets.js';
import * as V from '../../src/lib/review.js';
import * as T from '../../src/lib/tadabbur.js';
import * as HT from '../../src/lib/hifzTadabbur.js';

const load = (f) => JSON.parse(readFileSync(`public/data/${f}.json`, 'utf8'));
const Q = { ...load('quran'), qcf: load('qcf4') };
const at = (s, a) => Q.verses.findIndex((v) => v.s === s && v.a === a);
const LAST = Q.verses.length - 1;
const now = (h = 10, day = '2026-11-21') => {
  const [y, mo, d] = day.split('-').map(Number);
  return new Date(y, mo - 1, d, h, 0);
};

beforeEach(() => localStorage.clear());

describe('بلا ختمة', () => {
  it('لا أيام، فيظهر «ابدأ ختمة»', () => {
    expect(W.widgetDays({ wird: null, hifz: null, quran: Q, now: now() })).toEqual([]);
  });
});

describe('ختمة الورد', () => {
  it('ثلاثون يومًا من اليوم، بسطر الورد الحالي وشريط ما أُنجز', () => {
    const k = K.startWird('days', 30, '2026-11-21');
    const days = W.widgetDays({ wird: k, hifz: null, quran: Q, now: now() });
    expect(days).toHaveLength(W.WIDGET_DAYS);
    expect(days[0]).toEqual({
      day: '2026-11-21',
      wird: { line: 'الورد ١ من ٣٠ · من ص ١ إلى ٢٠', percent: 0, done: false },
      hifz: null,
      hifzTadabbur: null,
      tadabbur: null,
      review: null,
    });
    expect(days.at(-1).day).toBe('2026-12-20');
    // الورد يتبع الإنجاز لا التاريخ: من لم يقرأ يبقى عليه الورد نفسه
    expect(new Set(days.map((d) => d.wird.line)).size).toBe(1);
  });

  it('أتمّ ورد اليوم: اليوم بالورد الذي أتمّه وعلامته، والغد بالورد التالي', () => {
    K.startWird('days', 30, '2026-11-21');
    K.completeWird('2026-11-21');
    const days = W.widgetDays({ wird: K.readWird(), hifz: null, quran: Q, now: now(22) });
    expect(days[0].wird).toEqual({ line: 'الورد ١ من ٣٠ · من ص ١ إلى ٢٠', percent: 3, done: true });
    expect(days[1].wird).toEqual({ line: 'الورد ٢ من ٣٠ · من ص ٢١ إلى ٤٠', percent: 3, done: false });
  });

  it('ورد من صفحة واحدة: «ص ٥»', () => {
    const k = K.startWird('pages', 1, '2026-11-21');
    expect(W.wirdDay(k, '2026-11-21').line).toBe('الورد ١ من ٦٠٤ · ص ١');
  });

  it('خُتمت: «أتممت الختمة» بلا شريط', () => {
    const k = { ...K.startWird('days', 30, '2026-11-21'), finished: '2026-11-21' };
    expect(W.wirdDay(k, '2026-11-22')).toEqual({ finished: true, line: 'أتممت الختمة، تقبل الله منك' });
  });
});

describe('ختمة الحفظ', () => {
  // من مريم، وما قبلها محفوظ: فيها مراجعة بعيدة من أول يوم، والقريبة تبدأ بعد أول ورد
  const start = () => H.startHifz({ dir: 'forward', start: at(19, 1), end: LAST, known: true, lines: 15, near: 3, far: 'hizb' }, '2026-11-21');

  it('خطوات اليوم بترتيبها، ولا شيء منها مُتمّ', () => {
    const days = W.widgetDays({ wird: null, hifz: start(), quran: Q, now: now() });
    expect(days[0].hifz).toEqual({
      steps: [
        { name: 'المراجعة البعيدة', done: false },
        { name: 'حفظ الورد', done: false },
      ],
      done: false,
    });
  });

  it('ما أُتمّ اليوم بعلامته، والغد بخطواته كلها غير متمّة', () => {
    start();
    H.completeHifz(Q, '2026-11-21');
    const days = W.widgetDays({ wird: null, hifz: H.readHifz(), quran: Q, now: now(12) });
    expect(days[0].hifz.steps).toEqual([
      { name: 'المراجعة البعيدة', done: false },
      { name: 'المراجعة القريبة', done: false },
      { name: 'حفظ الورد', done: true },
    ]);
    expect(days[0].hifz.done).toBe(false);
    expect(days[1].hifz.steps.every((s) => !s.done)).toBe(true);
  });

  it('أتمّ الخطوات كلها: علامة الختمة', () => {
    start();
    H.completeReview(Q, 'far', '2026-11-21');
    H.completeHifz(Q, '2026-11-21');
    H.completeReview(Q, 'near', '2026-11-21');
    expect(W.hifzDay(Q, H.readHifz(), '2026-11-21').done).toBe(true);
  });

  it('الختمتان معًا في اليوم نفسه', () => {
    const wird = K.startWird('days', 30, '2026-11-21');
    const days = W.widgetDays({ wird, hifz: start(), quran: Q, now: now() });
    expect(days[0].wird.line).toBe('الورد ١ من ٣٠ · من ص ١ إلى ٢٠');
    expect(days[0].hifz.steps).toHaveLength(2);
  });

  it('خُتمت: «أتممت ختمة الحفظ»', () => {
    expect(W.hifzDay(Q, { ...start(), finished: '2026-11-21' }, '2026-11-21')).toEqual({ finished: true, line: 'أتممت ختمة الحفظ، تقبل الله منك' });
  });
});

describe('الألوان', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('style');
    delete document.documentElement.dataset.theme;
  });

  it('ألوان التطبيق الحالية، والافتراضية إن لم تُوضع', () => {
    expect(W.widgetTheme()).toEqual({ bg: '#F5EDDC', ink: '#2E2A24', accent: '#8A6110', accentText: '#8A6110', dark: false });
    const root = document.documentElement;
    root.style.setProperty('--bg', '#2B2B2E');
    root.style.setProperty('--ink', '#E8E6E1');
    root.style.setProperty('--accent', '#5CB4EE');
    root.style.setProperty('--accent-text', '#6ABBEF');
    root.dataset.theme = 'dark';
    expect(W.widgetTheme()).toEqual({ bg: '#2B2B2E', ink: '#E8E6E1', accent: '#5CB4EE', accentText: '#6ABBEF', dark: true });
  });
});

describe('في الموقع', () => {
  it('لا يُرسل شيء (لا ويدجت في المتصفح)', () => {
    expect(W.widgetsAvailable()).toBe(false);
    expect(() => W.syncWidgets({ wird: K.startWird('days', 30, '2026-11-21'), hifz: null, hafs: Q })).not.toThrow();
  });
});

describe('الإرسال إلى أندرويد', () => {
  it('يُرسل حال الأيام والألوان، ولا يعيد إرسال الحال نفسها، وينتظر مصحف حفص لختمة الحفظ', async () => {
    const calls = [];
    vi.resetModules();
    vi.doMock('@capacitor/core', async (orig) => {
      const real = await orig();
      const plugin = { setKhatma: (args) => (calls.push(args), Promise.resolve()) };
      return { ...real, Capacitor: { ...real.Capacitor, isNativePlatform: () => true, getPlatform: () => 'android' }, registerPlugin: () => plugin };
    });
    const N = await import('../../src/lib/widgets.js');
    const K2 = await import('../../src/lib/khatma.js');
    const H2 = await import('../../src/lib/hifz.js');
    const theme = { bg: '#FFFFFF', ink: '#323235', accent: '#0A6FAD', accentText: '#0A6FAD', dark: false };
    const wird = K2.startWird('days', 30, '2026-11-21');

    N.syncWidgets({ wird, hifz: null, hafs: null, now: now(), theme });
    expect(calls).toHaveLength(1);
    expect(calls[0].data.theme).toEqual(theme);
    expect(calls[0].data.days).toHaveLength(N.WIDGET_DAYS);
    expect(calls[0].data.days[0].wird.done).toBe(false);

    N.syncWidgets({ wird, hifz: null, hafs: null, now: now(), theme });
    expect(calls).toHaveLength(1);

    // تغيّر لون التطبيق: يُرسل من جديد
    N.syncWidgets({ wird, hifz: null, hafs: null, now: now(), theme: { ...theme, accent: '#2A7350' } });
    expect(calls).toHaveLength(2);

    // ختمة حفظ ومصحف حفص لم يُحمَّل بعد: ينتظره
    const hifz = H2.startHifz({ dir: 'forward', start: at(19, 1), end: LAST, known: true, lines: 15, near: 3, far: 'hizb' }, '2026-11-21');
    N.syncWidgets({ wird, hifz, hafs: null, now: now(), theme });
    expect(calls).toHaveLength(2);
    N.syncWidgets({ wird, hifz, hafs: Q, now: now(), theme });
    expect(calls).toHaveLength(3);
    expect(calls[2].data.days[0].hifz.steps[0].name).toBe('المراجعة البعيدة');

    // لا ختمة: أيام فارغة («ابدأ ختمة»)
    N.syncWidgets({ wird: null, hifz: null, hafs: Q, now: now(), theme });
    expect(calls.at(-1).data.days).toEqual([]);
    vi.doUnmock('@capacitor/core');
  });
});

// ---------- ويدجت لكل الختمات (الجلسة ٦، ٢٠٢٦-١٢-٠٩) ----------
const QM = { ...Q, memos: load('memos') };

describe('ختمة المراجعة', () => {
  // من الناس إلى الملك، جزء كل يوم: الجزء ٣٠ ثم الجزء ٢٩
  const review = () => V.startReview(Q, { dir: 'reverse', start: at(114, 1), end: at(67, 1), mode: 'unit', unit: 'juz' }, '2026-11-21');

  it('سطر المراجعة الحالية', () => {
    const days = W.widgetDays({ review: review(), quran: Q, now: now() });
    expect(days).toHaveLength(W.WIDGET_DAYS);
    expect(days[0].review).toEqual({ line: 'المراجعة ١ من ٢ · الجزء ٣٠', done: false });
    expect(days[0].wird).toBe(null);
  });

  it('راجع اليوم: «أتممت مراجعة اليوم» وعلامته، والغد بالمراجعة التالية', () => {
    review();
    V.completeReviewDay(Q, '2026-11-21');
    const days = W.widgetDays({ review: V.readReview(), quran: Q, now: now(22) });
    expect(days[0].review).toEqual({ line: 'أتممت مراجعة اليوم', done: true });
    expect(days[1].review).toEqual({ line: 'المراجعة ٢ من ٢ · الجزء ٢٩', done: false });
  });

  it('خُتمت: «أتممت ختمة المراجعة»', () => {
    const k = { ...review(), finished: '2026-11-21' };
    expect(W.reviewDay(Q, k, '2026-11-22')).toEqual({ finished: true, line: 'أتممت ختمة المراجعة، تقبل الله منك' });
  });

  it('بلا مصحف حفص: لا سطر', () => {
    expect(W.widgetDays({ review: review(), quran: null, now: now() })[0].review).toBe(null);
  });
});

describe('ختمة التدبر', () => {
  // من الناس إلى الإخلاص: مقرر واحد، دورة من ثلاثة أيام
  const tadabbur = () => T.startTadabbur(QM, { dir: 'reverse', start: at(114, 1), end: at(112, 1), mode: 'count', per: 1 }, '2026-11-21');

  it('«اليوم ١ من ٣: التفسير ومعاني الكلمات»، وجزء منه لا يكفي لعلامته', () => {
    tadabbur();
    expect(W.tadabburDay(QM, T.readTadabbur(), '2026-11-21')).toEqual({ line: 'اليوم ١ من ٣: التفسير ومعاني الكلمات', done: false });
    T.completeTadabbur(QM, 'tafsir', '2026-11-21');
    expect(W.tadabburDay(QM, T.readTadabbur(), '2026-11-21').done).toBe(false);
  });

  it('أتمّ يومه: «أتممت تدبر اليوم»، والغد باليوم التالي', () => {
    tadabbur();
    T.completeTadabbur(QM, 'tafsir', '2026-11-21');
    T.completeTadabbur(QM, 'meanings', '2026-11-21');
    const days = W.widgetDays({ tadabbur: T.readTadabbur(), quran: QM, now: now(22) });
    expect(days[0].tadabbur).toEqual({ line: 'أتممت تدبر اليوم', done: true });
    expect(days[1].tadabbur).toEqual({ line: 'اليوم ٢ من ٣: الفوائد', done: false });
  });

  it('خُتمت: «أتممت ختمة التدبر»', () => {
    const k = { ...tadabbur(), finished: '2026-11-21' };
    expect(W.tadabburDay(QM, k, '2026-11-22')).toEqual({ finished: true, line: 'أتممت ختمة التدبر، تقبل الله منك' });
  });
});

describe('ختمة الحفظ والتدبر', () => {
  const ht = () => HT.startHifzTadabbur(QM, { dir: 'forward', start: 0, end: LAST, mode: 'count', per: 1 }, '2026-11-21');

  it('«اليوم ١ من ٧: الحفظ والتسميع»، وبعد إتمامه «أتممت يومك» والغد بالتفسير', () => {
    ht();
    expect(W.hifzTadabburDay(QM, HT.readHifzTadabbur(), '2026-11-21')).toEqual({ line: 'اليوم ١ من ٧: الحفظ والتسميع', done: false });
    HT.completeHifzTadabbur(QM, 'hifz', '2026-11-21');
    const days = W.widgetDays({ hifzTadabbur: HT.readHifzTadabbur(), quran: QM, now: now(22) });
    expect(days[0].hifzTadabbur).toEqual({ line: 'أتممت يومك', done: true });
    expect(days[1].hifzTadabbur).toEqual({ line: 'اليوم ٢ من ٧: التفسير', done: false });
  });

  it('خُتمت: «أتممت ختمة الحفظ والتدبر»', () => {
    const k = { ...ht(), finished: '2026-11-21' };
    expect(W.hifzTadabburDay(QM, k, '2026-11-22')).toEqual({ finished: true, line: 'أتممت ختمة الحفظ والتدبر، تقبل الله منك' });
  });
});

describe('ثلاث ختمات معًا', () => {
  it('الورد والحفظ والتدبر: كلٌّ بسطره في اليوم نفسه', () => {
    const wird = K.startWird('days', 30, '2026-11-21');
    const hifz = H.startHifz({ dir: 'forward', start: at(19, 1), end: LAST, known: true, lines: 15, near: 3, far: 'hizb' }, '2026-11-21');
    const tadabbur = T.startTadabbur(QM, { dir: 'reverse', start: at(114, 1), end: at(112, 1), mode: 'count', per: 1 }, '2026-11-21');
    const [d] = W.widgetDays({ wird, hifz, tadabbur, quran: QM, now: now() });
    expect(d.wird.line).toBe('الورد ١ من ٣٠ · من ص ١ إلى ٢٠');
    expect(d.hifz.steps.map((x) => x.name)).toEqual(['المراجعة البعيدة', 'حفظ الورد']);
    expect(d.tadabbur.line).toBe('اليوم ١ من ٣: التفسير ومعاني الكلمات');
    expect(d.review).toBe(null);
    expect(d.hifzTadabbur).toBe(null);
  });
});
