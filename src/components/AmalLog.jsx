import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AMAL, addAmal, amalLog, amalOf, readAmal, removeAmal, restoreAmal, updateAmal, useAmal, MAX_HOW } from '../lib/amal.js';
import { countText } from '../lib/count.js';
import { formatDates } from '../lib/khatma.js';
import { useLayer } from '../lib/layers.js';
import { verseLabel } from '../lib/study.js';
import { QuotedText } from './QuotedText.jsx';
import './AmalLog.css';

/*
  سجل العمل بالآيات (٢٠٢٦-١٢-٠٩، الجلسة ٤ب من الختمات، بقرار صاحب المشروع) — المنطق في src/lib/amal.js.
  • AmalRecords: تحت كل توجيه: تسجيلاته بتاريخها و«كيف عملت به؟»، ولكلٍّ «تعديل» و«حذف» (ومعه «تراجع»)، ثم زرّ
    «عملت به» (أو «عملت به مرة أخرى») يفتح خانة «كيف عملت به؟» الاختيارية و«حفظ».
    في «التدبّر» ← «العمل بالآيات»، وفي يوم العمل بالآيات من ختمة التدبر، وفي صفحة «سجل العمل».
  • AmalLog: صفحة «سجل العمل» بملء الشاشة فوق كل شيء: التوجيهات التي سُجّل لها مرتبة بالسور، وتحت كلٍّ تسجيلاته.
    تُفتح من «التفاصيل» في بطاقة ختمة التدبر، ومن «سجل العمل» في تبويب «العمل بالآيات»، وتُغلق بالرجوع وEsc.
  نصوصها بلا تشكيل كنصوص الختمة.
*/

const DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/\d/g, (d) => DIGITS[d]);

const dateText = (at) => {
  const d = formatDates(at);
  return `${d.gregorian}، ${d.hijri}`;
};

// خانة «كيف عملت به؟» و«حفظ» و«إلغاء»
function HowForm({ initial = '', label, onSave, onCancel }) {
  const [how, setHow] = useState(initial);
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <form
      className="amal__form"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(how);
      }}
    >
      <label className="amal__label">
        <span>كيف عملت به؟ (اختياري)</span>
        <textarea ref={ref} value={how} maxLength={MAX_HOW} rows={3} onChange={(e) => setHow(e.target.value)} placeholder="اكتب ما عملت به وكيف" />
      </label>
      <div className="amal__actions">
        <button type="submit" className="amal__btn amal__btn--primary">
          {label}
        </button>
        <button type="button" className="amal__btn" onClick={onCancel}>
          إلغاء
        </button>
      </div>
    </form>
  );
}

// تسجيلات توجيه وزرّ «عملت به». source: { key, t, v } من amalSource
export function AmalRecords({ source, onToast }) {
  const list = useAmal();
  const records = amalOf(list, source.key);
  // null، أو 'new'، أو معرّف التسجيل الذي يُعدَّل
  const [editing, setEditing] = useState(null);

  const save = (how) => {
    if (editing === 'new') {
      addAmal(source, how);
      onToast?.('أحسنت، تم تسجيل العمل');
    } else {
      updateAmal(editing, how);
      onToast?.('تم حفظ التعديل');
    }
    setEditing(null);
  };

  const remove = (id) => {
    const snap = readAmal();
    removeAmal(id);
    onToast?.('حذف التسجيل', { label: 'تراجع', run: () => restoreAmal(snap) });
  };

  return (
    <div className="amal">
      {records.length > 0 && (
        <ul className="amal__list" aria-label="ما سجلته">
          {records.map((r) =>
            editing === r.id ? (
              <li key={r.id} className="amal__item">
                <HowForm initial={r.how} label="حفظ" onSave={save} onCancel={() => setEditing(null)} />
              </li>
            ) : (
              <li key={r.id} className="amal__item">
                <p className="amal__done">
                  <span aria-hidden="true">✓ </span>عملت به <span className="amal__date">{dateText(r.at)}</span>
                </p>
                {r.how && <p className="amal__how">{r.how}</p>}
                <div className="amal__actions">
                  <button type="button" className="amal__link" onClick={() => setEditing(r.id)}>
                    تعديل
                  </button>
                  <button type="button" className="amal__link" onClick={() => remove(r.id)}>
                    حذف
                  </button>
                </div>
              </li>
            )
          )}
        </ul>
      )}
      {editing === 'new' ? (
        <HowForm label="حفظ" onSave={save} onCancel={() => setEditing(null)} />
      ) : (
        <button type="button" className="amal__btn amal__btn--do" onClick={() => setEditing('new')}>
          {records.length ? 'عملت به مرة أخرى' : 'عملت به'}
        </button>
      )}
    </div>
  );
}

// صفحة «سجل العمل»
export function AmalLog({ quran, onClose, onToast }) {
  useLayer(onClose);
  const list = useAmal();
  const log = amalLog(quran, list);
  return createPortal(
    <div className="kpage amallog" role="dialog" aria-modal="true" aria-label="سجل العمل">
      <header className="kpage__head">
        <button type="button" className="kpage__back" onClick={onClose} aria-label="رجوع">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div className="kpage__title">
          <h2>سجل العمل</h2>
          <span>{list.length ? countText(list.length, AMAL, ar, true) : 'لا أعمال بعد'}</span>
        </div>
      </header>
      <div className="amallog__body">
        <div className="amallog__content">
          {!log.length && (
            <p className="amallog__empty">
              لم تسجل عملا بعد. افتح «العمل بالآيات» واضغط «عملت به» تحت ما عملت به من التوجيهات.
            </p>
          )}
          {log.map(({ sura, items }) => (
            <section key={sura} className="amallog__sura">
              <h3>سورة {quran.suras[sura - 1].name}</h3>
              {items.map((item) => (
                <div key={item.key} className="study__box study__box--action">
                  <p>
                    <QuotedText text={item.t} open="﴿" close="﴾" keepMarks />
                  </p>
                  <span className="study__ref">{verseLabel(quran, item.shown)}</span>
                  <AmalRecords source={item} onToast={onToast} />
                </div>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
}

// زرّ «سجل العمل» يفتح الصفحة (في تبويب «العمل بالآيات» وفي تفاصيل ختمة التدبر)
export function AmalLogButton({ quran, onToast, className = 'amal__logbtn' }) {
  const [open, setOpen] = useState(false);
  const list = useAmal();
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        سجل العمل{list.length ? ` (${ar(list.length)})` : ''}
      </button>
      {open && <AmalLog quran={quran} onClose={() => setOpen(false)} onToast={onToast} />}
    </>
  );
}
