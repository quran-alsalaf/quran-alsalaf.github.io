// بيانات صفحات المحتوى (تفسير · معاني الكلمات · العمل بالآيات) لنطاق من الآيات.
//
// التفاسير المبنية مع التطبيق تُحمل عند أول فتح لها لا عند فتح التطبيق، وعامل الخدمة يحفظها مسبقًا،
// فتعمل بلا إنترنت. والتفاسير الكبيرة تُحمل بزر ثم تُقرأ من ذاكرتها (src/lib/tafsirDownload.js).
import { useEffect, useState, useSyncExternalStore } from 'react';
import { availableIn, baseOf, tafsirInfo } from '../data/tafsirs.js';
import { isTafsirReady, readDownloadedTafsir, subscribeTafsirDownloads, tafsirDownloads } from './tafsirDownload.js';
import { hafsOf } from './verseMap.js';
import { suraName } from '../data/quran.js';
import { getLang, num, useLang } from './i18n.js';

// (import.meta.env غائب خارج Vite، كاختبارات المتصفح التي تستورد paragraphs)
const BASE = import.meta.env?.BASE_URL ?? '/';
// مصادر التفسير (المبنية مع التطبيق، وما يُحمل بزر، والمترجمة) في src/data/tafsirs.js
export { TAFSIR_SOURCES, tafsirInfo, tafsirSourcesFor } from '../data/tafsirs.js';

// الاختيار محفوظ لكل لغة (٢٠٢٦-١٢-١١، «اللغات» الجلسة ٣أ): في العربية الافتراضي الميسر (٢٠٢٦-١١-١٤، كان المختصر)،
// وفي الإنجليزية المختصر الإنجليزي (بقرار صاحب المشروع)؛ فلا يرث مستخدم الإنجليزية اختيارًا عربيًا ولا العكس.
export const TAFSIR_KEYS = { ar: 'hq.tafsir', en: 'hq.tafsir.en' };
export const DEFAULT_TAFSIRS = { ar: 'muyassar', en: 'mukhtasar-en' };
const keyOf = (lang) => TAFSIR_KEYS[lang] ?? TAFSIR_KEYS.ar;
const defaultOf = (lang) => DEFAULT_TAFSIRS[lang] ?? DEFAULT_TAFSIRS.ar;

// الاختيار في الجلسة إن تعذر التخزين (لكل لغة)، ومن يتابعه (صفحات المحتوى وبطاقة الآية معًا)
const sessionChoice = {};
const listeners = new Set();

// مصدر يصلح في اللغة: متاح فيها، ومكتمل التحميل إن كان يُحمل بزر؛ وإلا الافتراضي
const usable = (id, lang) => (availableIn(id, lang) && isTafsirReady(id) ? id : defaultOf(lang));

// مصدر التفسير المختار في لغة الواجهة: يُحفظ ويبقى في كل فتح لاحق.
// وتفسير يُحمل بزر ولم يكتمل تحميله (أو مسح المتصفح ملفاته) يُعرض مكانه الافتراضي
export function readTafsirSource(lang = getLang()) {
  let id = sessionChoice[lang] ?? null;
  try {
    id = localStorage.getItem(keyOf(lang)) ?? id;
  } catch {
    // التخزين غير متاح
  }
  return usable(id, lang);
}

export function saveTafsirSource(id, lang = getLang()) {
  sessionChoice[lang] = id;
  try {
    localStorage.setItem(keyOf(lang), id);
  } catch {
    // التخزين غير متاح: يسري في هذه الجلسة وحدها
  }
  for (const f of listeners) f();
}

// [المصدر المختار، تغييره]: اختيار واحد في صفحات المحتوى وبطاقة الآية، يتبعه كلاهما فورًا، ويتبع لغة الواجهة
export function useTafsirSource() {
  const lang = useLang();
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    listeners.add(f);
    return () => listeners.delete(f);
  }, []);
  // يُعاد الحساب إذا تغيرت حالة التحميل
  useSyncExternalStore(subscribeTafsirDownloads, tafsirDownloads);
  return [readTafsirSource(lang), (id) => saveTafsirSource(id, lang)];
}

