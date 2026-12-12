// أداة الترجمة الآلية بالـAPI («اللغات» الجلسة ٣أ، ٢٠٢٦-١٢-١١): الوحدات، والعزو القرآني، والطلبات، والفحص الآلي،
// والتكلفة، والبناء — scripts/translate/lib.mjs (بلا اتصال بالـAPI)
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as L from '../../scripts/translate/lib.mjs';

const load = (f) => JSON.parse(readFileSync(f, 'utf8'));
const HAFS = load('public/data/quran.json');
const MUKH = load('public/data/tafsir-mukhtasar.json');
const ROWWAD = load('public/data/translation-en.json');
const GLOSSARY = load('scripts/translate/glossary-en.json');
const at = (s, a) => HAFS.verses.findIndex((v) => v.s === s && v.a === a);

describe('وحدات المختصر', () => {
  const units = L.mukhtasarUnits(MUKH);
  const ids = new Set(units.map((u) => u.id));

  it('كل نص عربي وحدة واحدة: التفسير والمقاصد والفوائد، والنص المكرر لآيتين وحدة واحدة', () => {
    expect(ids.size).toBe(units.length);
    const verseUnits = units.filter((u) => u.verses);
    expect(verseUnits).toHaveLength(new Set(MUKH.verses.filter(Boolean)).size);
    expect(units.filter((u) => u.id.startsWith('m'))).toHaveLength(114);
    expect(units.filter((u) => u.id.startsWith('f'))).toHaveLength(Object.values(MUKH.fawaid).flat().length);
    // كل آية في وحدة واحدة
    const covered = verseUnits.flatMap((u) => u.verses).sort((a, b) => a - b);
    expect(covered).toEqual(MUKH.verses.map((_, v) => v));
  });

  it('معرّف وحدة الآية أول آياتها، ونصها نص المختصر نفسه', () => {
    const u = units.find((x) => x.id === `v${at(2, 255)}`);
    expect(u.ar).toBe(MUKH.verses[at(2, 255)]);
    expect(u.verses).toContain(at(2, 255));
  });

  it('الطلبات بحجم محدود، والوحدات بترتيبها بلا نقص ولا تكرار', () => {
    const chunks = L.chunkUnits(units, 7000);
    expect(chunks.flat()).toEqual(units);
    for (const c of chunks) if (c.length > 1) expect(c.reduce((s, u) => s + u.ar.length, 0)).toBeLessThanOrEqual(7000);
  });
});

describe('العزو القرآني وترجمة رواد مع الوحدة', () => {
  it('«(الأعراف: 23)» و«(البقرة: ٢٣٤)» تُقرأ آياتٍ، والمدى كله', () => {
    expect(L.quoteRefs('﴿…﴾ (الأعراف: 23)، فقبل', HAFS)).toEqual([at(7, 23)]);
    expect(L.quoteRefs('(البقرة: ٢٣٤).', HAFS)).toEqual([at(2, 234)]);
    expect(L.quoteRefs('(الأنبياء: 98-100)', HAFS)).toEqual([at(21, 98), at(21, 99), at(21, 100)]);
    expect(L.quoteRefs('(كلمة: 3) بلا سورة', HAFS)).toEqual([]);
  });

  it('مع تفسير الآية ترجمة رواد لها بلا أرقام حواشٍ، ومع الاقتباس المعزوّ ترجمة آيته', () => {
    const u = L.mukhtasarUnits(MUKH).find((x) => x.id === `v${at(2, 37)}`);
    const p = L.unitPayload(u, HAFS, ROWWAD);
    expect(p.verse).toBe('2:37');
    expect(p.rowwad).toBe(L.plainRowwad(ROWWAD.verses[at(2, 37)]));
    expect(p.rowwad).not.toMatch(/\[\d+\]/);
    expect(p.quoted).toEqual([{ verse: '7:23', rowwad: L.plainRowwad(ROWWAD.verses[at(7, 23)]) }]);
  });
});

