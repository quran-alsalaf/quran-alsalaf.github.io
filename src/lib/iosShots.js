// جولة لقطات الآيفون في GitHub (الآيفون ١، ٢٠٢٦-١٢-١٦): صاحب المشروع لا يملك آيفون، فيبني فحص «تطبيق
// الآيفون» (.github/workflows/ios.yml) نسخة خاصة بالمحاكي فيها هذا الملف وحده (IOS_SHOTS=1 ← __IOS_SHOTS__ في
// vite.config.js)، ثم يفتح فيها الشاشات واحدة واحدة ويصورها (scripts/ios/shots.sh). ولا يدخل في نسخة النشر.
//
// الصلة بالمحاكي ملفان في مجلد مستندات التطبيق (Documents): يكتب السكربت اسم الخطوة في shot-cmd.txt، فيقرؤه
// التطبيق ويحذفه وينفذ الخطوة ثم يكتب shot-done.txt، فيصور السكربت. (كان برابط quranalsalaf://، فصار iOS 26 يسأل
// «فتح في قرآن السلف؟» قبل كل رابط)
//
// الخطوات بالترتيب الذي يطلبه السكربت:
//   (حال البداية يكتبها src/main.jsx قبل الرسم: بلا الدليل الترحيبي، الصفحة ٣، لون أزرق)
//   bg?v=gray|beige          خلفية القراءة، ثم يعيد السكربت فتح التطبيق فتُطبق
//   home                     يغلق كل ما فوق المصحف
//   chrome                   يُظهر الأزرار العائمة (كلمسة على المصحف)
//   settings · contact       الإعدادات، و«الملاحظات والاقتراحات» فيها (الواتساب، وما يُخفى في الآيفون)
//   study                    التدبر (صفحة المحتوى)
//   verse                    ضغط مطول على أول آية في الصفحة (مربع الآية)
//   share                    معاينة مشاركة صورة تفسير الآية (فيها زر «حفظ في الصور» منذ آيفون ٣ ب)
//   save                     (آيفون ٣ ب، بعد share) «حفظ في الصور»، وينتظر رسالة النتيجة ويكتبها في shot-state.txt
//   sharesheet               قائمة المشاركة في الآيفون نفسه (بعد share)
//   swipe                    (بعد settings) «إصبع» من الحافة اليمنى (src/lib/edgeBack.js) يبقى ٨ ثوانٍ ليُصور السهم (لقطة المحاكي بطيئة)، ثم يُرفع فتُغلق
//   listen                   (آيفون ٢ أ) نافذة الاستماع ← «تشغيل»: التلاوة بمشغل الآيفون الأصلي (ios/App/App/Audio/)
//   state                    يكتب حال المشغل (playerState في src/lib/player.js) في shot-state.txt، فيطبعها السكربت في السجل
//   pause                    يوقف التلاوة
//   dlrange                  (آيفون ٢ ب) نافذة الاستماع ← «تحميل للاستماع بلا إنترنت» (إضافة QuranDownloads الأصلية)
//   dlwait                   ينتظر «تم تحميله» حتى ٦٠ ثانية، ويكتب النتيجة في shot-state.txt
//   reciter                  قائمة القراء ← زر تحميل أول قارئ ← «تحميل» في نافذة التأكيد (يسأل الآيفون عن الإشعارات)
//   picker                   قائمة القراء وحدها (لتُرى حلقة التقدم)
//   dlstate                  يكتب حال تحميل القراء (getState في الإضافة) في shot-state.txt
//   dlpause                  يوقف تحميل القارئ مؤقتًا بزره في القائمة
//   remind                   (آيفون ٣ أ) ختمة ورد بتذكير يومي بعد دقيقتين ونصف تقريبًا (على رأس دقيقة)، ويكتب وقته ولحظته
//                            (at بالثواني) وإذن الإشعارات في shot-state.txt؛ ثم يعيد السكربت فتح التطبيق فتُرسل إلى الآيفون
//   khatma                   القائمة ← تبويب «الختمة» ← «التفاصيل» في بطاقة الورد (فيها سطر «التذكير اليومي»)
//   rate                     (آيفون ٣ ب) نافذة نجوم آبل مباشرة (تظهر دائمًا في نسخة التطوير)
//   updcheck                 (آيفون ٣ ب) سؤال آب ستور عن آخر نسخة (إضافة QuranUpdate)، ويكتب جوابه في shot-state.txt
//   widgetstate              (آيفون ٤ أ) حال ويدجت «ختمتي اليوم» في الآيفون (getState: المكان المشترك وما حفظه التطبيق)
//   widgets?device=iphone|ipad  يرسم الويدجت بمقاساته الأربعة صورًا في Documents/widgets/ (المحاكي لا يضعه على الشاشة
//                            الرئيسية آليًا): أمثلة الحال (tests/fixtures/widget-khatma*.json من اليوم) بالفاتح والداكن
//                            والإنجليزية وبلا ختمة وبعد الأيام المرسلة، و«current» بما أرسلته الصفحة فعلًا (بعد remind)
//                            ومعها «آية اليوم» (آيفون ٤ ب): آية اليوم، وآية الكرسي (أطولها)، وورش، والداكن، والإنجليزية بترجمتها،
//                            و«ayah-current» بما أرسلته الصفحة فعلًا (الألوان والرواية واللغة)
//   widgetopen?type=…        رابط الويدجت نفسه كأنه ضُغط (quranalsalaf://open?type=…): يفتح الورد أو تبويب «الختمة»،
//                            أو صفحة آية (ayah:رقم آية حفص، آيفون ٤ ب)
import { registerPlugin } from '@capacitor/core';
import { closeTopLayer, hasOpenLayer } from './layers.js';
import { pause, playerState } from './player.js';
import { addDays, dayKey, startWird } from './khatma.js';
import widgetAr from '../../tests/fixtures/widget-khatma.json';
import widgetEn from '../../tests/fixtures/widget-khatma-en.json';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// كل طبقة تخرج من الكومة بعد أن يرسم React، فيُنتظر بين إغلاق وآخر (وإلا أُغلقت العليا مرارًا وبقي ما تحتها)
async function closeAll() {
  for (let i = 0; i < 10 && hasOpenLayer(); i++) {
    closeTopLayer();
    await wait(400);
  }
}