// هل المصدر مختصرٌ (عربي أو مترجم)؟ له «من مقاصد السورة» و«من فوائد الآيات» وروابط المذكرات
export const isMukhtasar = (id) => baseOf(id) === 'mukhtasar';

// آيات لم يُفرد لها المفسر كلامًا (السعدي والبغوي وابن كثير والطبري يفسرون الآيات مجموعاتٍ، فتأتي آية منها أحيانًا بلا
// كلام خاص بها): نص التنبيه بحسب التفسير
export const sharedNote = (id) => tafsirInfo(id)?.shared ?? '';
export const SAADI_SHARED = sharedNote('saadi');

// تقسيم نص التفسير فقرات للقراءة (٢٠٢٦-١١-١٤): التفسير الطويل (السعدي خاصة) كتلة واحدة يصعب تتبعها،
// فيبدأ سطر جديد عند نهاية جملة («.» أو «؟» أو «!» ثم مسافة، لا داخل اقتباس ﴿…﴾ ولا في «...») متى بلغت
// الفقرة نحو target حرفًا (وإن طالت بلا نهاية جملة فعند «؛» بعد ضعفيه، ثم «،» بعد ثلاثة أمثاله)، وعند كل بند مرقم («1 - …» في المختصر)، وتبقى فقرات الأصل (السطر الجديد) كما هي.
// والفقرة الأخيرة القصيرة جدًا تُضم إلى ما قبلها. النص نفسه لا يتغير، فقط مواضع الأسطر.
// ويبدأ سطر جديد أيضًا عند انتقال المفسر إلى جزء آخر من الآية يشرحه، بعد نهاية جملة (٢٠٢٦-١١-١٦، كتطبيق «آية»):
// «… للعمل. ثم قال: ﴿وبالآخرة هم يوقنون﴾ …»، «وقوله: ﴿…﴾»، «قوله تعالى: ﴿…﴾» (وعند البغوي «(…)»).
const VERSE_LEAD = /^(?:ثم قال|وقوله|قوله)(?: تعالى| عز وجل| سبحانه| جل وعلا)?:? ?[﴿(]/;
const VERSE_START = new RegExp(`(?<=[.؟!] )(?=${VERSE_LEAD.source.slice(1)})`);

// البنود المرقمة («1 - …» في المختصر)، لا رقمَي آيتين في عزو بين معقوفين («[الأعلى: 1 - 5]» عند ابن كثير)
function splitItems(block) {
  const out = [];
  let from = 0;
  for (const m of block.matchAll(/ (?=[\d٠-٩]{1,2} - )/g)) {
    const before = block.slice(0, m.index);
    if (before.split('[').length > before.split(']').length) continue;
    out.push(block.slice(from, m.index));
    from = m.index + 1;
  }
  out.push(block.slice(from));
  return out;
}

export function paragraphs(text, target = 260) {
  const out = [];
  for (const block of text.split('\n')) {
    const start = out.length;
    for (const part of splitItems(block).flatMap((x) => x.split(VERSE_START))) {
      let cur = '';
      let depth = 0;
      for (let i = 0; i < part.length; i++) {
        const c = part[i];
        cur += c;
        if (c === '﴿') depth++;
        else if (c === '﴾') depth = Math.max(0, depth - 1);
        else if (
          depth === 0 &&
          part[i + 1] === ' ' &&
          // نهاية جملة؛ فإن طالت الفقرة جدًا بلا نهاية جملة (السعدي يصل جمله بالفواصل) فعند «؛» ثم «،»
          ((('.؟!'.includes(c) && part[i - 1] !== '.') && cur.trim().length >= target) ||
            (c === '؛' && cur.trim().length >= target * 2) ||
            (c === '،' && cur.trim().length >= target * 3))
        ) {
          out.push(cur.trim());
          cur = '';
        }
      }
      if (cur.trim()) out.push(cur.trim());
    }
    // ذيل قصير جدًا من الكتلة نفسها يُضم إلى ما قبله (إلا بندًا مرقمًا أو فقرة تبدأ بجزء من الآية)
    if (out.length - start > 1 && out.at(-1).length < 60 && !/^[\d٠-٩]{1,2} - /.test(out.at(-1)) && !VERSE_LEAD.test(out.at(-1))) {
      const tail = out.pop();
      out[out.length - 1] += ` ${tail}`;
    }
  }
  return out.filter(Boolean);
}

// نص تفسير الآية v من المصدر id (البيانات t)، نصًا عاديًا؛ '' إن لم يكن لها كلام خاص بها
export function tafsirText(id, t, v) {
  const raw = t.verses[v] ?? '';
  return baseOf(id) === 'muyassar' ? muyassarPlain(raw, t.quote) : raw;
}

// تفسير آية المصحف المعروض v (٢٠٢٦-١١-١٥): التفاسير بترقيم حفص، فآية ورش تأخذ تفسير ما يقابلها من حفص —
// وإن قابلت آيتين فتفسيرهما متتابعين (بلا تكرار، فالمختصر يجمع أحيانًا آيتين بتفسير واحد)، وإن كانت جزءًا من
// آية فتفسير الآية كاملًا. وفي حفص هو tafsirText نفسه
export function shownTafsirText(id, t, quran, v) {
  const texts = hafsOf(quran, v).map((h) => tafsirText(id, t, h)).filter(Boolean);
  return [...new Set(texts)].join('\n');
}

const tafsirs = new Map();
export function loadTafsir(id) {
  let p = tafsirs.get(id);
  if (!p) {
    p = (tafsirInfo(id)?.bytes
      ? readDownloadedTafsir(id)
      : fetch(`${BASE}data/tafsir-${id}.json`).then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
    )
      .catch((err) => {
        tafsirs.delete(id); // تُتاح إعادة المحاولة
        throw err;
      });
    tafsirs.set(id, p);
  }
  return p;
}

// آيات الصفحة بترتيبها
export function pageVerses(quran, page) {
  const out = [];
  for (const line of quran.pages[page - 1]) {
    if (!line.g) continue;
    for (const [v] of line.g) if (out.at(-1) !== v) out.push(v);
  }
  return out;
}

// فهارس المذكرات لكل آية، تُبنى مرة واحدة
const indexes = new WeakMap();
export function memoIndex(quran) {
  let idx = indexes.get(quran);
  if (idx) return idx;
  const { sections = [], meanings = [], actions = [] } = quran.memos ?? {};
  const n = quran.verses.length;
  const sectionOf = { t: new Int32Array(n).fill(-1), m: new Int32Array(n).fill(-1), a: new Int32Array(n).fill(-1) };
  sections.forEach((s, i) => {
    for (const [a, b] of s.r) for (let v = a; v <= b; v++) sectionOf[s.k][v] = i;
  });
  const meaningsOf = new Map();
  const addMeaning = (v, word, meaning, from, to, src) => {
    if (!meaningsOf.has(v)) meaningsOf.set(v, []);
    // الكلمة بلفظها من المصحف إن عُرف موضعها في الآية، وإلا كما كُتبت في المذكرة أو الكتاب
    const mushaf = from === undefined ? null : quran.verses[v].t.slice(from, to + 1).join(' ');
    meaningsOf.get(v).push({ word, meaning, mushaf, src });
  };
  for (const [v, word, meaning, , from, to] of meanings) addMeaning(v, word, meaning, from, to, 'memos');
  // معاني الميسر (٢٠٢٦-١١-٢٥) لسور لا معاني لها في المذكرات: تُغطى آيات هذه السور كلها، وما فيه مذكرات لا يُمس
  const gharibSuras = new Set(quran.gharib?.suras ?? []);
  const gharibOf = new Uint8Array(n);
  quran.verses.forEach((verse, v) => {
    if (gharibSuras.has(verse.s) && sectionOf.m[v] < 0) gharibOf[v] = 1;
  });
  for (const [v, word, meaning, from, to] of quran.gharib?.meanings ?? []) {
    if (gharibOf[v]) addMeaning(v, word, meaning, from, to, 'muyassar');
  }
  // الآيات التي لها مصدر معانٍ (المذكرات أو الميسر)، وإن لم تُذكر فيها كلمة
  const meaningsCovered = new Uint8Array(n);
  for (let v = 0; v < n; v++) meaningsCovered[v] = sectionOf.m[v] >= 0 || gharibOf[v] ? 1 : 0;
  const actionsOf = new Map();
  actions.forEach((a, i) => {
    for (const v of a.v) {
      if (!actionsOf.has(v)) actionsOf.set(v, []);
      actionsOf.get(v).push(i);
    }
  });
  idx = { sections, actions, sectionOf, meaningsOf, meaningsCovered, gharibOf, actionsOf };
  indexes.set(quran, idx);
  return idx;
}

// أقسام نوعٍ ما (t/m/a) التي تمس النطاق، بترتيب أول ظهورها، لعرض روابطها
export function sectionsInRange(quran, kind, verses) {
  const { sectionOf } = memoIndex(quran);
  const seen = [];
  for (const v of verses) {
    const s = sectionOf[kind][v];
    if (s >= 0 && !seen.includes(s)) seen.push(s);
  }
  return seen;
}

// التوجيهات العملية التي تمس النطاق: كل توجيه مرة واحدة، كاملًا ولو تجاوزت آياته النطاق
export function actionsInRange(quran, verses) {
  const { actionsOf } = memoIndex(quran);
  const seen = new Set();
  const out = [];
  for (const v of verses) for (const i of actionsOf.get(v) ?? []) if (!seen.has(i)) {
    seen.add(i);
    out.push(i);
  }
  return out;
}

// «البقرة ٣» أو «البقرة ٣–٥»
const DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/\d/g, (d) => DIGITS[d]);
// (بلغة الواجهة: «Al-Baqarah 3–5» في الإنجليزية)
export function verseLabel(quran, list) {
  const first = quran.verses[list[0]];
  const last = quran.verses[list.at(-1)];
  const name = suraName(quran, first.s);
  // آية واحدة (ولو حُددت بدايةً ونهاية معًا) تُكتب بلا «–»
  if (list.length === 1 || list[0] === list.at(-1)) return `${name} ${num(first.a)}`;
  if (first.s === last.s) return `${name} ${num(first.a)}–${num(last.a)}`;
  return `${name} ${num(first.a)} – ${suraName(quran, last.s)} ${num(last.a)}`;
}

