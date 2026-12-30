import { useEffect, useRef } from 'react';
import { TYPE_HINTS, TYPE_NAMES, choices } from '../lib/khatmaTypes.js';
import { t } from '../lib/i18n.js';

/*
  شاشة «ختمة جديدة» (٢٠٢٦-١٢-٠٩، بقرار صاحب المشروع): مستطيل لكل ختمة، فيه اسمها وسطر شرح، والضغط
  يفتح خطوات إنشائها. (بلا أيقونات ولا عنوان ولا سطر تعليمات منذ ٢٠٢٦-١٢-٣٠، بطلب صاحب المشروع: كانت مزدحمة) والختمة التي لا تجتمع مع القائمة (src/lib/khatmaTypes.js) باهتة لا تُضغط، وتحتها السبب.
  • بلا ختمة: هي أول ما يظهر في تبويب الختمة، بلا «رجوع».
  • مع ختمات: يفتحها زر «إضافة ختمة» تحت البطاقات، و«رجوع» يعود إليها.
  ولا تُعد خطوة: مؤشر الخطوات يبدأ بعدها.
*/
export default function KhatmaChooser({ khatmas, onPick, onCancel }) {
  const ref = useRef(null);
  // مع ختمات (فُتحت بالزر): التركيز على السؤال، فيُقرأ ويُرى
  useEffect(() => {
    if (!onCancel) return;
    ref.current?.focus({ preventScroll: true });
    ref.current?.closest('.khatma__card')?.scrollIntoView?.({ block: 'nearest' });
  }, [onCancel]);

  return (
    <div className="khatma">
      <section className="khatma__card chooser">
        <h3 className="steps__question chooser__question" tabIndex={-1} ref={ref}>
          {t('أي ختمة تبدأ؟')}
        </h3>
        <ul className="chooser__list">
          {choices(khatmas).map(({ type, ok, reason }) => (
            <li key={type}>
              <button type="button" className="chooser__item" data-type={type} disabled={!ok} onClick={() => onPick(type)}>
                <strong className="chooser__name">{t(TYPE_NAMES[type])}</strong>
                <span className={ok ? 'chooser__hint' : 'chooser__hint chooser__hint--reason'}>{ok ? t(TYPE_HINTS[type]) : reason}</span>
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
