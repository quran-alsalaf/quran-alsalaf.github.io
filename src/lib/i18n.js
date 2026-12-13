// لغة الواجهة (٢٠٢٦-١٢-١٠، «اللغات» الجلسة ١أ، بقرار صاحب المشروع): العربية والإنجليزية (وأُلغيت الأوردو ٢٠٢٦-١٢-١٠).
//
// • النص العربي نفسه هو المفتاح: t('الإعدادات') ترجع «Settings» في الإنجليزية، والنص كما هو في العربية.
//   فيبقى الكود مقروءًا بالعربية كما كان، ولكل لغة أخرى ملف واحد في src/i18n/ (en.js) يقابل كل نص عربي
//   بترجمته. وما لم يُترجم بعدُ يظهر بالعربية (الشاشات التي تُترجم في الجلسة ١ب).
// • المتغيرات بين قوسين: t('الصفحة {n}', { n: num(5) }) ⇐ «Page 5».
// • تُختار عند أول فتح في شاشة اللغة (LanguageChooser) قبل شاشة الرواية، ثم من الإعدادات. والمستخدم القديم
//   (اختار روايته قبل هذه الميزة) لا تظهر له الشاشة، ويبقى على العربية.
// • اتجاه الواجهة يتبع اللغة (html dir)، وصفحة المصحف عربية من اليمين إلى اليسار في كل لغة.
//   ويضبط سكربت index.html الاتجاه قبل رسم الصفحة لئلا تومض بالاتجاه الآخر.
import { useSyncExternalStore } from 'react';
import en from '../i18n/en.js';
import { ENGLISH_ON, LANG_PREVIEW_KEY } from '../data/languages.js';

export const LANG_KEY = 'hq.lang';
const EVENT = 'hq-lang';

// هل الإنجليزية متاحة؟ مخفية حتى ما بعد النشر (src/data/languages.js)، إلا في الاختبارات: اختبارات الوحدات
// دائمًا، واختبارات المتصفح بمفتاح المعاينة
export function englishAvailable({ on = ENGLISH_ON, test = import.meta.env?.MODE === 'test', preview } = {}) {
  if (on || test) return true;
  if (preview !== undefined) return preview;
  try {
    return localStorage.getItem(LANG_PREVIEW_KEY) === '1';
  } catch {
    return false;
  }
}

const ALL_LANGS = [
  { id: 'ar', name: 'العربية', dir: 'rtl' },
  { id: 'en', name: 'English', dir: 'ltr' },
];

// اللغات المتاحة للاختيار؛ والعربية وحدها والإنجليزية مخفية (فمن كان اختارها يرى العربية، واختياره محفوظ)
export const LANGS = englishAvailable() ? ALL_LANGS : ALL_LANGS.filter((l) => l.id === 'ar');

// هل يُختار بين لغات؟ (شاشة اللغة عند أول فتح، وسطر «لغة التطبيق» في الإعدادات)
export const CHOOSE_LANG = LANGS.length > 1;
const DICTS = { en };

const valid = (l) => LANGS.some((x) => x.id === l);

// اللغة المحفوظة، أو null إن لم يختر المستخدم بعد
export function readLang() {
  try {
    const l = localStorage.getItem(LANG_KEY);
    return valid(l) ? l : null;
  } catch {
    return null;
  }
}

let current = readLang() ?? 'ar';

export const getLang = () => current;
export const isRtl = (l = current) => (LANGS.find((x) => x.id === l)?.dir ?? 'rtl') === 'rtl';

// اتجاه الصفحة ولغتها بحسب اللغة (المصحف يفرض اتجاهه بنفسه)
export function applyLang(l = current) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.lang = l;
  root.dir = isRtl(l) ? 'rtl' : 'ltr';
}

export function setLang(l) {
  if (!valid(l)) return;
  try {
    localStorage.setItem(LANG_KEY, l);
  } catch {
    // بلا تخزين: تسري في هذه الجلسة
  }
  current = l;
  applyLang(l);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENT, { detail: l }));
}

const subscribe = (fn) => {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
};

// اللغة الجارية، ويُعاد الرسم عند تغييرها
export const useLang = () => useSyncExternalStore(subscribe, getLang, getLang);

// ترجمة نص عربي إلى اللغة الجارية، مع تعويض {المتغيرات}
export function t(ar, vars) {
  const d = DICTS[current];
  let s = (d && d[ar]) ?? ar;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return s;
}

// هل للنص ترجمة في اللغة الجارية؟ (لاختبار ما لم يُترجم)
export const hasTranslation = (ar, l = current) => l === 'ar' || !!DICTS[l]?.[ar];

// الأرقام بخط اللغة: ٠١٢ في العربية، و012 في الإنجليزية
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const arDigits = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[d]);
export const num = (n) => (current === 'ar' ? arDigits(n) : String(n));

// ترجمات اللغات (للاختبارات)
export const dictionaries = DICTS;
