// ترجمة معاني القرآن بالإنجليزية («اللغات» الجلسة ٢، ٢٠٢٦-١٢-١٠): ملف الترجمة المبني (مركز رواد، QuranEnc)،
// وتقسيم النص وحواشيه، وترجمة آية ورش، والويدجت، وذكر المصدر — src/lib/translation.js وscripts/data/22-translation-en.mjs
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as T from '../../src/lib/translation.js';
import { markersOf, splitFootnotes } from '../../scripts/data/22-translation-en.mjs';
import { ayahEntries } from '../../src/lib/ayahOfDay.js';
import { AYAT_OF_DAY } from '../../src/data/ayahOfDay.js';
import { TRANSLATION_INFO } from '../../src/data/translationInfo.js';
import { ABOUT_TRANSLATION } from '../../src/components/AboutPage.jsx';
import { translationCredit } from '../../src/components/Translation.jsx';
import en from '../../src/i18n/en.js';

const load = (f) => JSON.parse(readFileSync(f, 'utf8'));
const HAFS = load('public/data/quran.json');
const WARSH = load('public/data/warsh/quran.json');
const DATA = load('public/data/translation-en.json');
const at = (s, a) => HAFS.verses.findIndex((v) => v.s === s && v.a === a);

describe('ملف الترجمة المبني (public/data/translation-en.json)', () => {
  it('ترجمة مركز رواد كاملة: آية لكل آية حفص بترتيبها، ولا آية بلا نص', () => {
    expect(DATA.key).toBe('english_rwwad');
    expect(DATA.verses).toHaveLength(HAFS.verses.length);
    expect(DATA.verses.every((t) => typeof t === 'string' && t.trim().length > 0)).toBe(true);
    expect(DATA.verses[at(1, 1)]).toMatch(/^In the name of Allah/);
    expect(DATA.verses[at(112, 1)]).toMatch(/Allah.*One/);
  });

  it('لكل رقم حاشية في النص حاشيته، ولا حاشية بلا رقم', () => {
    for (let v = 0; v < DATA.verses.length; v++) {
      const marks = markersOf(DATA.verses[v]);
      const notes = DATA.notes[v] ?? [];
      expect(marks.length, `${v}`).toBe(notes.length);
      for (const n of marks) expect(notes[n - 1], `${v}:${n}`).toBeTruthy();
    }
    expect(Object.keys(DATA.notes).length).toBeGreaterThan(2000);
  });

  it('رقم النسخة في «عن التطبيق» هو رقم الملف المبني نفسه', () => {
    expect(TRANSLATION_INFO.version).toBe(DATA.version);
    expect(TRANSLATION_INFO.key).toBe(DATA.key);
  });
});

describe('تقسيم الحواشي (الخطوة ٢٢)', () => {
  it('«[1] … \\n [2] …» حاشيتان بترتيب أرقامهما، و«[O Prophet]» ليس رقم حاشية', () => {
    expect(splitFootnotes('[1] At its proper times. \n [2] "We" in reference to Allah.')).toEqual(['At its proper times.', '"We" in reference to Allah.']);
    expect(splitFootnotes('')).toEqual([]);
    expect(markersOf('what has been sent down to you [O Prophet] and before you[1],')).toEqual([1]);
  });
});

describe('النص وأرقام حواشيه (translationParts)', () => {
  it('النص أجزاء، ورقم الحاشية جزء وحده، والأقواس الأخرى نص', () => {
    expect(T.translationParts('establish prayer[1], and spend out of what We[2] have')).toEqual([
      { text: 'establish prayer' },
      { note: 1 },
      { text: ', and spend out of what We' },
      { note: 2 },
      { text: ' have' },
    ]);
    expect(T.translationParts('to you [O Prophet] and')).toEqual([{ text: 'to you [O Prophet] and' }]);
  });

  it('بلا أرقام الحواشي للويدجت', () => {
    expect(T.plainTranslation('those who believe in the unseen, establish prayer[1], and spend out of what We[2] have')).toBe(
      'those who believe in the unseen, establish prayer, and spend out of what We have'
    );
    expect(T.plainTranslation('to you [O Prophet] and before you[1],')).toBe('to you [O Prophet] and before you,');
  });
});

describe('ترجمة آية المصحف المعروض (verseTranslation)', () => {
  it('في حفص: ترجمة الآية وحواشيها', () => {
    const v = at(2, 3);
    expect(T.verseTranslation(DATA, HAFS, v)).toEqual([{ h: v, text: DATA.verses[v], notes: DATA.notes[v] }]);
    expect(T.verseTranslation(DATA, HAFS, v)[0].notes).toHaveLength(2);
    expect(T.verseTranslation(null, HAFS, v)).toEqual([]);
  });

  it('في ورش: ترجمة كل آية حفص تقابلها (أول الفاتحة = البسملة و«الحمد لله…»)', () => {
    const parts = T.verseTranslation(DATA, WARSH, 0);
    expect(parts.map((p) => p.h)).toEqual([0, 1]);
    expect(parts.map((p) => p.text)).toEqual([DATA.verses[0], DATA.verses[1]]);
  });
});

describe('ويدجت «آية اليوم» بالإنجليزية', () => {
  const entries = ayahEntries(HAFS, WARSH, undefined, DATA);
  it('لكل آية ترجمتها كاملة بلا أرقام الحواشي', () => {
    expect(entries).toHaveLength(AYAT_OF_DAY.length);
    for (const e of entries) {
      const want = DATA.verses.slice(e.h[0], e.h[1] + 1).map(T.plainTranslation).join(' ');
      expect(e.en).toBe(want);
      expect(e.en).not.toMatch(/\[\d+\]/);
    }
    // آية الكرسي كاملة
    const kursi = entries.find((e) => e.h[0] === at(2, 255));
    expect(kursi.en).toMatch(/^Allah: none has the right to be worshiped/);
    expect(kursi.en).toMatch(/the Most Great\.$/);
  });

  it('بلا ترجمة (كما كان) إن لم تُعطَ', () => {
    expect(ayahEntries(HAFS, WARSH).every((e) => !('en' in e))).toBe(true);
  });

  it('البيانات المبنية مع تطبيق أندرويد فيها الترجمة نفسها', () => {
    const built = load('android/app/src/main/res/raw/ayah_of_day.json');
    expect(built.entries.map((e) => e.en)).toEqual(entries.map((e) => e.en));
  });

  it('الويدجت يرسم الترجمة في الإنجليزية وحدها', () => {
    const java = readFileSync('android/app/src/main/java/com/quranalsalaf/app/widgets/AyahWidget.java', 'utf8');
    expect(java).toMatch(/String translation = en \? entry\.optString\("en", ""\) : "";/);
  });
});

describe('ذكر المصدر', () => {
  it('«عن التطبيق» بالإنجليزية: مركز رواد وQuranEnc ورقم النسخة', () => {
    const text = en[ABOUT_TRANSLATION].replace('{v}', TRANSLATION_INFO.version);
    expect(text).toMatch(/Rowwad Translation Center/);
    expect(text).toMatch(/QuranEnc\.com/);
    expect(text).toContain(DATA.version);
    expect(ABOUT_TRANSLATION).toMatch(/مركز رواد للترجمة/);
  });

  it('سطر المصدر تحت الترجمة في التدبُّر', () => {
    expect(translationCredit(DATA)).toBe(`Translation of the meanings: Rowwad Translation Center (QuranEnc.com, v${DATA.version})`);
    expect(translationCredit(null)).toBe('');
  });
});
