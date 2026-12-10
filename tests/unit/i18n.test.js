// لغة الواجهة (٢٠٢٦-١٢-١٠، «اللغات» الجلسة ١أ): القاموس، واختيار اللغة وحفظه، والأرقام وصيغ العدد،
// وأسماء السور والبحث بالإنجليزية، والنسخة الاحتياطية
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import en from '../../src/i18n/en.js';
import { LANG_KEY, applyLang, arDigits, getLang, hasTranslation, isRtl, num, readLang, setLang, t } from '../../src/lib/i18n.js';
import { AYAT, DAYS, countNoun, countText } from '../../src/lib/count.js';
import { juzName, suraName, suraTitle, toArabicDigits } from '../../src/data/quran.js';
import { SURA_MEANINGS_EN, SURA_NAMES_EN } from '../../src/data/suraNamesEn.js';
import { buildSearchIndex, search } from '../../src/lib/search.js';
import { BACKUP_KEYS, lastBackupText, parseBackup, restoreBackup, summarizeBackup } from '../../src/lib/backup.js';
import { bookmarkName, colorName, defaultBookmarkName } from '../../src/lib/userdata.js';
import { formatDates } from '../../src/lib/khatma.js';
import { verseLabel } from '../../src/lib/study.js';

const QURAN = JSON.parse(readFileSync('public/data/quran.json', 'utf8'));
const ARABIC = /[؀-ۿ]/;

beforeEach(() => localStorage.clear());
afterEach(() => {
  setLang('ar');
  localStorage.clear();
});

describe('القاموس الإنجليزي', () => {
  it('كل ترجمة نص إنجليزي بلا حروف عربية (إلا «اللغة» بجانب اسم الخيار ليجده من اختار الإنجليزية خطأً)', () => {
    const allowed = new Set(['لغة التطبيق']);
    for (const [ar, value] of Object.entries(en)) {
      expect(typeof value, ar).toBe('string');
      expect(value.trim(), ar).not.toBe('');
      if (!allowed.has(ar)) expect(ARABIC.test(value), `${ar} ← ${value}`).toBe(false);
    }
  });

  it('المتغيرات {…} نفسها في النص العربي وترجمته', () => {
    const vars = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const [ar, value] of Object.entries(en)) expect(vars(value), ar).toEqual(vars(ar));
  });
});

describe('t: الترجمة', () => {
  it('بالعربية يرجع النص كما هو، ويعوّض المتغيرات', () => {
    expect(getLang()).toBe('ar');
    expect(t('الإعدادات')).toBe('الإعدادات');
    expect(t('يتبقى {time}', { time: '٣ د' })).toBe('يتبقى ٣ د');
  });

  it('بالإنجليزية يترجم، ويعوّض المتغيرات، وما لا ترجمة له يبقى عربيًّا', () => {
    setLang('en');
    expect(t('الإعدادات')).toBe('Settings');
    expect(t('يتبقى {time}', { time: '3 min' })).toBe('3 min left');
    expect(t('نص لا ترجمة له')).toBe('نص لا ترجمة له');
    expect(hasTranslation('الإعدادات')).toBe(true);
    expect(hasTranslation('نص لا ترجمة له')).toBe(false);
    // متغير لم يُعطَ يبقى كما هو
    expect(t('يتبقى {time}')).toBe('{time} left');
  });
});

