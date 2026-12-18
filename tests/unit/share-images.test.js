// صور المشاركة (٢٠٢٦-١١-٢٢، «المشاركة» الجلسة ١): ترتيب المحتوى على الصور (حجم الخط، والتقسيم عند نهاية جملة،
// وحدّ الصور الأربع و«التتمة»)، ومحتوى البطاقات الأربع، والمشاركة والحفظ في الموقع وداخل التطبيق
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const native = vi.hoisted(() => ({ on: false, platform: 'android', shared: [], files: [], cancel: false, saved: [], saveResult: 'saved', settings: 0 }));
vi.mock('@capacitor/core', async (orig) => {
  const real = await orig();
  return {
    ...real,
    Capacitor: { ...real.Capacitor, isNativePlatform: () => native.on, getPlatform: () => (native.on ? native.platform : 'web') },
    registerPlugin: (name) =>
      name === 'QuranGallery'
        ? {
            save: async (opts) => {
              native.saved.push(opts);
              return { result: native.saveResult };
            },
            openSettings: async () => {
              native.settings++;
            },
          }
        : real.registerPlugin(name),
  };
});
vi.mock('@capacitor/share', () => ({
  Share: {
    share: async (opts) => {
      if (native.cancel) throw new Error('Share canceled');
      native.shared.push(opts);
    },
  },
}));
vi.mock('@capacitor/filesystem', () => ({
  Directory: { Cache: 'CACHE' },
  Filesystem: {
    writeFile: async (opts) => {
      native.files.push(opts);
      return { uri: `file:///cache/${opts.path}` };
    },
  },
}));

const { MAX_IMAGES, SIZES, layoutShare, sentenceEnds, shareCaption, toWords } = await import('../../src/lib/shareLayout.js');
const { actionGroups, actionUnits, cardSpec, fawaidGroups, fawaidUnits, meaningUnits, quotedRuns, rangeFileName, rangeNote, rangeSpec, tafsirGroups, tafsirUnits } = await import(
  '../../src/lib/shareContent.js'
);
const { imageNames, saveAvailable, saveImages, saveToast, shareImages } = await import('../../src/lib/shareFiles.js');

const QURAN = JSON.parse(readFileSync('public/data/quran.json', 'utf8'));
const vOf = (s, a) => QURAN.verses.findIndex((x) => x.s === s && x.a === a);

// قياس تقديري ثابت: نصف الحجم لكل حرف
const measure = (text, style, px) => text.length * px * 0.5;
const OPTS = { width: 900, height: 950, tail: 80 };
const para = (t) => ({ type: 'para', runs: [{ t, s: 'text' }] });
const sentence = (n) => `${'كلمة '.repeat(n).trim()}.`;
const lines = (page) => page.els.filter((e) => e.kind === 'line');
const textOf = (el) => el.words.map((w) => w.map((x) => x.t).join('')).join(' ');

describe('الكلمات ومواضع الانتقال', () => {
  it('الأجزاء المتلاصقة بلا مسافة كلمة واحدة بنمطين', () => {
    const words = toWords([
      { t: 'قال تعالى: ', s: 'text' },
      { t: '﴿الحمد لله﴾', s: 'quote' },
      { t: '، أي الثناء', s: 'text' },
    ]);
    expect(words.map((w) => w.map((x) => x.t).join(''))).toEqual(['قال', 'تعالى:', '﴿الحمد', 'لله﴾،', 'أي', 'الثناء']);
    expect(words[3]).toEqual([
      { t: 'لله﴾', s: 'quote' },
      { t: '،', s: 'text' },
    ]);
  });

  it('الانتقال بعد نهاية الجملة وحدها، لا داخل الاقتباس القرآني ولا بعد آخر كلمة', () => {
    const words = toWords([{ t: 'أولى. قال: ﴿فإذا فرغت. فانصب﴾ ثانية؟ ثالثة، رابعة.', s: 'text' }]);
    expect(sentenceEnds(words)).toEqual([1, 6]);
    // وعند الفاصلة أيضًا إن طُلب
    expect(sentenceEnds(words, { clauses: true })).toEqual([1, 6, 7]);
  });
});

