// الخطوة ٦ب: «العمل بالآيات» من الأعراف إلى التحريم (٢٠٢٦-١٢-٠٧، ملف صاحب المشروع) — فيكتمل للمصحف كله
// مع ما في المذكرات (الفاتحة إلى الأنعام، وجزءا الملك والنبأ).
//
// المصدر: scripts/data/amal/amal.txt — نص ملف الوورد الذي أرسله صاحب المشروع، فقرة في كل سطر:
//   «العمل بالآيات من سورة الأعراف ١-١٠» عنوان مقطع (السورة ونطاق آياته)،
//   «١-…﴾.» توجيه مرقّم، وفي آخره اقتباس الآية بين ﴿…﴾ (وقد يكون فيه أكثر من اقتباس).
// ولتحديثه من ملف وورد جديد:  node scripts/data/06b-amal.mjs <الملف.docx>  (يُكتب النص ثم يُبنى)
//
// الإخراج: يُضاف إلى public/data/memos.json (بعد الخطوة ٦، وقبل ٧ للتنظيف و١٣ لنسخة ورش) أقسامُ «العمل»
// ({ k: 'a', juz, r, o: 'amal' } بلا رابط يوتيوب) وتوجيهاتُها ({ t, v, s, o: 'amal' }). وما أُضيف من قبل
// (o: 'amal') يُحذف أولًا، فتشغيله مرة ثانية لا يكرّر شيئًا. ولا يمسّ آيات لها «عمل» في المذكرات.
// وتقرير الربط في .cache/report-amal.json
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import JSZip from 'jszip';

const SRC = 'scripts/data/amal/amal.txt';
const QURAN = 'public/data/quran.json';
const MEMOS = 'public/data/memos.json';
const REPORT = '.cache/report-amal.json';
const ORIGIN = 'amal';

// ---------- من ملف الوورد إلى النص ----------
const dec = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
const HEADING = /^العمل بالآيات من سورة (\S+(?: \S+)?) ([٠-٩]+)‏?-‏?([٠-٩]+)$/;
const ITEM = /^([٠-٩]+)\s*-\s*(.+)$/;

async function docxToText(file) {
  const zip = await JSZip.loadAsync(await readFile(file));
  const xml = await zip.file('word/document.xml').async('string');
  const paras = [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map((m) =>
    dec([...m[0].matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((t) => t[1]).join('')).trim()
  );
  // العناوين والتوجيهات وحدها (بلا عنوان الملف وسطر كاتبه والبسملة)
  const lines = paras.filter((p) => HEADING.test(p) || ITEM.test(p));
  await mkdir('scripts/data/amal', { recursive: true });
  await writeFile(SRC, lines.join('\n') + '\n');
  console.log(`✓ ${SRC}: ${lines.length} سطرًا من ${file}`);
}

if (process.argv[2]) await docxToText(process.argv[2]);

// ---------- التطبيع للمطابقة (كالخطوة ٦) ----------
const norm = (s) =>
  s
    .normalize('NFC')
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ࣓-ࣿ]/g, '')
    .replace(/[ٱأإآ]/g, 'ا')
    .replace(/[ىئ]/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ء/g, '')
    .replace(/[^ء-ي]+/g, ' ')
    .trim();
// أرخى منه: يُسقط حروف المدّ أيضًا، لاختلاف الرسم («الصلوة» و«الصلاة»)
const loose = (s) => norm(s).replace(/[اوي]/g, '').replace(/\s+/g, ' ');
const toInt = (s) => +s.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));

