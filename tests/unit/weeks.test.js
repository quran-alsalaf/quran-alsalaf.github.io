// مقررات الأسابيع من الأعراف إلى التحريم (٢٠٢٦-١٢-٠٨، ملف صاحب المشروع مُعدَّلًا بقراره، scripts/data/06c-weeks.mjs):
// تكتمل بها المقررات للمصحف كله، والأسبوع من ١٠ أسطر إلى ٢٥ تقريبًا، ومقررات المذكرات كما هي
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FIRST_SURA, LAST_SURA, mergeWeeks, parseWeeks, rowsToLines } from '../../scripts/data/06c-weeks.mjs';
import { weekMap } from '../../src/lib/weeks.js';
import { validContent } from '../../src/lib/contentUpdate.js';

const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const QURAN = read('public/data/quran.json');
const MEMOS = read('public/data/memos.json');
const W_QURAN = read('public/data/warsh/quran.json');
const W_MEMOS = read('public/data/warsh/memos.json');
const SRC = readFileSync('scripts/data/weeks/weeks.txt', 'utf8');

const inside = ([a, b]) => QURAN.verses[a].s >= FIRST_SURA && QURAN.verses[b].s <= LAST_SURA;
const NEW = MEMOS.weeks.filter(inside);
const ref = (v) => `${QURAN.verses[v].s}:${QURAN.verses[v].a}`;

// أسطر مصحف المدينة لكل آية، والسطر المشترك بين أسبوعين يُحسب لكليهما
const verseLines = QURAN.verses.map(() => new Set());
QURAN.pages.forEach((pg, p) => pg.forEach((ln, l) => ln.g?.forEach(([v]) => verseLines[v].add(p * 15 + l))));
const lines = ([a, b]) => {
  const s = new Set();
  for (let v = a; v <= b; v++) verseLines[v].forEach((x) => s.add(x));
  return s.size;
};

const contiguous = (weeks, count) => {
  expect(weeks[0][0]).toBe(0);
  expect(weeks.at(-1)[1]).toBe(count - 1);
  weeks.forEach(([a, b], i) => {
    expect(b).toBeGreaterThanOrEqual(a);
    if (i) expect(a).toBe(weeks[i - 1][1] + 1);
  });
};

describe('المصدر والبناء', () => {
  it('٣٤٢ أسبوعًا من الأعراف ١ إلى التحريم ١٢، وهي ما في memos.json', () => {
    const weeks = parseWeeks(SRC, QURAN);
    expect(weeks).toHaveLength(342);
    expect(ref(weeks[0][0])).toBe('7:1');
    expect(ref(weeks.at(-1)[1])).toBe('66:12');
    expect(NEW).toEqual(weeks);
  });

  it('كل أسبوع داخل سورة واحدة، ومن ٩ أسطر إلى ٢٦ (وأكثرها من ١٠ إلى ٢٥)', () => {
    for (const w of NEW) {
      expect(QURAN.verses[w[0]].s).toBe(QURAN.verses[w[1]].s);
      expect(lines(w)).toBeGreaterThanOrEqual(9);
      expect(lines(w)).toBeLessThanOrEqual(26);
    }
    // الخارجة بسطر واحد حفاظًا على وحدة الموضوع (بقرار صاحب المشروع)
    const outside = NEW.filter((w) => lines(w) < 10 || lines(w) > 25).map(([a, b]) => `${ref(a)}-${QURAN.verses[b].a}`);
    expect(outside).toEqual(['8:45-58', '9:30-37', '11:84-95', '24:32-34']);
  });

  it('أمثلة من التعديل بالمعنى: القصة في أسبوعها', () => {
    const has = (a, b) => NEW.some(([x, y]) => ref(x) === a && ref(y) === b);
    expect(has('7:1', '7:18')).toBe(true); // ضُمّ الأسبوعان الصغيران
    expect(has('18:32', '18:44')).toBe(true); // أصحاب الجنتين
    expect(has('28:76', '28:82')).toBe(true); // قارون
    expect(has('51:24', '51:37')).toBe(true); // ضيف إبراهيم
    expect(has('21:51', '21:73')).toBe(true); // إبراهيم في الأنبياء
  });

  it('مقررات المذكرات خارج الأعراف…التحريم كما بناها أقسام التفسير', () => {
    const fromTafsir = MEMOS.sections
      .filter((s) => s.k === 't')
      .flatMap((s) => s.r.map((x) => [...x]))
      .sort((a, b) => a[0] - b[0]);
    expect(MEMOS.weeks.filter((w) => !inside(w))).toEqual(fromTafsir);
    expect(fromTafsir).toHaveLength(171);
  });

  it('المقررات متصلة للمصحف كله في حفص وورش', () => {
    expect(MEMOS.weeks).toHaveLength(513);
    contiguous(MEMOS.weeks, QURAN.verses.length);
    expect(W_MEMOS.weeks).toHaveLength(513);
    contiguous(W_MEMOS.weeks, W_QURAN.verses.length);
  });

  it('تشغيله مرة ثانية لا يغيّر شيئًا', () => {
    expect(mergeWeeks(MEMOS.weeks, parseWeeks(SRC, QURAN), QURAN)).toEqual(MEMOS.weeks);
  });

  it('يرفض الفراغ والتداخل والسورة المجهولة', () => {
    const lines = SRC.trim().split('\n');
    expect(() => parseWeeks(lines.slice(1).join('\n'), QURAN)).toThrow(/فراغ/);
    expect(() => parseWeeks([lines[0], 'الأعراف ١٠-٢٧', ...lines.slice(2)].join('\n'), QURAN)).toThrow(/تداخل/);
    expect(() => parseWeeks(lines.slice(0, -1).join('\n'), QURAN)).toThrow(/التحريم/);
    expect(() => parseWeeks('الفلانية ١-٣', QURAN)).toThrow(/غير معروفة/);
  });

  it('من جدول الوورد: عمودا البداية والنهاية، و«ابراهيم» بلا همزة', () => {
    const rows = [
      ['الأسبوع', 'البداية', 'النهاية', 'عدد الآيات'],
      ['١٧٥', 'ابراهيم ١', 'ابراهيم ٦', '٦', '١٥'],
      ['٩٨', 'الأعراف ١', 'الأعراف ١٨', '١٨', '٢١', 'معدّل'],
    ];
    expect(rowsToLines(rows)).toEqual(['ابراهيم ١-٦', 'الأعراف ١-١٨']);
    expect(() => rowsToLines([['١', 'هود ١٢٠', 'يوسف ٣']])).toThrow(/سورتين/);
    expect(parseWeeks(SRC.replace('إبراهيم', 'ابراهيم'), QURAN)).toEqual(NEW);
  });
});

describe('التظليل بالتناوب', () => {
  it('الأعراف…التحريم مظلّلة بالتناوب في حفص وورش', () => {
    for (const [quran, memos] of [
      [QURAN, MEMOS],
      [W_QURAN, W_MEMOS],
    ]) {
      const { shaded } = weekMap({ ...quran, memos });
      memos.weeks.forEach(([a, b], i) => {
        expect(shaded(a)).toBe(i % 2 === 0);
        expect(shaded(b)).toBe(i % 2 === 0);
      });
    }
  });

  it('تحديث المحتوى يقبل الملفين الجديدين', () => {
    expect(validContent('memos.json', MEMOS)).toBe(true);
    expect(validContent('warsh/memos.json', W_MEMOS)).toBe(true);
  });
});