// زر بنصه أو بوصفه داخل حاوية
function button(root, name) {
  const all = [...(typeof root === 'string' ? document.querySelectorAll(`${root} button`) : root.querySelectorAll('button'))];
  return all.find((b) => b.getAttribute('aria-label') === name || b.textContent.trim() === name);
}

function pointer(type, el, x, y, id = 7) {
  el.dispatchEvent(
    new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: id, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y })
  );
}

function showChrome() {
  const view = document.querySelector('.sheet--current .mushaf-page');
  if (!view) return;
  const r = view.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height * 0.4;
  pointer('pointerdown', view, x, y);
  pointer('pointerup', view, x, y);
  view.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
}

async function openListen() {
  await closeAll();
  showChrome();
  await wait(500);
  button('.dock', 'الاستماع للآيات')?.click();
  await wait(1200);
}

async function openPicker() {
  await openListen();
  document.querySelector('.listen__row--link')?.click();
  await wait(1200);
}

const downloads = () => registerPlugin('QuranDownloads');
const reminders = () => registerPlugin('QuranReminders');
const pad = (x) => String(x).padStart(2, '0');

async function openSettings() {
  await closeAll();
  await wait(300);
  button('.topbar', 'الإعدادات')?.click();
  await wait(700);
}

async function longPressFirstVerse() {
  const w = document.querySelector('.sheet--current .w[data-v]');
  if (!w) return;
  const r = w.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  pointer('pointerdown', w, x, y);
  await wait(800);
  pointer('pointerup', w, x, y);
}

// سحب من الحافة اليمنى نحو اليسار ببطء ليُرى السهم، ثم رفع الإصبع
async function edgeSwipe() {
  const W = window.innerWidth;
  const y = window.innerHeight * 0.5;
  const target = document.elementFromPoint(W - 4, y) ?? document.body;
  let x = W - 4;
  pointer('pointerdown', target, x, y, 9);
  for (let i = 1; i <= 30; i++) {
    x = W - 4 - i * 4;
    pointer('pointermove', target, x, y + i * 0.3, 9);
    await wait(30);
  }
  await wait(8000);
  pointer('pointerup', target, x, y, 9);
}

