// تسميع معاني الكلمات (٢٠٢٦-١٢-٠٩): المجموعات، والترتيب العشوائي، ومزج الإخفاء في الاختبار، ونتيجة الجولة
import { describe, expect, it } from 'vitest';
import { collectWords, roundResult, shuffle, splitGroups, stagesFor, testMask, testRound } from '../../src/lib/meaningsRecite.js';

// مولّد أرقام ثابت البذرة لاختبارات قابلة للتكرار
const seeded = (seed = 1) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const range = (n) => Array.from({ length: n }, (_, i) => i);

describe('المجموعات', () => {
  it('لا مجموعة بلا كلمات', () => expect(splitGroups([])).toEqual([]));

  it('عشر كلمات فأقل مجموعة واحدة', () => {
    expect(splitGroups(range(1))).toEqual([[0]]);
    expect(splitGroups(range(10))).toEqual([range(10)]);
  });

  it('توزيع متساوٍ: ٢٣ ⇐ ٨ و٨ و٧، و١١ ⇐ ٦ و٥، و٢٠ ⇐ ١٠ و١٠', () => {
    expect(splitGroups(range(23)).map((g) => g.length)).toEqual([8, 8, 7]);
    expect(splitGroups(range(11)).map((g) => g.length)).toEqual([6, 5]);
    expect(splitGroups(range(20)).map((g) => g.length)).toEqual([10, 10]);
  });

  it('بترتيب المصحف، بلا نقص ولا تكرار، ولا تزيد مجموعة على ١٠', () => {
    for (const n of [1, 9, 10, 11, 19, 21, 99, 101, 347]) {
      const g = splitGroups(range(n));
      expect(g.flat()).toEqual(range(n));
      expect(Math.max(...g.map((x) => x.length))).toBeLessThanOrEqual(10);
      expect(Math.max(...g.map((x) => x.length)) - Math.min(...g.map((x) => x.length))).toBeLessThanOrEqual(1);
    }
  });
});

describe('الكلمات', () => {
  it('كل آية ثم كلماتها، بلفظ المصحف إن وُجد', () => {
    const m = new Map([
      [5, [{ word: 'نعبد', mushaf: 'نَعۡبُدُ', meaning: 'نطيع' }]],
      [6, [{ word: 'الصراط', meaning: 'الطريق' }, { word: 'المستقيم', meaning: 'الذي لا عوج فيه' }]],
    ]);
    expect(collectWords([4, 5, 6], m)).toEqual([
      { v: 5, word: 'نَعۡبُدُ', meaning: 'نطيع' },
      { v: 6, word: 'الصراط', meaning: 'الطريق' },
      { v: 6, word: 'المستقيم', meaning: 'الذي لا عوج فيه' },
    ]);
  });
});

describe('المراحل', () => {
  it('ثلاث مراحل، والمجموعة ذات الكلمة الواحدة بلا ضبط', () => {
    expect(stagesFor(5).map((s) => s.name)).toEqual(['التعرّف', 'الضبط', 'الاختبار']);
    expect(stagesFor(1).map((s) => s.id)).toEqual([1, 3]);
  });
});

describe('الترتيب العشوائي', () => {
  it('الكلمات نفسها بترتيب آخر، ولا يتكرر الترتيب السابق', () => {
    const rng = seeded(7);
    let prev = range(10);
    for (let i = 0; i < 200; i++) {
      const next = shuffle(range(10), rng, prev);
      expect([...next].sort((a, b) => a - b)).toEqual(range(10));
      expect(next).not.toEqual(prev);
      prev = next;
    }
  });

  it('كلمتان: يتبادلان دائمًا', () => {
    const rng = seeded(3);
    for (let i = 0; i < 50; i++) expect(shuffle([0, 1], rng, [0, 1])).toEqual([1, 0]);
  });

  it('مولّد لا يغيّر شيئًا: يختلف الترتيب مع ذلك', () => {
    expect(shuffle([0, 1, 2], () => 0.999, [0, 1, 2])).not.toEqual([0, 1, 2]);
  });
});

describe('الاختبار', () => {
  it('النوعان معًا في كل اختبار من صفّين فأكثر، ونصفان تقريبًا', () => {
    const rng = seeded(11);
    for (let n = 2; n <= 10; n++) {
      for (let i = 0; i < 30; i++) {
        const m = testMask(n, rng);
        expect(m).toHaveLength(n);
        const words = m.filter((x) => x === 'word').length;
        expect(words).toBeGreaterThanOrEqual(1);
        expect(n - words).toBeGreaterThanOrEqual(1);
        expect(Math.abs(n - 2 * words)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('صفّ واحد: إخفاء أحدهما', () => {
    expect(['word', 'meaning']).toContain(testMask(1)[0]);
  });

  it('الجولة: ترتيب جديد للصفوف المختارة وحدها، ولكلٍّ ما يُخفى', () => {
    const r = testRound([2, 5, 7], seeded(5), [2, 5, 7]);
    expect([...r.order].sort()).toEqual([2, 5, 7]);
    expect(r.order).not.toEqual([2, 5, 7]);
    expect(Object.keys(r.hide).map(Number).sort()).toEqual([2, 5, 7]);
    expect(new Set(Object.values(r.hide))).toEqual(new Set(['word', 'meaning']));
  });

  it('النتيجة: تكتمل إذا قُيِّمت الصفوف كلها، وما لم يُعرف يُعاد', () => {
    expect(roundResult([0, 1, 2], { 0: true })).toMatchObject({ done: false });
    expect(roundResult([0, 1, 2], { 0: true, 1: false, 2: true })).toEqual({ done: true, known: 2, total: 3, missed: [1] });
    expect(roundResult([4, 3], { 3: true, 4: true })).toEqual({ done: true, known: 2, total: 2, missed: [] });
  });
});
