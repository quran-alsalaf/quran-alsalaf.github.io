// تشغيل الترجمة الآلية بالدفعات («اللغات» الجلسة ٣أ). المنطق في lib.mjs، وهذا الملف يتصل بالـAPI ويحفظ الحالة.
//
// المفتاح: متغير البيئة TRANSLATION_API_KEY (لا ANTHROPIC_API_KEY، لئلا يصرف Claude Code نفسه منه)، ولا يُطبع ولا يُكتب.
//
// الحالة كلها في scripts/translate/store/{العمل}.json وتُرفع مع المستودع: الترجمات، ونتائج الفحص والمراجعة،
// وأرقام الدفعات الجارية وتكلفتها. فإن انتهت الجلسة السحابية والدفعة لم تكتمل، تُكمَل من جلسة أخرى بـpoll.
//
// الأوامر (العمل: mukhtasar-en، أو تجربة: mukhtasar-en-test):
//   node scripts/translate/run.mjs submit <العمل> [--effort=medium] [--max=7000]   يترجم ما لم يُترجم بعد
//   node scripts/translate/run.mjs poll <العمل>                                   يتابع الدفعات ويقرأ نتائجها
//   node scripts/translate/run.mjs retry <العمل>                                  يعيد ترجمة ما فشل في الفحص أو المراجعة
//   node scripts/translate/run.mjs review <العمل> [--frac=0.1]                    مراجعة آلية لعيّنة
//   node scripts/translate/run.mjs recheck <العمل>                                يعيد الفحص الآلي للترجمات المحفوظة
//   node scripts/translate/run.mjs report <العمل>                                 الإحصاء والتكلفة
//   node scripts/translate/run.mjs build                                         يكتب public/data/tafsir-mukhtasar-en.json
import Anthropic from '@anthropic-ai/sdk';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import {
  addUsage, buildMukhtasarEn, checkTranslation, chunkUnits, costOf, hashOf, inSample, mukhtasarUnits, parseJsonReply,
  reviewRequest, reviewSystem, translateRequest, translateSystem, unitPayload,
} from './lib.mjs';

const STORE_DIR = 'scripts/translate/store';
const OUT = 'public/data/tafsir-mukhtasar-en.json';
const WORK = 'Al-Mukhtasar fi Tafsir Al-Qur’an Al-Karim (a concise exegesis by the Tafsir Center for Qur’anic Studies)';

const [cmd, job = 'mukhtasar-en', ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(rest.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));

const readJson = async (p) => JSON.parse(await readFile(p, 'utf8'));
const storePath = (j) => `${STORE_DIR}/${j}.json`;
async function loadStore(j) {
  try {
    return await readJson(storePath(j));
  } catch {
    return { job: j, units: {}, batches: [], usage: {} };
  }
}
async function saveStore(s) {
  await mkdir(STORE_DIR, { recursive: true });
  await writeFile(storePath(s.job), `${JSON.stringify(s, null, 1)}\n`);
}

function client() {
  if (!process.env.TRANSLATION_API_KEY) throw new Error('TRANSLATION_API_KEY غير موجود في البيئة');
  return new Anthropic({ apiKey: process.env.TRANSLATION_API_KEY, baseURL: 'https://api.anthropic.com' });
}

// آيات الدفعة التجريبية: الفاتحة، وآيات الصفات، وآيات أحكام، وآية فيها اقتباس قرآني معزوّ
const TEST_VERSES = ['1:1-7', '2:37', '2:115', '2:183', '2:255', '2:275', '3:7', '4:11', '5:64', '7:54', '9:111', '20:5', '38:75', '112:1-4'];

async function loadAll() {
  const quran = await readJson('public/data/quran.json');
  const data = await readJson('public/data/tafsir-mukhtasar.json');
  const rowwad = await readJson('public/data/translation-en.json');
  const glossary = await readJson('scripts/translate/glossary-en.json');
  let units = mukhtasarUnits(data);
  if (job.endsWith('-test')) {
    const want = new Set();
    for (const r of TEST_VERSES) {
      const [s, range] = r.split(':');
      const [a, b = a] = range.split('-').map(Number);
      quran.verses.forEach((x, v) => x.s === Number(s) && x.a >= a && x.a <= b && want.add(v));
    }
    const lettered = units.find((u) => u.ar.includes('ب - '));
    units = units.filter((u) => u.verses?.some((v) => want.has(v)) || ['m1', 'm2', 'f1.0', 'f2.0', 'f2.1', 'f42.0'].includes(u.id) || u === lettered);
  }
  return { quran, data, rowwad, glossary, units };
}