describe('ترتيب المحتوى على الصور', () => {
  it('المحتوى القصير صورة واحدة بأكبر خط، والآية أولها', () => {
    const r = layoutShare({ title: 'التفسير', ref: 'الفاتحة: ١', verse: 'بسم الله', units: [para('تفسير قصير.')] }, measure, OPTS);
    expect(r.pages).toHaveLength(1);
    expect(r.single).toBe(true);
    expect(r.truncated).toBe(false);
    expect(r.size).toBe(SIZES[0]);
    expect(r.pages[0].els.map((e) => e.kind)).toEqual(['verse', 'line']);
  });

  it('كلما طال المحتوى صغر الخط، حتى أصغر حجم ثم التقسيم على صور', () => {
    const sizes = [1, 4, 8, 14, 40].map((n) => layoutShare({ units: [para(Array.from({ length: n }, () => sentence(10)).join(' '))] }, measure, OPTS));
    for (let i = 1; i < sizes.length; i++) expect(sizes[i].size).toBeLessThanOrEqual(sizes[i - 1].size);
    expect(sizes[0].size).toBe(SIZES[0]);
    expect(sizes.at(-1).size).toBe(SIZES.at(-1));
    expect(sizes.at(-1).pages.length).toBeGreaterThan(1);
  });

  it('الانتقال إلى الصورة التالية عند نهاية جملة، لا في وسطها', () => {
    const r = layoutShare({ units: [para(Array.from({ length: 30 }, () => sentence(9)).join(' '))] }, measure, OPTS);
    expect(r.pages.length).toBeGreaterThan(1);
    for (const p of r.pages.slice(0, -1)) expect(textOf(lines(p).at(-1))).toMatch(/\.$/);
    // ولا يضيع شيء ولا يتكرر
    const all = r.pages.flatMap((p) => lines(p).map(textOf)).join(' ');
    expect(all).toBe(Array.from({ length: 30 }, () => sentence(9)).join(' '));
  });

  it('أربع صور على الأكثر، وفي آخر الرابعة «التتمة» إن بقي شيء', () => {
    const long = layoutShare({ units: Array.from({ length: 60 }, () => para(sentence(30))) }, measure, OPTS);
    expect(long.pages).toHaveLength(MAX_IMAGES);
    expect(long.truncated).toBe(true);
    expect(long.pages.at(-1).els.at(-1).kind).toBe('tail');
    expect(long.pages.slice(0, -1).every((p) => p.els.every((e) => e.kind !== 'tail'))).toBe(true);
    // ولا يتجاوز متن صورة ارتفاعها
    for (const p of long.pages) expect(p.height).toBeLessThanOrEqual(OPTS.height);

    const fits = layoutShare({ units: Array.from({ length: 8 }, () => para(sentence(30))) }, measure, OPTS);
    expect(fits.pages.length).toBeGreaterThan(1);
    expect(fits.pages.length).toBeLessThanOrEqual(MAX_IMAGES);
    expect(fits.truncated).toBe(false);
    expect(fits.pages.flatMap((p) => p.els).some((e) => e.kind === 'tail')).toBe(false);
  });

  it('لا خط فاصل في أول صورة ولا في آخرها، ولا عنوان فائدة منفردًا في آخر صورة', () => {
    const units = [];
    for (let i = 0; i < 12; i++) {
      if (i) units.push({ type: 'rule' });
      units.push({ type: 'para', runs: [{ t: 'قال السعدي:', s: 'bold' }], keepNext: true });
      units.push(para(sentence(40)));
    }
    const r = layoutShare({ units }, measure, OPTS);
    expect(r.pages.length).toBeGreaterThan(1);
    for (const p of r.pages) {
      const kinds = p.els.filter((e) => e.kind !== 'tail').map((e) => e.kind);
      expect(kinds[0]).not.toBe('rule');
      expect(kinds.at(-1)).not.toBe('rule');
      const last = p.els.filter((e) => e.kind === 'line').at(-1);
      expect(last.unit.keepNext).toBeFalsy();
    }
  });

  it('الآية الطويلة (آية الدَّين) تمتد على صورتين، ولا تنفرد عن أول محتواها', () => {
    const spec = cardSpec(QURAN, vOf(2, 282), 'tafsir', { units: [para(sentence(20))] });
    // قياس أقرب إلى خط المصحف (حروفه بتشكيلها أضيق مما يُعد)
    const r = layoutShare(spec, (t, st, px) => t.length * px * 0.3, OPTS);
    expect(r.pages.length).toBeGreaterThan(1);
    expect(r.pages[0].els[0].kind).toBe('verse');
    const verseEls = r.pages.flatMap((p) => p.els.filter((e) => e.kind === 'verse'));
    expect(verseEls.length).toBeGreaterThan(1);
    const words = verseEls.flatMap((e) => e.lines.flatMap((l) => l.words.map((w) => w[0].t)));
    expect(words).toEqual(QURAN.verses[vOf(2, 282)].t);
    // آخر الآية في صورة فيها أول التفسير
    const lastVersePage = r.pages.findLast((p) => p.els.some((e) => e.kind === 'verse'));
    expect(lastVersePage.els.some((e) => e.kind === 'line')).toBe(true);
  });

  it('سطر من معاني الكلمات: الكلمة ومعناها معًا، لا يُقسمان', () => {
    const r = layoutShare({ units: meaningUnits([{ word: 'الحمد', mushaf: 'ٱلۡحَمۡدُ', meaning: 'الثناء على الله' }]) }, measure, OPTS);
    const [pair] = r.pages[0].els;
    expect(pair.kind).toBe('pair');
    expect(pair.wordLines[0].words[0][0]).toEqual({ t: 'ٱلۡحَمۡدُ', s: 'word' });
    expect(pair.meaningLines.flatMap((l) => l.words.map((w) => w[0].t)).join(' ')).toBe('الثناء على الله');
  });
});

