// الخطوة ٢٢: ترجمة معاني القرآن بالإنجليزية («اللغات» الجلسة ٢، ٢٠٢٦-١٢-١٠).
//
// ترجمة مركز رواد للترجمة (english_rwwad) من «موسوعة القرآن الكريم» QuranEnc، كاملةً بلا أي تعديل في نصها
// (شرط الموسوعة لإعادة النشر: النص كما هو، وذكر المصدر ورقم النسخة، وتحديثها لآخر نسخة).
// تُبنى مع التطبيق فتعمل بلا إنترنت، وتظهر في الإنجليزية وحدها (src/lib/translation.js).
//
// المخرج: public/data/translation-en.json
//   { key, version, title, verses: [نص ترجمة كل آية بترقيم حفص (٦٢٣٦)], notes: { رقم الآية: [الحاشية ١، الحاشية ٢، …] } }
//   وأرقام الحواشي في النص «[1]» كما في المصدر، والحاشية n في notes[v][n-1].
// ومعه src/data/translationInfo.js: المصدر ورقم النسخة لبطاقة المصدر في «عن التطبيق».
//
// التحقق (وإلا توقف البناء): ٦٢٣٦ آية بالترتيب، ولكل آية نص، ولكل رقم حاشية في النص حاشيتُه والعكس.
//
// واجهة الموسوعة البرمجية تُستدعى بـ curl (ترفض بعض العملاء الأخرى):  node scripts/data/22-translation-en.mjs
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const KEY = 'english_rwwad';
const API = 'https://quranenc.com/api/v1';
export const OUT = 'public/data/translation-en.json';
export const INFO = 'src/data/translationInfo.js';

const get = (url) => JSON.parse(execFileSync('curl', ['-sfL', '--retry', '4', url], { encoding: 'utf8', maxBuffer: 64 << 20 }));

// «[1] نص \n [2] نص» ← ['نص', 'نص'] بترتيب أرقامها
export function splitFootnotes(text) {
  const out = [];
  const parts = (text ?? '').split(/\[(\d+)\]/);
  for (let i = 1; i < parts.length; i += 2) out[Number(parts[i]) - 1] = parts[i + 1].trim();
  return out;
}

// أرقام الحواشي في نص الترجمة: «[1]» (لا «[O Prophet]»)
export const markersOf = (text) => [...text.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1]));

async function main() {
  const quran = JSON.parse(await readFile('public/data/quran.json', 'utf8'));
  const info = get(`${API}/translations/list/en`).translations.find((t) => t.key === KEY);
  if (!info) throw new Error(`لم تُوجد ${KEY} في الموسوعة`);

  const verses = [];
  const notes = {};
  for (let s = 1; s <= 114; s++) {
    const rows = get(`${API}/translation/sura/${KEY}/${s}`).result;
    for (const r of rows) {
      const v = verses.length;
      const want = quran.verses[v];
      if (!want || want.s !== Number(r.sura) || want.a !== Number(r.aya)) throw new Error(`ترتيب غير متوقع عند ${r.sura}:${r.aya}`);
      const text = r.translation.trim();
      if (!text) throw new Error(`آية بلا ترجمة: ${r.sura}:${r.aya}`);
      const fn = splitFootnotes(r.footnotes);
      const marks = markersOf(text);
      const ok = marks.length === fn.filter(Boolean).length && marks.every((n) => fn[n - 1]);
      if (!ok) throw new Error(`حواشي ${r.sura}:${r.aya} لا تطابق أرقامها: ${JSON.stringify({ marks, fn })}`);
      verses.push(text);
      if (fn.length) notes[v] = fn;
    }
    process.stdout.write(`\r${s}/114`);
  }
  process.stdout.write('\n');
  if (verses.length !== quran.verses.length) throw new Error(`عدد الآيات ${verses.length}`);

  await writeFile(OUT, `${JSON.stringify({ key: KEY, version: info.version, title: info.title, verses, notes })}\n`);
  await writeFile(
    INFO,
    `// تكتبه الخطوة ٢٢ (scripts/data/22-translation-en.mjs) مع ${OUT}: مصدر ترجمة المعاني ورقم نسختها («عن التطبيق»)\n` +
      `export const TRANSLATION_INFO = ${JSON.stringify({ key: KEY, version: info.version, title: info.title })};\n`
  );
  console.log(`✓ ${OUT}: ${verses.length} آية، ${Object.keys(notes).length} آية بحواشٍ، النسخة ${info.version}`);
}

if (import.meta.url.startsWith('file:') && process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
