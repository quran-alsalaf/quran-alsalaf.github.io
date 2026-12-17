// جولة لقطات الآيفون في GitHub (الآيفون ١، ٢٠٢٦-١٢-١٦): صاحب المشروع لا يملك آيفون، فيبني فحص «تطبيق
// الآيفون» (.github/workflows/ios.yml) نسخة خاصة بالمحاكي فيها هذا الملف وحده (IOS_SHOTS=1 ← __IOS_SHOTS__ في
// vite.config.js)، ثم يفتح فيها الشاشات واحدة واحدة ويصوّرها (scripts/ios/shots.sh). ولا يدخل في نسخة النشر.
//
// الصلة بالمحاكي ملفان في مجلد مستندات التطبيق (Documents): يكتب السكربت اسم الخطوة في shot-cmd.txt، فيقرؤه
// التطبيق ويحذفه وينفّذ الخطوة ثم يكتب shot-done.txt، فيصوّر السكربت. (كان برابط quranalsalaf://، فصار iOS 26 يسأل
// «فتح في قرآن السلف؟» قبل كل رابط)
//
// الخطوات بالترتيب الذي يطلبه السكربت:
//   (حال البداية يكتبها src/main.jsx قبل الرسم: بلا الدليل الترحيبي، الصفحة ٣، لون أزرق)
//   bg?v=gray|beige          خلفية القراءة، ثم يعيد السكربت فتح التطبيق فتُطبَّق
//   home                     يغلق كل ما فوق المصحف
//   chrome                   يُظهر الأزرار العائمة (كلمسة على المصحف)
//   settings · contact       الإعدادات، و«المساعدة والتواصل» فيها (الواتساب، وما يُخفى في الآيفون)
//   study                    التدبّر (صفحة المحتوى)
//   verse                    ضغط مطوّل على أول آية في الصفحة (مربع الآية)
//   share                    معاينة مشاركة صورة تفسير الآية (زرّ «حفظ في الصور» مخفي في الآيفون)
//   sharesheet               قائمة المشاركة في الآيفون نفسه (بعد share)
//   swipe                    (بعد settings) «إصبع» من الحافة اليمنى (src/lib/edgeBack.js) يبقى ٨ ثوانٍ ليُصوَّر السهم (لقطة المحاكي بطيئة)، ثم يُرفع فتُغلق
//   listen                   (آيفون ٢ أ) نافذة الاستماع ← «تشغيل»: التلاوة بمشغّل الآيفون الأصلي (ios/App/App/Audio/)
//   state                    يكتب حال المشغّل (playerState في src/lib/player.js) في shot-state.txt، فيطبعها السكربت في السجل
//   pause                    يوقف التلاوة
import { registerPlugin } from '@capacitor/core';
import { closeTopLayer, hasOpenLayer } from './layers.js';
import { pause, playerState } from './player.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// كل طبقة تخرج من الكومة بعد أن يرسم React، فيُنتظر بين إغلاق وآخر (وإلا أُغلقت العليا مرارًا وبقي ما تحتها)
async function closeAll() {
  for (let i = 0; i < 10 && hasOpenLayer(); i++) {
    closeTopLayer();
    await wait(400);
  }
}

// زرّ بنصّه أو بوصفه داخل حاوية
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
    button('.settings', 'المساعدة والتواصل')?.click();
  },
  async study() {
    await closeAll();
    showChrome();
    await wait(500);
    button('.dock', 'التدبّر')?.click();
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
    // مربع الآية ← «تفسير» ← زرّ المشاركة في بطاقته: معاينة الصورة قبل المشاركة
    [...document.querySelectorAll('.vmenu__action')].find((b) => b.textContent.trim() === 'تفسير')?.click();
    await wait(1200);
    button('.vmenu', 'مشاركة')?.click();
  },
  async sharesheet() {
    // من معاينة الصورة (الخطوة السابقة): «مشاركة» تفتح قائمة المشاركة في الآيفون نفسه
    document.querySelector('.shareimg__btn--main')?.click();
  },
  async swipe() {
    await edgeSwipe();
  },
  async listen() {
    await closeAll();
    showChrome();
    await wait(500);
    button('.dock', 'الاستماع للآيات')?.click();
    await wait(1200);
    document.querySelector('.listen__play')?.click();
  },
  async state() {
    const { status, v, vs, n, error } = playerState();
    // ومعها حال المشغّل الأصلي نفسه وتفاصيله (لتشخيص ما يعطّل التلاوة على المحاكي)
    const native = await registerPlugin('QuranAudio').getState().catch((e) => ({ failed: String(e) }));
    return JSON.stringify({ status, v, vs, n, error, page: document.querySelector('.sheet--current [data-page]')?.dataset.page ?? null, native });
  },
  async pause() {
    pause();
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