describe('محتوى البطاقات', () => {
  it('الآيات المقتبسة بنمطها (بلون التطبيق) بعلامتيها', () => {
    expect(quotedRuns('قوله: ﴿الحمد لله﴾ أي الثناء')).toEqual([
      { t: 'قوله: ', s: 'text' },
      { t: '﴿الحمد لله﴾', s: 'quote' },
      { t: ' أي الثناء', s: 'text' },
    ]);
  });

  it('رأس الصور: عنوان البطاقة واسم الآية، والآية بنصها وعلامتها', () => {
    const v = vOf(2, 255);
    const spec = cardSpec(QURAN, v, 'tafsir', { units: [], credit: 'التفسير الميسر' });
    expect(spec.title).toBe('التفسير');
    expect(spec.ref).toBe('البقرة: ٢٥٥');
    expect(spec.verse).toBe(QURAN.verses[v].t.join(' '));
    expect(spec.credit).toBe('التفسير الميسر');
    expect(cardSpec(QURAN, v, 'meanings', { units: [] }).title).toBe('معاني الكلمات');
    expect(cardSpec(QURAN, v, 'actions', { units: [] }).title).toBe('العمل بالآيات');
    expect(cardSpec(QURAN, v, 'fawaid', { units: [] }).title).toBe('الفوائد');
  });

  it('التفسير فقراته كما تُعرض، وبينها خط فاصل', () => {
    const units = tafsirUnits('الفقرة الأولى.\nالفقرة الثانية.');
    expect(units.map((u) => u.type)).toEqual(['para', 'rule', 'para']);
  });

  it('العمل: كل توجيه بند وتحته آياته، وبين التوجيهات خط', () => {
    const units = actionUnits(QURAN, [
      { t: 'داوِم على الحمد', v: [vOf(1, 2)] },
      { t: 'سل الله حاجتك', v: [vOf(1, 2), vOf(1, 4)] },
    ]);
    expect(units.map((u) => u.type)).toEqual(['para', 'para', 'rule', 'para', 'para']);
    expect(units[0].bullet).toBe(true);
    expect(units[1].runs).toEqual([{ t: 'الفاتحة ٢', s: 'muted' }]);
    expect(units[4].runs).toEqual([{ t: 'الفاتحة ٢–٤', s: 'muted' }]);
  });

  it('الفائدة: العنوان والقائل لا ينفردان عن نصها، والكلمات الملونة بلون التطبيق، والمصدر أصغر، والتوجيه بخطّه', () => {
    const units = fawaidUnits([
      { title: 'عنوان', by: 'قال السعدي:', t: '⸨رب العالمين⸩: نص.\n• بند أول', src: 'تفسير السعدي', tip: 'فاحرص على ذلك' },
      { t: 'فائدة ثانية', src: 'المصدر' },
    ]);
    expect(units.map((u) => u.type)).toEqual(['para', 'para', 'para', 'para', 'para', 'para', 'rule', 'para', 'para']);
    expect(units[0]).toMatchObject({ keepNext: true, runs: [{ t: 'عنوان', s: 'bold' }] });
    expect(units[1]).toMatchObject({ keepNext: true, runs: [{ t: 'قال السعدي:', s: 'bold' }] });
    expect(units[2].runs).toEqual([
      { t: 'رب العالمين', s: 'em' },
      { t: ': نص.', s: 'text' },
    ]);
    expect(units[3]).toMatchObject({ bullet: true, runs: [{ t: 'بند أول', s: 'text' }] });
    expect(units[4]).toMatchObject({ size: 'small', runs: [{ t: 'تفسير السعدي', s: 'muted' }] });
    expect(units[5]).toMatchObject({ bar: true });
  });

  it('السطر المرافق للصور: اسم التطبيق ورابطه', () => {
    expect(shareCaption('https://example.org/')).toBe('من تطبيق قرآن السلف\nhttps://example.org/');
  });
});

