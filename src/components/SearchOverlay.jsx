import { Fragment, useMemo, useState } from 'react';
import { juzName, suraName, suraTitle, toArabicDigits } from '../data/quran.js';
import { t } from '../lib/i18n.js';
import { AYAT, countNoun } from '../lib/count.js';
import { buildSearchIndex, search } from '../lib/search.js';
import { addSearchHistory, readSearchHistory, removeSearchHistory } from '../lib/searchHistory.js';
import './SearchOverlay.css';
import { useLayer } from '../lib/layers.js';

/*
  البحث الرئيسي (الفصل ٨): خانة ثابتة أعلى منتصف صفحة المصحف تفتح هذه الصفحة الكاملة.
  يبحث في النص الإملائي للآيات وأسماء السور، وبالرقم وحده في الصفحات والسور والأجزاء،
  وبالسورة ورقم الآية «البقرة ٢٥٥» (src/lib/search.js)، والضغط على نتيجة ينقل
  إلى موضعها ويُغلق البحث؛ ونتيجة الآية تُميز آيتها في المصحف تمييزًا مؤقتًا. والصفحة الفارغة (بلا كتابة) فيها سجل آخر
  عمليات البحث الناجحة، فيُعاد أيٌ منها بضغطة واحدة؛ وقبل أي سجل سطران يشرحان ما يُكتب (٢٠٢٧-٠١-٠٢، بقرار
  صاحب المشروع).
*/
export default function SearchOverlay({ quran, onGoto, onClose }) {
  useLayer(onClose);
  const [q, setQ] = useState('');
  const [history, setHistory] = useState(readSearchHistory);
  const index = useMemo(() => buildSearchIndex(quran), [quran]);
  const result = useMemo(() => search(index, q), [index, q]);

  // verse: موضع الآية في قائمة الآيات، لتمييزها في صفحتها
  const goto = (page, verse) => {
    addSearchHistory(q);
    onGoto(page, verse);
    onClose();
  };
  const outOfRange = new Map((result.refs ?? []).filter((r) => r.i === null).map((r) => [r.s, r]));
  const refHits = (result.refs ?? []).filter((r) => r.i !== null);

  const removeHistory = (text) => {
    removeSearchHistory(text);
    setHistory(readSearchHistory());
  };

  return (
    <div className="searchov" role="dialog" aria-label={t('بحث في المصحف')}>
      <header className="searchov__head">
        <button type="button" className="searchov__back" onClick={onClose} aria-label={t('رجوع')}>
          <svg className="flip-ltr" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M9 5l7 7-7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div className="searchov__box">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="11" cy="11" r="6.4" stroke="currentColor" strokeWidth="1.7" />
            <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('ابحث في المصحف بالكلمات والأرقام')}
            inputMode="search"
            enterKeyHint="search"
          />
          {q && (
            <button type="button" className="searchov__clear" onClick={() => setQ('')} aria-label={t('مسح')}>
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M7 7l10 10M17 7 7 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          )}
        </div>
      </header>

      <div className="searchov__body">
        {!q.trim() ? (
          history.length === 0 ? (
            <p className="searchov__hint">
              {t('اكتب كلمة من آية، أو اسم سورة، أو رقم صفحة')}
              <br />
              {t('مثل: «الصابرين» أو «البقرة ٢٥٥»')}
            </p>
          ) : (
            <ul className="searchov__history">
              {history.map((text) => (
                <li key={text}>
                  <button type="button" className="searchov__histItem" onClick={() => setQ(text)}>
                    <HistoryIcon />
                    <span>{text}</span>
                  </button>
                  <button type="button" className="searchov__histRemove" onClick={() => removeHistory(text)} aria-label={t('حذف «{q}» من السجل', { q: text })}>
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M7 7l10 10M17 7 7 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : result.numbers ? (
          result.numbers.length > 0 && (
            <section className="searchov__group">
              {result.numbers.map((r) => (
                <button key={r.kind} type="button" className="searchov__sura searchov__numHit" data-kind={r.kind} onClick={() => goto(r.page)}>
                  <span className="searchov__num">{toArabicDigits(r.n)}</span>
                  {r.kind === 'page' ? t('الصفحة') : r.kind === 'sura' ? suraTitle(quran, r.n) : juzName(r.n)}
                </button>
              ))}
            </section>
          )
        ) : result.suras.length + result.verses.length === 0 ? null : (
          <>
            {refHits.length > 0 && (
              <section className="searchov__group">
                <h3>{refHits.length > 1 ? t('الآيات') : t('الآية')}</h3>
                {refHits.map((r) => (
                  <VerseHit key={r.i} quran={quran} i={r.i} className="searchov__refHit" onClick={() => goto(quran.verses[r.i].p, r.i)} />
                ))}
              </section>
            )}
            {result.suras.length > 0 && (
              <section className="searchov__group">
                <h3>{t('السور')}</h3>
                {result.suras.map((n) => (
                  <Fragment key={n}>
                    <button type="button" className="searchov__sura" onClick={() => goto(quran.suras[n - 1].page)}>
                      <span className="searchov__num">{toArabicDigits(n)}</span>
                      {suraTitle(quran, n)}
                    </button>
                    {/* رقم آية أكبر من آيات السورة: تُذكر عدتها تحتها */}
                    {outOfRange.has(n) && <p className="searchov__suraNote">{suraCount(quran, quran.suras[n - 1])}</p>}
                  </Fragment>
                ))}
              </section>
            )}
            {result.verses.length > 0 && (
              <section className="searchov__group">
                <h3>
                  {t('الآيات')}
                  {result.total > result.verses.length && (
                    <span> {t('(أول {a} من {b})', { a: toArabicDigits(result.verses.length), b: toArabicDigits(result.total) })}</span>
                  )}
                </h3>
                {result.verses.map((i) => (
                  <VerseHit key={i} quran={quran} i={i} onClick={() => goto(quran.verses[i].p, i)} />
                ))}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// «سورة البقرة ٢٨٦ آية» · «سورة العصر ٣ آيات» (src/lib/count.js)
function suraCount(quran, sura) {
  return `${suraTitle(quran, sura.n)} ${toArabicDigits(sura.count)} ${countNoun(sura.count, AYAT)}`;
}

// نتيجة آية: اسم السورة ورقم الآية، ثم نصها
function VerseHit({ quran, i, className, onClick }) {
  const v = quran.verses[i];
  return (
    <button type="button" className={`searchov__verse${className ? ` ${className}` : ''}`} onClick={onClick}>
      <span className="searchov__verseRef">
        {suraName(quran, v.s)} {toArabicDigits(v.a)}
      </span>
      <span className="searchov__verseText" lang="ar" dir="rtl">{v.e}</span>
    </button>
  );
}

function HistoryIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 8v4.5l3 2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
