// جولة لقطات الآيفون في GitHub (الآيفون ١، ٢٠٢٦-١٢-١٦): صاحب المشروع لا يملك آيفون، فيبني فحص «تطبيق
// الآيفون» (.github/workflows/ios.yml) نسخة خاصة بالمحاكي فيها هذا الملف وحده (IOS_SHOTS=1 ← __IOS_SHOTS__ في
// vite.config.js)، ثم يفتح فيها الشاشات واحدة واحدة ويصوّرها (scripts/ios/shots.sh). ولا يدخل في نسخة النشر.
//
// الصلة بالمحاكي ملفان في مجلد مستندات التطبيق (Documents): يكتب السكربت اسم الخطوة في shot-cmd.txt، فيقرؤه
// التطبيق ويحذفه وينفّذ الخطوة ثم يكتب shot-done.txt، فيصوّر السكربت. (كان برابط quranalsalaf://، فصار iOS 26 يسأل
// «فتح في قرآن السلف؟» قبل كل رابط)
//
// الخطوات بالترتيب الذي يطلبه السكربت:
//   reset?bg=beige|gray      بيانات أول فتح بلا الدليل الترحيبي: الصفحة ٣، والخلفية، ولون أزرق، ثم إعادة الفتح
//   home                     يغلق كل ما فوق المصحف
//   chrome                   يُظهر الأزرار العائمة (كلمسة على المصحف)
//   settings · contact       الإعدادات، و«المساعدة والتواصل» فيها (الواتساب، وما يُخفى في الآيفون)
//   study                    التدبّر (صفحة المحتوى)
//   verse                    ضغط مطوّل على أول آية في الصفحة (مربع الآية)
//   share                    معاينة مشاركة صورة تفسير الآية (زرّ «حفظ في الصور» مخفي في الآيفون)
//   sharesheet               قائمة المشاركة في الآيفون نفسه (بعد share)
//   swipe                    يفتح الإعدادات ثم يسحب «إصبع» من الحافة اليمنى (src/lib/edgeBack.js) فتُغلق
import { closeTopLayer, hasOpenLayer } from './layers.js';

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
  await wait(500);
  pointer('pointerup', target, x, y, 9);
}

const STEPS = {
  async reset(q) {
    localStorage.clear();
    const set = { 'hq.page': '3', 'hq.bg': q.get('bg') || 'beige', 'hq.accent': 'blue', 'hq.riwayah': 'hafs', 'hq.welcome': 'seen' };
    for (const [k, v] of Object.entries(set)) localStorage.setItem(k, v);
    location.reload();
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
    await openSettings();
    await wait(1200);
    await edgeSwipe();
  },
};

const CMD = 'shot-cmd.txt';
const DONE = 'shot-done.txt';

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
        // reset يعيد فتح الصفحة: يُكتب «تم» قبله
        if (step === 'reset') await done(step);
        await STEPS[step]?.(u.searchParams);
        if (step !== 'reset') await done(step);
      } catch {
        // لا خطوة مطلوبة
      } finally {
        busy = false;
      }
    }, 300);
  });
}
