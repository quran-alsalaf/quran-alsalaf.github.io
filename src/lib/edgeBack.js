// سحب الرجوع في الآيفون والآيباد (الآيفون ١، ٢٠٢٦-١٢-١٦، بقرار صاحب المشروع): الآيفون بلا زرّ رجوع كأندرويد،
// فالسحب من الحافة اليمنى للشاشة نحو اليسار (جهة الرجوع في العربية، كعادة الآيفون بالعربية) يفعل ما يفعله زرّ الرجوع
// في أندرويد لطبقة مفتوحة: يغلق آخر طبقة فُتحت فوق المصحف (الإعدادات، صفحة المحتوى، صفحة الورد، مربع الآية…)
// كمفتاح Esc (src/lib/layers.js).
//   • لا يعمل إلا وطبقة مفتوحة. وعلى المصحف نفسه لا يفعل شيئًا: الآيفون لا يُخرج من التطبيق بالرجوع، فتبقى
//     حركات السحب كلها للتقليب كما هي
//   • يبدأ من شريط ضيق على الحافة (EDGE_PX) وحده، فما بدأ داخل الشاشة تقليب أو تمرير كالعادة
//   • سهم يخرج من الحافة ويتبع الإصبع، ويكتمل عند TRIGGER_PX؛ فإن رُفع الإصبع بعده (أو سُحب بسرعة) رجع،
//     وإن رجع الإصبع قبل ذلك أو مال السحب إلى الأعلى والأسفل لم يحدث شيء
//   • ما دام السحب للرجوع لا يصل إلى الصفحة تحته (تمرير أو سحب أو ضغط مطوّل): يُلغى ما بدأ فيها (pointercancel)
//     كما يلغيه المتصفح حين يبدأ التمرير
import { closeTopLayer, hasOpenLayer } from './layers.js';
import { isIOS } from './native.js';

export const EDGE_PX = 20; // عرض شريط الحافة الذي يبدأ منه السحب
export const TRIGGER_PX = 72; // مسافة السحب التي يكتمل بها الرجوع
export const START_PX = 10; // حركة قبلها لا يُعرف اتجاه السحب
export const FLICK_PX = 30; // سحب سريع أقصر من TRIGGER_PX يكفي إن بلغ هذا
export const FLICK_SPEED = 0.5; // بكسل في الملّي ثانية

// هل بدأت اللمسة على شريط حافة الرجوع؟ اليمنى بالعربية، واليسرى بالإنجليزية (rtl = false: من الحافة اليسرى
// نحو اليمين)
export const atEdge = (x, width, rtl = true, edge = EDGE_PX) => (rtl ? x >= width - edge : x <= edge);

/*
  حال السحب من نقطة البداية: dx المسافة نحو اليسار (موجبة كلما ابتعد عن الحافة)، dy المسافة رأسيًّا.
    'wait'  لم يتحرك بما يكفي لمعرفة اتجاهه
    'abort' مال إلى الأعلى أو الأسفل أو إلى خارج الشاشة: ليس رجوعًا، فيُترك للصفحة
    'track' سحب أفقي نحو الداخل: رجوع
*/
export function swipeState(dx, dy) {
  if (Math.abs(dx) < START_PX && Math.abs(dy) < START_PX) return 'wait';
  if (dx <= 0 || Math.abs(dy) > dx) return 'abort';
  return 'track';
}

// نسبة اكتمال السهم (٠–١)
export const progress = (dx) => Math.max(0, Math.min(1, dx / TRIGGER_PX));

// عند رفع الإصبع: هل يرجع؟ (speed: سرعة آخر حركة نحو الداخل، بكسل/ملّي ثانية)
export const shouldGoBack = (dx, speed = 0) => dx >= TRIGGER_PX || (dx >= FLICK_PX && speed >= FLICK_SPEED);

// ---------- السهم ----------
function makeArrow() {
  const el = document.createElement('div');
  el.className = 'edge-back';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none"><path d="M9 6l6 6-6 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  document.body.append(el);
  return el;
}

function showArrow(el, y, p, rtl) {
  el.classList.toggle('edge-back--ltr', !rtl);
  el.style.top = `${y}px`;
  el.style.opacity = String(Math.min(1, p * 1.6));
  el.style.transform = `translate(${(rtl ? 1 : -1) * (1 - p) * 100}%, -50%) scale(${0.7 + 0.3 * p})`;
  el.classList.toggle('edge-back--ready', p >= 1);
}