export function sectionLabel(quran, section) {
  const list = section.r.flatMap(([a, b]) => [a, b]);
  return verseLabel(quran, [Math.min(...list), Math.max(...list)]);
}

// نص الآية بالرسم العثماني، وآخره علامتها برقمها (تُرسم بخط المصحف في التطبيق)
export const verseText = (quran, v) => quran.verses[v].t.join(' ');

// ---------- النسخ للمشاركة ----------
// علامة الآية في النص رمزٌ خاص بخط المصحف، يظهر في الخطوط العادية حروفًا غريبة («ئج»)؛
// فيُنسخ النص بلا علامته، ويُكتب رقم الآية بين قوسين أو في المرجع.
export const versePlain = (quran, v) => quran.verses[v].t.slice(0, -1).join(' ');

// ﴿نص الآية﴾ [السورة: رقمها]
export function copyVerse(quran, v) {
  const x = quran.verses[v];
  return `﴿${versePlain(quran, v)}﴾ [${quran.suras[x.s - 1].name}: ${ar(x.a)}]`;
}

// «السورة: ٥» أو «السورة: ٥–٦» لآية أو آيتين متتاليتين
function verseRefs(quran, list) {
  const first = quran.verses[list[0]];
  const last = quran.verses[list.at(-1)];
  return `${quran.suras[first.s - 1].name}: ${ar(first.a)}${last.a !== first.a ? `–${ar(last.a)}` : ''}`;
}