const pending = (store, u) => !store.units[u.id]?.en || store.units[u.id].hash !== hashOf(u.ar);

async function submitTranslate({ units, quran, rowwad, glossary, store, feedback }) {
  const effort = opt.effort ?? store.effort ?? 'medium';
  store.effort = effort;
  const system = translateSystem(glossary, WORK);
  const chunks = chunkUnits(units, Number(opt.max ?? 7000));
  const tag = feedback ? 'r' : 't';
  const n = store.batches.length;
  const requests = chunks.map((c, i) =>
    translateRequest({ customId: `${tag}${n}-${i}`, system, payloads: c.map((u) => unitPayload(u, quran, rowwad)), effort, feedback })
  );
  const batch = await client().messages.batches.create({ requests });
  store.batches.push({
    id: batch.id, kind: 'translate', retry: !!feedback, effort, status: batch.processing_status,
    requests: Object.fromEntries(chunks.map((c, i) => [`${tag}${n}-${i}`, c.map((u) => u.id)])),
    created: new Date().toISOString(),
  });
  await saveStore(store);
  console.log(`✓ دفعة ${batch.id}: ${requests.length} طلبًا، ${units.length} وحدة، الجهد ${effort}`);
}

async function cmdSubmit() {
  const all = await loadAll();
  const store = await loadStore(job);
  const units = all.units.filter((u) => pending(store, u));
  if (!units.length) return console.log('لا شيء للترجمة');
  await submitTranslate({ ...all, units, store });
}

async function cmdRetry() {
  const all = await loadAll();
  const store = await loadStore(job);
  const feedback = {};
  const units = all.units.filter((u) => {
    const s = store.units[u.id];
    const issues = s?.review?.verdict === 'fix' && !s.review.applied ? s.review.issues : s?.issues?.join('; ');
    if (!s?.en || issues) feedback[u.id] = issues || 'missing from the previous reply';
    return feedback[u.id];
  });
  if (!units.length) return console.log('لا شيء يحتاج إعادة');
  await submitTranslate({ ...all, units, store, feedback });
}

async function cmdReview() {
  const { units, quran, rowwad, glossary } = await loadAll();
  const store = await loadStore(job);
  const frac = Number(opt.frac ?? 0.1);
  const picked = units.filter((u) => store.units[u.id]?.en && !store.units[u.id].review && (frac >= 1 || inSample(u.id, frac)));
  if (!picked.length) return console.log('لا شيء للمراجعة');
  const effort = opt.effort ?? store.effort ?? 'medium';
  const system = reviewSystem(glossary, WORK);
  const chunks = chunkUnits(picked, Number(opt.max ?? 5000));
  const n = store.batches.length;
  const requests = chunks.map((c, i) =>
    reviewRequest({
      customId: `v${n}-${i}`, system, effort,
      items: c.map((u) => ({ ...unitPayload(u, quran, rowwad), english: store.units[u.id].en })),
    })
  );
  const batch = await client().messages.batches.create({ requests });
  store.batches.push({
    id: batch.id, kind: 'review', effort, status: batch.processing_status,
    requests: Object.fromEntries(chunks.map((c, i) => [`v${n}-${i}`, c.map((u) => u.id)])),
    created: new Date().toISOString(),
  });
  await saveStore(store);
  console.log(`✓ دفعة مراجعة ${batch.id}: ${requests.length} طلبًا، ${picked.length} وحدة`);
}

