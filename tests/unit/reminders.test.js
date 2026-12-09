// تذكير الختمة اليومي (تطبيق أندرويد، الجلسة ٣ أ): أيام الإشعارات ونصوصها، وتخطّي يومٍ أُتمّ فيه ما عليه،
// وأن تغيير التذكير لا يمسّ الخطة — src/lib/reminders.js
import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as H from '../../src/lib/hifz.js';
import * as K from '../../src/lib/khatma.js';
import * as R from '../../src/lib/reminders.js';
import * as V from '../../src/lib/review.js';
import * as T from '../../src/lib/tadabbur.js';
import * as HT from '../../src/lib/hifzTadabbur.js';

const load = (f) => JSON.parse(readFileSync(`public/data/${f}.json`, 'utf8'));
const Q = { ...load('quran'), qcf: load('qcf4') };
const at = (s, a) => Q.verses.findIndex((v) => v.s === s && v.a === a);
const LAST = Q.verses.length - 1;

beforeEach(() => localStorage.clear());
// وقت محلي في يوم الاختبار
const time = (h, m = 0, day = '2026-11-20') => {
  const [y, mo, d] = day.split('-').map(Number);
  return new Date(y, mo - 1, d, h, m);
};

describe('الوقت', () => {
  it('«HH:MM» صحيح أو لا', () => {
    expect(R.isTime('20:00')).toBe(true);
    expect(R.isTime('05:30')).toBe(true);
    expect(R.isTime('5:30')).toBe(false);
    expect(R.isTime('24:00')).toBe(false);
    expect(R.isTime(null)).toBe(false);
  });

  it('يُعرض بنظام ١٢ ساعة بالأرقام العربية', () => {
    expect(R.timeText('20:00')).toBe('٨:٠٠ م');
    expect(R.timeText('05:30')).toBe('٥:٣٠ ص');
    expect(R.timeText('00:05')).toBe('١٢:٠٥ ص');
    expect(R.timeText('12:15')).toBe('١٢:١٥ م');
  });

  it('ملغى افتراضيًّا: الختمة الجديدة بلا تذكير', () => {
    expect(K.startWird('days', 30, '2026-11-20').reminder).toBe(null);
    expect(H.startHifz({ dir: 'forward', start: 0, end: LAST, known: true, lines: 15, near: 3, far: 'hizb' }, '2026-11-20').reminder).toBe(null);
  });
});

describe('ختمة الورد', () => {
  it('بلا تذكير: لا إشعارات', () => {
    const k = K.startWird('days', 30, '2026-11-20');
    expect(R.reminderItems('wird', k, null, time(10))).toEqual([]);
  });

  it('قبل الوقت: من اليوم، ثلاثون يومًا متتابعة بالوقت نفسه ونص الورد الحالي', () => {
    const k = K.startWird('days', 30, '2026-11-20', '20:30');
    const items = R.reminderItems('wird', k, null, time(10));
    expect(items).toHaveLength(R.REMINDER_DAYS);
    expect(items[0]).toEqual({ day: '2026-11-20', time: '20:30', title: 'حان وقت وردك', body: 'الورد ١ من ٣٠، من الصفحة ١ إلى ٢٠' });
    expect(items[1].day).toBe('2026-11-21');
    expect(items.at(-1).day).toBe('2026-12-19');
    // الورد يتبع الإنجاز لا التاريخ: من لم يقرأ يبقى عليه الورد نفسه
    expect(new Set(items.map((x) => x.body)).size).toBe(1);
  });

  it('بعد الوقت: من الغد', () => {
    const k = K.startWird('days', 30, '2026-11-20', '20:30');
    expect(R.reminderItems('wird', k, null, time(20, 30))[0].day).toBe('2026-11-21');
    expect(R.reminderItems('wird', k, null, time(20, 29))[0].day).toBe('2026-11-20');
  });

  it('أتمّ ورده قبل الوقت: لا إشعار اليوم، ومن الغد بالورد التالي', () => {
    K.startWird('days', 30, '2026-11-20', '20:30');
    K.completeWird('2026-11-20');
    const k = K.readWird();
    const items = R.reminderItems('wird', k, null, time(9));
    expect(items[0].day).toBe('2026-11-21');
    expect(items[0].body).toBe('الورد ٢ من ٣٠، من الصفحة ٢١ إلى ٤٠');
    expect(R.doneToday('wird', k, null, time(9))).toBe(true);
    expect(R.doneToday('wird', k, null, time(9, 0, '2026-11-21'))).toBe(false);
  });

  it('ورد من صفحة واحدة: «الصفحة ٥»', () => {
    const k = K.startWird('pages', 1, '2026-11-20', '05:00');
    expect(R.wirdText(k, '2026-11-20').body).toBe('الورد ١ من ٦٠٤، الصفحة ١');
  });

  it('بعد الختم: لا إشعارات', () => {
    K.startWird('days', 1, '2026-11-20', '20:30');
    K.completeWird('2026-11-20');
    expect(R.reminderItems('wird', K.readWird(), null, time(9))).toEqual([]);
    expect(R.doneToday('wird', K.readWird(), null, time(9))).toBe(true);
  });
});

