import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import RangePicker from './RangePicker.jsx';
import { toArabicDigits } from '../data/quran.js';
import { hafsOf, shownOf } from '../lib/verseMap.js';
import { addDays, dayKey, daysText, formatDates, pagesText, setReminder } from '../lib/khatma.js';
import { approxLinesText, linesOfRanges, validPlan } from '../lib/hifz.js';
import {
  DEFAULT_DAYS,
  DEFAULT_UNIT,
  MAX_DAYS,
  REVIEW_DAYS,
  REVIEW_UNITS,
  UNIT_NAMES,
  completeReviewDay,
  editReview,
  linesForReview,
  previewReview,
  removeReview,
  restartReview,
  reviewChunks,
  reviewState,
  startReview,
} from '../lib/review.js';
import ReminderField, { ReminderLine } from './ReminderField.jsx';
import { StepCard, SummaryRows, useSteps } from './PlanSteps.jsx';
import { planSteps } from '../lib/planSteps.js';
import { isTime, remindersAvailable, timeText } from '../lib/reminders.js';
import { CardHead, Details, DetailsFooter, Task, withUndo } from './KhatmaTasks.jsx';
import { hifzLabel } from './HifzTab.jsx';
import { countText, KHATMAS } from '../lib/count.js';
import { t } from '../lib/i18n.js';
import './Khatma.css';

/*
  ختمة المراجعة في تبويب «الختمة» (٢٠٢٦-١٢-٠٩، الجلسة ٢ب) — المنطق في src/lib/review.js.
  • ReviewForm: الإنشاء خطوات (الاتجاه، والبداية والنهاية، وطريقة التحديد، والمقدار بوحدات المصحف أو المدة
    بالأيام، والتذكير، ثم الملخص)، و«تعديل الخطة» شاشة واحدة (الطريقة والمقدار أو المدة والتذكير).
  • ReviewCard: التقدّم، و«مراجعة اليوم» سطرًا بزرّ «سمع» يفتح التسميع على مقدارها وحده (HifzPage) ودائرة
    تسجّلها لمن سمّع على شيخ أو من مصحف ورقي (ومعها «تراجع»)، ثم «التفاصيل».
  • ReviewFinished: تهنئة وعدد ختمات المراجعة، و«ابدأ ختمة مراجعة جديدة» بالإعدادات نفسها.
  الخطة بترقيم حفص (hafs)، وتُعرض بترقيم المصحف المعروض (quran).
*/
const n = toArabicDigits;
const toNumber = (text) => parseInt(text.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), 10);

// المقدار اليومي المحسوب من المدة: «نحو ٨ أسطر» أو «نحو ٢٠ صفحة»
const dailyText = (lines) => (lines < 15 ? approxLinesText(lines) : t('نحو {pages}', { pages: pagesText(Math.round(lines / 15), n, true) }));
// مقادير المراجعة في المصحف المعروض: «الملك ١ – المرسلات ٥٠»
const rangesLabel = (quran, ranges) => hifzLabel(quran, [ranges[0][0], ranges.at(-1)[1]]);

