import { useState } from 'react';
import { translationParts, verseTranslation } from '../lib/translation.js';
import './Translation.css';

/*
  ترجمة معاني الآية بالإنجليزية («اللغات» الجلسة ٢، ٢٠٢٦-١٢-١٠): تحت الآية في مربعها، وتحت كل آية في تبويب
  «Tafsir» في «التدبُّر»، في الإنجليزية وحدها (data من useTranslation: null في العربية فلا يُرسم شيء).
  نص مركز رواد كما هو، وأرقام حواشيه صغيرة مرفوعة: الضغط على رقم يُظهر حاشيته تحت الترجمة، والضغط ثانيةً يخفيها.
  وفي ورش: ترجمة كل آية حفص تقابل الآية، متتابعة.
*/
export default function Translation({ data, quran, v, className = '' }) {
  const [open, setOpen] = useState([]);
  const parts = verseTranslation(data, quran, v);
  if (!parts.length) return null;
  const toggle = (key) => setOpen((o) => (o.includes(key) ? o.filter((k) => k !== key) : [...o, key]));
  const shown = parts.flatMap(({ h, notes }) => notes.map((note, i) => ({ key: `${h}:${i + 1}`, n: i + 1, note }))).filter((x) => open.includes(x.key));
  return (
    <div className={`trans ${className}`} lang="en" dir="ltr">
      <p className="trans__text">
        {parts.map(({ h, text }, k) => (
          <span key={h}>
            {k > 0 && ' '}
            {translationParts(text).map((p, i) =>
              p.note ? (
                <button
                  key={i}
                  type="button"
                  className="trans__mark"
                  aria-expanded={open.includes(`${h}:${p.note}`)}
                  aria-label={`Footnote ${p.note}`}
                  onClick={() => toggle(`${h}:${p.note}`)}
                >
                  {p.note}
                </button>
              ) : (
                <span key={i}>{p.text}</span>
              )
            )}
          </span>
        ))}
      </p>
      {shown.length > 0 && (
        <ol className="trans__notes">
          {shown.map(({ key, n, note }) => (
            <li key={key} className="trans__note">
              <span className="trans__noteNum">{n}</span> {note}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// ذكر المصدر تحت الترجمة (شرط الموسوعة): الناشر ورقم النسخة
export const translationCredit = (data) => (data ? `Translation of the meanings: Rowwad Translation Center (QuranEnc.com, v${data.version})` : '');
