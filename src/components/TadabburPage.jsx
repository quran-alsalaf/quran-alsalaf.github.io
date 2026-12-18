import { useMemo } from 'react';
import { useLayer } from '../lib/layers.js';
import { shownRange } from '../lib/verseMap.js';
import { amalKey, doneTodayFor, useAmal } from '../lib/amal.js';
import { actionsInRange, memoIndex } from '../lib/study.js';
import { ActionsTab, FawaidTab, MeaningsTab, TafsirTab } from './StudySheet.jsx';
import { tadabburLabel } from './TadabburTab.jsx';
import { t } from '../lib/i18n.js';
import './StudySheet.css';
import './Khatma.css';

/*
  صفحة يوم ختمة التدبر (٢٠٢٦-١٢-٠٩، الجلسة ٤أ، بقرار صاحب المشروع): تُفتح من سطر اليوم في بطاقة الختمة، فوق المصحف
  بملء الشاشة كصفحة الورد، وفيها محتوى اليوم وحده لمقدار الدورة بلا تبويبات «التدبُّر»، وبعرض المحتوى نفسه:
  • 'tafsir': آيات المقدار وتفسيرها (التفسير الذي اختاره المستخدم، ويغيّره منها)
  • 'meanings': جدول معاني الكلمات، وزرّ «تسميع المعاني» على كلمات المقدار؛ و«إنهاء» بعد آخر مجموعة يسجّل السطر
  • 'fawaid': الفوائد (والعامة في المقدار الذي فيه أول آياتها وحده)
  • 'actions': التوجيهات، وتحت كلٍّ «عملت به» (سجل العمل، الجلسة ٤ب)، وتنبيه فوق «أتممت» ما لم يسجّل اليوم شيئًا
  وفي آخرها «أتممت»، وتُغلق بالرجوع وEsc وزرّ رجوع الجهاز فتعود القائمة على تبويب الختمة. ولا يتغيّر بها مقدار
  «التدبُّر» المحفوظ عند المستخدم.
  ranges: مقادير الدورة بترقيم حفص وبترتيب الخطة؛ وتُنقل هنا إلى ترقيم المصحف المعروض.
*/
export const PAGE_TITLES = { tafsir: 'التفسير', meanings: 'معاني الكلمات', fawaid: 'الفوائد', actions: 'العمل بالآيات' };
const DONE_LABELS = { tafsir: 'أتممت التفسير ✓', meanings: 'أتممت معاني الكلمات ✓', fawaid: 'أتممت الفوائد ✓', actions: 'أتممت العمل بالآيات ✓' };

export default function TadabburPage({ quran, kind, ranges, onClose, onComplete, onToast }) {
  useLayer(onClose);
  // آيات المقدار بترقيم المصحف المعروض، مقررًا بعد مقرر بترتيب الخطة، وكل مقرر بترتيب المصحف
  const verses = useMemo(
    () =>
      ranges.flatMap((r) => {
        const [a, b] = shownRange(quran, r);
        return Array.from({ length: b - a + 1 }, (_, i) => a + i);
      }),
    [quran, ranges]
  );
  const pages = useMemo(() => [...new Set(verses.map((v) => quran.verses[v].p))], [quran, verses]);
  const title = t(PAGE_TITLES[kind]);
  // يوم العمل بالآيات (الجلسة ٤ب): تنبيه لطيف فوق «أتممت» ما لم يسجّل اليوم عملًا بأحد توجيهات المقدار
  const amal = useAmal();
  const keys = useMemo(() => {
    if (kind !== 'actions') return [];
    const idx = memoIndex(quran);
    return actionsInRange(quran, verses).map((i) => amalKey(idx.actions[i].t));
  }, [kind, quran, verses]);
  const nudge = kind === 'actions' && keys.length > 0 && !doneTodayFor(amal, keys);

  return (
    <div className="kpage tpage" role="dialog" aria-modal="true" aria-label={title}>
      <header className="kpage__head">
        <button type="button" className="kpage__back" onClick={onClose} aria-label={t('رجوع')}>
          <svg className="flip-ltr" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div className="kpage__title">
          <h2>{title}</h2>
          <span>{tadabburLabel(quran, ranges)}</span>
        </div>
      </header>

      <div className="tpage__body">
        <div className="tpage__content">
          {kind === 'tafsir' && <TafsirTab quran={quran} verses={verses} pages={pages} onToast={onToast} />}
          {kind === 'meanings' && <MeaningsTab quran={quran} verses={verses} onToast={onToast} open onReciteFinish={onComplete} />}
          {kind === 'fawaid' && <FawaidTab quran={quran} verses={verses} onToast={onToast} startsOnly />}
          {kind === 'actions' && <ActionsTab quran={quran} verses={verses} onToast={onToast} />}
          <div className="tpage__end">
            {nudge && <p className="tpage__nudge">{t('اختر توجيها واحدا على الأقل واعمل به، ثم اضغط «عملت به» تحته.')}</p>}
            <button type="button" className="khatma__btn khatma__btn--primary kpage__done" onClick={onComplete}>
              {t(DONE_LABELS[kind])}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