const quran = JSON.parse(await readFile(QURAN, 'utf8'));
const { verses, suras } = quran;
const verseAt = new Map(verses.map((v, i) => [`${v.s}:${v.a}`, i]));
const verseNorm = verses.map((v) => ` ${norm(v.e)} `);
const verseLoose = verses.map((v) => ` ${loose(v.e)} `);
// وأرخى منهما بلا مسافات والحرفُ المكرّر حرفٌ: نص المصحف الإملائي يصل حرف النداء بما بعده («ياأيها»، «يابني»)
// ويصل «أم» و«من» («أمن»)، ويرسم التاء مفتوحة («غيابت»، «مرضات»)
const solid = (s) => loose(s).replace(/\s+/g, '').replace(/ت/g, 'ه').replace(/(.)\1+/g, '$1');
const verseSolid = verses.map((v) => solid(v.e));
// الاقتباس قد يعبر آيتين متتاليتين: نص كل آية مع التي بعدها
const pairNorm = (i) => ` ${norm(verses[i].e)} ${norm(verses[i + 1]?.e ?? '')} `;
const pairLoose = (i) => ` ${loose(verses[i].e)} ${loose(verses[i + 1]?.e ?? '')} `;

// الآيات (من بين المرشّحة) التي يرد فيها النص؛ وإن عبر آيتين رجعتا معًا
function versesOf(text, candidates) {
  const a = ` ${norm(text)} `;
  const b = ` ${loose(text)} `;
  if (a.trim().length < 2) return [];
  for (const [one, two, q] of [
    [verseNorm, pairNorm, a],
    [verseLoose, pairLoose, b],
  ]) {
    const hit = candidates.filter((i) => one[i].includes(q));
    if (hit.length) return [hit];
    const pair = candidates.filter((i) => candidates.includes(i + 1) && two(i).includes(q));
    if (pair.length) return [pair.map((i) => i), true];
  }
  const c = solid(text);
  if (c.length >= 4) {
    const hit = candidates.filter((i) => verseSolid[i].includes(c));
    if (hit.length) return [hit];
  }
  return [];
}

// تصحيحات ما لم يُطابَق اقتباسه آليًّا: بداية التوجيه (بلا تشكيل) ← آياته
const FIXES = {
  // ﴿فَإِنْ لَمْ يَسْتَجِيبُوا لَكُمْ﴾ — وفي المصحف «فإلم»
  [norm('من ثمرة يقينك بأن القرآن نزل بعلم الله')]: ['11:14'],
};
const usedFixes = new Set();

const suraByName = new Map(suras.map((s) => [norm(s.name).replace(/\s/g, ''), s]));
// تهجئات في الملف تخالف أسماء السور في التطبيق
const ALIASES = { ابراهيم: 'إبراهيم' };

// ---------- القراءة والربط ----------
const lines = (await readFile(SRC, 'utf8')).split('\n').filter(Boolean);
const memos = JSON.parse(await readFile(MEMOS, 'utf8'));
// ما أُضيف في تشغيل سابق يُحذف أولًا (وأرقام الأقسام بعده تبقى كما هي: الإضافة في آخر القائمة)
const keptSections = memos.sections.filter((s) => s.o !== ORIGIN);
if (keptSections.length !== memos.sections.length && memos.sections.findIndex((s) => s.o === ORIGIN) < keptSections.length) {
  throw new Error('أقسام «العمل» المضافة ليست في آخر القائمة: أعد الخطوة ٦ أولًا');
}
memos.sections = keptSections;
memos.actions = memos.actions.filter((a) => a.o !== ORIGIN);

// آيات لها «عمل» في المذكرات: لا تُمسّ
const memoAction = new Set();
for (const s of memos.sections) if (s.k === 'a') for (const [a, b] of s.r) for (let v = a; v <= b; v++) memoAction.add(v);

const report = { sections: 0, items: 0, byQuote: 0, spanning: 0, guessed: [], skippedVerses: [], gaps: [], problems: [] };
let head = null; // { idx, verses }
let prev = null; // آخر آية رُبط بها توجيه في المقطع
const pending = []; // توجيهات لم يُطابق اقتباسها: تأخذ آية ما قبلها (أو أول المقطع)

function closeSection() {
  for (const { item, at } of pending) {
    const v = at ?? head.verses[0];
    item.v = [v];
    report.guessed.push(`${verses[v].s}:${verses[v].a} «${item.t.slice(0, 50)}…»`);
  }
  pending.length = 0;
}

