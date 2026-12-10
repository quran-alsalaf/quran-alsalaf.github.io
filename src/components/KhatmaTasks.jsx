import { useState } from 'react';
import { toArabicDigits } from '../data/quran.js';
import { restoreKhatmas, snapshotKhatmas } from '../lib/khatma.js';
import { t } from '../lib/i18n.js';

const n = toArabicDigits;

/*
  أجزاء بطاقة الختمة (تنسيق تبويب الختمة، الجزء ١، ٢٠٢٦-١١-٢٠ بقرار صاحب المشروع): كل ختمة بطاقة مختصرة ومهامها تحتها.
  • Task: سطر مهمة — دائرة ○ تُضغط فتسجّل المهمة وتصير ✓ (لمن قرأ من مصحف ورقي أو سمّع على شيخ)، واسمها وما
    فيها، وزرّ واحد يفتح صفحتها. ولا يُلغى الإتمام بالضغط على ✓ (لئلا يُلغى بلمسة خاطئة)، بل بـ«تراجع».
  • withUndo: يسجّل المهمة ثم رسالة فيها «تراجع» (خمس ثوانٍ) يعيد الختمات كما كانت قبل الضغط.
  • Details: «التفاصيل» مطوية في كل فتح (الختم المتوقع، والتذكير، وعدد الختمات، وتعديل الخطة وحذفها).
*/
export function Task({ title, detail, sub, done, action, onCheck, note }) {
  return (
    <li className={`task${done ? ' task--done' : ''}`}>
      {onCheck && !done ? (
        <button type="button" className="task__check" onClick={onCheck} aria-label={t('سجّل أنك أتممت: {title}', { title })} />
      ) : (
        <span className={`task__check${onCheck || done ? '' : ' task__check--off'}`} aria-hidden="true">
          {done ? '✓' : ''}
        </span>
      )}
      <div className="task__body">
        <span className="task__title">
          {title}
          {done && <span className="task__sr">{t('، أتممتها اليوم')}</span>}
        </span>
        {detail && <strong className="task__detail">{detail}</strong>}
        {sub && <span className="task__sub">{sub}</span>}
        {note && <span className="task__note">{note}</span>}
      </div>
      {action && !done && (
        <button type="button" className="khatma__btn khatma__btn--primary task__action" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </li>
  );
}

// يسجّل المهمة (record يستقبل دالة الرسالة) ومعها «تراجع»
export function withUndo(onToast, record) {
  const snap = snapshotKhatmas();
  const undo = {
    label: t('تراجع'),
    run: () => {
      restoreKhatmas(snap);
      onToast(t('تم التراجع'));
    },
  };
  record((text) => onToast(text, undo));
}

export function Details({ children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="kdetails">
      <button type="button" className="kdetails__toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span>{open ? t('إخفاء التفاصيل') : t('التفاصيل')}</span>
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && <div className="kdetails__body">{children}</div>}
    </div>
  );
}

// «الورد ٣ من ٣٠»: لكل اسم معروف جملته (ترتيب الكلمات يختلف في الإنجليزية)، ويُقبل الاسم بالعربية أو مترجمًا
const INDEX_TEXTS = {
  الورد: (v) => t('الورد {i} من {total}', v),
  الأسبوع: (v) => t('الأسبوع {i} من {total}', v),
  الدورة: (v) => t('الدورة {i} من {total}', v),
  المراجعة: (v) => t('المراجعة {i} من {total}', v),
};
function indexText(noun, index, total) {
  const v = { i: n(index), total: n(total) };
  const ar = Object.keys(INDEX_TEXTS).find((k) => noun === k || noun === t(k));
  return ar ? INDEX_TEXTS[ar](v) : t('{noun} {i} من {total}', { ...v, noun: t(noun) });
}

// رأس بطاقة الختمة: الاسم ورقم الورد، ثم شريط التقدّم وتحته النسبة والحالة
// (noun: «الورد»، أو «المراجعة» في ختمة المراجعة)
export function CardHead({ title, index, total, percent, label, status, extra, noun = 'الورد' }) {
  return (
    <>
      <header className="khatma__head">
        <h3 className="khatma__title">{title}</h3>
        <span className="khatma__index">{indexText(noun, index, total)}</span>
      </header>
      <div className="khatma__meter">
        <div className="khatma__bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <span style={{ width: `${percent}%` }} />
        </div>
        <p className="khatma__meta">
          <strong>{t('{n}٪', { n: n(percent) })}</strong>
          {extra && <span>{extra}</span>}
          <span className={`khatma__status khatma__status--${status.kind}`}>{status.text}</span>
        </p>
      </div>
    </>
  );
}

// آخر «التفاصيل»: تعديل الخطة وحذف الختمة (بتأكيد)
export function DetailsFooter({ confirm, setConfirm, onEdit, onRemove, question }) {
  return (
    <div className="khatma__footer">
      {confirm ? (
        <>
          <span>{question}</span>
          <button type="button" className="khatma__link khatma__link--danger" onClick={onRemove}>
            {t('نعم، احذفها')}
          </button>
          <button type="button" className="khatma__link" onClick={() => setConfirm(false)}>
            {t('لا')}
          </button>
        </>
      ) : (
        <>
          <button type="button" className="khatma__link" onClick={onEdit}>
            {t('تعديل الخطة')}
          </button>
          <button type="button" className="khatma__link khatma__link--danger" onClick={() => setConfirm(true)}>
            {t('حذف الختمة')}
          </button>
        </>
      )}
    </div>
  );
}