describe('اختيار اللغة', () => {
  it('لا اختيار قبل أن يختار المستخدم، والقيمة الغريبة كلا شيء', () => {
    expect(readLang()).toBeNull();
    localStorage.setItem(LANG_KEY, 'fr');
    expect(readLang()).toBeNull();
  });

  it('setLang يحفظ الاختيار ويقلب اتجاه الصفحة ولغتها، ويُعلم الواجهة', () => {
    let fired = 0;
    const on = () => fired++;
    window.addEventListener('hq-lang', on);
    setLang('en');
    expect(localStorage.getItem(LANG_KEY)).toBe('en');
    expect(readLang()).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('en');
    expect(isRtl()).toBe(false);
    setLang('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
    expect(fired).toBe(2);
    window.removeEventListener('hq-lang', on);
  });

  it('لغة غير معروفة لا تُقبل', () => {
    setLang('fr');
    expect(getLang()).toBe('ar');
    expect(localStorage.getItem(LANG_KEY)).toBeNull();
  });

  it('applyLang يطبّق اللغة الحالية على الصفحة', () => {
    setLang('en');
    document.documentElement.dir = 'rtl';
    applyLang();
    expect(document.documentElement.dir).toBe('ltr');
  });
});

describe('الأرقام وصيغ العدد', () => {
  it('الأرقام عربية بالعربية، ولاتينية بالإنجليزية؛ وarDigits عربية دائمًا (رقم الصفحة في ترويسة المصحف)', () => {
    expect(num(255)).toBe('٢٥٥');
    expect(toArabicDigits(12)).toBe('١٢');
    setLang('en');
    expect(num(255)).toBe('255');
    expect(toArabicDigits(12)).toBe('12');
    expect(arDigits(604)).toBe('٦٠٤');
  });

  it('المعدود بالإنجليزية: مفرد للواحد، وجمع لما سواه', () => {
    setLang('en');
    expect(countNoun(1, AYAT)).toBe('verse');
    expect(countNoun(7, AYAT)).toBe('verses');
    expect(countText(1, DAYS, String)).toBe('1 day');
    expect(countText(2, DAYS, String, true)).toBe('2 days');
    expect(countText(11, DAYS, String)).toBe('11 days');
  });

  it('والعربية كما كانت', () => {
    expect(countText(2, DAYS, String, true)).toBe('يومان');
    expect(countNoun(7, AYAT)).toBe('آيات');
  });
});

describe('أسماء السور والأجزاء', () => {
  it('١١٤ اسمًا ومعنى بالإنجليزية', () => {
    expect(SURA_NAMES_EN).toHaveLength(114);
    expect(SURA_MEANINGS_EN).toHaveLength(114);
    expect(SURA_NAMES_EN[1]).toBe('Al-Baqarah');
    expect(SURA_NAMES_EN.every((n) => n && !ARABIC.test(n))).toBe(true);
  });

  it('اسم السورة وعنوانها والجزء بلغة الواجهة', () => {
    expect(suraName(QURAN, 2)).toBe(QURAN.suras[1].name);
    expect(suraTitle(QURAN, 2)).toBe(`سورة ${QURAN.suras[1].name}`);
    expect(juzName(1)).toBe('الجزء الأول');
    setLang('en');
    expect(suraName(QURAN, 2)).toBe('Al-Baqarah');
    expect(suraTitle(QURAN, 2)).toBe('Surah Al-Baqarah');
    expect(juzName(30)).toBe('Juz 30');
    const kursi = QURAN.verses.findIndex((v) => v.s === 2 && v.a === 255);
    expect(verseLabel(QURAN, [kursi])).toMatch(/^Al-Baqarah.*255/);
  });
});

describe('البحث بالحروف اللاتينية', () => {
  const index = buildSearchIndex(QURAN);
  const ref = (q) => search(index, q).refs?.[0];

  it('اسم السورة ورقم الآية، بأشكال كتابة الاسم المعتادة', () => {
    for (const q of ['Baqarah 255', 'al-baqara 255', 'AL BAQARAH 255', 'Surah Al-Baqarah 255']) {
      expect(ref(q), q).toMatchObject({ s: 2, a: 255 });
    }
    expect(ref('Ali Imran 3')).toMatchObject({ s: 3, a: 3 });
    expect(ref('an-nas 1')).toMatchObject({ s: 114, a: 1 });
  });

  it('اسم السورة وحده يجد سورته، والقصير جدًّا لا شيء', () => {
    expect(search(index, 'kahf').suras).toEqual([18]);
    expect(search(index, 'Surah Yasin').suras).toEqual([36]);
    expect(search(index, 'fatiha').suras).toEqual([1]);
    expect(search(index, 'ka').suras).toEqual([]);
  });

  it('والبحث العربي كما كان', () => {
    expect(ref('البقرة ٢٥٥')).toMatchObject({ s: 2, a: 255 });
  });
});

describe('العلامات بالإنجليزية', () => {
  it('اسم العلامة الافتراضي، واسم اللون، وعلامة «أخطائي»', () => {
    expect(defaultBookmarkName([])).toBe('علامة ١');
    setLang('en');
    expect(defaultBookmarkName([])).toBe('Bookmark 1');
    expect(defaultBookmarkName([{ name: 'Bookmark 1' }])).toBe('Bookmark 2');
    expect(colorName(0)).not.toMatch(ARABIC);
    expect(bookmarkName({ name: 'أخطائي' })).toBe('My mistakes');
    expect(bookmarkName({ name: 'وقفت هنا' })).toBe('وقفت هنا');
  });
});

describe('التاريخ والنسخة الاحتياطية بالإنجليزية', () => {
  it('التاريخان الميلادي والهجري بالإنجليزية', () => {
    setLang('en');
    const d = formatDates('2026-12-10');
    expect(d.gregorian).toBe('Thursday, 10 December 2026');
    expect(d.hijri).toMatch(/1448 AH$/);
    expect(d.hijri).not.toMatch(ARABIC);
  });

  it('سطر آخر نسخة', () => {
    setLang('en');
    const now = new Date(2026, 11, 10, 12);
    expect(lastBackupText(null, now)).toBe('No backup saved yet');
    expect(lastBackupText(new Date(2026, 11, 10, 9).toISOString(), now)).toBe('Last backup: today');
    expect(lastBackupText(new Date(2026, 11, 9, 9).toISOString(), now)).toBe('Last backup: yesterday');
    expect(lastBackupText(new Date(2026, 11, 5, 9).toISOString(), now)).toBe('Last backup: 5 days ago');
  });

  it('اللغة تُحفظ في النسخة وتُستعاد', () => {
    expect(BACKUP_KEYS['hq.lang']('en')).toBe(true);
    expect(BACKUP_KEYS['hq.lang']('fr')).toBe(false);
    const file = JSON.stringify({ app: 'quran-alsalaf', version: 1, created: new Date().toISOString(), data: { 'hq.lang': 'en', 'hq.riwayah': 'hafs' } });
    const parsed = parseBackup(file);
    expect(parsed.ok).toBe(true);
    expect(restoreBackup(parsed.backup)).toBe(true);
    expect(localStorage.getItem('hq.lang')).toBe('en');
  });

  it('والاستبدال كامل كسائر الإعدادات: نسخة بلا لغة تُرجع الواجهة إلى العربية', () => {
    localStorage.setItem('hq.lang', 'en');
    const file = JSON.stringify({ app: 'quran-alsalaf', version: 1, created: new Date().toISOString(), data: { 'hq.riwayah': 'warsh' } });
    expect(restoreBackup(parseBackup(file).backup)).toBe(true);
    expect(localStorage.getItem('hq.lang')).toBeNull();
    expect(readLang()).toBeNull();
    expect(localStorage.getItem('hq.riwayah')).toBe('warsh');
  });

  it('ملخص النسخة بالإنجليزية', () => {
    setLang('en');
    const s = summarizeBackup({ created: new Date(2026, 11, 10).toISOString(), data: { 'hq.riwayah': 'hafs', 'hq.notes': { 5: 'x' }, 'hq.bookmarks': [] } });
    expect(s.riwayah).toBe("Hafs from 'Asim");
    expect(s.lines).toEqual(['No bookmarks', '1 note', 'No khatmas']);
  });
});