// ---------- الإنشاء وتعديل الخطة ----------
export function ReviewForm({ quran, hafs, k, onDone, onCancel }) {
  const editing = !!k;
  const last = hafs.verses.length - 1;
  const nasStart = hafs.verses.findIndex((v) => v.s === 114);
  const fatihaEnd = hafs.verses.findIndex((v) => v.s === 2) - 1;
  // الافتراضي من الناس إلى الفاتحة: أكثر الحفاظ يبدؤون من جزء عمّ
  const [dir, setDir] = useState(k?.dir ?? 'reverse');
  const [start, setStart] = useState(k?.start ?? nasStart);
  const [end, setEnd] = useState(k?.end ?? fatihaEnd);
  const [mode, setMode] = useState(k?.mode ?? 'unit');
  const [unit, setUnit] = useState(k?.unit ?? DEFAULT_UNIT);
  const [days, setDays] = useState(k?.days && REVIEW_DAYS.includes(k.days) ? k.days : DEFAULT_DAYS);
  const [customDays, setCustomDays] = useState(!!k?.days && !REVIEW_DAYS.includes(k.days));
  const [daysDraft, setDaysDraft] = useState(k?.days && !REVIEW_DAYS.includes(k.days) ? String(k.days) : '');
  const [reminder, setReminderTime] = useState(k?.reminder ?? null);
  const [picking, setPicking] = useState(null); // 'start' | 'end'
  const [dirChanged, setDirChanged] = useState(false);
  const [modeChanged, setModeChanged] = useState(false);
  const steps = useSteps(planSteps('review', { withReminder: remindersAvailable() }), onCancel);

  const today = dayKey();
  const startDay = editing && k.lastDone === today ? addDays(today, 1) : today;
  const valid = validPlan(hafs, dir, start, end);
  const chosenDays = customDays ? (toNumber(daysDraft) >= 1 ? Math.min(toNumber(daysDraft), MAX_DAYS) : null) : days;
  const plan = useMemo(() => {
    if (mode === 'days' && !chosenDays) return null;
    if (editing) {
      // على ما بقي، بالطريقة الجديدة (كما يحسبه editReview)
      const lines = mode === 'days' ? linesForReview(hafs, k.dir, k.left, chosenDays) : null;
      if (mode === 'days' && !lines) return null;
      return { count: reviewChunks(hafs, { ...k, mode, unit, lines }).length, lines };
    }
    return valid ? previewReview(hafs, { dir, start, end, mode, unit, days: chosenDays }) : null;
  }, [editing, hafs, k, valid, dir, start, end, mode, unit, chosenDays]);
  const ready = !!plan && plan.count > 0;
  const dates = ready && formatDates(addDays(startDay, plan.count - 1));

  const switchDir = (d) => {
    if (d === dir) return;
    setDir(d);
    setDirChanged(true);
    setStart(d === 'forward' ? 0 : nasStart);
    setEnd(d === 'forward' ? last : fatihaEnd);
  };
  const switchMode = (m) => {
    if (m === mode) return;
    setMode(m);
    setModeChanged(true);
  };
  const pick = (v) => {
    const keys = hafsOf(quran, v);
    if (picking === 'start') setStart(keys[0]);
    else setEnd(keys.at(-1));
    setPicking(null);
  };
  const submit = () => {
    const amount = { mode, unit, days: chosenDays };
    if (editing) {
      // تغيير التذكير وحده لا يعيد تقسيم الخطة
      const same = mode === k.mode && (mode === 'unit' ? unit === k.unit : chosenDays === k.days);
      const onlyReminder = same && reminder !== (k.reminder ?? null);
      if (!onlyReminder) editReview(hafs, amount, today);
      setReminder('review', reminder);
      onDone(onlyReminder ? t('تم حفظ التذكير') : t('تم تعديل الخطة'));
    } else {
      startReview(hafs, { dir, start, end, ...amount, reminder }, today);
      onDone(null);
    }
  };
  const shownVerse = (h) => shownOf(quran, h)[0] ?? h;
  const range = t('من {from} إلى {to}', { from: hifzLabel(quran, [start, start]), to: hifzLabel(quran, [end, end]) });
  const unitDaily = t('{unit} كل يوم', { unit: t(UNIT_NAMES[unit]) });
  const amountText = mode === 'unit' ? unitDaily : chosenDays ? t('في {days}', { days: daysText(chosenDays, n) }) : '—';

  // ---------- الحقول ----------
  const dirField = (
    <div className="khatma__segment" role="radiogroup" aria-label={t('الاتجاه')}>
      <button type="button" role="radio" aria-checked={dir === 'forward'} onClick={() => switchDir('forward')}>
        {t('من الفاتحة إلى الناس')}
      </button>
      <button type="button" role="radio" aria-checked={dir === 'reverse'} onClick={() => switchDir('reverse')}>
        {t('من الناس إلى الفاتحة')}
      </button>
    </div>
  );
  const rangeField = (
    <>
      <div className="hifz__range">
        <button type="button" className="hifz__pick" onClick={() => setPicking('start')} aria-label={t('البداية: {v}', { v: hifzLabel(quran, [start, start]) })}>
          <span>{t('البداية')}</span>
          <strong>{hifzLabel(quran, [start, start])}</strong>
        </button>
        <button type="button" className="hifz__pick" onClick={() => setPicking('end')} aria-label={t('النهاية: {v}', { v: hifzLabel(quran, [end, end]) })}>
          <span>{t('النهاية')}</span>
          <strong>{hifzLabel(quran, [end, end])}</strong>
        </button>
      </div>
      {!valid && (
        <p className="hifz__error" role="alert">
          {dir === 'forward' ? t('النهاية قبل البداية. اختر نهاية بعدها.') : t('في هذا الاتجاه تكون سورة النهاية قبل سورة البداية.')}
        </p>
      )}
    </>
  );
  const modeField = (
    <div className="khatma__segment" role="radiogroup" aria-label={t('طريقة التحديد')}>
      <button type="button" role="radio" aria-checked={mode === 'unit'} onClick={() => switchMode('unit')}>
        {t('مقدار كل يوم')}
      </button>
      <button type="button" role="radio" aria-checked={mode === 'days'} onClick={() => switchMode('days')}>
        {t('أختم في مدة')}
      </button>
    </div>
  );
  const unitField = (
    <div className="khatma__chips" role="radiogroup" aria-label={t('مقدار المراجعة')}>
      {REVIEW_UNITS.map((u) => (
        <button key={u} type="button" role="radio" aria-checked={unit === u} onClick={() => setUnit(u)}>
          {t(UNIT_NAMES[u])}
        </button>
      ))}
    </div>
  );
  const daysField = (
    <>
      <div className="khatma__chips" role="radiogroup" aria-label={t('عدد الأيام')}>
        {REVIEW_DAYS.map((d) => (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={!customDays && days === d}
            onClick={() => {
              setCustomDays(false);
              setDays(d);
            }}
          >
            {daysText(d, n, true)}
          </button>
        ))}
        <button type="button" role="radio" aria-checked={customDays} onClick={() => setCustomDays(true)}>
          {t('عدد آخر')}
        </button>
      </div>
      {customDays && (
        <label className="khatma__custom">
          <span>{t('عدد الأيام')}</span>
          <input
            type="text"
            inputMode="numeric"
            autoFocus
            value={daysDraft}
            onChange={(e) => setDaysDraft(e.target.value.replace(/[^0-9٠-٩]/g, '').slice(0, 3))}
            placeholder={t('١–{max}', { max: n(MAX_DAYS) })}
          />
        </label>
      )}
    </>
  );
  const amountField = mode === 'unit' ? unitField : daysField;
  // عدد المراجعات (أيام الختمة) والمقدار اليومي ويوم الختم بالتاريخين
  const preview = ready ? (
    <div className="khatma__summary" aria-live="polite">
      <p className="khatma__summaryMain">
        {t('{days}، {amount}', {
          days: daysText(plan.count, n, true),
          amount: mode === 'unit' ? unitDaily : t('{amount} يوميا', { amount: dailyText(plan.lines) }),
        })}
      </p>
      <p className="khatma__date">
        <span>{t('تختم المراجعة يوم')}</span>
        <strong>{dates.gregorian}</strong>
        <strong>{dates.hijri}</strong>
      </p>
    </div>
  ) : (
    (valid || editing) && <p className="khatma__summary khatma__summary--empty">{t('اكتب عددا صحيحا')}</p>
  );
  const picker =
    picking &&
    createPortal(
      <div className="hifz-picklayer">
        <RangePicker
          quran={quran}
          mode="start"
          title={picking === 'start' ? t('اختر آية البداية') : t('اختر آية النهاية')}
          near={shownVerse(picking === 'start' ? start : end)}
          onPick={pick}
          onClose={() => setPicking(null)}
        />
      </div>,
      document.body,
    );

  // تعديل الخطة: شاشة واحدة (الطريقة والمقدار أو المدة والتذكير)، والمحفوظ كما هو
  if (editing) {
    return (
      <div className="khatma">
        <section className="khatma__card review-form">
          <h3 className="khatma__title">{t('تعديل خطة المراجعة')}</h3>
          <p className="khatma__hint">{t('يعاد تقسيم ما بقي دون أن يضيع ما راجعته.')}</p>
          <div className="hifz__field">
            <span className="hifz__label">{t('طريقة التحديد')}</span>
            {modeField}
          </div>
          <div className="hifz__field">
            <span className="hifz__label">{mode === 'unit' ? t('مقدار المراجعة') : t('المدة')}</span>
            {amountField}
          </div>
          {preview}
          <ReminderField value={reminder} onChange={setReminderTime} label={t('مراجعة اليوم')} />
          <div className="khatma__actions">
            <button type="button" className="khatma__btn khatma__btn--primary" disabled={!ready} onClick={submit}>
              {t('حفظ الخطة')}
            </button>
            {onCancel && (
              <button type="button" className="khatma__btn" onClick={onCancel}>
                {t('إلغاء')}
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  const next = { label: steps.nextLabel(), onClick: () => steps.next() };
  const step = {
    dir: {
      question: t('بأي اتجاه تراجع؟'),
      hint: t('اختر ترتيب السور في مراجعتك.'),
      body: dirField,
      primary: { label: steps.nextLabel(dirChanged), onClick: () => (setDirChanged(false), steps.next(dirChanged)) },
    },
    range: {
      question: t('ما المحفوظ الذي تراجعه؟'),
      hint: t('اختر آية البداية وآية النهاية من محفوظك.'),
      body: rangeField,
      primary: { ...next, disabled: !valid },
    },
    mode: {
      question: t('كيف تحدد مراجعتك؟'),
      hint: t('بمقدار تراجعه كل يوم، أو بمدة تختم فيها فيقسم المحفوظ على أيامها.'),
      body: modeField,
      primary: { label: steps.nextLabel(modeChanged), onClick: () => (setModeChanged(false), steps.next(modeChanged)) },
    },
    amount:
      mode === 'unit'
        ? { question: t('كم تراجع كل يوم؟'), hint: t('بأجزاء المصحف وأحزابه، وكل جزء من أوله.'), body: unitField }
        : {
            question: t('في كم يوما تختم المراجعة؟'),
            hint: t('يقسم المحفوظ على الأيام بالتساوي، فيظهر لك مقدار كل يوم.'),
            body: daysField,
          },
    reminder: {
      question: t('هل تريد تذكيرا يوميا؟'),
      hint: t('يصلك إشعار في الوقت الذي تختاره، إلا إذا أتممت مراجعة اليوم قبله.'),
      body: <ReminderField bare value={reminder} onChange={setReminderTime} label={t('مراجعة اليوم')} />,
    },
    summary: {
      question: t('ملخص الختمة'),
      hint: t('راجع ختمتك، واضغط على أي سطر لتغييره.'),
      body: (
        <>
          <SummaryRows
            onOpen={(id) => {
              setDirChanged(false);
              setModeChanged(false);
              steps.open(id);
            }}
            rows={[
              { step: 'dir', label: t('الاتجاه'), value: dir === 'forward' ? t('من الفاتحة إلى الناس') : t('من الناس إلى الفاتحة') },
              { step: 'range', label: t('المحفوظ'), value: range },
              { step: 'mode', label: t('طريقة التحديد'), value: mode === 'unit' ? t('مقدار كل يوم') : t('أختم في مدة') },
              { step: 'amount', label: mode === 'unit' ? t('المقدار') : t('المدة'), value: amountText },
              remindersAvailable() && {
                step: 'reminder',
                label: t('التذكير اليومي'),
                value: isTime(reminder) ? timeText(reminder) : t('بلا تذكير'),
              },
            ].filter(Boolean)}
          />
          {preview}
        </>
      ),
      primary: { label: t('ابدأ ختمة المراجعة'), disabled: !ready, onClick: submit },
    },
  }[steps.id];
  if (steps.id === 'amount') {
    step.body = (
      <>
        {step.body}
        {preview}
      </>
    );
    step.primary = { ...next, disabled: !ready };
  }

  return (
    <StepCard title={t('ختمة مراجعة جديدة')} steps={steps} question={step.question} hint={step.hint} primary={step.primary ?? next} className="review-form" after={picker}>
      {step.body}
    </StepCard>
  );
}

// إتمام مراجعة اليوم (من البطاقة أو من صفحة التسميع)
export function finishReviewDay(hafs, onToast) {
  const result = completeReviewDay(hafs);
  if (result === 'next') onToast(t('أحسنت، تمت مراجعة اليوم'));
  else if (result === 'finished') onToast(t('أتممت ختمة المراجعة، تقبل الله منك'));
}

// ---------- أثناء الختمة ----------
export function ReviewCard({ quran, hafs, k, onOpen, onEdit, onToast, doneCount }) {
  const today = dayKey();
  const s = reviewState(hafs, k, today);
  const [confirm, setConfirm] = useState(false);
  const dates = formatDates(s.end);
  const status = s.behind
    ? { text: t('متأخر عن الخطة {days}', { days: daysText(s.behind, n) }), kind: 'behind' }
    : s.ahead
      ? { text: t('متقدم على الخطة {days}', { days: daysText(s.ahead, n) }), kind: 'ahead' }
      : s.doneToday
        ? { text: t('أتممت مراجعة اليوم ✓'), kind: 'done' }
        : { text: t('على الخطة'), kind: 'on' };
  const c = s.current;
  const pages = c ? Math.max(1, Math.round(linesOfRanges(hafs, c.ranges) / 15)) : 0;

  return (
    <div className="khatma">
      <section className="khatma__card review-card">
        <CardHead
          title={t('ختمة المراجعة')}
          noun={t('المراجعة')}
          index={s.index}
          total={s.total}
          percent={s.percent}
          label={t('تقدم ختمة المراجعة')}
          status={status}
        />
        <ul className="tasks">
          {s.doneToday && <Task title={t('مراجعة اليوم')} done />}
          {c && (
            <Task
              title={s.doneToday ? t('المراجعة التالية') : t('مراجعة اليوم')}
              detail={c.unit ?? rangesLabel(quran, c.ranges)}
              sub={
                c.unit
                  ? t('{range}، {pages} تقريبا', { range: rangesLabel(quran, c.ranges), pages: pagesText(pages, n, true) })
                  : t('{pages} تقريبا', { pages: pagesText(pages, n, true) })
              }
              action={{ label: t('تسميع'), onClick: () => onOpen('review') }}
              onCheck={() => withUndo(onToast, (toast) => finishReviewDay(hafs, toast))}
            />
          )}
        </ul>
        <Details>
          <p className="khatma__date">
            <span>{t('ختم المراجعة المتوقع')}</span>
            <strong>{dates.gregorian}</strong>
            <strong>{dates.hijri}</strong>
          </p>
          <ReminderLine time={k.reminder} />
          {doneCount > 0 && <p className="khatma__count">{t('أتممت قبلها {count} مراجعة', { count: countText(doneCount, KHATMAS, n) })}</p>}
          <DetailsFooter
            confirm={confirm}
            setConfirm={setConfirm}
            onEdit={onEdit}
            onRemove={removeReview}
            question={t('حذف ختمة المراجعة وكل تقدمها؟')}
          />
        </Details>
      </section>
    </div>
  );
}

// ---------- بعد الختم ----------
export function ReviewFinished({ hafs, date, doneCount }) {
  const dates = formatDates(date);
  return (
    <div className="khatma">
      <section className="khatma__card khatma__card--done review-card">
        <h3 className="khatma__title">{t('أتممت ختمة المراجعة')}</h3>
        <p className="khatma__hint">{t('تقبل الله منك، وثبت القرآن في قلبك.')}</p>
        <p className="khatma__date">
          <span>{t('ختمت المراجعة يوم')}</span>
          <strong>{dates.gregorian}</strong>
          <strong>{dates.hijri}</strong>
        </p>
        <p className="khatma__progress">{t('أتممت {count} مراجعة في هذا التطبيق', { count: countText(doneCount, KHATMAS, n) })}</p>
        <div className="khatma__actions">
          <button type="button" className="khatma__btn khatma__btn--primary" onClick={() => restartReview(hafs)}>
            {t('ابدأ ختمة مراجعة جديدة')}
          </button>
        </div>
      </section>
    </div>
  );
}
