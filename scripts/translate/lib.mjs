// أداة الترجمة الآلية بالـAPI («اللغات» الجلسة ٣أ، ٢٠٢٦-١٢-١١): دوال خالصة بلا شبكة، تختبرها tests/unit/translate.test.js.
//
// الطريقة (بقرار صاحب المشروع، البند ٨ في ROADMAP.md):
//   • تُقسم المادة «وحدات»: نص عربي واحد لكل وحدة (تفسير آية، فائدة، مقصد سورة)، والنص المكرر (آيتان بتفسير واحد) وحدة واحدة.
//   • تُجمع الوحدات طلباتٍ بحجم محدود، ويُرسل الكل دفعةً واحدة (Message Batches، نصف السعر) إلى Claude Opus 5.5.
//   • يُعطى النموذج قاموس المصطلحات المعتمد (glossary-en.json، بأسلوب ترجمة مركز رواد)، ومع كل آية ترجمة رواد لها
//     (فيوافق التفسير الترجمة التي تظهر فوقه في التطبيق)، ومع كل اقتباس قرآني له عزو «(السورة: رقم)» ترجمة رواد لتلك الآية.
//   • تُفحص كل ترجمة آليًّا (checkTranslation)، وما فشل يُعاد بملاحظاته، ثم تُراجع عيّنة نحو ١٠٪ مراجعةً آلية.
import { createHash } from 'node:crypto';

export const MODEL = 'claude-opus-5-5';
// أسعار الدفعات لـOpus 5.5 (نصف السعر العادي ٤$/٢٠$ لكل مليون token)
export const PRICE = { input: 2, cacheWrite: 2.5, cacheRead: 0.2, output: 10 };

const DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const westernDigits = (s) => String(s).replace(/[٠-٩]/g, (d) => DIGITS.indexOf(d));

// النص بلا أرقام حواشي ترجمة رواد «[1]»
export const plainRowwad = (text) => text.replace(/\[\d+\]/g, '').replace(/ {2,}/g, ' ').trim();

export const hashOf = (s) => createHash('sha256').update(s).digest('hex').slice(0, 12);

// ---------- الوحدات ----------
// المختصر: { verses: [نص كل آية حفص], fawaid: { صفحة: [فوائدها] }, maqasid: { سورة: نص } }
// ⇐ [{ id, ar, verses?: [أرقام الآيات التي يفسّرها النص] }]
//   v{أول آية}: تفسير آية (أو آيات متتالية بنص واحد)، f{صفحة}.{ترتيب}: فائدة، m{سورة}: مقاصد السورة
export function mukhtasarUnits(data) {
  const units = [];
  const byText = new Map();
  data.verses.forEach((ar, v) => {
    if (!ar) return;
    const u = byText.get(ar);
    if (u) u.verses.push(v);
    else {
      const unit = { id: `v${v}`, ar, verses: [v] };
      byText.set(ar, unit);
      units.push(unit);
    }
  });
  for (const [s, ar] of Object.entries(data.maqasid)) if (ar) units.push({ id: `m${s}`, ar });
  for (const [p, list] of Object.entries(data.fawaid)) list.forEach((ar, i) => ar && units.push({ id: `f${p}.${i}`, ar }));
  return units;
}

// العزو القرآني في النص: «(الأعراف: 23)»، «(البقرة: ٢٣٤)»، «(الأنبياء: 98-101)» ⇐ [أرقام الآيات]
export function quoteRefs(text, quran) {
  const out = [];
  for (const m of text.matchAll(/\(([^():]{2,20}): ?([0-9٠-٩]{1,3})(?: ?[-–] ?([0-9٠-٩]{1,3}))?\)/g)) {
    const s = quran.suras.findIndex((x) => x.name === m[1].trim()) + 1;
    if (!s) continue;
    const a = Number(westernDigits(m[2]));
    const b = m[3] ? Number(westernDigits(m[3])) : a;
    for (let k = a; k <= b; k++) {
      const v = quran.verses.findIndex((x) => x.s === s && x.a === k);
      if (v >= 0 && !out.includes(v)) out.push(v);
    }
  }
  return out;
}

const refOf = (quran, list) => {
  const a = quran.verses[list[0]];
  const b = quran.verses[list.at(-1)];
  return list.length === 1 ? `${a.s}:${a.a}` : a.s === b.s ? `${a.s}:${a.a}-${b.a}` : `${a.s}:${a.a}-${b.s}:${b.a}`;
};