describe('صفحات المحتوى (الجلسة ٢): آيات المقدار ومحتواها', () => {
  const v = (a) => vOf(2, a);
  const groupsOf = (n, len) => Array.from({ length: n }, (_, i) => ({ verses: [v(i + 1)], units: [para(Array.from({ length: len }, () => sentence(10)).join(' '))] }));
  const groupsIn = (page) => [...new Set(page.els.map((e) => e.group))];

  it('كل مجموعة مربع آياتها ثم محتواها، والمتتالية على الآيات نفسها تُجمع بخط فاصل، والعامة تحت عنوانها', () => {
    const spec = rangeSpec(QURAN, 'actions', [v(1), v(5)], [
      { verses: [v(1), v(2)], units: [para('أولى.')] },
      { verses: [v(1), v(2)], units: [para('ثانية.')] },
      { verses: [v(3)], head: 'سورة البقرة', units: [para('عامة.')] },
    ]);
    expect(spec.title).toBe('العمل بالآيات');
    expect(spec.ref).toBe('البقرة ١–٥');
    expect(spec.units.map((u) => [u.type, u.group])).toEqual([
      ['verse', 0],
      ['para', 0],
      ['rule', 0],
      ['para', 0],
      ['para', 1],
      ['para', 1],
    ]);
    // الآيتان في مربع واحد بنصّيهما
    expect(spec.units[0].text).toBe(`${QURAN.verses[v(1)].t.join(' ')} ${QURAN.verses[v(2)].t.join(' ')}`);
    expect(spec.units[4]).toMatchObject({ runs: [{ t: 'سورة البقرة', s: 'bold' }], keepNext: true });
    // عدة مجموعات: حجم خط ثابت (أصغر الأحجام)، والمجموعة الواحدة بأكبر خط يسعها
    expect(spec.sizes).toEqual([SIZES.at(-1)]);
    expect(rangeSpec(QURAN, 'tafsir', [v(1)], [{ verses: [v(1)], units: [para('قصير.')] }]).sizes).toBeUndefined();
  });

  it('الانتقال عند نهاية آية ومحتواها: المجموعة التي تسعها صورة كاملة لا تنقسم بين صورتين', () => {
    const spec = rangeSpec(QURAN, 'tafsir', [v(1), v(4)], groupsOf(4, 3));
    const r = layoutShare(spec, measure, { ...OPTS, sizes: spec.sizes });
    expect(r.pages.length).toBeGreaterThan(1);
    expect(r.truncated).toBe(false);
    const seen = r.pages.map(groupsIn);
    // لا مجموعة في صورتين، وكل صورة تبدأ بمربع آية
    expect(seen.flat()).toEqual([0, 1, 2, 3]);
    for (const p of r.pages) expect(p.els[0].kind).toBe('verse');
  });

  it('المجموعة الأطول من صورة كاملة تُقسم عند نهاية جملة', () => {
    const spec = rangeSpec(QURAN, 'tafsir', [v(1), v(2)], [...groupsOf(1, 1), { verses: [v(2)], units: [para(Array.from({ length: 30 }, () => sentence(9)).join(' '))] }]);
    const r = layoutShare(spec, measure, { ...OPTS, sizes: spec.sizes });
    expect(r.pages.length).toBeGreaterThan(1);
    // تبدأ في الصورة الأولى بعد الأولى، ولا يُترك باقيها فارغًا
    expect(groupsIn(r.pages[0])).toEqual([0, 1]);
    expect(textOf(lines(r.pages[0]).at(-1))).toMatch(/\.$/);
  });

  it('المقدار الأطول من ٤ صور: المجموعات التي تسعها كاملة، و«التتمة» في آخر الرابعة، وما شُورك منها', () => {
    const spec = rangeSpec(QURAN, 'tafsir', [v(1), v(40)], groupsOf(40, 3));
    const r = layoutShare(spec, measure, { ...OPTS, sizes: spec.sizes });
    expect(r.pages).toHaveLength(MAX_IMAGES);
    expect(r.truncated).toBe(true);
    expect(r.partial).toBe(false);
    expect(r.pages.at(-1).els.at(-1).kind).toBe('tail');
    const shown = r.pages.flatMap(groupsIn).filter((g) => g != null);
    expect(shown).toEqual(Array.from({ length: r.shown }, (_, i) => i));
    expect(r.shown).toBeLessThan(40);
    // وكل مجموعة مشارَكة كاملة: أسطرها كأسطرها وحدها
    const alone = layoutShare(rangeSpec(QURAN, 'tafsir', [v(1), v(40)], groupsOf(r.shown, 3)), measure, { ...OPTS, sizes: spec.sizes });
    expect(alone.truncated).toBe(false);
    expect(alone.pages.flatMap(lines).length).toBe(r.pages.flatMap(lines).length);
    for (const p of r.pages) expect(p.height).toBeLessThanOrEqual(OPTS.height);
  });

  it('أول مجموعة أطول من ٤ صور: يُشارك أولها (partial)', () => {
    const spec = rangeSpec(QURAN, 'tafsir', [v(1), v(2)], [
      { verses: [v(1)], units: Array.from({ length: 60 }, () => para(sentence(30))) },
      ...groupsOf(1, 1),
    ]);
    const r = layoutShare(spec, measure, { ...OPTS, sizes: spec.sizes });
    expect(r.pages).toHaveLength(MAX_IMAGES);
    expect(r).toMatchObject({ truncated: true, partial: true, shown: 1 });
  });

  it('تنبيه المعاينة: ما شُورك من أصل آيات المقدار، والفوائد العامة لا تُحسب', () => {
    const spec = rangeSpec(QURAN, 'tafsir', [v(1), v(60)], groupsOf(60, 1));
    expect(rangeNote(QURAN, spec, 3, 60)).toBe(
      'المقدار أطول من ٤ صور، فتُشارَك الآيات من البقرة ١ إلى ٣ من أصل ٦٠ آية، وفي آخر الأخيرة «التتمة في تطبيق قرآن السلف».'
    );
    expect(rangeNote(QURAN, spec, 1, 10)).toBe(
      'المقدار أطول من ٤ صور، فتُشارَك الآية البقرة ١ من أصل ١٠ آيات، وفي آخر الأخيرة «التتمة في تطبيق قرآن السلف».'
    );
    const across = rangeSpec(QURAN, 'tafsir', [vOf(1, 6), v(2)], [{ verses: [vOf(1, 6)], units: [] }, { verses: [v(1)], units: [] }]);
    expect(rangeNote(QURAN, across, 2, 4)).toMatch(/فتُشارَك الآيات من الفاتحة ٦ إلى البقرة ١ من أصل ٤ آيات/);
    const general = rangeSpec(QURAN, 'fawaid', [vOf(1, 1), vOf(1, 7)], [{ verses: [vOf(1, 1), vOf(1, 7)], head: 'سورة الفاتحة', units: [] }, { verses: [vOf(1, 2)], units: [] }]);
    expect(rangeNote(QURAN, general, 1, 7)).toBeNull();
    expect(rangeNote(QURAN, general, 2, 7)).toMatch(/فتُشارَك الآية الفاتحة ٢ من أصل ٧ آيات/);
  });

  it('محتوى التبويبات: كتل التفسير، وآيات العمل من أولها إلى آخرها، والفوائد العامة بعنوانها', () => {
    expect(tafsirGroups([{ verses: [v(1), v(2)], text: 'تفسير.' }])).toEqual([{ verses: [v(1), v(2)], units: tafsirUnits('تفسير.') }]);
    const [a] = actionGroups([{ t: 'اعمل.', v: [v(2), v(4)] }]);
    expect(a.verses).toEqual([v(2), v(3), v(4)]);
    expect(a.units).toEqual([{ type: 'para', runs: [{ t: 'اعمل.', s: 'text' }], bullet: true }]);
    const f = { id: 1, t: 'فائدة.', src: 'مصدر' };
    const [g, h] = fawaidGroups(
      [
        { verses: [vOf(1, 1), vOf(1, 7)], all: true, items: [f] },
        { verses: [vOf(1, 2)], items: [f] },
      ],
      () => 'سورة الفاتحة'
    );
    expect(g).toMatchObject({ head: 'سورة الفاتحة', units: fawaidUnits([f]) });
    expect(h.head).toBeUndefined();
  });

  it('أسماء الملفات بالمقدار', () => {
    expect(rangeFileName(QURAN, 'tafsir', [v(1), v(2), v(3), v(4), v(5)])).toBe('quran-alsalaf-tafsir-2-1-5');
    expect(rangeFileName(QURAN, 'meanings', [v(7)])).toBe('quran-alsalaf-meanings-2-7');
    expect(rangeFileName(QURAN, 'fawaid', [vOf(2, 286), vOf(3, 2)])).toBe('quran-alsalaf-fawaid-2-286-3-2');
  });
});