// مشاركة الملاحظة (٢٠٢٦-١١-١٥، «تطوير الملاحظات»): الآية إن أُدرجت فيها، ثم التعليق، ثم اسم التطبيق
// ورابطه (بطلب صاحب المشروع، ويحذفهما المستخدم من نص المشاركة إن شاء). note: { text, verse }
export const APP_SIGNATURE = 'تطبيق قرآن السلف\nhttps://quran-alsalaf.github.io/';
// v: الآية، أو قائمة آيات (آية حفص التي تنقسم في ورش آيتين). وquote: ما بقي من الآية المُدرجة بعد حذف المستخدم منها
export function noteShareText(quran, v, note) {
  const parts = [];
  const list = Array.isArray(v) ? v : [v];
  if (note.verse && note.quote != null) parts.push(`﴿${note.quote}﴾ [${verseRefs(quran, list)}]`);
  else if (note.verse) parts.push(list.length > 1 ? copyVerses(quran, list) : copyVerse(quran, list[0]));
  if (note.text.trim()) parts.push(note.text.trim());
  parts.push(APP_SIGNATURE);
  return parts.join('\n\n');
}

// آيات النطاق، مجموعةً بالسور: ﴿آية (١) آية (٢)﴾ [السورة: ١–٢]
export function copyVerses(quran, list) {
  const groups = [];
  for (const v of list) {
    const s = quran.verses[v].s;
    if (groups.at(-1)?.s === s) groups.at(-1).vs.push(v);
    else groups.push({ s, vs: [v] });
  }
  return groups
    .map(({ s, vs }) => {
      const text = vs.map((v) => `${versePlain(quran, v)} (${ar(quran.verses[v].a)})`).join(' ');
      const a = quran.verses[vs[0]].a;
      const b = quran.verses[vs.at(-1)].a;
      return `﴿${text}﴾ [${quran.suras[s - 1].name}: ${ar(a)}${b !== a ? `–${ar(b)}` : ''}]`;
    })
    .join('\n\n');
}