async function cmdPoll() {
  const { units } = await loadAll();
  const byId = new Map(units.map((u) => [u.id, u]));
  const store = await loadStore(job);
  const api = client();
  for (const b of store.batches.filter((x) => x.status !== 'collected')) {
    const info = await api.messages.batches.retrieve(b.id);
    b.status = info.processing_status;
    console.log(`${b.id} (${b.kind}): ${info.processing_status}`, info.request_counts);
    if (info.processing_status !== 'ended') continue;
    b.usage = {};
    b.failed = [];
    for await (const r of await api.messages.batches.results(b.id)) {
      const ids = b.requests[r.custom_id] ?? [];
      if (r.result.type !== 'succeeded') {
        b.failed.push({ request: r.custom_id, type: r.result.type });
        continue;
      }
      const msg = r.result.message;
      addUsage(b.usage, msg.usage);
      if (msg.stop_reason !== 'end_turn') b.failed.push({ request: r.custom_id, type: msg.stop_reason });
      const reply = parseJsonReply(msg);
      const now = new Date().toISOString();
      if (b.kind === 'translate') {
        for (const t of reply?.translations ?? []) {
          const u = byId.get(t.id);
          if (!u || !ids.includes(t.id)) continue;
          store.units[t.id] = { en: t.en.trim(), hash: hashOf(u.ar), issues: checkTranslation(u.ar, t.en), at: now, ...(b.retry ? { retried: true } : {}) };
        }
      } else {
        for (const v of reply?.reviews ?? []) {
          const s = store.units[v.id];
          const u = byId.get(v.id);
          if (!s || !u || !ids.includes(v.id)) continue;
          s.review = { verdict: v.verdict, issues: v.issues, at: now };
          // التصحيح يُعتمد إن سلم من الفحص الآلي، وإلا تُعاد ترجمته بملاحظات المراجعة (retry)
          if (v.verdict === 'fix' && v.fixed.trim() && !checkTranslation(u.ar, v.fixed).length) {
            s.before = s.en;
            s.en = v.fixed.trim();
            s.review.applied = true;
            s.issues = [];
          }
        }
      }
    }
    addUsage(store.usage, b.usage);
    b.status = 'collected';
    await saveStore(store);
  }
  await saveStore(store);
  await cmdReport(store);
}

async function cmdReport(given) {
  const store = given ?? (await loadStore(job));
  const { units } = await loadAll();
  const done = units.filter((u) => store.units[u.id]?.en);
  const flagged = done.filter((u) => store.units[u.id].issues?.length);
  const reviewed = done.filter((u) => store.units[u.id].review);
  const fixes = reviewed.filter((u) => store.units[u.id].review.verdict === 'fix');
  const cats = {};
  for (const u of fixes) for (const m of store.units[u.id].review.issues.matchAll(/\[(\w+)\]/g)) cats[m[1]] = (cats[m[1]] ?? 0) + 1;
  const arChars = units.reduce((s, u) => s + u.ar.length, 0);
  const doneChars = done.reduce((s, u) => s + u.ar.length, 0);
  const cost = costOf(store.usage);
  console.log(`العمل ${job}: ${done.length}/${units.length} وحدة مترجمة، ${flagged.length} فيها ملاحظات فحص`);
  console.log(`المراجعة: ${reviewed.length} وحدة، ${fixes.length} احتاجت تصحيحًا`, cats);
  console.log('الاستهلاك:', store.usage);
  console.log(`التكلفة حتى الآن: $${cost.toFixed(3)}${doneChars ? ` (≈ $${((cost / doneChars) * 1e6).toFixed(2)} لكل مليون حرف عربي)` : ''}، والمادة كلها ${arChars} حرفًا`);
  for (const b of store.batches) if (b.failed?.length) console.log(`طلبات لم تكتمل في ${b.id}:`, b.failed);
}

// إعادة الفحص الآلي (بعد تعديل checkTranslation) بلا اتصال بالـAPI
async function cmdRecheck() {
  const { units } = await loadAll();
  const store = await loadStore(job);
  for (const u of units) if (store.units[u.id]?.en) store.units[u.id].issues = checkTranslation(u.ar, store.units[u.id].en);
  await saveStore(store);
  await cmdReport(store);
}

async function cmdBuild() {
  const data = await readJson('public/data/tafsir-mukhtasar.json');
  const store = await loadStore('mukhtasar-en');
  const out = buildMukhtasarEn(data, store.units);
  const missing = out.verses.filter((x) => !x).length;
  if (missing && !opt.partial) throw new Error(`${missing} آية بلا ترجمة (--partial للبناء الجزئي)`);
  await writeFile(
    OUT,
    `${JSON.stringify({ v: 1, source: 'Al-Mukhtasar fi Tafsir Al-Qur’an Al-Karim — Tafsir Center for Qur’anic Studies; English: machine translation', mt: true, ...out })}\n`
  );
  console.log(`✓ ${OUT}`);
}

const cmds = { submit: cmdSubmit, retry: cmdRetry, review: cmdReview, poll: cmdPoll, recheck: cmdRecheck, report: () => cmdReport(), build: cmdBuild };
if (!cmds[cmd]) {
  console.log('الأوامر: submit | poll | retry | review | recheck | report | build');
  process.exit(1);
}
await cmds[cmd]();
