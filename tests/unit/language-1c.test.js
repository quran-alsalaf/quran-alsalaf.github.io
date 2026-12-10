// «اللغات» الجلسة ١ج (٢٠٢٦-١٢-١٠): بقية الواجهة بالإنجليزية — «عن التطبيق»، والأسئلة الشائعة، و«المساعدة
// والتواصل» برسالة واتساب الجاهزة بالإنجليزية والرقم نفسه، ومشاركة التطبيق، ونصوص الإشعارات والويدجت التي
// تكتبها الصفحة لأندرويد. والعربية كما هي.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import en from '../../src/i18n/en.js';
import { setLang, t } from '../../src/lib/i18n.js';
import { FAQ, faqFor } from '../../src/lib/faq.js';
import * as F from '../../src/lib/feedback.js';
import * as H from '../../src/lib/hifz.js';
import * as K from '../../src/lib/khatma.js';
import * as R from '../../src/lib/reminders.js';
import * as T from '../../src/lib/tadabbur.js';
import * as V from '../../src/lib/review.js';
import * as W from '../../src/lib/widgets.js';

const load = (f) => JSON.parse(readFileSync(`public/data/${f}.json`, 'utf8'));
const Q = { ...load('quran'), qcf: load('qcf4') };
const QM = { ...Q, memos: load('memos') };
const at = (s, a) => Q.verses.findIndex((v) => v.s === s && v.a === a);
const LAST = Q.verses.length - 1;
const ARABIC = /[؀-ۿ]/;
const time = (h, m = 0, day = '2026-11-20') => {
  const [y, mo, d] = day.split('-').map(Number);
  return new Date(y, mo - 1, d, h, m);
};

beforeEach(() => localStorage.clear());
afterEach(() => {
  setLang('ar');
  localStorage.clear();
});

// النصوص المكتوبة لـ t('…') في ملف
const literals = (file) => [...readFileSync(file, 'utf8').matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]);

describe('كل نص في هذه الشاشات له ترجمة', () => {
  it('«عن التطبيق» و«المساعدة والتواصل» والتذكير والويدجت', () => {
    const files = ['src/components/AboutPage.jsx', 'src/components/ContactPage.jsx', 'src/lib/feedback.js', 'src/lib/reminders.js', 'src/lib/widgets.js'];
    for (const f of files) for (const s of literals(f)) if (ARABIC.test(s)) expect(en[s], `${f}: ${s}`).toBeTruthy();
    const about = readFileSync('src/components/AboutPage.jsx', 'utf8');
    const consts = [...about.matchAll(/export const ABOUT_\w+ =\s*'([^']+)'/g)].map((m) => m[1]);
    // ومعها منذ «اللغات» ٢ مصدر ترجمة المعاني (ABOUT_TRANSLATION)
    expect(consts).toHaveLength(4);
    for (const s of [...consts, F.CONTACT_NOTE, F.SHARE_TEXT]) expect(en[s], s).toBeTruthy();
  });

  it('الأسئلة الشائعة كلها: عناوين الأقسام والأسئلة والأجوبة', () => {
    for (const s of FAQ) {
      expect(en[s.title], s.title).toBeTruthy();
      for (const i of s.items) {
        expect(en[i.q], i.q).toBeTruthy();
        expect(en[i.a], i.a).toBeTruthy();
        expect(en[i.q].endsWith('?'), en[i.q]).toBe(true);
      }
    }
  });
});

