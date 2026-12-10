import { useEffect, useRef } from 'react';
import { TYPE_HINTS, TYPE_NAMES, choices } from '../lib/khatmaTypes.js';
import { t } from '../lib/i18n.js';

/*
  شاشة «ختمة جديدة» (٢٠٢٦-١٢-٠٩، بقرار صاحب المشروع): مستطيل لكل ختمة، فيه أيقونة واسم وسطر شرح، والضغط
  يفتح خطوات إنشائها. والختمة التي لا تجتمع مع القائمة (src/lib/khatmaTypes.js) باهتة لا تُضغط، وتحتها السبب.
  • بلا ختمة: هي أول ما يظهر في تبويب الختمة، بلا «رجوع».
  • مع ختمات: يفتحها زرّ «إضافة ختمة» تحت البطاقات، و«رجوع» يعود إليها.
  ولا تُعدّ خطوة: مؤشر الخطوات يبدأ بعدها.
*/
export default function KhatmaChooser({ khatmas, onPick, onCancel }) {
  const ref = useRef(null);
  // مع ختمات (فُتحت بالزرّ): التركيز على السؤال، فيُقرأ ويُرى
  useEffect(() => {
    if (!onCancel) return;
    ref.current?.focus({ preventScroll: true });
    ref.current?.closest('.khatma__card')?.scrollIntoView?.({ block: 'nearest' });
  }, [onCancel]);

  return (
    <div className="khatma">
      <section className="khatma__card chooser">
        <h3 className="khatma__title">{t('ختمة جديدة')}</h3>
        <h4 className="steps__question" tabIndex={-1} ref={ref}>
          {t('أي ختمة تبدأ؟')}
        </h4>
        <p className="steps__hint">{t('اختر نوع الختمة، ثم حدد تفاصيلها.')}</p>
        <ul className="chooser__list">
          {choices(khatmas).map(({ type, ok, reason }) => (
            <li key={type}>
              <button type="button" className="chooser__item" data-type={type} disabled={!ok} onClick={() => onPick(type)}>
                <span className="chooser__icon" aria-hidden="true">
                  {ICONS[type]}
                </span>
                <span className="chooser__text">
                  <strong className="chooser__name">{t(TYPE_NAMES[type])}</strong>
                  <span className={ok ? 'chooser__hint' : 'chooser__hint chooser__hint--reason'}>{ok ? t(TYPE_HINTS[type]) : reason}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {onCancel && (
          <div className="khatma__actions">
            <button type="button" className="khatma__btn" onClick={onCancel}>
              {t('رجوع')}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

// أيقونات خطية بلون النص، لكل ختمة (والتي لم تُبنَ بعد جاهزة لجلساتها)
const svg = (children) => (
  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);
const ICONS = {
  // مصحف مفتوح
  wird: svg(
    <>
      <path d="M12 6.5C10.2 5 7.6 4.5 4 4.8v13.4c3.6-.3 6.2.2 8 1.7 1.8-1.5 4.4-2 8-1.7V4.8c-3.6-.3-6.2.2-8 1.7z" />
      <path d="M12 6.5v13.4" />
    </>,
  ),
  // مصحف وعلامة حفظ
  hifz: svg(
    <>
      <path d="M6 3.5h10.5A1.5 1.5 0 0 1 18 5v15.5H7.5A1.5 1.5 0 0 1 6 19V3.5z" />
      <path d="M6 19a1.5 1.5 0 0 1 1.5-1.5H18" />
      <path d="M10 3.5v6l1.75-1.3L13.5 9.5v-6" />
    </>,
  ),
  // مصحف ومصباح
  hifzTadabbur: svg(
    <>
      <path d="M4 5h7.5v14.5H4z" />
      <path d="M17 4a4 4 0 0 0-2.5 7.1V13h5v-1.9A4 4 0 0 0 17 4z" />
      <path d="M15.5 16h3M16 18.5h2" />
    </>,
  ),
  // مصباح
  tadabbur: svg(
    <>
      <path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.1 2.2v.5h5V16c0-.8.4-1.6 1.1-2.2A6 6 0 0 0 12 3z" />
      <path d="M9.5 19h5M10.5 21.5h3" />
    </>,
  ),
  // دائرة متصلة
  review: svg(
    <>
      <path d="M19.5 12a7.5 7.5 0 0 1-13.2 4.9" />
      <path d="M4.5 12a7.5 7.5 0 0 1 13.2-4.9" />
      <path d="M17.7 3.5v3.6h-3.6M6.3 20.5v-3.6h3.6" />
    </>,
  ),
};