describe('المشاركة والحفظ', () => {
  const blobs = [new Blob(['a'], { type: 'image/png' }), new Blob(['b'], { type: 'image/png' })];
  const names = imageNames('quran-alsalaf-tafsir-1-2', 2);
  let downloads;

  beforeEach(() => {
    native.on = false;
    native.shared = [];
    native.files = [];
    native.saved = [];
    native.cancel = false;
    native.saveResult = 'saved';
    native.platform = 'android';
    native.settings = 0;
    downloads = [];
    URL.createObjectURL = () => 'blob:x';
    URL.revokeObjectURL = () => {};
    HTMLAnchorElement.prototype.click = function click() {
      downloads.push(this.download);
    };
    delete navigator.share;
    delete navigator.canShare;
  });

  it('أسماء الملفات بأرقامها إن كانت أكثر من صورة', () => {
    expect(names).toEqual(['quran-alsalaf-tafsir-1-2-1.png', 'quran-alsalaf-tafsir-1-2-2.png']);
    expect(imageNames('x', 1)).toEqual(['x.png']);
  });

  it('الموقع: مشاركة المتصفح بالصور والسطر المرافق إن أتاحتها', async () => {
    const calls = [];
    navigator.canShare = ({ files }) => files.length === 2;
    navigator.share = async (data) => calls.push(data);
    expect(await shareImages(blobs, names, 'نص')).toBe('shared');
    expect(calls[0].text).toBe('نص');
    expect(calls[0].files.map((f) => f.name)).toEqual(names);
    expect(calls[0].files[0].type).toBe('image/png');
    expect(downloads).toEqual([]);

    navigator.share = async () => {
      throw Object.assign(new Error('x'), { name: 'AbortError' });
    };
    expect(await shareImages(blobs, names, 'نص')).toBe('cancelled');
  });

  it('الموقع بلا مشاركة صور (الحاسوب): تُنزل الصور ملفات، وكذلك «حفظ في الصور»', async () => {
    expect(await shareImages(blobs, names, 'نص')).toBe('downloaded');
    expect(downloads).toEqual(names);
    downloads = [];
    expect(await saveImages(blobs, names)).toBe('downloaded');
    expect(downloads).toEqual(names);
  });

  it('داخل التطبيق: الصور ملفات مؤقتة ثم قائمة مشاركة أندرويد بها وبالسطر المرافق', async () => {
    native.on = true;
    expect(await shareImages(blobs, names, 'نص')).toBe('shared');
    expect(native.files.map((f) => f.path)).toEqual(names.map((n) => `share/${n}`));
    expect(native.files[0]).toMatchObject({ directory: 'CACHE', data: btoa('a') });
    expect(native.shared).toEqual([{ files: names.map((n) => `file:///cache/share/${n}`), text: 'نص' }]);

    native.cancel = true;
    expect(await shareImages(blobs, names, 'نص')).toBe('cancelled');
  });

  it('داخل التطبيق: «حفظ في الصور» في معرض الجوال، أو رفض الإذن', async () => {
    native.on = true;
    expect(await saveImages(blobs, names)).toBe('saved');
    expect(native.saved).toEqual([{ images: [{ name: names[0], data: btoa('a') }, { name: names[1], data: btoa('b') }] }]);
    native.saveResult = 'denied';
    expect(await saveImages(blobs, names)).toBe('denied');
  });

  it('الآيفون (آيفون ٣ ب): «حفظ في الصور» ظاهر ويحفظ بإضافة الآيفون بالصيغة نفسها', async () => {
    native.on = true;
    native.platform = 'ios';
    expect(saveAvailable()).toBe(true);
    expect(await saveImages(blobs, names)).toBe('saved');
    expect(native.saved).toEqual([{ images: [{ name: names[0], data: btoa('a') }, { name: names[1], data: btoa('b') }] }]);
    native.saveResult = 'denied';
    expect(await saveImages(blobs, names)).toBe('denied');
  });

  it('رسائل الحفظ: «الصور» في الآيفون و«معرض الجوال» في أندرويد، والرفض في الآيفون بزر الإعدادات', async () => {
    expect(saveToast('saved', false, 'ios')).toEqual({ text: 'حُفظت الصورة في الصور' });
    expect(saveToast('saved', true, 'ios')).toEqual({ text: 'حُفظت الصور في الصور' });
    expect(saveToast('saved', false, 'android')).toEqual({ text: 'حُفظت الصورة في معرض الجوال' });
    expect(saveToast('saved', true, 'android')).toEqual({ text: 'حُفظت الصور في معرض الجوال' });
    expect(saveToast('downloaded', true, 'web')).toEqual({ text: 'نُزلت الصور' });
    expect(saveToast('denied', false, 'android')).toEqual({ text: 'لم يُسمح للتطبيق بحفظ الصور' });
    expect(saveToast('failed', false, 'ios')).toEqual({ text: 'تعذر حفظ الصور' });
    const denied = saveToast('denied', false, 'ios');
    expect(denied.text).toBe('لم يُسمح للتطبيق بحفظ الصور، اسمح له من إعدادات الجوال');
    expect(denied.action.label).toBe('الإعدادات');
    native.on = true;
    native.platform = 'ios';
    await denied.action.run();
    expect(native.settings).toBe(1);
  });
});
