// تحديث المحتوى تلقائيًّا في تطبيق أندرويد (٢٠٢٦-١٢-٠٤) — src/lib/contentUpdate.js:
// بصمات الملفات وقت البناء، وتنزيل ما تغيّر وحده وفحصه، وعرضه في الفتح التالي لا في الفتح نفسه، والبقاء على
// القديم عند أي خلل، وترك المنزَّل إذا حُدِّث التطبيق من المتجر — بذاكرة وشبكة محاكاتين
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CONTENT_FILES, CONTENT_FORMAT } from '../../src/data/contentFiles.js';
import { contentManifest } from '../../scripts/content-manifest.mjs';
import { keepInNative } from '../../scripts/native-web.mjs';

const fake = vi.hoisted(() => ({ native: true }));
vi.mock('@capacitor/core', async (orig) => {
  const real = await orig();
  return { ...real, Capacitor: { ...real.Capacitor, isNativePlatform: () => fake.native, getPlatform: () => (fake.native ? 'android' : 'web') } };
});
vi.mock('@capacitor/app', () => ({ App: { addListener: () => Promise.resolve({ remove() {} }) } }));

const SITE = 'https://quran-alsalaf.github.io/data/';
const read = (name) => readFileSync(`public/data/${name}`, 'utf8');
const sha = (text) => createHash('sha256').update(text).digest('hex');
const manifestOf = (texts, format = CONTENT_FORMAT) => ({
  format,
  files: Object.fromEntries(Object.entries(texts).map(([n, t]) => [n, { hash: sha(t), bytes: t.length }])),
});

// المحتوى المبني مع التطبيق (ملفات المستودع)، ونسخة معدّلة منه في الموقع
const BUNDLED = Object.fromEntries(CONTENT_FILES.map((n) => [n, read(n)]));
const memosWith = (meaning) => {
  const d = JSON.parse(BUNDLED['memos.json']);
  d.meanings[0] = [...d.meanings[0]];
  d.meanings[0][2] = meaning;
  return JSON.stringify(d);
};

function fakeCaches() {
  const store = new Map();
  const open = async (name) => {
    if (!store.has(name)) store.set(name, new Map());
    const m = store.get(name);
    return {
      async match(url) {
        const t = m.get(String(url));
        return t === undefined ? undefined : new Response(t);
      },
      async put(url, res) {
        m.set(String(url), await res.text());
      },
      async keys() {
        return [...m.keys()].map((url) => ({ url }));
      },
      async delete(req) {
        return m.delete(req.url ?? String(req));
      },
    };
  };
  return {
    store,
    open,
    async match(url, { cacheName }) {
      return (await open(cacheName)).match(url);
    },
  };
}

let C;
let fetched;
let bundled; // ما في التطبيق: { [المسار]: نص }
let site; // ما في الموقع: { [المسار]: نص }، ومعه البصمات
let siteManifest;
let M;

// «فتح» جديد للتطبيق: تُعاد الوحدات، فيُقرأ السجل من جديد
async function launch() {
  vi.resetModules();
  M = await import('../../src/lib/contentUpdate.js');
  return M;
}

