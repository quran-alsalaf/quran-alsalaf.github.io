import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toArabicDigits as ar } from '../data/quran.js';
import { t } from '../lib/i18n.js';
import { useLayer } from '../lib/layers.js';
import { memoIndex, verseLabel } from '../lib/study.js';
import { collectWords, roundResult, shuffle, splitGroups, stagesFor, testRound } from '../lib/meaningsRecite.js';
import './MeaningsRecite.css';

/*
  «وضع تسميع معاني الكلمات» (٢٠٢٦-١٢-٠٩، بتصميم صاحب المشروع) — المنطق في src/lib/meaningsRecite.js.
  يُفتح فوق ما فُتح منه (بطاقة «معاني» أو «التدبُّر»)، في جسم الصفحة، وزرّ «خروج» (وEsc وزرّ الرجوع في أندرويد)
  يرجع إليه. لا يُحفظ التقدّم: كل دخول يبدأ من المجموعة الأولى ومرحلة التعرّف.
  verses: آيات المقدار (أو الآية الواحدة)، وتؤخذ كلماتها ومعانيها بترتيب المصحف.
*/

const LABELS = { 1: 'تذكّر معنى كل كلمة، ثم المس المستطيل لتكشفه.', 2: 'الكلمات بترتيب جديد. تذكّر المعنى ثم اكشفه، و«إعادة» تغيّر الترتيب.', 3: 'في صفوفٍ المعنى مخفي، وفي صفوفٍ الكلمة. تذكّر ثم اكشف، وقيّم نفسك.' };

