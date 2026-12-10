import { setLang } from '../lib/i18n.js';
import { useLayer } from '../lib/layers.js';
import './RiwayahChooser.css';

/*
  اختيار اللغة عند أول فتح (٢٠٢٦-١٢-١٠، «اللغات» الجلسة ١أ، بقرار صاحب المشروع): أول شاشة بعد الافتتاح، قبل
  «دليل التطبيق» واختيار الرواية، بتصميم شاشة الرواية نفسه. العنوان باللغتين لأن اللغة لم تُختر بعد، وكل زرّ
  بلغته. والاختيار يُحفظ فلا تعود الشاشة، ويُغيَّر بعدُ من الإعدادات. ولا تظهر لمن اختار روايته قبل هذه الميزة.
*/
const OPTIONS = [
  { id: 'ar', name: 'العربية', note: 'واجهة التطبيق بالعربية', dir: 'rtl', lang: 'ar' },
  { id: 'en', name: 'English', note: 'The app interface in English', dir: 'ltr', lang: 'en' },
];

export default function LanguageChooser({ onDone }) {
  // طبقة فوق المصحف: لا تقليب بالمفاتيح تحتها، وEsc لا يغلقها (لا بد من اختيار)
  useLayer(() => {});
  const pick = (id) => {
    setLang(id);
    onDone?.(id);
  };
  return (
    <div className="rchoose" role="dialog" aria-modal="true" aria-labelledby="lchoose-title" dir="ltr">
      <div className="rchoose__card">
        <h2 id="lchoose-title" className="rchoose__title">
          <span lang="ar" dir="rtl">اللغة</span> · <span lang="en">Language</span>
        </h2>
        <p className="rchoose__hint">
          <span lang="ar" dir="rtl">اختر لغة التطبيق، وتغييرها متاح من الإعدادات.</span>
          <br />
          <span lang="en">Choose the app language; you can change it anytime in Settings.</span>
        </p>
        <div className="rchoose__options">
          {OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              className="rchoose__option"
              lang={o.lang}
              dir={o.dir}
              data-lang={o.id}
              onClick={() => pick(o.id)}
            >
              <span className="rchoose__name">{o.name}</span>
              <span className="rchoose__note">{o.note}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
