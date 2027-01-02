// «رأيك يهمنا» (تطبيق أندرويد، الجلسة ٣ ب، ٢٠٢٦-١١-٢٠): الأسطر الأربعة أسفل الإعدادات — عن التطبيق، والمساعدة
// والتواصل (كان «للشكاوى والاقتراحات» ثم صار ٢٠٢٦-١١-٢٤، وقبله «تواصل معنا»)، وتقييم التطبيق، وشارك التطبيق — ونافذة التقييم التلقائية.
//
// • التقييم: نافذة تقييم جوجل بلاي داخل التطبيق تظهر من نفسها مرة واحدة (useRatePrompt أدناه). وسطر «تقييم التطبيق»
//   يفتح صفحة التطبيق في المتجر: جوجل تحدد عدد مرات ظهور نافذتها ولا تخبر هل ظهرت، فلا تصلح لزر يضغطه المستخدم
//   متى شاء. والسطر والنافذة في التطبيق وحده (لا متجر في الموقع).
// • المشاركة: نص قصير ورابط — رابط المتجر داخل التطبيق، ورابط الموقع في الموقع.
// • التواصل: واتساب، برسالة جاهزة «السلام عليكم،».
//
// إضافة QuranFeedback (android/app/src/main/java/com/quranalsalaf/app/feedback/QuranFeedbackPlugin.java):
//   requestReview() ← نافذة التقييم · openStore() ← صفحة التطبيق في المتجر · openUrl({ url }) ← رابط خارجي
//   (واتساب) · deviceInfo() ← { version, manufacturer, model, android }
// وفي الآيفون (آيفون ٣ ب، ٢٠٢٦-١٢-١٨) إضافة QuranFeedback للآيفون (ios/App/App/Feedback/QuranFeedbackPlugin.swift)
// بأمرين وحدهما: requestReview() ← نافذة نجوم آبل · openUrl({ url }) ← رابط آب ستور (التقييم وتنبيه التحديث).
// وواتساب ومعلومات الجهاز في الآيفون كما كانا (لا 'feedback' في قائمة الآيفون في native.js).
import { useEffect, useRef } from 'react';
import { registerPlugin } from '@capacitor/core';
import { TASK_DONE } from './khatma.js';
import { hasOpenLayer } from './layers.js';
import { SITE_URL, hasNative, isNative, platform } from './native.js';
import { t } from './i18n.js';

let plugin = null;
const P = () => (plugin ??= registerPlugin('QuranFeedback'));

export const APP_ID = 'com.quranalsalaf.app';
export const STORE_URL = `https://play.google.com/store/apps/details?id=${APP_ID}`;

// رقم التطبيق في آب ستور: لا يوجد إلا بعد إنشائه في App Store Connect («آيفون ٥»)، فيُكتب هنا وحده، وبه يظهر
// سطر «تقييم التطبيق» في الآيفون (بقرار صاحب المشروع ٢٠٢٦-١٢-١٨: مخفي حتى ذلك)
export const APP_STORE_ID = '';
// صفحة كتابة التقييم في آب ستور (تُفتح في تطبيق آب ستور نفسه)
export const appStoreReviewUrl = (id = APP_STORE_ID) => `itms-apps://apps.apple.com/app/id${id}?action=write-review`;

// ---------- المشاركة ----------
export const SHARE_TEXT = 'قرآن السلف — المصحف على نهج السلف في تلقي القرآن.';
// store: رابط جوجل بلاي (في أندرويد). والآيفون برابط الموقع حتى يُنشر في آب ستور (آيفون ٥)
export const shareLink = (store = platform() === 'android') => (store ? STORE_URL : SITE_URL);
// بلغة الواجهة («اللغات» ١ج)
export const shareMessage = (store = platform() === 'android') => `${t(SHARE_TEXT)}\n${shareLink(store)}`;