describe('ختمة الحفظ', () => {
  // من مريم، وما قبلها محفوظ: فيها مراجعة بعيدة من أول يوم، والقريبة تبدأ بعد أول ورد
  const start = (reminder = '17:00') =>
    H.startHifz({ dir: 'forward', start: at(19, 1), end: LAST, known: true, lines: 15, near: 3, far: 'hizb', reminder }, '2026-11-20');

  it('بلا عمل اليوم: «عليك اليوم» بخطواته كلها', () => {
    const k = start();
    const items = R.reminderItems('hifz', k, Q, time(9));
    expect(items).toHaveLength(R.REMINDER_DAYS);
    expect(items[0]).toEqual({ day: '2026-11-20', time: '17:00', title: 'حان وقت الحفظ', body: 'عليك اليوم: المراجعة البعيدة وحفظ الورد' });
  });

  it('أتمّ بعض الخطوات: «بقي عليك اليوم» بما بقي، والغد بالخطوات كلها (ومعها المراجعة القريبة)', () => {
    start();
    H.completeHifz(Q, '2026-11-20');
    const items = R.reminderItems('hifz', H.readHifz(), Q, time(12));
    expect(items[0].day).toBe('2026-11-20');
    expect(items[0].body).toBe('بقي عليك اليوم: المراجعة البعيدة والمراجعة القريبة');
    expect(items[1].body).toBe('عليك اليوم: المراجعة البعيدة، والمراجعة القريبة، وحفظ الورد');
  });

  it('أتمّ خطوات اليوم كلها: لا إشعار اليوم، ومن الغد', () => {
    start();
    H.completeReview(Q, 'far', '2026-11-20');
    H.completeHifz(Q, '2026-11-20');
    H.completeReview(Q, 'near', '2026-11-20');
    const k = H.readHifz();
    expect(R.doneToday('hifz', k, Q, time(12))).toBe(true);
    expect(R.reminderItems('hifz', k, Q, time(12))[0].day).toBe('2026-11-21');
  });

  it('بلا مصحف حفص بعد (لم يُحمَّل): لا شيء', () => {
    expect(R.reminderItems('hifz', start(), null, time(9))).toEqual([]);
  });
});

describe('ختمة المراجعة', () => {
  // من الناس إلى الملك، جزء كل يوم: الجزء ٣٠ ثم الجزء ٢٩
  const review = (reminder) =>
    V.startReview(Q, { dir: 'reverse', start: at(114, 1), end: at(67, 1), mode: 'unit', unit: 'juz', reminder }, '2026-11-20');

  it('بلا تذكير: لا إشعارات', () => {
    expect(R.reminderItems('review', review(null), Q, time(10))).toEqual([]);
  });

  it('قبل الوقت: من اليوم، بنص المراجعة الحالية', () => {
    const items = R.reminderItems('review', review('06:00'), Q, time(5));
    expect(items).toHaveLength(R.REMINDER_DAYS);
    expect(items[0]).toEqual({ day: '2026-11-20', time: '06:00', title: 'حان وقت المراجعة', body: 'المراجعة ١ من ٢، الجزء ٣٠' });
  });

  it('راجع اليوم: لا إشعار اليوم، ومن الغد بالمراجعة التالية', () => {
    review('20:00');
    V.completeReviewDay(Q, '2026-11-20');
    const items = R.reminderItems('review', V.readReview(), Q, time(10));
    expect(items[0].day).toBe('2026-11-21');
    expect(items[0].body).toBe('المراجعة ٢ من ٢، الجزء ٢٩');
    expect(R.doneToday('review', V.readReview(), Q, time(10))).toBe(true);
  });
});

