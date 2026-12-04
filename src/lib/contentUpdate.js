// تحديث المحتوى تلقائيًّا في تطبيق أندرويد (٢٠٢٦-١٢-٠٤، بقرار صاحب المشروع قبل النشر): يضيف صاحب المشروع
// محتوى جديدًا (معاني كلماته مكان «الميسّر» سورةً سورة، والعمل بالآيات، وتصحيح الفوائد)، فيصل إلى التطبيق
// المثبَّت من الموقع المنشور بلا نسخة جديدة في المتجر. والموقع نفسه لا يحتاجه (يتحدّث وحده بعامل الخدمة).
//
//   • عند كل فتح للتطبيق (بعد استقرار المصحف بمهلة)، وعند الرجوع إليه إذا مضت RESUME_INTERVAL_MS منذ آخر سؤال:
//     يُقرأ ملف البصمات من الموقع (data/content.json، scripts/content-manifest.mjs)، ويُنزَّل كل ملف تغيّرت
//     بصمته وحده (src/data/contentFiles.js)، ويُفحص: بصمته كما في الملف، وبنيته سليمة (validContent).
//     فإن صحّ حُفظ في ذاكرة مستقلة (Cache Storage باسم CONTENT_CACHE)، وإلا تُرك وبقي القديم.
//   • يُعرض الجديد في الفتح التالي لا أثناء القراءة: ما يقرؤه التطبيق في هذا الفتح مأخوذ من السجل كما كان عند
//     أول قراءة (snapshot)، فلا يتغيّر شيء أمام القارئ فجأة.
//   • صامت تمامًا: بلا رسائل. وبلا إنترنت، أو إذا فشل شيء، يبقى التطبيق على ما عنده.
//   • إذا حُدِّث التطبيق من المتجر: ما نُزِّل على محتوى النسخة السابقة لا يُعرض (كلُّ ملفٍّ محفوظٌ معه بصمةُ
//     المحتوى المبني الذي نُزِّل فوقه، base)، فيُعرض المبني مع التطبيق، ثم يُسأل الموقع من جديد.
//   • الصيغة: لا يُقبل ملف بصمات صيغته غير CONTENT_FORMAT، فلا ينكسر التطبيق القديم إن تغيّرت بنية البيانات.
//
// السجل (localStorage «hq.content»): { files: { [المسار]: { hash: بصمة المنزَّل، base: بصمة المبني تحته } }, checked }
import { useEffect } from 'react';
import { CONTENT_FILES, CONTENT_FORMAT, CONTENT_MANIFEST } from '../data/contentFiles.js';
import { isNative, SITE_URL } from './native.js';

// (import.meta.env غائب خارج Vite)
const BASE = import.meta.env?.BASE_URL ?? '/';

export const CONTENT_KEY = 'hq.content';
export const CONTENT_CACHE = 'content-updates';
// مهلة بعد استقرار المصحف قبل السؤال، والمدة بين سؤالين عند الرجوع إلى التطبيق
export const CHECK_DELAY_MS = 5000;
export const RESUME_INTERVAL_MS = 6 * 60 * 60 * 1000;
// عدد آيات كل مصحف (أرقام الآيات في ملفات المحتوى فهارس فيها)؛ والفوائد بترقيم حفص في الروايتين
export const VERSES = { hafs: 6236, warsh: 6214 };

export function readRecord() {
  try {
    const r = JSON.parse(localStorage.getItem(CONTENT_KEY) ?? 'null');
    return r && typeof r === 'object' && r.files && typeof r.files === 'object' ? r : { files: {} };
  } catch {
    return { files: {} };
  }
}
function writeRecord(r) {
  try {
    localStorage.setItem(CONTENT_KEY, JSON.stringify(r));
  } catch {
    /* لا مساحة: يبقى السجل القديم، فيُعرض ما يشير إليه */
  }
}

// السجل كما كان عند أول قراءة في هذا الفتح: منه وحده يُقرأ المحتوى حتى الفتح التالي
let snapshot = null;
const startRecord = () => (snapshot ??= readRecord());

