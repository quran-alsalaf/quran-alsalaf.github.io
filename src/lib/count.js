// صيغ العدد والمعدود بالعربية (٢٠٢٦-١١-١٢)، بحسب آخر رقمين من العدد:
//  • ما آخره ٣–١٠ (٣، ١٠، ١٠٣ …): جمع — «٥ صفحات»، «١٠٣ أيام»
//  • ما آخره ١١–٩٩ (١١، ٣٠، ١٢٠ …): مفرد منصوب — «١١ يوما»، «٢٨٦ آية»
//  • مئة فأكثر وآخره ٠٠–٠٢ (١٠٠، ٢٠٠، ١٠٢ …): مفرد مجرور — «١٠٠ يوم»
// والواحد والاثنان بالكلمة لا بالرقم: «يوم واحد»، و«يومان» أو «يومين» بحسب موقعها في الجملة.

// وفي غير العربية (٢٠٢٦-١٢-١٠، src/lib/i18n.js): forms.en = [المفرد، الجمع] — «1 day»، «5 days».
import { getLang } from './i18n.js';

const english = (forms) => getLang() !== 'ar' && forms.en;

// المعدود وحده بعد رقم: forms = { plural, acc, gen } (gen افتراضيًا هو acc)
export function countNoun(n, forms) {
  if (english(forms)) return n === 1 ? forms.en[0] : forms.en[1];
  const { plural, acc, gen = acc } = forms;
  const tail = n % 100;
  if (tail >= 3 && tail <= 10) return plural;
  if (tail >= 11) return acc;
  return gen;
}

// العدد والمعدود معًا: forms = { one, two: [مرفوع، منصوب], plural, acc, gen }
// nominative: المثنى مرفوعًا («يومان») حين يأتي العدد مستقلًا، وإلا منصوبًا («متأخر يومين»)
export function countText(n, forms, digits = String, nominative = false) {
  if (english(forms)) return `${digits(n)} ${countNoun(n, forms)}`;
  if (n === 1) return forms.one;
  if (n === 2) return forms.two[nominative ? 0 : 1];
  return `${digits(n)} ${countNoun(n, forms)}`;
}

export const DAYS = { one: 'يوم واحد', two: ['يومان', 'يومين'], plural: 'أيام', acc: 'يوما', gen: 'يوم', en: ['day', 'days'] }; // بلا تنوين: نصوص الختمة بلا تشكيل (بطلب صاحب المشروع)
export const PAGES = { one: 'صفحة واحدة', two: ['صفحتان', 'صفحتين'], plural: 'صفحات', acc: 'صفحة', en: ['page', 'pages'] };
export const KHATMAS = { one: 'ختمة واحدة', two: ['ختمتان', 'ختمتين'], plural: 'ختمات', acc: 'ختمة', en: ['khatma', 'khatmas'] };
export const MINUTES = { one: 'دقيقة واحدة', two: ['دقيقتان', 'دقيقتين'], plural: 'دقائق', acc: 'دقيقة', en: ['minute', 'minutes'] };
export const AYAT = { one: 'آية واحدة', two: ['آيتان', 'آيتين'], plural: 'آيات', acc: 'آية', en: ['verse', 'verses'] };