describe('التوجيه والطلبات', () => {
  const system = L.translateSystem(GLOSSARY, 'Al-Mukhtasar');

  it('القاموس المعتمد كله في التوجيه، وقواعد الاقتباس والصفات', () => {
    for (const t of GLOSSARY.terms) expect(system).toContain(`${t.ar} → ${t.en}`);
    expect(system).toMatch(/Rowwad/);
    expect(system).toMatch(/no figurative interpretation/);
    expect(GLOSSARY.terms.find((t) => t.ar === 'الله').en).toBe('Allah');
    expect(GLOSSARY.terms.find((t) => t.ar === 'استوى على العرش').en).toBe('rose over the Throne');
  });

  it('طلب الدفعة: Opus 5.5 بمخرجات منظَّمة، والتوجيه مخزَّن، وملاحظات الإعادة مع وحداتها وحدها', () => {
    const r = L.translateRequest({ customId: 't0-0', system, effort: 'medium', payloads: [{ id: 'v1', arabic: 'نص' }, { id: 'v2', arabic: 'نص' }], feedback: { v2: 'omission' } });
    expect(r.custom_id).toBe('t0-0');
    expect(r.params.model).toBe('claude-opus-5-5');
    expect(r.params.output_config).toEqual({ effort: 'medium', format: { type: 'json_schema', schema: L.TRANSLATE_SCHEMA } });
    expect(r.params.system[0].cache_control).toEqual({ type: 'ephemeral' });
    expect(r.params).not.toHaveProperty('thinking');
    const items = JSON.parse(r.params.messages[0].content.slice(r.params.messages[0].content.indexOf('[')));
    expect(items).toEqual([{ id: 'v1', arabic: 'نص' }, { id: 'v2', arabic: 'نص', fix: 'omission' }]);
  });

  it('المراجعة بمخرجات منظَّمة: حكم وملاحظات وتصحيح', () => {
    const r = L.reviewRequest({ customId: 'v0-0', system: L.reviewSystem(GLOSSARY, 'X'), effort: 'medium', items: [] });
    expect(r.params.output_config.format.schema).toBe(L.REVIEW_SCHEMA);
    expect(r.params.system[0].text).toMatch(/\[creed\]/);
  });

  it('عيّنة المراجعة ثابتة ونحو النسبة المطلوبة', () => {
    const ids = L.mukhtasarUnits(MUKH).map((u) => u.id);
    const picked = ids.filter((id) => L.inSample(id, 0.1));
    expect(picked.length / ids.length).toBeGreaterThan(0.08);
    expect(picked.length / ids.length).toBeLessThan(0.12);
    expect(ids.filter((id) => L.inSample(id, 0.1))).toEqual(picked);
  });

  it('قراءة الرد: نص JSON، وnull لما لا يُقرأ', () => {
    expect(L.parseJsonReply({ content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: '{"translations":[]}' }] })).toEqual({ translations: [] });
    expect(L.parseJsonReply({ content: [{ type: 'text', text: '{"trans' }] })).toBeNull();
  });
});