describe('ختمة التدبر', () => {
  // من الناس إلى الإخلاص: مقرر واحد (الإخلاص–الناس)، دورة واحدة من ثلاثة أيام
  const QM = { ...Q, memos: load('memos') };
  const tadabbur = (reminder) =>
    T.startTadabbur(QM, { dir: 'reverse', start: at(114, 1), end: at(112, 1), mode: 'count', per: 1, reminder }, '2026-11-20');

  it('قبل الوقت: من اليوم، بالدورة واليوم ومقداره', () => {
    const items = R.reminderItems('tadabbur', tadabbur('06:00'), QM, time(5));
    expect(items).toHaveLength(R.REMINDER_DAYS);
    expect(items[0]).toEqual({
      day: '2026-11-20',
      time: '06:00',
      title: 'حان وقت التدبر',
      body: 'الدورة ١ من ١، اليوم ١ من ٣: التفسير ومعاني الكلمات، الإخلاص ١ – الناس ٦',
    });
  });

  it('جزء من اليوم الأول لا يكفي: يبقى إشعار اليوم؛ وبعد إتمامه فمن الغد باليوم التالي', () => {
    tadabbur('20:00');
    T.completeTadabbur(QM, 'tafsir', '2026-11-20');
    expect(R.doneToday('tadabbur', T.readTadabbur(), QM, time(10))).toBe(false);
    expect(R.reminderItems('tadabbur', T.readTadabbur(), QM, time(10))[0].day).toBe('2026-11-20');
    T.completeTadabbur(QM, 'meanings', '2026-11-20');
    const items = R.reminderItems('tadabbur', T.readTadabbur(), QM, time(10));
    expect(items[0].day).toBe('2026-11-21');
    expect(items[0].body).toBe('الدورة ١ من ١، اليوم ٢ من ٣: الفوائد، الإخلاص ١ – الناس ٦');
    expect(R.doneToday('tadabbur', T.readTadabbur(), QM, time(10))).toBe(true);
  });
});

describe('تغيير التذكير', () => {
  it('لا يمسّ خطة الورد ولا تقدّمها', () => {
    K.startWird('days', 30, '2026-11-18');
    K.completeWird('2026-11-18');
    const before = K.readWird();
    K.setReminder('wird', '06:15');
    expect(K.readWird()).toEqual({ ...before, reminder: '06:15' });
    K.setReminder('wird', null);
    expect(K.readWird()).toEqual({ ...before, reminder: null });
  });

  it('ولا خطة الحفظ، ولا الختمة الأخرى', () => {
    K.startWird('days', 30, '2026-11-18', '20:00');
    H.startHifz({ dir: 'forward', start: 0, end: LAST, known: true, lines: 15, near: 3, far: 'hizb' }, '2026-11-18');
    const before = H.readHifz();
    K.setReminder('hifz', '17:45');
    expect(H.readHifz()).toEqual({ ...before, reminder: '17:45' });
    expect(K.readWird().reminder).toBe('20:00');
  });

  it('في الموقع: لا تذكير، ولا يُرسل شيء', () => {
    expect(R.remindersAvailable()).toBe(false);
    expect(() => R.syncReminders({ wird: K.startWird('days', 30, '2026-11-20', '20:00'), hifz: null, hafs: Q })).not.toThrow();
  });
});

