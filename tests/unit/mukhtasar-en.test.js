// المختصر الإنجليزي («اللغات» الجلسة ٣أ، ٢٠٢٦-١٢-١١): مصدره في قائمة التفاسير بالإنجليزية وحدها وأولها، والاختيار
// محفوظ لكل لغة (الافتراضي في الإنجليزية المختصر الإنجليزي، وفي العربية الميسّر)، وصفات المختصر له (المقاصد والفوائد)،
// والوسم «Machine translation» — src/data/tafsirs.js وsrc/lib/study.js
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { TAFSIR_SOURCES, availableIn, baseOf, tafsirInfo, tafsirSourcesFor } from '../../src/data/tafsirs.js';
import en from '../../src/i18n/en.js';

describe('مصدر المختصر الإنجليزي', () => {
  it('ترجمة آلية عن المختصر، بالإنجليزية', () => {
    const s = tafsirInfo('mukhtasar-en');
    expect(s).toMatchObject({ lang: 'en', mt: true, base: 'mukhtasar' });
    expect(s.bytes).toBeUndefined(); // مبني مع التطبيق كالمختصر العربي، لا يُحمَّل بزرّ
    expect(baseOf('mukhtasar-en')).toBe('mukhtasar');
    expect(baseOf('saadi')).toBe('saadi');
  });

  it('في الإنجليزية أول القائمة ثم التفاسير العربية كلها، وفي العربية لا يظهر', () => {
    const arabic = TAFSIR_SOURCES.filter((s) => !s.lang).map((s) => s.id);
    expect(tafsirSourcesFor('en').map((s) => s.id)).toEqual(['mukhtasar-en', ...arabic]);
    expect(tafsirSourcesFor('ar').map((s) => s.id)).toEqual(arabic);
    expect(availableIn('mukhtasar-en', 'ar')).toBe(false);
    expect(availableIn('mukhtasar-en', 'en')).toBe(true);
    expect(availableIn('saadi', 'en')).toBe(true);
    expect(availableIn('unknown', 'en')).toBe(false);
  });

  it('اسمه واسم كتابه و«ترجمة آلية» وعنوانا المقاصد والفوائد مترجمة في الإنجليزية', () => {
    const s = tafsirInfo('mukhtasar-en');
    expect(en[s.name]).toBe('Al-Mukhtasar (English)');
    expect(en[s.title]).toMatch(/machine translation/i);
    expect(en['ترجمة آلية']).toBe('Machine translation');
    expect(en['من مقاصد السورة']).toBeTruthy();
    expect(en['من فوائد الآيات']).toBeTruthy();
  });
});

describe('اختيار التفسير لكل لغة', () => {
  let S;
  let I;
  beforeEach(async () => {
    localStorage.clear();
    vi.resetModules();
    I = await import('../../src/lib/i18n.js');
    S = await import('../../src/lib/study.js');
  });

  it('الافتراضي: الميسّر في العربية، والمختصر الإنجليزي في الإنجليزية', () => {
    expect(S.readTafsirSource('ar')).toBe('muyassar');
    expect(S.readTafsirSource('en')).toBe('mukhtasar-en');
  });

  it('الاختيار يُحفظ للغته وحدها، ولا يرث أحدهما الآخر', () => {
    S.saveTafsirSource('saadi', 'ar');
    expect(localStorage.getItem('hq.tafsir')).toBe('saadi');
    expect(S.readTafsirSource('en')).toBe('mukhtasar-en');
    S.saveTafsirSource('mukhtasar', 'en');
    expect(localStorage.getItem('hq.tafsir.en')).toBe('mukhtasar');
    // السعدي يُحمَّل بزرّ ولم يُحمَّل هنا: يُعرض مكانه الافتراضي
    expect(S.readTafsirSource('ar')).toBe('muyassar');
    expect(S.readTafsirSource('en')).toBe('mukhtasar');
  });

  it('تفسير غير متاح في اللغة (المختصر الإنجليزي محفوظًا للعربية) يُعرض مكانه افتراضيها', () => {
    localStorage.setItem('hq.tafsir', 'mukhtasar-en');
    expect(S.readTafsirSource('ar')).toBe('muyassar');
  });

  it('بلا لغة صريحة: لغة الواجهة الجارية', () => {
    I.setLang('en');
    expect(S.readTafsirSource()).toBe('mukhtasar-en');
    S.saveTafsirSource('muyassar');
    expect(localStorage.getItem('hq.tafsir.en')).toBe('muyassar');
    I.setLang('ar');
    expect(S.readTafsirSource()).toBe('muyassar');
    expect(localStorage.getItem('hq.tafsir')).toBeNull();
  });

  it('المختصر عربيًّا ومترجمًا له المقاصد والفوائد', () => {
    expect(S.isMukhtasar('mukhtasar')).toBe(true);
    expect(S.isMukhtasar('mukhtasar-en')).toBe(true);
    expect(S.isMukhtasar('muyassar')).toBe(false);
  });
});

// الملف المبني (scripts/translate/run.mjs build): بشكل المختصر العربي نفسه، كاملًا، بلا عربية إلا صيغ التعظيم كما في رواد
const BUILT = existsSync('public/data/tafsir-mukhtasar-en.json');
describe.runIf(BUILT)('الملف المبني public/data/tafsir-mukhtasar-en.json', () => {
  const load = (f) => (BUILT ? JSON.parse(readFileSync(f, 'utf8')) : null);
  const AR = load('public/data/tafsir-mukhtasar.json');
  const EN = load('public/data/tafsir-mukhtasar-en.json');
  const HONORIFICS = /\((?:عليه|عليها|عليهما|عليهم) السلام\)|\(رضي الله (?:عنه|عنها|عنهما|عنهم)\)/g;

  it('ترجمة آلية موسومة، لكل آية تفسير، ولكل سورة مقاصد، ولكل فائدة ترجمة', () => {
    expect(EN.mt).toBe(true);
    expect(EN.verses).toHaveLength(AR.verses.length);
    expect(EN.verses.every((x) => typeof x === 'string' && x.trim())).toBe(true);
    expect(Object.keys(EN.maqasid)).toEqual(Object.keys(AR.maqasid));
    expect(Object.values(EN.maqasid).every((x) => x.trim())).toBe(true);
    for (const [p, list] of Object.entries(AR.fawaid)) expect(EN.fawaid[p]).toHaveLength(list.length);
    expect(Object.values(EN.fawaid).flat().every((x) => x.trim())).toBe(true);
  });

  it('الآيتان بتفسير عربي واحد لهما ترجمة واحدة', () => {
    for (let v = 1; v < AR.verses.length; v++) if (AR.verses[v] === AR.verses[v - 1]) expect(EN.verses[v]).toBe(EN.verses[v - 1]);
  });

  it('لا نص عربي إلا صيغ التعظيم، و«Allah» لا «God» اسمًا لله', () => {
    const all = [...EN.verses, ...Object.values(EN.maqasid), ...Object.values(EN.fawaid).flat()];
    for (const x of all) expect(x.replace(HONORIFICS, '')).not.toMatch(/[؀-ۿ]/);
    expect(EN.verses[0]).toMatch(/Allah/);
  });
});