// الآية أو الآيات قبل محتواها: آية واحدة بلا رقم بين قوسين، وأكثر بصيغة المقدار
const versesRef = (quran, list) => (list.length === 1 ? copyVerse(quran, list[0]) : copyVerses(quran, list));

// «نسخ المحتوى» في صفحات المحتوى (٢٠٢٦-١١-١٤، بطلب صاحب المشروع): العنوان مرة واحدة، ثم الآية
// ومحتواها، ثم الآية التالية ومحتواها… والكتل المتتالية بالآيات نفسها تُجمع تحت آياتها مرة واحدة.
// blocks: [{ verses: [أرقام الآيات], text, head? }] — head عنوان بدل الآيات (الفوائد العامة عن السورة: «سورة الفاتحة»)
export function copyContent(quran, title, blocks) {
  const merged = [];
  const key = (b) => b.head ?? b.verses.join();
  for (const b of blocks) {
    const last = merged.at(-1);
    if (last && key(last) === key(b)) last.texts.push(b.text);
    else merged.push({ verses: b.verses, head: b.head, texts: [b.text] });
  }
  return [title, ...merged.map((b) => `${b.head ?? versesRef(quran, b.verses)}\n${b.texts.join('\n')}`)].join('\n\n');
}

// كتل التفسير: الآيات المتتالية ذات التفسير الواحد (يجمع المختصر أحيانًا آيتين) تُكتب معًا ثم تفسيرها مرة.
// والآية التي لا كلام خاصًا بها (نص فارغ، في السعدي) تُكتب مع الآيات التي قبلها، أو التي بعدها إن كانت أول المقدار
export function tafsirBlocks(verses, textOf) {
  const out = [];
  let waiting = [];
  for (const v of verses) {
    const text = textOf(v);
    if (!text) {
      if (out.length) out.at(-1).verses.push(v);
      else waiting.push(v);
    } else if (out.at(-1)?.text === text) out.at(-1).verses.push(v);
    else {
      out.push({ verses: [...waiting, v], text });
      waiting = [];
    }
  }
  return out;
}

// نص الميسر: علامتا الاقتباس فيه رمزان خاصان بخط المصحف، فيُكتبان قوسين عاديين
export const muyassarPlain = (text, quote) => text.split(quote[0]).join('﴿').split(quote[1]).join('﴾');