describe('الفحص الآلي لكل ترجمة', () => {
  const ar = 'باسم الله أبدأ قراءة القرآن، مستعينًا به تعالى. وقد تضمنت البسملة ثلاثة من أسماء الله الحسنى، وهي: 1 - (الله)؛ أي: المعبود بحق. 2 - (الرَّحْمَن)؛ أي: ذو الرحمة الواسعة.';
  const good = 'In the name of Allah I begin reciting the Qur’an, seeking His help. The basmalah contains three of the Most Beautiful Names of Allah: 1 - (Allah), i.e., the One truly worshiped. 2 - (the Most Compassionate), i.e., the Possessor of vast mercy.';

  it('الترجمة السليمة بلا ملاحظات، وصيغ التعظيم العربية مقبولة كما في رواد', () => {
    expect(L.checkTranslation(ar, good)).toEqual([]);
    expect(L.checkTranslation('قال موسى عليه السلام لقومه: اتقوا الله واعبدوه وحده لا شريك له، فهو ربكم ورب آبائكم الأولين.', 'Moses (عليه السلام) said to his people, “Fear Allah and worship Him alone, with no partner; He is your Lord and the Lord of your forefathers.”')).toEqual([]);
  });

  it('تُكشف: الفراغ، وبقاء العربية، ونقص البنود المرقّمة أو الاقتباسات، والطول الشاذ، و«God» اسمًا لله', () => {
    expect(L.checkTranslation(ar, '')).toEqual(['empty translation']);
    expect(L.checkTranslation(ar, good.replace('(Allah)', '(الله)')).join()).toMatch(/Arabic text/);
    expect(L.checkTranslation(ar, good.replace('2 - ', '')).join()).toMatch(/numbered points/);
    expect(L.checkTranslation(`${ar} ﴿الحمد لله﴾`, good).join()).toMatch(/quotations/);
    expect(L.checkTranslation(ar, 'In the name of Allah.').join()).toMatch(/length/);
    const ar2 = 'خلق الله السماوات والأرض في ستة أيام، ثم استوى على العرش استواءً يليق بجلاله سبحانه.';
    expect(L.checkTranslation(ar2, 'Allah created the heavens and the earth in six days, then rose over the Throne in a manner befitting His Majesty.')).toEqual([]);
    expect(L.checkTranslation(ar2, 'God created the heavens and the earth in six days, then rose over the Throne in a manner befitting His Majesty.').join()).toMatch(/God/);
  });

  it('«God» مقبولة حيث في العربي «إله» أو «معبود» (كرواد: «your god is one God»)', () => {
    expect(L.checkTranslation('فمعبودكم بحق معبود واحد لا شريك له، فله وحده انقادوا بالإذعان والطاعة.', 'So the One you truly worship is one God who has no partner, so submit to Him alone with obedience.')).toEqual([]);
    expect(L.checkTranslation('لا إله إلا هو، له الأسماء الحسنى سبحانه وتعالى عما يشركون.', 'There is no God but He; to Him belong the Most Beautiful Names.')).toEqual([]);
  });
});

describe('التكلفة والبناء', () => {
  it('أسعار دفعات Opus 5.5 (نصف ٤$/٢٠$)', () => {
    expect(L.costOf({ input_tokens: 1e6, output_tokens: 1e6 })).toBeCloseTo(12);
    expect(L.costOf({ cache_read_input_tokens: 1e6, cache_creation_input_tokens: 1e6 })).toBeCloseTo(2.7);
    const t = L.addUsage({}, { input_tokens: 5, output_tokens: 7, output_tokens_details: { reasoning_tokens: 3 } });
    expect(L.addUsage(t, { input_tokens: 1 })).toMatchObject({ input_tokens: 6, output_tokens: 7, reasoning_tokens: 3 });
  });

  it('المختصر الإنجليزي بشكل العربي: النص المترجم لكل آيات الوحدة، وما لم يُترجم فارغ', () => {
    const units = L.mukhtasarUnits(MUKH);
    const shared = units.find((u) => u.verses?.length > 1);
    const store = { [shared.id]: { en: 'X' }, m1: { en: 'Aims' }, 'f1.0': { en: 'Benefit' } };
    const out = L.buildMukhtasarEn(MUKH, store);
    expect(out.verses).toHaveLength(MUKH.verses.length);
    for (const v of shared.verses) expect(out.verses[v]).toBe('X');
    expect(out.maqasid['1']).toBe('Aims');
    expect(out.maqasid['2']).toBe('');
    expect(out.fawaid['1'][0]).toBe('Benefit');
    expect(out.fawaid['1']).toHaveLength(MUKH.fawaid['1'].length);
  });
});