// ما يُرسل للنموذج مع كل وحدة: نصها، والآية التي تفسّرها بترجمة رواد، وترجمة الآيات المعزوّ إليها في اقتباساتها
export function unitPayload(unit, quran, rowwad) {
  const p = { id: unit.id, arabic: unit.ar };
  if (unit.verses) {
    p.verse = refOf(quran, unit.verses);
    p.rowwad = unit.verses.map((v) => plainRowwad(rowwad.verses[v])).join(' ');
  }
  const refs = quoteRefs(unit.ar, quran).filter((v) => !unit.verses?.includes(v));
  if (refs.length) p.quoted = refs.map((v) => ({ verse: refOf(quran, [v]), rowwad: plainRowwad(rowwad.verses[v]) }));
  return p;
}

// الوحدات طلباتٍ متتالية، كل طلب نحو maxChars حرفًا عربيًّا (ووحدة أطول منه طلبٌ وحدها)
export function chunkUnits(units, maxChars = 7000) {
  const out = [];
  let cur = [];
  let size = 0;
  for (const u of units) {
    if (cur.length && size + u.ar.length > maxChars) {
      out.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(u);
    size += u.ar.length;
  }
  if (cur.length) out.push(cur);
  return out;
}

// ---------- التوجيه ----------
export function translateSystem(glossary, work) {
  const terms = glossary.terms.map((t) => `- ${t.ar} → ${t.en}${t.note ? ` (${t.note})` : ''}`).join('\n');
  return `You are an expert translator of classical Sunni Islamic scholarship from Arabic into English, translating ${work} for an English edition of a Qur’an app that follows the way of the Salaf. Your translation will be shown directly under the Rowwad Translation Center English translation of the verse, so terminology must match it.

## Rules
${glossary.rules.map((r) => `- ${r}`).join('\n')}
- Every item has its own id; translate each item completely and independently, and return exactly one translation per id.
- Qur’an quotations between ﴿ ﴾ stay between ﴿ ﴾ in English. When "rowwad" or "quoted" gives the Rowwad translation of the quoted verse, use Rowwad’s wording for the quotation: the whole verse if the whole verse is quoted, or the matching part of Rowwad’s wording if only part of it is quoted. Never invent a different translation of a verse that Rowwad gives.
- References such as (الأعراف: 23) become (Al-A‘rāf: 23), with the sūrah name transliterated as in Rowwad’s style; write all numbers with Western digits.
- Lettered points (أ - ، ب - ، ج - …) become (a - , b - , c - …).
- "verse" and "rowwad" are context only (the verse this text explains); do not translate or repeat them unless the Arabic quotes them.
- Output plain text only: no Markdown, no notes, no brackets of your own except where the meaning needs a short clarifying insertion in square brackets, as Rowwad does.

## Glossary (follow exactly)
${terms}`;
}

export const TRANSLATE_SCHEMA = {
  type: 'object',
  properties: {
    translations: {
      type: 'array',
      items: {
        type: 'object',
        properties: { id: { type: 'string' }, en: { type: 'string' } },
        required: ['id', 'en'],
        additionalProperties: false,
      },
    },
  },
  required: ['translations'],
  additionalProperties: false,
};

// طلب واحد للدفعة. feedback: { id: ملاحظة } لإعادة ترجمة ما فشل في الفحص أو المراجعة
export function translateRequest({ customId, system, payloads, effort, feedback }) {
  const items = payloads.map((p) => (feedback?.[p.id] ? { ...p, fix: feedback[p.id] } : p));
  const note = feedback
    ? '\nSome items carry "fix": a problem found in an earlier translation of that item. Translate those items again, avoiding the problem.'
    : '';
  return {
    custom_id: customId,
    params: {
      model: MODEL,
      max_tokens: 32000,
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      output_config: { effort, format: { type: 'json_schema', schema: TRANSLATE_SCHEMA } },
      messages: [
        {
          role: 'user',
          content: `Translate the "arabic" of each item into English.${note}\n\n${JSON.stringify(items, null, 1)}`,
        },
      ],
    },
  };
}

// ---------- المراجعة الآلية ----------
export function reviewSystem(glossary, work) {
  return `${translateSystem(glossary, work)}

## Your task now: review
You are now the reviewer. For each item you receive the Arabic, its English translation, and context. Check: faithfulness (nothing added, omitted or changed in meaning), creed (divine attributes affirmed without interpretation or likening), glossary terminology, Qur’an quotations matching Rowwad’s wording, and clear natural English.
Return verdict "ok" when the translation is correct (minor stylistic preferences are not errors). Otherwise return "fix", list each problem in "issues" with its category in brackets — [meaning], [omission], [addition], [creed], [glossary], [quote], [english] — and give the full corrected translation in "fixed". For "ok", leave "issues" and "fixed" empty.`;
}

export const REVIEW_SCHEMA = {
  type: 'object',
  properties: {
    reviews: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          verdict: { type: 'string', enum: ['ok', 'fix'] },
          issues: { type: 'string' },
          fixed: { type: 'string' },
        },
        required: ['id', 'verdict', 'issues', 'fixed'],
        additionalProperties: false,
      },
    },
  },
  required: ['reviews'],
  additionalProperties: false,
};

