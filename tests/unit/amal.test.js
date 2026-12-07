// «العمل بالآيات» من الأعراف إلى التحريم (٢٠٢٦-١٢-٠٧، ملف صاحب المشروع، scripts/data/06b-amal.mjs): يكتمل به
// للمصحف كله مع المذكرات، وكل توجيه مربوط بآية من مقطعه، وفي ورش على ما يقابلها
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { memoIndex } from '../../src/lib/study.js';

const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const QURAN = read('public/data/quran.json');
const MEMOS = read('public/data/memos.json');
const W_QURAN = read('public/data/warsh/quran.json');
const W_MEMOS = read('public/data/warsh/memos.json');
const SRC = readFileSync('scripts/data/amal/amal.txt', 'utf8').split('\n').filter(Boolean);
const HEADS = SRC.filter((l) => l.startsWith('العمل بالآيات من سورة'));
const ITEMS = SRC.filter((l) => /^[٠-٩]+\s*-/.test(l));
const ref = (q, v) => `${q.verses[v].s}:${q.verses[v].a}`;
const vAt = (q, s, a) => q.verses.findIndex((v) => v.s === s && v.a === a);

const added = (m) => ({
  sections: m.sections.filter((s) => s.o === 'amal'),
  actions: m.actions.filter((a) => a.o === 'amal'),
});

describe('المصدر', () => {
  it('عناوين مقاطع وتوجيهات فقط، بلا سطر آخر', () => {
    expect(HEADS).toHaveLength(283);
    expect(ITEMS).toHaveLength(3757);
    expect(HEADS.length + ITEMS.length).toBe(SRC.length);
  });

  it('لا اسم نموذج ولا سطر كاتب في المصدر ولا في البيانات', () => {
    for (const text of [SRC.join('\n'), JSON.stringify(MEMOS), JSON.stringify(W_MEMOS)]) {
      expect(text).not.toMatch(/Claude|Opus|كتابة النموذج/);
    }
  });
});

describe('البناء في memos.json', () => {
  const { sections, actions } = added(MEMOS);

  it('مقطع لكل عنوان وتوجيه لكل سطر، بالنص نفسه بلا ترقيمه، في آخر القائمتين', () => {
    expect(sections).toHaveLength(HEADS.length);
    expect(actions.map((a) => a.t)).toEqual(ITEMS.map((l) => l.replace(/^[٠-٩]+\s*-\s*/, '').trim()));
    expect(MEMOS.sections.slice(-sections.length)).toEqual(sections);
    expect(MEMOS.actions.slice(-actions.length)).toEqual(actions);
  });

  it('أقسام «العمل» بلا رابط يوتيوب، وفي الأعراف إلى التحريم وحدها', () => {
    for (const s of sections) {
      expect(s.k).toBe('a');
      expect(s.link).toBeUndefined();
      for (const [a, b] of s.r) {
        expect(QURAN.verses[a].s).toBeGreaterThanOrEqual(7);
        expect(QURAN.verses[b].s).toBeLessThanOrEqual(66);
        expect(s.juz).toBe(QURAN.verses[a].j);
      }
    }
  });

  it('لا يمسّ «العمل» في المذكرات: أقسامها خارج الأعراف…التحريم', () => {
    for (const s of MEMOS.sections.filter((s) => s.k === 'a' && s.o !== 'amal')) {
      for (const [a, b] of s.r) for (const v of [a, b]) expect(QURAN.verses[v].s < 7 || QURAN.verses[v].s > 66).toBe(true);
    }
  });

  it('كل توجيه مربوط بآية أو أكثر من مقطعه', () => {
    for (const a of actions) {
      const [[from, to]] = MEMOS.sections[a.s].r;
      expect(a.v.length).toBeGreaterThan(0);
      for (const v of a.v) expect(v >= from && v <= to).toBe(true);
    }
  });

  it('أمثلة الربط: الاقتباس، والاقتباس من آيات متتالية بـ«*»، وحرف النداء الموصول، والتصحيح اليدوي', () => {
    const find = (start) => actions.find((a) => a.t.startsWith(start));
    expect(find('إياك أن ترى نفسك خيراً من غيرك').v.map((v) => ref(QURAN, v))).toEqual(['7:12']);
    expect(find('احذر أن تأمن مكر الله وأنت مقيم').v.map((v) => ref(QURAN, v))).toEqual(['7:4']);
    // ﴿يَا بَنِي آدَمَ قَدْ أَنْزَلْنَا عَلَيْكُمْ لِبَاسًا﴾ — وفي المصحف «يابني»
    expect(find('من نعم الله علينا أن يسّر لنا اللباس').v.map((v) => ref(QURAN, v))).toEqual(['7:26']);
    // ﴿فَإِنْ لَمْ يَسْتَجِيبُوا لَكُمْ﴾ — وفي المصحف «فإلم»
    expect(find('من ثمرة يقينك بأن القرآن نزل بعلم الله').v.map((v) => ref(QURAN, v))).toEqual(['11:14']);
  });
});

describe('المصحف كله', () => {
  it('حفص: لكل آية قسم «عمل»', () => {
    const idx = memoIndex({ ...QURAN, memos: MEMOS });
    expect([...idx.sectionOf.a].filter((s) => s < 0)).toHaveLength(0);
  });

  it('ورش: الإضافة نفسها على الآيات المقابلة، ولكل آية قسم «عمل»', () => {
    const w = added(W_MEMOS);
    expect(w.sections).toHaveLength(283);
    expect(w.actions.map((a) => a.t)).toEqual(added(MEMOS).actions.map((a) => a.t));
    const idx = memoIndex({ ...W_QURAN, memos: W_MEMOS });
    expect([...idx.sectionOf.a].filter((s) => s < 0)).toHaveLength(0);
    const first = w.actions.find((a) => a.t.startsWith('إياك أن ترى نفسك خيراً من غيرك'));
    expect(first.v).toContain(vAt(W_QURAN, 7, 11));
  });
});