// ويدجت لكل الختمات (الجلسة ٦): الضغط على الإشعار أو سطر الويدجت يفتح صفحة مهمة اليوم، أو تبويب الختمة
describe('ما يفتحه الضغط', () => {
  const QM = { ...Q, memos: load('memos') };
  const DAY = '2026-11-20';

  it('الورد: صفحة الورد، وقد أتمّه أو لا ختمة: تبويب الختمة', () => {
    const wird = K.startWird('days', 30, DAY);
    expect(R.openTarget('wird', { wird }, null, DAY)).toEqual({ page: 'wird' });
    K.completeWird(DAY);
    expect(R.openTarget('wird', { wird: K.readWird() }, null, DAY)).toBe(null);
    expect(R.openTarget('wird', {}, null, DAY)).toBe(null);
    expect(R.openTarget('wird', { wird: { ...wird, finished: DAY } }, null, DAY)).toBe(null);
  });

  it('الحفظ: أول ما بقي — البعيدة ثم الحفظ (ثم القريبة لما حُفظ)، وقد أتمّها كلها: تبويب الختمة', () => {
    H.startHifz({ dir: 'forward', start: at(19, 1), end: LAST, known: true, lines: 15, near: 3, far: 'hizb' }, DAY);
    const t = () => R.openTarget('hifz', { hifz: H.readHifz() }, Q, DAY);
    expect(t()).toEqual({ page: 'hifz', kind: 'far' });
    H.completeReview(Q, 'far', DAY);
    expect(t()).toEqual({ page: 'hifz', kind: 'learn' });
    H.completeHifz(Q, DAY);
    expect(t()).toEqual({ page: 'hifz', kind: 'near' });
    H.completeReview(Q, 'near', DAY);
    expect(t()).toBe(null);
    expect(R.doneToday('hifz', H.readHifz(), Q, new Date(2026, 10, 20, 12))).toBe(true);
  });

  it('الحفظ وفيه مراجعة قريبة: بعد البعيدة', () => {
    H.startHifz({ dir: 'forward', start: at(19, 1), end: LAST, known: true, lines: 15, near: 3, far: 'hizb' }, '2026-11-19');
    H.completeReview(Q, 'far', '2026-11-19');
    H.completeHifz(Q, '2026-11-19');
    const t = () => R.openTarget('hifz', { hifz: H.readHifz() }, Q, DAY);
    expect(t()).toEqual({ page: 'hifz', kind: 'far' });
    H.completeReview(Q, 'far', DAY);
    expect(t()).toEqual({ page: 'hifz', kind: 'near' });
  });

  it('بلا مصحف حفص بعد: تبويب الختمة', () => {
    const hifz = H.startHifz({ dir: 'forward', start: 0, end: LAST, known: true, lines: 15, near: 3, far: 'hizb' }, DAY);
    expect(R.openTarget('hifz', { hifz }, null, DAY)).toBe(null);
  });

  it('المراجعة: تسميع مراجعة اليوم، وقد راجع: تبويب الختمة', () => {
    V.startReview(Q, { dir: 'reverse', start: at(114, 1), end: at(67, 1), mode: 'unit', unit: 'juz' }, DAY);
    expect(R.openTarget('review', { review: V.readReview() }, Q, DAY)).toEqual({ page: 'hifz', kind: 'review' });
    V.completeReviewDay(Q, DAY);
    expect(R.openTarget('review', { review: V.readReview() }, Q, DAY)).toBe(null);
  });

  it('التدبر: التفسير ثم المعاني في اليوم الأول، وقد أتمّه: تبويب الختمة', () => {
    T.startTadabbur(QM, { dir: 'reverse', start: at(114, 1), end: at(112, 1), mode: 'count', per: 1 }, DAY);
    const t = () => R.openTarget('tadabbur', { tadabbur: T.readTadabbur() }, QM, DAY);
    expect(t()).toEqual({ page: 'tadabbur', kind: 'tafsir' });
    T.completeTadabbur(QM, 'tafsir', DAY);
    expect(t()).toEqual({ page: 'tadabbur', kind: 'meanings' });
    T.completeTadabbur(QM, 'meanings', DAY);
    expect(t()).toBe(null);
    // الغد: يوم الفوائد
    expect(R.openTarget('tadabbur', { tadabbur: T.readTadabbur() }, QM, '2026-11-21')).toEqual({ page: 'tadabbur', kind: 'fawaid' });
  });

  it('الحفظ والتدبر: مهمة اليوم نفسها ثم الاستماع، وقد أتمّه: تبويب الختمة', () => {
    HT.startHifzTadabbur(QM, { dir: 'forward', start: 0, end: LAST, mode: 'count', per: 1 }, DAY);
    const t = (day = DAY) => R.openTarget('hifzTadabbur', { hifzTadabbur: HT.readHifzTadabbur() }, QM, day);
    expect(t()).toEqual({ page: 'ht', part: 'hifz' });
    HT.completeHifzTadabbur(QM, 'hifz', DAY);
    expect(t()).toBe(null);
    const next = '2026-11-21';
    expect(t(next)).toEqual({ page: 'ht', part: 'tafsir' });
    HT.completeHifzTadabbur(QM, 'tafsir', next);
    expect(t(next)).toEqual({ page: 'ht', part: 'listen' });
  });

  it('نوع آخر (خارج أسطر الويدجت): تبويب الختمة', () => {
    expect(R.openTarget('khatma', { wird: K.startWird('days', 30, DAY) }, Q, DAY)).toBe(null);
  });
});