// ---------- التواصل ----------
export const WHATSAPP = '966548470724'; // بالصيغة الدولية لرابط واتساب
export const WHATSAPP_SHOWN = '0548470724'; // كما يظهر للمستخدم
// النص المعتمد من صاحب المشروع (٢٠٢٧-٠١-٠٢)
export const CONTACT_NOTE =
  'نص المصحف والتفاسير من مصادرها المعتمدة. وقد بُرمج التطبيق بمساعدة الذكاء الاصطناعي، فقد يقع فيه خطأ؛ فإن وجدت خطأ أو كان لديك اقتراح فنبهنا.';

// نص الرسالة الجاهزة: «السلام عليكم،» وحدها، يكتب المستخدم بعدها (بلغة الواجهة). وكان في آخرها حتى ٢٠٢٦-١٢-١٨ سطر
// بنسخة التطبيق والجهاز والرواية، فأُلغي بقرار صاحب المشروع لأنه تقني لا يعني المستخدم
export const contactMessage = () => t('السلام عليكم،');

export const whatsappUrl = (text) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;

// معلومات الجهاز داخل التطبيق (بلا شيء في الموقع): لا تدخل الرسالة منذ ٢٠٢٦-١٢-١٨، ويُستعمل منها native وحده
export async function deviceInfo() {
  if (!isNative()) return { native: false };
  if (platform() === 'ios') return iosInfo();
  try {
    return { native: true, ...(await P().deviceInfo()) };
  } catch {
    return { native: true };
  }
}

// الآيفون والآيباد (قبل إضافة QuranFeedback للآيفون، آيفون ٣): نسخة التطبيق من Capacitor، ونسخة النظام ونوع
// الجهاز من وصف المتصفح («CPU iPhone OS 18_2»؛ والآيباد قد يصف نفسه كماك بلا رقم النظام، فيُعرف بشاشة اللمس)
export function iosFromAgent(ua = navigator.userAgent, touchPoints = navigator.maxTouchPoints ?? 0) {
  const m = / OS (\d+)_(\d+)(?:_(\d+))? like Mac OS X/.exec(ua);
  const ios = m ? [m[1], m[2], m[3]].filter(Boolean).join('.') : undefined;
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
  return { ios, ipad };
}
async function iosInfo() {
  const info = { native: true, platform: 'ios', ...iosFromAgent() };
  try {
    const { App } = await import('@capacitor/app');
    info.version = (await App.getInfo()).version;
  } catch {
    // بلا رقم النسخة
  }
  return info;
}

// يفتح رابطًا خارج التطبيق: داخل التطبيق بأندرويد نفسه (واتساب أو المتصفح)، وفي الموقع بنافذة جديدة
export async function openExternal(url) {
  if (hasNative('feedback')) {
    try {
      await P().openUrl({ url });
      return;
    } catch {
      // تعذر: يُجرب فتحه من الصفحة
    }
  }
  window.open(url, '_blank', 'noopener');
}

// ---------- التقييم ----------
// نافذة التقييم التلقائية: أندرويد والآيفون
export const ratingAvailable = () => hasNative('rating');
// سطر «تقييم التطبيق» في الإعدادات: أندرويد، والآيفون متى كُتب رقمه في آب ستور (APP_STORE_ID)
export const rateLineAvailable = (p = platform(), id = APP_STORE_ID) => hasNative('rating', p) && (p !== 'ios' || !!id);

// يفتح رابطًا في آب ستور (الآيفون): التقييم، وصفحة التطبيق في تنبيه التحديث
export async function openAppStore(url) {
  try {
    await P().openUrl({ url });
  } catch {
    window.open(url, '_blank', 'noopener');
  }
}

export async function openStore() {
  if (platform() === 'ios') return openAppStore(appStoreReviewUrl());
  try {
    await P().openStore();
  } catch {
    window.open(STORE_URL, '_blank', 'noopener');
  }
}

