// الخطوة ٦ج: مقررات الأسابيع من الأعراف إلى التحريم (٢٠٢٦-١٢-٠٨، ملف صاحب المشروع، مُعدَّلًا بقراره) — فتكتمل
// المقررات للمصحف كله مع ما في المذكرات (الفاتحة إلى الأنعام، وجزءا الملك والنبأ؛ تبقى كما هي بقراره).
//
// التقسيم: ملف صاحب المشروع (٢٨٣ أسبوعًا، كلٌّ منها مقطع من «العمل بالآيات»)، عُدِّل بقراره ليكون الأسبوع من
// ١٠ أسطر إلى ٢٥ سطرًا تقريبًا والمعنى أولًا: قُسم الكبير عند فواصل الموضوعات وضُمّ الصغير إلى ما يناسبه، فصار
// ٣٤٢ أسبوعًا (أربعة منها خرجت بسطر حفاظًا على وحدة الموضوع: الأنفال ٤٥–٥٨، التوبة ٣٠–٣٧، هود ٨٤–٩٥، النور ٣٢–٣٤).
//
// المصدر: scripts/data/weeks/weeks.txt — أسبوع في كل سطر: «الأعراف ١-١٨» (السورة ونطاق آياته).
// ولتحديثه من ملف وورد جديد (جدول فيه عمودا «البداية» و«النهاية»: «الأعراف ١» و«الأعراف ١٨»):
//   node scripts/data/06c-weeks.mjs <الملف.docx>   (يُكتب النص ثم يُبنى)
//
// الإخراج: في public/data/memos.json (بعد الخطوة ٦ التي تبني المقررات من أقسام التفسير، وقبل ١٣ لنسخة ورش)
// تُحذف المقررات الواقعة في الأعراف…التحريم ثم تُضاف هذه مرتّبةً بترتيب المصحف، فتشغيله مرة ثانية لا يغيّر شيئًا.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';

const SRC = 'scripts/data/weeks/weeks.txt';
const QURAN = 'public/data/quran.json';
const MEMOS = 'public/data/memos.json';
export const FIRST_SURA = 7; // الأعراف
export const LAST_SURA = 66; // التحريم

const toInt = (s) => +s.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const toAr = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
// أسماء السور بلا همزات ولا تشكيل («ابراهيم» و«إبراهيم» سواء)
const key = (s) => s.normalize('NFC').replace(/[ً-ٰٟ]/g, '').replace(/[إأآٱ]/g, 'ا').trim();
const LINE = /^(\S+(?: \S+)?) ([٠-٩0-9]+)-([٠-٩0-9]+)$/;

// ---------- من ملف الوورد إلى النص ----------
const dec = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
const CELL_REF = /^(\S+(?: \S+)?) ([٠-٩0-9]+)$/;

export function rowsToLines(rows) {
  const lines = [];
  for (const cells of rows) {
    // صفّ أسبوع: خليتان متتاليتان «سورة رقم» للبداية والنهاية من السورة نفسها
    const i = cells.findIndex((c, k) => CELL_REF.test(c) && CELL_REF.test(cells[k + 1] ?? ''));
    if (i < 0) continue;
    const [, s1, a1] = cells[i].match(CELL_REF);
    const [, s2, a2] = cells[i + 1].match(CELL_REF);
    if (key(s1) !== key(s2)) throw new Error(`أسبوع يعبر سورتين: ${cells[i]} – ${cells[i + 1]}`);
    lines.push(`${s1} ${toAr(toInt(a1))}-${toAr(toInt(a2))}`);
  }
  return lines;
}

async function docxToText(file) {
  const zip = await JSZip.loadAsync(await readFile(file));
  const xml = await zip.file('word/document.xml').async('string');
  const rows = [...xml.matchAll(/<w:tr[ >][\s\S]*?<\/w:tr>/g)].map((tr) =>
    [...tr[0].matchAll(/<w:tc[ >][\s\S]*?<\/w:tc>/g)].map((tc) =>
      dec([...tc[0].matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((t) => t[1]).join('')).trim()
    )
  );
  const lines = rowsToLines(rows);
  await mkdir('scripts/data/weeks', { recursive: true });
  await writeFile(SRC, lines.join('\n') + '\n');
  console.log(`✓ ${SRC}: ${lines.length} أسبوعًا من ${file}`);
}

// ---------- البناء ----------
// المصدر ← مقاطع [أول آية، آخر آية] بفهارس آيات حفص؛ ويُرفض ما لا يغطي الأعراف…التحريم متصلًا بلا تداخل
export function parseWeeks(text, quran) {
  const { verses, suras } = quran;
  const byName = new Map(suras.map((s) => [key(s.name), s]));
  const at = new Map(verses.map((v, i) => [`${v.s}:${v.a}`, i]));
  const weeks = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const m = line.match(LINE);
      if (!m) throw new Error(`سطر غير مفهوم: «${line}»`);
      const sura = byName.get(key(m[1]));
      if (!sura) throw new Error(`سورة غير معروفة: «${line}»`);
      const from = at.get(`${sura.n}:${toInt(m[2])}`);
      const to = at.get(`${sura.n}:${toInt(m[3])}`);
      if (from === undefined || to === undefined || to < from) throw new Error(`نطاق غير صحيح: «${line}»`);
      return [from, to];
    });
  const start = at.get(`${FIRST_SURA}:1`);
  const end = at.get(`${LAST_SURA}:${suras[LAST_SURA - 1].count}`);
  weeks.forEach(([a, b], i) => {
    const expected = i ? weeks[i - 1][1] + 1 : start;
    if (a !== expected) throw new Error(`فراغ أو تداخل عند ${verses[a].s}:${verses[a].a}`);
  });
  if (weeks.at(-1)[1] !== end) throw new Error('لا ينتهي التقسيم بآخر التحريم');
  return weeks;
}

// مقررات المذكرات خارج الأعراف…التحريم كما هي، وهذه في موضعها بترتيب المصحف
export function mergeWeeks(existing, added, quran) {
  const inside = ([a, b]) => quran.verses[a].s >= FIRST_SURA && quran.verses[b].s <= LAST_SURA;
  return [...existing.filter((w) => !inside(w)), ...added].sort((x, y) => x[0] - y[0]);
}

async function main() {
  if (process.argv[2]) await docxToText(process.argv[2]);
  const quran = JSON.parse(await readFile(QURAN, 'utf8'));
  const memos = JSON.parse(await readFile(MEMOS, 'utf8'));
  const added = parseWeeks(await readFile(SRC, 'utf8'), quran);
  const before = memos.weeks.length;
  memos.weeks = mergeWeeks(memos.weeks, added, quran);
  await writeFile(MEMOS, JSON.stringify(memos));
  console.log(`مقررات الأسابيع: الأعراف…التحريم ${added.length} · المجموع ${memos.weeks.length} (كان ${before})`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