export function reviewRequest({ customId, system, items, effort }) {
  return {
    custom_id: customId,
    params: {
      model: MODEL,
      max_tokens: 32000,
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      output_config: { effort, format: { type: 'json_schema', schema: REVIEW_SCHEMA } },
      messages: [{ role: 'user', content: `Review each item.\n\n${JSON.stringify(items, null, 1)}` }],
    },
  };
}

// عيّنة المراجعة: نحو frac من الوحدات، ثابتة بين التشغيلات (بالتجزئة لا عشوائيًّا)
export const inSample = (id, frac = 0.1) => parseInt(hashOf(`review:${id}`).slice(0, 8), 16) / 0xffffffff < frac;

// ---------- قراءة النتائج ----------
// نص الرد JSON (مخرجات منظَّمة) ⇐ الكائن، أو null إن لم يُقرأ
export function parseJsonReply(message) {
  const text = (message?.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// ---------- الفحص الآلي لكل ترجمة ----------
// صيغ التعظيم التي تبقى بالعربية كما في ترجمة رواد
const HONORIFICS = /\((?:عليه|عليها|عليهما|عليهم) السلام\)|\(رضي الله (?:عنه|عنها|عنهما|عنهم)\)/g;
const items = (s) => (s.match(/(?:^|[\s.:؛،])[0-9٠-٩]{1,2} ?- /g) ?? []).length;

// ⇐ [ملاحظات] (فارغة إن سلمت)
export function checkTranslation(ar, en) {
  const issues = [];
  if (!en || !en.trim()) return ['empty translation'];
  if (/[؀-ۿݐ-ݿ]/.test(en.replace(HONORIFICS, ''))) issues.push('contains Arabic text (only the Rowwad honorifics may stay in Arabic)');
  if (items(ar) !== items(en)) issues.push(`numbered points: Arabic has ${items(ar)}, English has ${items(en)}`);
  const qa = (ar.match(/﴿/g) ?? []).length;
  const qe = (en.match(/﴿/g) ?? []).length;
  if (qa !== qe) issues.push(`Qur’an quotations ﴿﴾: Arabic has ${qa}, English has ${qe}`);
  const ratio = en.length / ar.length;
  if (ar.length > 80 && (ratio < 0.8 || ratio > 2.8)) issues.push(`length looks wrong (English/Arabic = ${ratio.toFixed(2)}): possible omission or addition`);
  // «God» لا تُكتب اسمًا لله؛ تُقبل حيث في العربي «إله» (كما في رواد: «your God and the God of your fathers»)
  if (/\bGod\b/.test(en) && !/إله|إلٰه|الإله/.test(ar)) issues.push('uses “God” where the glossary requires “Allah”');
  return issues;
}

// ---------- التكلفة ----------
export function costOf(usage) {
  const u = usage ?? {};
  return (
    ((u.input_tokens ?? 0) * PRICE.input +
      (u.cache_creation_input_tokens ?? 0) * PRICE.cacheWrite +
      (u.cache_read_input_tokens ?? 0) * PRICE.cacheRead +
      (u.output_tokens ?? 0) * PRICE.output) /
    1e6
  );
}

export function addUsage(total, u) {
  for (const k of ['input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens', 'output_tokens']) total[k] = (total[k] ?? 0) + (u?.[k] ?? 0);
  total.reasoning_tokens = (total.reasoning_tokens ?? 0) + (u?.output_tokens_details?.reasoning_tokens ?? 0);
  return total;
}

// ---------- البناء ----------
// المختصر الإنجليزي بشكل العربي نفسه: { v, source, mt, verses, fawaid, maqasid } — النص المترجم في مكان كل نص عربي.
// ما لم يُترجم بعدُ يبقى '' (ويظهر في التطبيق كآية بلا تفسير)
export function buildMukhtasarEn(data, store) {
  const en = (id) => store[id]?.en ?? '';
  const units = mukhtasarUnits(data);
  const verses = new Array(data.verses.length).fill('');
  for (const u of units) if (u.verses) for (const v of u.verses) verses[v] = en(u.id);
  const maqasid = {};
  for (const s of Object.keys(data.maqasid)) maqasid[s] = en(`m${s}`);
  const fawaid = {};
  for (const [p, list] of Object.entries(data.fawaid)) fawaid[p] = list.map((_, i) => en(`f${p}.${i}`));
  return { verses, fawaid, maqasid };
}