/*
  نافذة التقييم التلقائية: مرة واحدة، في أول لحظة تتحقق من اثنتين:
    ١. إتمام مهمة ختمة (الحدث TASK_DONE من khatma.js، يُطلق في إتمام الورد والحفظ والمراجعة)
    ٢. فتح التطبيق بعد RATE_AFTER_DAYS من أول استعمال
  ولا تظهر في أول فتح، ولا أثناء التلاوة أو وضع القراءة أو التسميع؛ وفي الثانية لا وطبقة مفتوحة فوق المصحف.
  hq.rate: { first: وقت أول استعمال (ms)، asked: true بعد ظهورها }
*/
export const RATE_KEY = 'hq.rate';
export const RATE_AFTER_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;
// مهلة بعد استقرار المصحف (أو بعد إتمام المهمة: تُرى رسالة الإتمام أولًا)
export const RATE_DELAY_MS = 3000;
export const TASK_DELAY_MS = 1500;

export function readRate() {
  try {
    const r = JSON.parse(localStorage.getItem(RATE_KEY) ?? 'null');
    return r && typeof r === 'object' ? r : {};
  } catch {
    return {};
  }
}
function writeRate(r) {
  try {
    localStorage.setItem(RATE_KEY, JSON.stringify(r));
  } catch {
    // بلا تخزين
  }
}

// يسجل أول استعمال إن لم يُسجل (والمستخدم الحالي يُحسب من أول فتح بعد هذه النسخة)
export function noteFirstUse(now = Date.now()) {
  const r = readRate();
  if (!r.first) writeRate({ ...r, first: now });
}

// أحان وقتها؟ task: أتم مهمة ختمة الآن
export function rateDue(r, { now = Date.now(), task = false } = {}) {
  if (r.asked) return false;
  if (task) return true;
  return !!r.first && now - r.first >= RATE_AFTER_DAYS * DAY;
}

export const markAsked = () => writeRate({ ...readRate(), asked: true });

// يطلب نافذة جوجل (أو آبل في الآيفون) ويسجل أنها طُلبت (لا تخبران هل ظهرت فعلًا، ولا تُطلب مرة ثانية من نفسها؛
// وآبل تُظهرها ثلاث مرات في السنة على الأكثر، ولا تُظهرها في TestFlight)
export async function requestReview() {
  markAsked();
  try {
    await P().requestReview();
  } catch {
    // بلا متجر (نسخة التجربة) أو تعذر: لا شيء
  }
}

/*
  ready: التطبيق مستقر على المصحف (انتهت شاشة الإقلاع واختيرت الرواية)
  busy: تلاوة جارية أو وضع القراءة أو التسميع
  عند فتح التطبيق بعد ٧ أيام: تُنتظر مهلة ثم يُطلب إن بقي مستقرًا بلا طبقة مفتوحة، وإلا أعيدت المحاولة
  حين يستقر. وعند إتمام مهمة: بعد مهلة قصيرة، ولو كانت القائمة مفتوحة (فيها بطاقة الختمة).
*/
export function useRatePrompt({ ready, busy }) {
  const state = useRef({ ready, busy, task: false });
  state.current.ready = ready;
  state.current.busy = busy;
  const available = ratingAvailable();

  useEffect(() => {
    if (available) noteFirstUse();
  }, [available]);

  useEffect(() => {
    if (!available) return undefined;
    let timer = null;
    const tryNow = (task) => {
      const s = state.current;
      if (!s.ready || s.busy || !rateDue(readRate(), { task })) return false;
      if (!task && hasOpenLayer()) return false;
      requestReview();
      return true;
    };
    const onTask = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!tryNow(true)) state.current.task = true; // مشغول الآن: تُطلب حين يستقر
      }, TASK_DELAY_MS);
    };
    window.addEventListener(TASK_DONE, onTask);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(TASK_DONE, onTask);
    };
  }, [available]);

  useEffect(() => {
    if (!available || !ready || busy) return undefined;
    // كل مهلة يُعاد الفحص ما دام مستقرًا (لعل طبقة أُغلقت)، حتى تُطلب مرة واحدة
    const id = setInterval(() => {
      const s = state.current;
      if (!rateDue(readRate(), { task: s.task })) {
        if (readRate().asked) clearInterval(id);
        return;
      }
      if (!s.task && hasOpenLayer()) return;
      clearInterval(id);
      requestReview();
    }, RATE_DELAY_MS);
    return () => clearInterval(id);
  }, [available, ready, busy]);
}