beforeEach(async () => {
  localStorage.clear();
  fake.native = true;
  C = fakeCaches();
  globalThis.caches = C;
  fetched = [];
  bundled = { ...BUNDLED };
  site = { ...BUNDLED };
  siteManifest = null; // null: بصمات ما في site
  globalThis.fetch = vi.fn(async (url) => {
    fetched.push(url);
    if (url === '/data/content.json') return new Response(JSON.stringify(manifestOf(bundled)));
    if (url.startsWith(`${SITE}content.json?t=`)) return new Response(JSON.stringify(siteManifest ?? manifestOf(site)));
    if (url.startsWith(SITE)) {
      const name = url.slice(SITE.length).replace(/\?.*$/, '');
      return name in site ? new Response(site[name]) : new Response('', { status: 404 });
    }
    const name = url.replace(/^\/data\//, '');
    if (name in bundled) return new Response(bundled[name]);
    return new Response(read(name));
  });
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  await launch();
});

const bundledRead = (name) => () => Promise.resolve(JSON.parse(bundled[name]));
const siteDownloads = () => fetched.filter((u) => u.startsWith(SITE) && !u.includes('content.json'));

describe('بصمات المحتوى وقت البناء', () => {
  it('لكل ملف محتوى بصمته وحجمه، بصيغة التطبيق', () => {
    const m = contentManifest('public/data');
    expect(m.format).toBe(CONTENT_FORMAT);
    expect(Object.keys(m.files)).toEqual(CONTENT_FILES);
    for (const n of CONTENT_FILES) {
      const buf = readFileSync(`public/data/${n}`);
      expect(m.files[n]).toEqual({ hash: createHash('sha256').update(buf).digest('hex'), bytes: buf.length });
    }
  });

  it('يُكتب في البناء (dist/data/content.json) ويُحزم مع التطبيق', () => {
    expect(keepInNative('data/content.json')).toBe(true);
    if (!existsSync('dist/data/content.json')) return; // الاختبار وحده بلا بناء
    const built = JSON.parse(readFileSync('dist/data/content.json', 'utf8'));
    expect(built).toEqual(contentManifest('public/data'));
  });

  it('لا يدخل فيه نص القرآن ولا بيانات خطوطه', () => {
    expect(CONTENT_FILES).not.toContain('quran.json');
    expect(CONTENT_FILES).not.toContain('qcf4.json');
    expect(CONTENT_FILES).not.toContain('warsh/quran.json');
  });
});

describe('فحص البنية', () => {
  it('يقبل ملفات المحتوى الحالية كلها', () => {
    for (const n of CONTENT_FILES) expect(M.validContent(n, JSON.parse(BUNDLED[n])), n).toBe(true);
  });

  it('يرفض الناقص والتالف', () => {
    const memos = JSON.parse(BUNDLED['memos.json']);
    expect(M.validContent('memos.json', { ...memos, meanings: [] })).toBe(false);
    expect(M.validContent('memos.json', { ...memos, meanings: [[6236, 'كلمة', 'معنى']] })).toBe(false);
    expect(M.validContent('memos.json', { ...memos, actions: [{ t: 'نص', v: [-1] }] })).toBe(false);
    expect(M.validContent('memos.json', { ...memos, sections: undefined })).toBe(false);
    expect(M.validContent('memos.json', [])).toBe(false);
    expect(M.validContent('memos.json', null)).toBe(false);
    // ملف حفص مكان ملف ورش، وبالعكس
    expect(M.validContent('warsh/memos.json', memos)).toBe(false);
    expect(M.validContent('memos.json', JSON.parse(BUNDLED['warsh/memos.json']))).toBe(false);
    const fawaid = JSON.parse(BUNDLED['fawaid.json']);
    expect(M.validContent('fawaid.json', { items: [] })).toBe(false);
    expect(M.validContent('fawaid.json', { items: [{ ...fawaid.items[0], v: [5, 2] }] })).toBe(false);
    const gharib = JSON.parse(BUNDLED['muyassar.json']);
    expect(M.validContent('muyassar.json', { ...gharib, suras: [115] })).toBe(false);
  });

  it('معاني «الميسّر» قد تفرغ كلها (إذا كتب صاحب المشروع معاني السور كلها)', () => {
    const gharib = JSON.parse(BUNDLED['muyassar.json']);
    expect(M.validContent('muyassar.json', { ...gharib, suras: [], meanings: [] })).toBe(true);
  });
});

describe('في الموقع', () => {
  it('يُقرأ المبني كما هو، ولا يُسأل عن تحديث', async () => {
    fake.native = false;
    await launch();
    const fetchBundled = vi.fn(bundledRead('memos.json'));
    expect((await M.readContent('memos.json', fetchBundled)).meanings[0]).toEqual(
      JSON.parse(BUNDLED['memos.json']).meanings[0]
    );
    expect(fetchBundled).toHaveBeenCalledOnce();
    expect(await M.checkContentUpdates()).toBe('web');
    expect(fetched).toEqual([]);
  });
});

describe('في التطبيق', () => {
  it('لا شيء يتغيّر إن كان الموقع كالمبني', async () => {
    expect(await M.checkContentUpdates()).toEqual([]);
    expect(siteDownloads()).toEqual([]);
    expect(M.readRecord().files).toEqual({});
    expect(M.readRecord().checked).toBeGreaterThan(0);
  });

  it('ينزّل الملف المتغيّر وحده، ويُعرض في الفتح التالي لا في الفتح نفسه', async () => {
    site['memos.json'] = memosWith('معنى جديد');
    const old = await M.readContent('memos.json', bundledRead('memos.json'));
    expect(await M.checkContentUpdates()).toEqual(['memos.json']);
    expect(siteDownloads()).toEqual([`${SITE}memos.json?v=${sha(site['memos.json'])}`]);
    expect(M.readRecord().files['memos.json']).toEqual({
      hash: sha(site['memos.json']),
      base: sha(bundled['memos.json']),
    });
    // الفتح نفسه: كما كان
    expect((await M.readContent('memos.json', bundledRead('memos.json'))).meanings[0]).toEqual(old.meanings[0]);
    // الفتح التالي: الجديد
    await launch();
    expect((await M.readContent('memos.json', bundledRead('memos.json'))).meanings[0][2]).toBe('معنى جديد');
    // وما لم يتغيّر يُقرأ من المبني
    const fetchFawaid = vi.fn(bundledRead('fawaid.json'));
    await M.readContent('fawaid.json', fetchFawaid);
    expect(fetchFawaid).toHaveBeenCalledOnce();
  });

  it('لا يُنزَّل الملف مرة ثانية إذا سُئل الموقع ولم يتغيّر بعد', async () => {
    site['memos.json'] = memosWith('معنى جديد');
    await M.checkContentUpdates();
    await launch();
    expect(await M.checkContentUpdates()).toEqual([]);
    expect(siteDownloads()).toHaveLength(1);
  });

  it('المصحف والفوائد يُقرآن من المنزَّل (loadQuran وloadFawaid)', async () => {
    site['memos.json'] = memosWith('معنى من الموقع');
    const f = JSON.parse(BUNDLED['fawaid.json']);
    f.items[0] = { ...f.items[0], t: 'فائدة مصحَّحة' };
    site['fawaid.json'] = JSON.stringify(f);
    expect((await M.checkContentUpdates()).sort()).toEqual(['fawaid.json', 'memos.json']);
    vi.resetModules();
    const { loadQuran } = await import('../../src/data/quran.js');
    const { loadFawaid } = await import('../../src/lib/fawaid.js');
    const quran = await loadQuran();
    expect(quran.memos.meanings[0][2]).toBe('معنى من الموقع');
    expect(quran.gharib.meanings.length).toBe(JSON.parse(BUNDLED['muyassar.json']).meanings.length);
    expect((await loadFawaid()).items[0].t).toBe('فائدة مصحَّحة');
  });

  it('ملف غير الذي في البصمات (نسخة وسيطة من الموقع) يُترك، ويبقى القديم', async () => {
    siteManifest = manifestOf({ ...site, 'memos.json': memosWith('في البصمات') });
    site['memos.json'] = memosWith('غيره');
    expect(await M.checkContentUpdates()).toEqual([]);
    expect(M.readRecord().files).toEqual({});
    expect(C.store.get(M.CONTENT_CACHE)?.size ?? 0).toBe(0);
  });

  it('ملف بنيته تالفة يُترك ولو صحّت بصمته', async () => {
    const d = JSON.parse(BUNDLED['memos.json']);
    d.meanings = [[99999, 'كلمة', 'معنى']];
    site['memos.json'] = JSON.stringify(d);
    expect(await M.checkContentUpdates()).toEqual([]);
    expect(M.readRecord().files).toEqual({});
  });

  it('ملف لا يُفهم (JSON تالف) يُترك', async () => {
    site['fawaid.json'] = '{"items": [';
    expect(await M.checkContentUpdates()).toEqual([]);
    expect(M.readRecord().files).toEqual({});
  });

  it('بلا إنترنت: لا سؤال ولا تنزيل', async () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    site['memos.json'] = memosWith('معنى جديد');
    expect(await M.checkContentUpdates()).toBe('offline');
    expect(fetched.filter((u) => u.startsWith(SITE))).toEqual([]);
  });

  it('تعذّر الوصول إلى الموقع: يبقى على ما عنده', async () => {
    globalThis.fetch = vi.fn(async (url) => {
      if (url === '/data/content.json') return new Response(JSON.stringify(manifestOf(bundled)));
      throw new TypeError('Failed to fetch');
    });
    expect(await M.checkContentUpdates()).toBe('failed');
    expect(M.readRecord().files).toEqual({});
  });

  it('صيغة جديدة لا يفهمها التطبيق: لا يُنزَّل شيء', async () => {
    site['memos.json'] = memosWith('بصيغة أحدث');
    siteManifest = manifestOf(site, CONTENT_FORMAT + 1);
    expect(await M.checkContentUpdates()).toBe('format');
    expect(siteDownloads()).toEqual([]);
  });

  it('بعد تحديث التطبيق من المتجر: يُترك ما نُزِّل على النسخة السابقة ويُعرض المبني الجديد', async () => {
    site['memos.json'] = memosWith('من الموقع قديمًا');
    await M.checkContentUpdates();
    // نسخة المتجر الجديدة فيها محتوى أحدث، والموقع مثلها
    bundled['memos.json'] = memosWith('في نسخة المتجر');
    site['memos.json'] = bundled['memos.json'];
    await launch();
    expect((await M.readContent('memos.json', bundledRead('memos.json'))).meanings[0][2]).toBe('في نسخة المتجر');
    expect(await M.checkContentUpdates()).toEqual([]);
    expect(M.readRecord().files).toEqual({});
    // ويُحذف المنزَّل القديم من الذاكرة
    expect(C.store.get(M.CONTENT_CACHE).size).toBe(0);
  });

  it('بعد تحديث المتجر والموقع أحدث منه بما نُزِّل من قبل: يُعتمد المنزَّل بلا تنزيل جديد', async () => {
    site['memos.json'] = memosWith('أحدث من المتجر');
    await M.checkContentUpdates();
    bundled['fawaid.json'] = JSON.stringify({ items: JSON.parse(BUNDLED['fawaid.json']).items.slice(1) });
    bundled['memos.json'] = memosWith('في نسخة المتجر');
    site['fawaid.json'] = bundled['fawaid.json'];
    await launch();
    expect((await M.readContent('memos.json', bundledRead('memos.json'))).meanings[0][2]).toBe('في نسخة المتجر');
    const before = siteDownloads().length;
    expect(await M.checkContentUpdates()).toEqual(['memos.json']);
    expect(siteDownloads()).toHaveLength(before);
    await launch();
    expect((await M.readContent('memos.json', bundledRead('memos.json'))).meanings[0][2]).toBe('أحدث من المتجر');
  });

  it('رجع الموقع إلى المبني: يُترك المنزَّل في الفتح التالي', async () => {
    site['memos.json'] = memosWith('معنى جديد');
    await M.checkContentUpdates();
    await launch();
    site['memos.json'] = BUNDLED['memos.json'];
    expect(await M.checkContentUpdates()).toEqual(['memos.json']);
    // الفتح نفسه بقي على المنزَّل، فبقي في الذاكرة
    expect((await M.readContent('memos.json', bundledRead('memos.json'))).meanings[0][2]).toBe('معنى جديد');
    await launch();
    expect((await M.readContent('memos.json', bundledRead('memos.json'))).meanings[0][2]).toBe(
      JSON.parse(BUNDLED['memos.json']).meanings[0][2]
    );
    await M.checkContentUpdates();
    expect(C.store.get(M.CONTENT_CACHE).size).toBe(0);
  });

  it('تحديث ثانٍ: يُحذف الأول من الذاكرة بعد أن يُترك', async () => {
    site['memos.json'] = memosWith('الأول');
    await M.checkContentUpdates();
    await launch();
    site['memos.json'] = memosWith('الثاني');
    await M.checkContentUpdates();
    // الأول يُقرأ في هذا الفتح، فيبقى معه الثاني
    expect(C.store.get(M.CONTENT_CACHE).size).toBe(2);
    await launch();
    expect((await M.readContent('memos.json', bundledRead('memos.json'))).meanings[0][2]).toBe('الثاني');
    await M.checkContentUpdates();
    expect([...C.store.get(M.CONTENT_CACHE).keys()]).toEqual([`${SITE}memos.json?v=${sha(site['memos.json'])}`]);
  });

  it('ذاكرة ممسوحة: يُقرأ المبني', async () => {
    site['memos.json'] = memosWith('معنى جديد');
    await M.checkContentUpdates();
    C.store.clear();
    await launch();
    expect((await M.readContent('memos.json', bundledRead('memos.json'))).meanings[0][2]).toBe(
      JSON.parse(BUNDLED['memos.json']).meanings[0][2]
    );
  });

  it('سجل تالف لا يكسر شيئًا', async () => {
    localStorage.setItem(M.CONTENT_KEY, '{oops');
    await launch();
    expect((await M.readContent('memos.json', bundledRead('memos.json'))).meanings.length).toBeGreaterThan(0);
    expect(await M.checkContentUpdates()).toEqual([]);
  });

  it('سؤال واحد في كل مرة', async () => {
    site['memos.json'] = memosWith('معنى جديد');
    const [a, b] = await Promise.all([M.checkContentUpdates(), M.checkContentUpdates()]);
    expect(a).toBe(b);
    expect(siteDownloads()).toHaveLength(1);
  });
});