for (const line of lines) {
  const h = line.match(HEADING);
  if (h) {
    if (head) closeSection();
    const name = ALIASES[h[1]] ?? h[1];
    const sura = suraByName.get(norm(name).replace(/\s/g, ''));
    if (!sura) {
      report.problems.push(`سورة غير معروفة: ${line}`);
      head = null;
      continue;
    }
    const [a, b] = [toInt(h[2]), toInt(h[3])];
    const vs = [];
    for (let n = a; n <= b; n++) {
      const v = verseAt.get(`${sura.n}:${n}`);
      if (v === undefined) report.problems.push(`آية غير موجودة ${sura.n}:${n} في «${line}»`);
      else if (memoAction.has(v)) report.skippedVerses.push(`${sura.n}:${n}`);
      else vs.push(v);
    }
    if (!vs.length) {
      head = null;
      continue;
    }
    memos.sections.push({ k: 'a', juz: verses[vs[0]].j, r: [[vs[0], vs.at(-1)]], o: ORIGIN });
    head = { idx: memos.sections.length - 1, verses: vs };
    prev = null;
    report.sections++;
    continue;
  }
  const m = line.match(ITEM);
  if (!m || !head) {
    report.problems.push(`سطر خارج مقطع: ${line.slice(0, 60)}`);
    continue;
  }
  const text = m[2].trim();
  const item = { t: text, v: [], s: head.idx, o: ORIGIN };
  const linked = new Set();
  // والاقتباس من آيات متتالية بينها «*»: كل جزء يُطابَق وحده
  const quotes = [...text.matchAll(/﴿([^﴾]+)﴾/g)].flatMap((x) => x[1].split('*')).filter((q) => norm(q));
  for (const q of quotes) {
    const [hit, spanning] = versesOf(q, head.verses);
    if (!hit?.length) continue;
    // أول موضع بعد آية التوجيه السابق (التوجيهات تتبع ترتيب الآيات)
    const at = prev != null ? hit.find((v) => v >= prev) ?? hit[0] : hit[0];
    linked.add(at);
    if (spanning) {
      linked.add(at + 1);
      report.spanning++;
    }
  }
  const fix = Object.keys(FIXES).find((k) => norm(text).startsWith(k));
  if (fix) {
    const vs = FIXES[fix].map((ref) => verseAt.get(ref)).filter((v) => head.verses.includes(v));
    if (vs.length === FIXES[fix].length) {
      linked.clear();
      vs.forEach((v) => linked.add(v));
      usedFixes.add(fix);
    }
  }
  report.items++;
  memos.actions.push(item);
  if (linked.size) {
    item.v = [...linked].sort((a, b) => a - b);
    prev = item.v.at(-1);
    report.byQuote++;
  } else pending.push({ item, at: prev });
}
if (head) closeSection();
for (const k of Object.keys(FIXES)) if (!usedFixes.has(k)) report.problems.push(`تصحيح لم يُستعمل: ${k}`);

// تغطية المقاطع: هل بقيت آية في الأعراف…التحريم بلا «عمل»؟
const covered = new Set(memoAction);
for (const s of memos.sections) if (s.k === 'a') for (const [a, b] of s.r) for (let v = a; v <= b; v++) covered.add(v);
let gap = null;
verses.forEach((v, i) => {
  if (v.s < 7 || v.s > 66 || covered.has(i)) {
    if (gap) report.gaps.push(gap), (gap = null);
    return;
  }
  gap = gap ? `${gap.split('–')[0]}–${v.s}:${v.a}` : `${v.s}:${v.a}`;
});
if (gap) report.gaps.push(gap);

await writeFile(MEMOS, JSON.stringify(memos));
await mkdir('.cache', { recursive: true });
await writeFile(REPORT, JSON.stringify(report, null, 2));
console.log(
  `✓ «العمل بالآيات» (الأعراف–التحريم): ${report.sections} مقطعًا، ${report.items} توجيهًا — ` +
    `${report.byQuote} بالاقتباس (${report.spanning} يعبر آيتين)، ${report.guessed.length} بآية ما قبله؛ ` +
    `فجوات: ${report.gaps.length}، مشكلات: ${report.problems.length} — التقرير في ${REPORT}`
);
if (report.problems.length) process.exitCode = 1;