// onFinish: «إنهاء» بعد آخر مجموعة (يسجّل يوم المعاني في ختمة التدبر)، وإلا يُغلق وحده
export default function MeaningsRecite({ quran, verses, onClose, onFinish }) {
  useLayer(onClose);
  const groups = useMemo(() => splitGroups(collectWords(verses, memoIndex(quran).meaningsOf)), [quran, verses]);
  const [g, setG] = useState(0);
  const items = groups[g] ?? [];
  const rows = useMemo(() => items.map((_, i) => i), [items]);
  const stages = stagesFor(items.length);

  const [stage, setStage] = useState(1);
  const [order, setOrder] = useState(rows);
  const [shown, setShown] = useState(() => new Set());
  // الاختبار: الجولة الجارية (ترتيبها وما يُخفى في كل صف) وتقييم كل صف، وانتهاء المجموعة
  const [test, setTest] = useState(null);
  const [ratings, setRatings] = useState({});
  const [done, setDone] = useState(false);
  const bodyRef = useRef(null);

  const start = (st, list = rows) => {
    setStage(st);
    setShown(new Set());
    setRatings({});
    setDone(false);
    if (st === 1) {
      setOrder(list);
      setTest(null);
    } else if (st === 2) {
      setOrder(shuffle(list, Math.random, list));
      setTest(null);
    } else {
      const r = testRound(list, Math.random, list);
      setOrder(r.order);
      setTest(r);
    }
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  };

  const goGroup = (i) => {
    setG(i);
    const n = groups[i].length;
    start(1, Array.from({ length: n }, (_, k) => k));
  };

  const reveal = (r) =>
    setShown((s) => {
      const next = new Set(s);
      // في التعرّف والضبط يُخفى المكشوف بلمسة ثانية؛ وفي الاختبار يبقى ظاهرًا للتقييم
      if (next.has(r) && stage !== 3) next.delete(r);
      else next.add(r);
      return next;
    });

  const rate = (r, ok) => setRatings((x) => ({ ...x, [r]: ok }));
  const result = test ? roundResult(test.order, ratings) : null;

  const retry = () => {
    const r = testRound(result.missed, Math.random, result.missed);
    setOrder(r.order);
    setTest(r);
    setShown(new Set());
    setRatings({});
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  };

  // انتهاء المجموعة تلقائيًّا إذا عرف كل ما في الجولة
  useEffect(() => {
    if (result?.done && !result.missed.length) setDone(true);
  }, [result?.done, result?.missed.length]);

  const last = g === groups.length - 1;
  // بعد آخر مجموعة من مجموعات عدة
  const allDone = last && groups.length > 1;
  const nextStage = stages.find((s) => s.id > stage);
  const first = items[0];
  const end = items.at(-1);

  const box = (
    <div className="mrec" role="dialog" aria-modal="true" aria-label={t('وضع تسميع معاني الكلمات')}>
      <div className="mrec__backdrop" onClick={onClose} />
      <section className="mrec__box">
        <header className="mrec__head">
          <div className="mrec__title">
            <h2>{t('وضع تسميع معاني الكلمات')}</h2>
            {first && <span>{verseLabel(quran, [first.v, end.v])}</span>}
          </div>
          <button type="button" className="mrec__exit" onClick={onClose}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            {t('خروج')}
          </button>
        </header>

        {groups.length > 1 && (
          <nav className="mrec__groups" aria-label={t('المجموعات')}>
            <button type="button" aria-label={t('المجموعة السابقة')} disabled={g === 0} onClick={() => goGroup(g - 1)}>
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="flip-ltr">
                <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <span className="mrec__groupName">
              {t('المجموعة {i} من {n}', { i: ar(g + 1), n: ar(groups.length) })}
            </span>
            <button type="button" aria-label={t('المجموعة اللاحقة')} disabled={last} onClick={() => goGroup(g + 1)}>
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="flip-ltr">
                <path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </nav>
        )}

        <div className="mrec__stages" role="tablist" aria-label={t('المراحل')}>
          {stages.map((s, i) => (
            <button key={s.id} type="button" role="tab" aria-selected={stage === s.id} onClick={() => start(s.id)}>
              <b>{ar(i + 1)}</b>
              {t(s.name)}
            </button>
          ))}
        </div>

        <div className="mrec__body" ref={bodyRef}>
          <p className="mrec__hint">{t(LABELS[stage])}</p>
          <table className="study__words mrec__table">
            <tbody>
              {order.map((r) => {
                const w = items[r];
                const hidden = stage === 3 ? test?.hide[r] : 'meaning';
                const open = shown.has(r);
                const hideWord = hidden === 'word' && !open;
                const hideMeaning = hidden === 'meaning' && !open;
                return (
                  <tr key={`${stage}-${r}`} className={ratings[r] === false ? 'mrec__row--missed' : undefined}>
                    <th scope="row">
                      {hideWord ? (
                        <button type="button" className="mrec__hidden" aria-label={t('اكشف الكلمة')} onClick={() => reveal(r)}>
                          {t('اكشف الكلمة')}
                        </button>
                      ) : (
                        <span className="mrec__word" lang="ar" dir="rtl">
                          {w.word}
                        </span>
                      )}
                      <span className="mrec__ref">{verseLabel(quran, [w.v])}</span>
                    </th>
                    <td>
                      {hideMeaning ? (
                        <button type="button" className="mrec__hidden" aria-label={t('اكشف المعنى')} onClick={() => reveal(r)}>
                          {t('اكشف المعنى')}
                        </button>
                      ) : stage !== 3 ? (
                        <button
                          type="button"
                          className="mrec__open"
                          lang="ar"
                          dir="rtl"
                          aria-label={t('أخفِ المعنى: {meaning}', { meaning: w.meaning })}
                          onClick={() => reveal(r)}
                        >
                          {w.meaning}
                        </button>
                      ) : (
                        <span lang="ar" dir="rtl">
                          {w.meaning}
                        </span>
                      )}
                      {stage === 3 && open && (
                        <span className="mrec__rate">
                          <button type="button" aria-pressed={ratings[r] === true} className="mrec__ok" onClick={() => rate(r, true)}>
                            {t('✓ عرفتها')}
                          </button>
                          <button type="button" aria-pressed={ratings[r] === false} className="mrec__miss" onClick={() => rate(r, false)}>
                            {t('✗ لم أعرفها')}
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <footer className="mrec__foot">
          {stage === 1 && (
            <button type="button" className="mrec__primary" onClick={() => start(nextStage.id)}>
              {t('التالي: {stage}', { stage: t(nextStage.name) })}
            </button>
          )}
          {stage === 2 && (
            <>
              <button type="button" onClick={() => start(2, order)}>
                {t('إعادة')}
              </button>
              <button type="button" className="mrec__primary" onClick={() => start(3)}>
                {t('التالي: الاختبار')}
              </button>
            </>
          )}
          {stage === 3 && !result?.done && !done && (
            <p className="mrec__status">
              {t('قيّمت {a} من {b}', { a: ar(Object.keys(ratings).length), b: ar(test?.order.length ?? 0) })}
            </p>
          )}
          {stage === 3 && result?.done && result.missed.length > 0 && !done && (
            <>
              <p className="mrec__status" role="status">
                {t('عرفت {a} من {b}', { a: ar(result.known), b: ar(result.total) })}
              </p>
              <button type="button" onClick={() => setDone(true)}>
                {t('تخطَّ')}
              </button>
              <button type="button" className="mrec__primary" onClick={retry}>
                {t('أعِد ما لم أعرفه')}
              </button>
            </>
          )}
          {stage === 3 && done && (
            <>
              <p className="mrec__status" role="status">
                {result && !result.missed.length
                  ? allDone
                    ? t('أحسنت، عرفت {a} من {b}، وأتممت المجموعات كلها', { a: ar(result.known), b: ar(result.total) })
                    : t('أحسنت، عرفت {a} من {b}', { a: ar(result.known), b: ar(result.total) })
                  : allDone
                    ? t('انتهت هذه المجموعة، وأتممت المجموعات كلها')
                    : t('انتهت هذه المجموعة')}
              </p>
              {last ? (
                <>
                  {groups.length > 1 ? (
                    <button type="button" onClick={() => goGroup(0)}>
                      {t('ابدأ من الأول')}
                    </button>
                  ) : (
                    <button type="button" onClick={() => start(1)}>
                      {t('ابدأ من جديد')}
                    </button>
                  )}
                  <button type="button" className="mrec__primary" onClick={onFinish ?? onClose}>
                    {t('إنهاء')}
                  </button>
                </>
              ) : (
                <button type="button" className="mrec__primary" onClick={() => goGroup(g + 1)}>
                  {t('المجموعة التالية')}
                </button>
              )}
            </>
          )}
        </footer>
      </section>
    </div>
  );
  return createPortal(box, document.body);
}

// أيقونة زرّ «تسميع المعاني»: سطر ظاهر وآخر مخفي بمستطيل منقّط
export const ReciteIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 7h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <rect x="13" y="4.5" width="7" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.6" strokeDasharray="2 1.6" />
    <path d="M4 16h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <rect x="13" y="13.5" width="7" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.6" strokeDasharray="2 1.6" />
  </svg>
);