// ---------- ويدجت «ختمتي اليوم» (آيفون ٤ أ) ----------
const widgets = () => registerPlugin('QuranWidgets');
const KHATMAS = ['wird', 'hifz', 'hifzTadabbur', 'tadabbur', 'review'];
// ألوان «رصاصي» و«ذهبي عنبري» الداكنة (src/data/appearance.json)
const DARK = { bg: '#2B2B2E', ink: '#E8E6E1', accent: '#E2B65A', accentText: '#E2B65A', dark: true };

// مثال الحال من اليوم (كُتب ليوم ٢٠٢٦-١٢-١٩)، وبالختمات المطلوبة وحدها؛ وshift سالب: أيام مضت كلها
function sample(f, { only, shift = 0, theme } = {}) {
  const today = dayKey();
  const days = f.days.map((d, i) => {
    const out = { ...d, day: addDays(today, i + shift) };
    if (only) for (const k of KHATMAS) if (!only.includes(k)) out[k] = null;
    return out;
  });
  return { ...f, theme: theme ?? f.theme, days };
}

// «آية اليوم» (آيفون ٤ ب): مواضع آيات بعينها في القائمة (src/data/ayahOfDay.js): البقرة ٢٠١ (وفي ورش آيتها الكاملة)،
// والإخلاص (آيات متتالية)، والرعد ٢٨، وآية الكرسي (أطولها)
const AYAH = { baqarah201: 1, ikhlas: 2, raad28: 8, kursi: 13 };
const LIGHT = { bg: '#F5EDDC', ink: '#2E2A24', accent: '#8A6110', accentText: '#8A6110', dark: false };
function ayahShots(device) {
  const ar = { theme: LIGHT, riwayah: 'hafs', lang: 'ar' };
  const list = [
    ['ayah-kursi-medium', 'medium', ar, AYAH.kursi],
    ['ayah-kursi-large', 'large', ar, AYAH.kursi],
  ];
  if (device === 'ipad') return list;
  return [
    ['ayah-medium', 'medium', ar, undefined],
    ['ayah-large', 'large', ar, undefined],
    ...list,
    ['ayah-ikhlas-medium', 'medium', ar, AYAH.ikhlas],
    ['ayah-warsh-medium', 'medium', { ...ar, riwayah: 'warsh' }, AYAH.baqarah201],
    ['ayah-warsh-large', 'large', { ...ar, riwayah: 'warsh' }, AYAH.kursi],
    ['ayah-dark-large', 'large', { theme: DARK, riwayah: 'hafs', lang: 'ar' }, AYAH.raad28],
    ['ayah-en-medium', 'medium', { ...ar, lang: 'en' }, AYAH.raad28],
    ['ayah-en-large', 'large', { ...ar, lang: 'en' }, AYAH.kursi],
    // ما أرسلته الصفحة فعلًا إلى الآيفون
    ['ayah-current-medium', 'medium', null, undefined],
  ];
}

// [اسم الصورة، المقاس، الحال] — الآيفون بكل الأمثلة، والآيباد بمقاساته الأربعة لمثال واحد
function widgetShots(device) {
  const three = sample(widgetAr);
  const list = [
    ['three-small', 'small', three],
    ['three-medium', 'medium', three],
    ['three-large', 'large', three],
    ['three-lock', 'lock', three],
  ];
  if (device === 'ipad') return list;
  const dark = sample(widgetAr, { theme: DARK });
  const two = sample(widgetAr, { only: ['wird', 'hifz'] });
  const one = sample(widgetAr, { only: ['wird'] });
  const en = sample(widgetEn);
  return [
    ...list,
    ['dark-small', 'small', dark],
    ['dark-medium', 'medium', dark],
    ['dark-large', 'large', dark],
    ['two-medium', 'medium', two],
    ['two-large', 'large', two],
    ['one-small', 'small', one],
    ['one-medium', 'medium', one],
    ['one-lock', 'lock', one],
    ['en-small', 'small', en],
    ['en-medium', 'medium', en],
    ['en-large', 'large', en],
    ['en-lock', 'lock', sample(widgetEn, { only: ['hifz'] })],
    ['empty-small', 'small', { ...three, days: [] }],
    ['empty-medium', 'medium', { ...three, days: [] }],
    ['stale-medium', 'medium', sample(widgetAr, { shift: -40 })],
    // ما أرسلته الصفحة فعلًا إلى الآيفون (ختمة ورد خطوة remind)
    ['current-medium', 'medium', null],
    ['current-lock', 'lock', null],
  ];
}