// بصمات المحتوى المبني مع التطبيق (null إن تعذّر، فيُقرأ المبني كما هو)
let bundled = null;
export function bundledManifest() {
  bundled ??= fetch(`${BASE}data/${CONTENT_MANIFEST}`)
    .then((res) => (res.ok ? res.json() : null))
    .catch(() => null);
  return bundled;
}

// رابط الملف في الموقع، ومفتاحه في الذاكرة: البصمة فيه، فلا يُعطى من ذاكرة الشبكة نسخة قديمة
export const contentUrl = (name, hash) => `${SITE_URL}data/${name}?v=${hash}`;

// بصمة ما يُعرض الآن لملف: المنزَّل إن نُزِّل فوق المبني الحالي نفسه، وإلا المبني
function shownHash(rec, man, name) {
  const e = rec.files[name];
  const b = man?.files?.[name]?.hash;
  return e && e.base === b ? e.hash : b;
}

// قراءة ملف محتوى: داخل التطبيق المنزَّلُ إن كان صالحًا لهذا الفتح، وإلا (وفي الموقع دائمًا) fetchBundled()
export async function readContent(name, fetchBundled) {
  if (!isNative()) return fetchBundled();
  try {
    const e = startRecord().files[name];
    if (e) {
      const man = await bundledManifest();
      if (man?.files?.[name]?.hash === e.base) {
        const res = await caches.match(contentUrl(name, e.hash), {
          cacheName: CONTENT_CACHE,
        });
        if (res) return await res.json();
      }
    }
  } catch {
    /* ذاكرة غير متاحة أو ملف تالف: المبني */
  }
  return fetchBundled();
}

// ---------- فحص البنية ----------
const isIdx = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
const isRange = (r, n) => Array.isArray(r) && isIdx(r[0], n) && isIdx(r[1], n) && r[0] <= r[1];
// [رقم الآية، الكلمة، المعنى، …]
const isMeaning = (r, n) => Array.isArray(r) && isIdx(r[0], n) && typeof r[1] === 'string' && typeof r[2] === 'string';