describe('الأسئلة الشائعة بالإنجليزية', () => {
  // أسماء الأماكن بين “” وأجزاء المسارات بـ«→» موجودة في الواجهة الإنجليزية حرفًا بحرف
  const UI = new Set(Object.values(en));
  function places(a) {
    const quoted = [...a.matchAll(/“([^”]+)”/g)].map((m) => m[1]);
    const path = a.includes('→')
      ? a
          .split(/[.:]/)
          .filter((p) => p.includes('→'))
          .flatMap((p) => p.split('→'))
          .map((p) => p.trim().replace(/^(?:afterwards from|You'll find it in|From) /, ''))
          .filter((p) => p && !p.includes('“'))
      : [];
    return [...quoted, ...path];
  }
  const WIDGETS = new Set(['My khatma today', 'Verse of the day']); // اسما الويدجتين في أندرويد (res/values-en)

  it('كل اسم مكان في الأجوبة موجود في الواجهة الإنجليزية', () => {
    const names = FAQ.flatMap((s) => s.items.flatMap((i) => [...places(en[i.a]), ...places(en[i.q])]));
    expect(names).toEqual(expect.arrayContaining(['Preferences', 'Riwayah', 'Backup', 'App guide', 'Edit plan', 'Reflection', 'Listen']));
    for (const n of names) expect(UI.has(n) || WIDGETS.has(n), n).toBe(true);
  });

  it('تظهر بالإنجليزية بأقسامها، وأسئلة التطبيق الأصلي فيه وحده', () => {
    setLang('en');
    const web = faqFor(false).map((s) => ({ title: t(s.title), items: s.items.map((i) => t(i.q)) }));
    expect(web.map((s) => s.title)).toEqual(['Reading and the Mushaf', 'Listening', 'Khatma and memorization', 'My data', 'General']);
    for (const s of web) for (const q of s.items) expect(ARABIC.test(q)).toBe(false);
    expect(faqFor(true).flatMap((s) => s.items)).toHaveLength(23);
  });
});

describe('التواصل والمشاركة بالإنجليزية', () => {
  const info = { native: true, version: '1.0', manufacturer: 'Samsung', model: 'SM-S918B', android: '14', riwayah: 'warsh' };

  it('بالعربية كما كان', () => {
    expect(F.contactInfo(info)).toBe('قرآن السلف 1.0 (أندرويد 14 · Samsung SM-S918B) · رواية ورش');
    expect(F.contactMessage({ native: false })).toBe('السلام عليكم،\n\n\n—\nقرآن السلف (الموقع) · رواية حفص');
  });

  it('الرسالة الجاهزة وسطر المعلومات بالإنجليزية، والرقم نفسه', () => {
    setLang('en');
    expect(F.contactInfo(info)).toBe('Quran AlSalaf 1.0 (Android 14 · Samsung SM-S918B) · Riwayah: Warsh');
    const msg = F.contactMessage({ native: false });
    expect(msg).toBe('Assalamu alaikum,\n\n\n—\nQuran AlSalaf (Website) · Riwayah: Hafs');
    expect(ARABIC.test(msg)).toBe(false);
    expect(F.whatsappUrl(msg)).toMatch(/^https:\/\/wa\.me\/966548470724\?text=/);
  });

  it('نص مشاركة التطبيق بالإنجليزية', () => {
    setLang('en');
    expect(F.shareMessage(false)).toBe('Quran AlSalaf — the Mushaf, following the way of the Salaf in receiving the Quran.\nhttps://quran-alsalaf.github.io/');
  });
});

describe('الإشعارات بالإنجليزية', () => {
  it('الورد: صفحات أو صفحة', () => {
    setLang('en');
    const k = { ...K.startWird('days', 30, '2026-11-20'), reminder: '20:00' };
    const [first] = R.reminderItems('wird', k, null, time(9));
    expect(first.title).toBe('Time for your daily reading');
    expect(first.body).toMatch(/^Portion 1 of 30, pages 1–\d+$/);
    const one = { ...K.startWird('pages', 1, '2026-11-20'), reminder: '20:00' };
    expect(R.reminderItems('wird', one, null, time(9))[0].body).toBe('Portion 1 of 604, page 1');
  });

  it('الحفظ: الخطوات بـ«and»', () => {
    const k = H.startHifz({ dir: 'forward', start: at(19, 1), end: LAST, known: true, lines: 15, near: 3, far: 'hizb', reminder: '17:00' }, '2026-11-20');
    setLang('en');
    expect(R.reminderItems('hifz', k, Q, time(9))[0]).toMatchObject({ title: 'Time to memorize', body: 'Today: Long-term revision and Memorize the portion' });
    H.completeHifz(Q, '2026-11-20');
    const items = R.reminderItems('hifz', H.readHifz(), Q, time(12));
    expect(items[0].body).toBe('Still left today: Long-term revision and Recent revision');
    expect(items[1].body).toBe('Today: Long-term revision, Recent revision, and Memorize the portion');
  });

  it('المراجعة والتدبر', () => {
    setLang('en');
    const rv = V.startReview(Q, { dir: 'forward', start: 0, end: LAST, mode: 'unit', unit: 'juz', reminder: '06:00' }, '2026-11-20');
    expect(R.reminderItems('review', rv, Q, time(5))[0]).toMatchObject({ title: 'Time to revise', body: 'Revision 1 of 30, Juz 1' });
    const td = T.startTadabbur(QM, { dir: 'reverse', start: at(114, 1), end: at(112, 1), mode: 'count', per: 1, reminder: '06:00' }, '2026-11-20');
    expect(R.reminderItems('tadabbur', td, QM, time(5))[0]).toMatchObject({
      title: 'Time to reflect',
      body: 'Cycle 1 of 1, Day 1 of 3: Tafsir and word meanings, Al-Ikhlas 1 – An-Nas 6',
    });
  });
});

describe('ويدجت «ختمتي اليوم» بالإنجليزية', () => {
  const now = (h = 9) => new Date(2026, 10, 21, h, 0);

  it('سطر الورد وسطر التدبر ورسائل الإتمام', () => {
    setLang('en');
    const k = K.startWird('pages', 1, '2026-11-21');
    expect(W.wirdDay(k, '2026-11-21').line).toBe('Portion 1 of 604 · p. 1');
    const k2 = K.startWird('days', 30, '2026-11-21');
    expect(W.wirdDay(k2, '2026-11-21').line).toMatch(/^Portion 1 of 30 · pp\. 1–\d+$/);
    expect(W.wirdDay({ ...k2, finished: '2026-11-21' }, '2026-11-22').line).toBe('You completed the khatma, may Allah accept it from you');
    const td = T.startTadabbur(QM, { dir: 'reverse', start: at(114, 1), end: at(112, 1), mode: 'count', per: 1 }, '2026-11-21');
    expect(W.tadabburDay(QM, td, '2026-11-21').line).toBe('Day 1 of 3: Tafsir and word meanings');
  });

  it('خطوات الحفظ بأسمائها الإنجليزية، وتُرسل لغة الواجهة مع الحال', () => {
    H.startHifz({ dir: 'forward', start: at(19, 1), end: LAST, known: true, lines: 15, near: 3, far: 'hizb' }, '2026-11-21');
    setLang('en');
    const day = W.hifzDay(Q, H.readHifz(), '2026-11-21');
    expect(day.steps.map((s) => s.name)).toEqual(['Long-term revision', 'Memorize the portion']);
    const days = W.widgetDays({ hifz: H.readHifz(), quran: Q, now: now() });
    for (const d of days.slice(0, 3)) for (const s of d.hifz.steps) expect(ARABIC.test(s.name)).toBe(false);
  });
});