function hideArrow(el) {
  el.style.opacity = '0';
  el.style.transform = `translate(${el.classList.contains('edge-back--ltr') ? -100 : 100}%, -50%) scale(0.7)`;
  el.classList.remove('edge-back--ready');
}

/*
  يربط السحب بالصفحة، ويُرجع دالة الفك. في الآيفون وحده إلا إن طُلب (force) — للاختبارات وصفحة المعاينة.
  canGoBack(): هل فوق المصحف طبقة؟ · goBack(): يغلقها
*/
export function installEdgeBack({ canGoBack = hasOpenLayer, goBack = closeTopLayer, force = false } = {}) {
  if (typeof window === 'undefined' || (!force && !isIOS())) return () => {};
  let arrow = null;
  let s = null; // { id, target, x0, y0, dx, mode, t, speed }

  const reset = () => {
    if (arrow) hideArrow(arrow);
    s = null;
  };

  const onDown = (e) => {
    if (s || !e.isPrimary || e.pointerType === 'mouse') return;
    const rtl = document.documentElement.dir !== 'ltr';
    if (!atEdge(e.clientX, window.innerWidth, rtl) || !canGoBack()) return;
    s = { id: e.pointerId, target: e.target, rtl, x0: e.clientX, y0: e.clientY, dx: 0, mode: 'wait', t: e.timeStamp, speed: 0 };
  };

  const onMove = (e) => {
    if (!s || e.pointerId !== s.id) return;
    const dx = s.rtl ? s.x0 - e.clientX : e.clientX - s.x0;
    const dy = e.clientY - s.y0;
    if (s.mode === 'wait') {
      const st = swipeState(dx, dy);
      if (st === 'abort') {
        s = null;
        return;
      }
      if (st === 'wait') return;
      s.mode = 'track';
      // ما بدأ في الصفحة تحت الإصبع (سحب، ضغط مطوّل) يُلغى، كما يلغيه المتصفح حين يبدأ التمرير
      s.target.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: s.id, pointerType: e.pointerType, isPrimary: true }));
    }
    e.stopPropagation();
    const dt = e.timeStamp - s.t;
    if (dt > 0) s.speed = (dx - s.dx) / dt;
    s.dx = dx;
    s.t = e.timeStamp;
    arrow ??= makeArrow();
    showArrow(arrow, s.y0, progress(dx), s.rtl);
  };

  const onUp = (e) => {
    if (!s || e.pointerId !== s.id) return;
    const done = s.mode === 'track';
    const back = done && shouldGoBack(s.dx, s.speed);
    if (done) e.stopPropagation();
    reset();
    if (back && canGoBack()) goBack();
  };

  const onCancel = (e) => {
    if (s && e.pointerId === s.id && e.isTrusted) reset();
  };

  // اللمس نفسه: ما دام السحب للرجوع لا تُمرَّر الصفحة، ولا يصل إليها رفع الإصبع (فلا تحسبه سحبًا عليها)
  const onTouchMove = (e) => {
    if (s?.mode !== 'track') return;
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
  };
  const onTouchEnd = (e) => {
    if (s?.mode === 'track') e.stopPropagation();
  };

  const opts = { capture: true };
  const moveOpts = { capture: true, passive: false };
  window.addEventListener('pointerdown', onDown, opts);
  window.addEventListener('pointermove', onMove, opts);
  window.addEventListener('pointerup', onUp, opts);
  window.addEventListener('pointercancel', onCancel, opts);
  window.addEventListener('touchmove', onTouchMove, moveOpts);
  window.addEventListener('touchend', onTouchEnd, opts);
  return () => {
    window.removeEventListener('pointerdown', onDown, opts);
    window.removeEventListener('pointermove', onMove, opts);
    window.removeEventListener('pointerup', onUp, opts);
    window.removeEventListener('pointercancel', onCancel, opts);
    window.removeEventListener('touchmove', onTouchMove, moveOpts);
    window.removeEventListener('touchend', onTouchEnd, opts);
    arrow?.remove();
    arrow = null;
    s = null;
  };
}