const STEPS = {
  async bg(q) {
    localStorage.setItem('hq.bg', q.get('v') || 'beige');
  },
  async home() {
    await closeAll();
  },
  async chrome() {
    await closeAll();
    await wait(200);
    showChrome();
  },
  async settings() {
    await openSettings();
  },
  async contact() {
    await openSettings();
    button('.settings', 'الملاحظات والاقتراحات')?.click();
  },
  async study() {
    await closeAll();
    showChrome();
    await wait(500);
    button('.dock', 'التدبر')?.click();
  },
  async verse() {
    await closeAll();
    await wait(300);
    await longPressFirstVerse();
  },
  async share() {
    await closeAll();
    await wait(300);
    await longPressFirstVerse();
    await wait(700);
    // مربع الآية ← «تفسير» ← زر المشاركة في بطاقته: معاينة الصورة قبل المشاركة
    [...document.querySelectorAll('.vmenu__action')].find((b) => b.textContent.trim() === 'تفسير')?.click();
    await wait(1200);
    button('.vmenu', 'مشاركة')?.click();
  },
  async sharesheet() {
    // من معاينة الصورة (الخطوة السابقة): «مشاركة» تفتح قائمة المشاركة في الآيفون نفسه
    document.querySelector('.shareimg__btn--main')?.click();
  },
  async save() {
    document.querySelector('.toast')?.remove();
    [...document.querySelectorAll('.shareimg__btn')].find((b) => b.textContent.trim() === 'حفظ في الصور')?.click();
    for (let i = 0; i < 40 && !document.querySelector('.toast'); i++) await wait(250);
    return JSON.stringify({ toast: document.querySelector('.toast')?.textContent ?? null });
  },
  async rate() {
    await closeAll();
    await registerPlugin('QuranFeedback').requestReview();
  },
  async updcheck() {
    return JSON.stringify(await registerPlugin('QuranUpdate').check().catch((e) => ({ failed: String(e) })));
  },
  async swipe() {
    await edgeSwipe();
  },
  async listen() {
    await openListen();
    document.querySelector('.listen__play')?.click();
  },
  async state() {
    const { status, v, vs, n, error } = playerState();
    // ومعها حال المشغل الأصلي نفسه وتفاصيله (لتشخيص ما يعطل التلاوة على المحاكي)
    const native = await registerPlugin('QuranAudio').getState().catch((e) => ({ failed: String(e) }));
    return JSON.stringify({ status, v, vs, n, error, page: document.querySelector('.sheet--current [data-page]')?.dataset.page ?? null, native });
  },
  async pause() {
    pause();
  },
  async dlrange() {
    await openListen();
    document.querySelector('.listen__download:not(.listen__download--active)')?.click();
  },
  async dlwait() {
    for (let i = 0; i < 120 && !document.querySelector('.listen__downloaded'); i++) await wait(500);
    const native = await downloads().missing({ urls: [] }).catch((e) => ({ failed: String(e) }));
    return JSON.stringify({ downloaded: !!document.querySelector('.listen__downloaded'), native });
  },
  async reciter() {
    await openPicker();
    const save = document.querySelector('.rcpick__save:not(.rcpick__save--done)');
    save?.click();
    await wait(1500);
    // ما جرى، للتشخيص في السجل: هل ظهر التأكيد، وما الرسالة بعده، وحال الإضافة
    const confirm = document.querySelector('.rcpick__confirm');
    const out = { button: save?.getAttribute('aria-label') ?? null, confirm: confirm?.querySelector('h3')?.textContent ?? null };
    document.querySelector('.rcpick__btn--primary')?.click();
    await wait(3000);
    out.toast = document.querySelector('.toast')?.textContent ?? null;
    out.native = await downloads().getState().catch((e) => ({ failed: String(e) }));
    out.native = { active: out.native.active ?? null, queue: out.native.queue, failed: out.native.failed, ids: Object.keys(out.native.items ?? {}), detail: out.native.detail ?? null };
    return JSON.stringify(out);
  },
  async picker() {
    await openPicker();
  },
  async dlstate() {
    const st = await downloads().getState().catch((e) => ({ failed: String(e) }));
    const active = st.active ?? null;
    const it = active ? st.items?.[active] : null;
    const items = Object.fromEntries(Object.entries(st.items ?? {}).map(([k, v]) => [k, `${v.status} ${v.count}/${v.total}`]));
    return JSON.stringify({ active, status: it?.status ?? null, count: it?.count ?? 0, total: it?.total ?? 0, queue: st.queue ?? [], items, detail: st.detail ?? null });
  },
  async remind() {
    // على رأس دقيقة بعد ١٥٠ ثانية على الأقل: وقت لإعادة الفتح ولقطة البطاقة وقفل الشاشة قبله
    const at = new Date(Date.now() + 150000);
    at.setSeconds(0, 0);
    const time = `${pad(at.getHours())}:${pad(at.getMinutes())}`;
    startWird('days', 30, dayKey(), time);
    const perm = await reminders().checkPermission().catch((e) => ({ failed: String(e) }));
    return JSON.stringify({ time, at: Math.round(at.getTime() / 1000), perm });
  },
  async khatma() {
    await closeAll();
    await wait(300);
    button('.topbar', 'القائمة')?.click();
    await wait(900);
    [...document.querySelectorAll('[role="tab"]')].find((b) => b.textContent.trim() === 'الختمة')?.click();
    await wait(700);
    // «التفاصيل» في بطاقة الورد: فيها سطر «التذكير اليومي» (كأندرويد)
    document.querySelector('.kdetails__toggle[aria-expanded="false"]')?.click();
  },
  async widgetstate() {
    return JSON.stringify(await widgets().getState().catch((e) => ({ failed: String(e) })));
  },
  async widgets(q) {
    const out = { ok: [], failed: [] };
    const shots = [
      ...widgetShots(q.get('device')).map(([name, layout, data]) => ({ name, layout, ...(data ? { data } : {}) })),
      ...ayahShots(q.get('device')).map(([name, layout, data, index]) => ({
        name,
        layout,
        widget: 'ayah',
        ...(data ? { data } : {}),
        ...(index !== undefined ? { index } : {}),
      })),
    ];
    for (const shot of shots) {
      try {
        await widgets().snapshot(shot);
        out.ok.push(shot.name);
      } catch (e) {
        out.failed.push(`${shot.name}: ${e?.message ?? e}`);
      }
    }
    return JSON.stringify(out);
  },
  async widgetopen(q) {
    await closeAll();
    await wait(300);
    const url = `quranalsalaf://open?type=${q.get('type') || 'khatma'}`;
    return JSON.stringify(await widgets().handleLink({ url }).catch((e) => ({ failed: String(e) })));
  },
  async dlpause() {
    const b = document.querySelector('.rcpick__save--downloading');
    if (b) return b.click();
    const { active } = await downloads().getState();
    if (active) await downloads().pause({ id: active });
  },
};

const CMD = 'shot-cmd.txt';
const DONE = 'shot-done.txt';
const STATE = 'shot-state.txt';

export function start() {
  import('@capacitor/filesystem').then(({ Filesystem, Directory, Encoding }) => {
    const at = { directory: Directory.Documents };
    const done = (step) => Filesystem.writeFile({ path: DONE, data: step, encoding: Encoding.UTF8, ...at }).catch(() => {});
    let busy = false;
    setInterval(async () => {
      if (busy) return;
      busy = true;
      try {
        const { data } = await Filesystem.readFile({ path: CMD, encoding: Encoding.UTF8, ...at });
        await Filesystem.deleteFile({ path: CMD, ...at });
        const u = new URL(`http://x/${String(data).trim()}`);
        const step = u.pathname.slice(1);
        const out = await STEPS[step]?.(u.searchParams);
        if (typeof out === 'string') await Filesystem.writeFile({ path: STATE, data: out, encoding: Encoding.UTF8, ...at }).catch(() => {});
        await done(step);
      } catch {
        // لا خطوة مطلوبة
      } finally {
        busy = false;
      }
    }, 300);
  });
}