export function validContent(name, d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return false;
  const warsh = name.startsWith('warsh/');
  const n = warsh ? VERSES.warsh : VERSES.hafs;
  const kind = name.replace(/^warsh\//, '');
  if (kind !== 'fawaid.json' && warsh !== (d.riwayah === 'warsh')) return false;
  if (kind === 'memos.json') {
    return (
      Array.isArray(d.sections) &&
      d.sections.length > 0 &&
      d.sections.every((s) => s && typeof s === 'object' && Array.isArray(s.r) && s.r.every((r) => isRange(r, n))) &&
      Array.isArray(d.meanings) &&
      d.meanings.length > 0 &&
      d.meanings.every((r) => isMeaning(r, n)) &&
      Array.isArray(d.actions) &&
      d.actions.every((a) => a && typeof a.t === 'string' && Array.isArray(a.v) && a.v.every((v) => isIdx(v, n))) &&
      Array.isArray(d.weeks) &&
      d.weeks.every((r) => isRange(r, n))
    );
  }
  if (kind === 'muyassar.json') {
    // قد تفرغ يومًا إذا كتب صاحب المشروع معاني السور كلها
    return (
      Array.isArray(d.suras) &&
      d.suras.every((s) => Number.isInteger(s) && s >= 1 && s <= 114) &&
      Array.isArray(d.meanings) &&
      d.meanings.every((r) => isMeaning(r, n))
    );
  }
  if (kind === 'fawaid.json') {
    return (
      Array.isArray(d.items) &&
      d.items.length > 0 &&
      d.items.every((f) => f && typeof f.t === 'string' && isRange(f.v, VERSES.hafs))
    );
  }
  return false;
}

async function hashOf(buf) {
  // بمصفوفة Uint8Array لا بـArrayBuffer نفسه: بعض البيئات ترفض ArrayBuffer من غير عالمها (Node 20 مع jsdom في الاختبارات)
  const d = await crypto.subtle.digest('SHA-256', new Uint8Array(buf));
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// ---------- السؤال والتنزيل ----------
// يرجع قائمة ما تغيّر ليُعرض في الفتح التالي، أو سببًا: 'offline' · 'no-bundled' · 'failed' · 'format'
async function run() {
  startRecord();
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline';
  const man = await bundledManifest();
  if (!man?.files) return 'no-bundled';
  let remote;
  try {
    const res = await fetch(`${SITE_URL}data/${CONTENT_MANIFEST}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return 'failed';
    remote = await res.json();
  } catch {
    return 'failed';
  }
  const rec = readRecord();
  rec.checked = Date.now();
  if (remote?.format !== CONTENT_FORMAT || !remote.files || typeof remote.files !== 'object') {
    writeRecord(rec);
    return 'format';
  }
  const cache = await caches.open(CONTENT_CACHE);
  const changed = [];
  for (const name of CONTENT_FILES) {
    const want = remote.files[name]?.hash;
    const base = man.files[name]?.hash;
    // نُزِّل على محتوى نسخة سابقة من التطبيق، والموقع الآن على غيره: يُترك
    const old = rec.files[name];
    if (old && old.base !== base && old.hash !== want) {
      delete rec.files[name];
      writeRecord(rec);
    }
    if (typeof want !== 'string' || !base || want === shownHash(rec, man, name)) continue;
    // رجع الموقع إلى المبني مع التطبيق: يُترك المنزَّل
    if (want === base) {
      delete rec.files[name];
      writeRecord(rec);
      changed.push(name);
      continue;
    }
    const url = contentUrl(name, want);
    try {
      // نُزِّل من قبل (على نسخة سابقة من التطبيق): يُعتمد فوق المبني الحالي بلا تنزيل
      if (!(await cache.match(url))) {
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) continue;
        const buf = await res.arrayBuffer();
        if ((await hashOf(buf)) !== want) continue; // ملف غير الذي في البصمات (نسخة وسيطة من الموقع): في سؤال قادم
        if (!validContent(name, JSON.parse(new TextDecoder().decode(buf)))) continue;
        await cache.put(
          url,
          new Response(buf, {
            headers: { 'Content-Type': 'application/json' },
          })
        );
      }
      rec.files[name] = { hash: want, base };
      writeRecord(rec);
      changed.push(name);
    } catch {
      /* انقطاع أو ملف تالف: يبقى القديم */
    }
  }
  writeRecord(rec);
  // يُحذف من الذاكرة ما لا يشير إليه السجل الجديد ولا ما يُعرض في هذا الفتح
  const inUse = Object.entries(snapshot.files).filter(([name, e]) => e.base === man.files[name]?.hash);
  const keep = new Set([...Object.entries(rec.files), ...inUse].map(([name, e]) => contentUrl(name, e.hash)));
  try {
    for (const req of await cache.keys()) if (!keep.has(req.url)) await cache.delete(req);
  } catch {
    /* يُحذف في سؤال قادم */
  }
  return changed;
}

// سؤال واحد في كل مرة
let running = null;
export function checkContentUpdates() {
  if (!isNative()) return Promise.resolve('web');
  running ??= run()
    .catch(() => 'failed')
    .finally(() => {
      running = null;
    });
  return running;
}

// ready: التطبيق مستقر على المصحف (انتهت شاشة الإقلاع)
let launched = false;
export function useContentUpdates(ready) {
  useEffect(() => {
    if (!isNative() || !ready) return undefined;
    let gone = false;
    let sub = null;
    // مرة واحدة في الفتح (ولا يُلغى المؤقت إن أُعيد رسم المكوّن قبله)
    if (!launched) {
      launched = true;
      setTimeout(() => checkContentUpdates(), CHECK_DELAY_MS);
    }
    import('@capacitor/app')
      .then(({ App }) =>
        App.addListener('resume', () => {
          if (Date.now() - (readRecord().checked ?? 0) >= RESUME_INTERVAL_MS) checkContentUpdates();
        })
      )
      .then((s) => (gone ? s?.remove?.() : (sub = s)))
      .catch(() => {});
    return () => {
      gone = true;
      sub?.remove?.();
    };
  }, [ready]);
}
