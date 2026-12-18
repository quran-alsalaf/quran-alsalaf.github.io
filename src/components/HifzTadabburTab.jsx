import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import RangePicker from './RangePicker.jsx';
import { toArabicDigits } from '../data/quran.js';
import { hafsOf, shownOf } from '../lib/verseMap.js';
import { addDays, dayKey, daysText, formatDates, pagesText, setReminder } from '../lib/khatma.js';
import { monthsText, validPlan } from '../lib/hifz.js';
import { pagesOf, planUnits, unitRanges } from '../lib/tadabbur.js';
import {
  BIG_NAMES,
  BIG_UNITS,
  DAY_NAMES,
  DEFAULT_BIG,
  DEFAULT_PER,
  HEAVY_PER,
  HT_DEFAULT_MONTHS,
  HT_MAX_MONTHS,
  HT_MONTH_PRESETS,
  MAX_PER,
  PER_PRESETS,
  completeHifzTadabbur,
  dayIndexText,
  editHifzTadabbur,
  hasBefore,
  hifzTadabburState,
  previewEdit,
  previewHifzTadabbur,
  removeHifzTadabbur,
  restartHifzTadabbur,
  startHifzTadabbur,
  unitsText,
  weeksText,
} from '../lib/hifzTadabbur.js';
import ReminderField, { ReminderLine } from './ReminderField.jsx';
import { StepCard, SummaryRows, useSteps } from './PlanSteps.jsx';
import { planSteps } from '../lib/planSteps.js';
import { isTime, remindersAvailable, timeText } from '../lib/reminders.js';
import { CardHead, Details, DetailsFooter, Task, withUndo } from './KhatmaTasks.jsx';
import { AmalLogButton } from './AmalLog.jsx';
import { hifzLabel } from './HifzTab.jsx';
import { tadabburLabel } from './TadabburTab.jsx';
import { countNoun, countText, KHATMAS } from '../lib/count.js';
import { UNITS } from '../lib/tadabbur.js';
import { t } from '../lib/i18n.js';
import './Khatma.css';

/*
  ختمة «الحفظ والتدبر» في تبويب «الختمة» (٢٠٢٦-١٢-٠٩، الجلسة ٥ من الختمات، بقرار صاحب المشروع) — المنطق في
  src/lib/hifzTadabbur.js.
  • HifzTadabburForm: الإنشاء خطوات (الاتجاه، والنطاق على حدود المقررات، و«ماذا تراجع في المراجعة الكبيرة؟» إن كان
    قبل البداية شيء، وطريقة التحديد، ومقدار كل أسبوع أو المدة بالأشهر، ومقدار المراجعة الكبيرة، والتذكير، ثم الملخص)،
    و«تعديل الخطة» شاشة واحدة (الطريقة والمقدار أو المدة ومقدار المراجعة الكبيرة والتذكير).
  • HifzTadabburCard: التقدّم بالأسابيع، واليوم الجاري ومقدار الأسبوع، وسطوره: في اليوم الأول «الحفظ والتسميع»، وفي
    كل يوم بعده «الاستماع» ومهمة اليوم (ولا يكتمل إلا بهما). لكلٍّ دائرة (ومعها «تراجع») وزرّ يفتح صفحته: صفحة الحفظ
    (HifzPage.jsx) للحفظ والاستماع والمراجعتين، وصفحة يوم التدبر (TadabburPage.jsx) لما بينها.
  • HifzTadabburFinished: تهنئة وعدد الختمات، و«ابدأ ختمة حفظ وتدبر جديدة» بالإعدادات نفسها.
  الخطة بترقيم حفص (hafs)، وتُعرض بترقيم المصحف المعروض (quran). ونصوص الختمة بلا تشكيل.
*/
const n = toArabicDigits;
const toNumber = (text) => parseInt(text.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), 10);

// مقررات الأسبوع: «مقرر واحد في كل أسبوع» · «مقرر أو مقرران في كل أسبوع» · «٤–٥ مقررات في كل أسبوع»
const perWeekText = (min, max) =>
  t('{units} في كل أسبوع', {
    units: min === max ? unitsText(max) : max === 2 ? t('مقرر أو مقرران') : `${n(min)}–${n(max)} ${countNoun(max, UNITS)}`,
  });
const HEAVY_NOTE = 'مقدار كبير للحفظ مع التدبر، فإن شق عليك فاختر مدة أطول';

// ---------- الإنشاء وتعديل الخطة ----------
export function HifzTadabburForm({ quran, hafs, k, onDone, onCancel }) {
  const editing = !!k;
  const last = hafs.verses.length - 1;
  const nasStart = hafs.verses.findIndex((v) => v.s === 114);
  const fatihaEnd = hafs.verses.findIndex((v) => v.s === 2) - 1;
  // الافتراضي المصحف كله من الفاتحة إلى الناس، ومقرر في كل أسبوع، والمراجعة الكبيرة جزء (بقرار صاحب المشروع)
  const [dir, setDir] = useState(k?.dir ?? 'forward');
  const [start, setStart] = useState(k?.start ?? 0);
  const [end, setEnd] = useState(k?.end ?? last);
  const [known, setKnown] = useState(k?.known ?? true);
  const [mode, setMode] = useState(k?.mode ?? 'count');
  const [per, setPer] = useState(k?.per && PER_PRESETS.includes(k.per) ? k.per : DEFAULT_PER);
  const [customPer, setCustomPer] = useState(!!k?.per && !PER_PRESETS.includes(k.per));
  const [perDraft, setPerDraft] = useState(k?.per && !PER_PRESETS.includes(k.per) ? String(k.per) : '');
  const [months, setMonths] = useState(k?.months && HT_MONTH_PRESETS.includes(k.months) ? k.months : HT_DEFAULT_MONTHS);
  const [customMonths, setCustomMonths] = useState(!!k?.months && !HT_MONTH_PRESETS.includes(k.months));
  const [monthsDraft, setMonthsDraft] = useState(k?.months && !HT_MONTH_PRESETS.includes(k.months) ? String(k.months) : '');
  const [far, setFar] = useState(k?.far ?? DEFAULT_BIG);
  const [reminder, setReminderTime] = useState(k?.reminder ?? null);
  const [picking, setPicking] = useState(null); // 'start' | 'end'
  const [dirChanged, setDirChanged] = useState(false);
  const [modeChanged, setModeChanged] = useState(false);

  const today = dayKey();
  const startDay = editing && k.lastDone === today ? addDays(today, 1) : today;
  const valid = validPlan(hafs, dir, start, end);
  const units = useMemo(() => (valid ? planUnits(hafs, dir, start, end) : []), [hafs, valid, dir, start, end]);
  const before = useMemo(() => valid && hasBefore(hafs, dir, start, end), [hafs, valid, dir, start, end]);
  const steps = useSteps(planSteps('hifzTadabbur', { withReminder: remindersAvailable(), withKnown: before }), onCancel);
  const chosenPer = customPer ? (toNumber(perDraft) >= 1 ? Math.min(toNumber(perDraft), MAX_PER) : null) : per;
  const chosenMonths = customMonths ? (toNumber(monthsDraft) >= 1 ? Math.min(toNumber(monthsDraft), HT_MAX_MONTHS) : null) : months;
  const amount = mode === 'count' ? { mode, per: chosenPer } : { mode, months: chosenMonths };
  const plan = useMemo(
    () => (editing ? previewEdit(hafs, k, amount, startDay) : valid ? previewHifzTadabbur(hafs, { dir, start, end, ...amount }, startDay) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editing, hafs, k, valid, dir, start, end, mode, chosenPer, chosenMonths, startDay]
  );
  const ready = !!plan && plan.count > 0;
  const dates = ready && formatDates(addDays(startDay, plan.days - 1));
  const heavy = ready && plan.max > HEAVY_PER;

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
    if (editing) {
      // تغيير التذكير وحده لا يعيد تقسيم الخطة
      const same = mode === k.mode && (mode === 'count' ? chosenPer === k.per : chosenMonths === k.months) && far === k.far;
      const onlyReminder = same && reminder !== (k.reminder ?? null);
      if (!onlyReminder) editHifzTadabbur(hafs, { ...amount, far }, today);
      setReminder('hifzTadabbur', reminder);
      onDone(onlyReminder ? t('تم حفظ التذكير') : t('تم تعديل الخطة'));
    } else {
      startHifzTadabbur(hafs, { dir, start, end, known: before ? known : true, mode, per: chosenPer, months: chosenMonths, far, reminder }, today);
      onDone(null);
    }
  };
  const shownVerse = (h) => shownOf(quran, h)[0] ?? h;
  const range = t('من {a} إلى {b}', { a: hifzLabel(quran, [start, start]), b: hifzLabel(quran, [end, end]) });
  const amountText =
    mode === 'count'
      ? chosenPer
        ? t('{units} في كل أسبوع', { units: unitsText(chosenPer) })
        : '—'
      : chosenMonths
        ? t('في {months}', { months: monthsText(chosenMonths) })
        : '—';
  const unitLabel = (i) => hifzLabel(quran, unitRanges(hafs, [i])[0]);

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
        <button
          type="button"
          className="hifz__pick"
          onClick={() => setPicking('start')}
          aria-label={t('البداية: {v}', { v: hifzLabel(quran, [start, start]) })}
        >
          <span>{t('البداية')}</span>
          <strong>{hifzLabel(quran, [start, start])}</strong>
        </button>
        <button type="button" className="hifz__pick" onClick={() => setPicking('end')} aria-label={t('النهاية: {v}', { v: hifzLabel(quran, [end, end]) })}>
          <span>{t('النهاية')}</span>
          <strong>{hifzLabel(quran, [end, end])}</strong>
        </button>
      </div>
      {!valid ? (
        <p className="hifz__error" role="alert">
          {dir === 'forward' ? t('النهاية قبل البداية. اختر نهاية بعدها.') : t('في هذا الاتجاه تكون سورة النهاية قبل سورة البداية.')}
        </p>
      ) : (
        units.length > 0 && (
          <p className="tdb__units" aria-live="polite">
            {units.length === 1
              ? t('مقرر واحد: {v}', { v: unitLabel(units[0]) })
              : t('من مقرر {a} إلى مقرر {b}، {count}', { a: unitLabel(units[0]), b: unitLabel(units.at(-1)), count: unitsText(units.length) })}
          </p>
        )
      )}
    </>
  );
  const knownField = (
    <div className="khatma__segment khatma__segment--stack" role="radiogroup" aria-label={t('ماذا تراجع')}>
      <button type="button" role="radio" aria-checked={known} onClick={() => setKnown(true)}>
        {t('ما حفظته قبل البداية وما تحفظه في الختمة')}
      </button>
      <button type="button" role="radio" aria-checked={!known} onClick={() => setKnown(false)}>
        {t('ما تحفظه في الختمة وحده')}
      </button>
    </div>
  );
  const modeField = (
    <div className="khatma__segment" role="radiogroup" aria-label={t('طريقة التحديد')}>
      <button type="button" role="radio" aria-checked={mode === 'count'} onClick={() => switchMode('count')}>
        {t('مقدار كل أسبوع')}
      </button>
      <button type="button" role="radio" aria-checked={mode === 'months'} onClick={() => switchMode('months')}>
        {t('أختم في مدة')}
      </button>
    </div>
  );
  const perField = (
    <>
      <div className="khatma__chips" role="radiogroup" aria-label={t('المقررات في كل أسبوع')}>
        {PER_PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={!customPer && per === p}
            onClick={() => {
              setCustomPer(false);
              setPer(p);
            }}
          >
            {unitsText(p)}
          </button>
        ))}
        <button type="button" role="radio" aria-checked={customPer} onClick={() => setCustomPer(true)}>
          {t('عدد آخر')}
        </button>
      </div>
      {customPer && (
        <label className="khatma__custom">
          <span>{t('عدد المقررات')}</span>
          <input
            type="text"
            inputMode="numeric"
            autoFocus
            value={perDraft}
            onChange={(e) => setPerDraft(e.target.value.replace(/[^0-9٠-٩]/g, '').slice(0, 2))}
            placeholder={`${n(1)}–${n(MAX_PER)}`}
          />
        </label>
      )}
    </>
  );
  const monthsField = (
    <>
      <div className="khatma__chips" role="radiogroup" aria-label={t('المدة')}>
        {HT_MONTH_PRESETS.map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={!customMonths && months === m}
            onClick={() => {
              setCustomMonths(false);
              setMonths(m);
            }}
          >
            {monthsText(m)}
          </button>
        ))}
        <button type="button" role="radio" aria-checked={customMonths} onClick={() => setCustomMonths(true)}>
          {t('مدة أخرى')}
        </button>
      </div>
      {customMonths && (
        <label className="khatma__custom">
          <span>{t('عدد الأشهر')}</span>
          <input
            type="text"
            inputMode="numeric"
            autoFocus
            value={monthsDraft}
            onChange={(e) => setMonthsDraft(e.target.value.replace(/[^0-9٠-٩]/g, '').slice(0, 3))}
            placeholder={`${n(1)}–${n(HT_MAX_MONTHS)}`}
          />
        </label>
      )}
    </>
  );
  const amountField = mode === 'count' ? perField : monthsField;
  const farField = (
    <div className="khatma__chips" role="radiogroup" aria-label={t('مقدار المراجعة الكبيرة')}>
      {BIG_UNITS.map((u) => (
        <button key={u} type="button" role="radio" aria-checked={far === u} onClick={() => setFar(u)}>
          {t(BIG_NAMES[u])}
        </button>
      ))}
    </div>
  );
  // عدد الأسابيع ومقررات كل أسبوع ويوم الختم بالتاريخين، وتنبيه المقدار الكبير
  const preview = ready ? (
    <div className="khatma__summary" aria-live="polite">
      <p className="khatma__summaryMain">
        {t('{a}، {b}', {
          a: weeksText(plan.count),
          b:
            mode === 'count'
              ? t('{units} في كل أسبوع', { units: unitsText(chosenPer) })
              : plan.max
                ? perWeekText(plan.min, plan.max)
                : daysText(plan.days, n, true),
        })}
      </p>
      <p className="khatma__date">
        <span>{t('تختم يوم')}</span>
        <strong>{dates.gregorian}</strong>
        <strong>{dates.hijri}</strong>
      </p>
      {heavy && (
        <p className="ht__heavy" role="note">
          {t(HEAVY_NOTE)}
        </p>
      )}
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
      document.body
    );

  // تعديل الخطة: شاشة واحدة، والنطاق كما هو
  if (editing) {
    const mid = k.step > 0 || (k.parts ?? []).length > 0;
    return (
      <div className="khatma">
        <section className="khatma__card ht-form">
          <h3 className="khatma__title">{t('تعديل خطة الحفظ والتدبر')}</h3>
          <p className="khatma__hint">
            {mid ? t('يعاد تقسيم ما بقي دون أن يضيع ما حفظته، ويكمل الأسبوع الحالي كما هو.') : t('يعاد تقسيم ما بقي دون أن يضيع ما حفظته.')}
          </p>
          <div className="hifz__field">
            <span className="hifz__label">{t('طريقة التحديد')}</span>
            {modeField}
          </div>
          <div className="hifz__field">
            <span className="hifz__label">{mode === 'count' ? t('المقررات في كل أسبوع') : t('المدة')}</span>
            {amountField}
          </div>
          {preview}
          <div className="hifz__field">
            <span className="hifz__label">{t('المراجعة الكبيرة كل أسبوع')}</span>
            {farField}
          </div>
          <ReminderField value={reminder} onChange={setReminderTime} label={t('الحفظ والتدبر')} />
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
      question: t('بأي اتجاه تحفظ؟'),
      hint: t('اختر ترتيب السور في ختمتك.'),
      body: dirField,
      primary: { label: steps.nextLabel(dirChanged), onClick: () => (setDirChanged(false), steps.next(dirChanged)) },
    },
    range: {
      question: t('ما الذي تحفظه؟'),
      hint: t('اختر آية البداية وآية النهاية. والختمة على مقررات الأسابيع كاملة، فلا يقطع مقرر.'),
      body: rangeField,
      primary: { ...next, disabled: !valid },
    },
    known: {
      question: t('ماذا تراجع في المراجعة الكبيرة؟'),
      hint: t('إن كنت تحفظ ما قبل البداية فراجعه مع ما تحفظه في الختمة.'),
      body: knownField,
    },
    mode: {
      question: t('كيف تحدد ختمتك؟'),
      hint: t('بعدد المقررات في كل أسبوع، أو بمدة تختم فيها. وفي كل أسبوع تحفظ مقداره وتتدبره وتراجع.'),
      body: modeField,
      primary: { label: steps.nextLabel(modeChanged), onClick: () => (setModeChanged(false), steps.next(modeChanged)) },
    },
    amount:
      mode === 'count'
        ? { question: t('كم مقررا في كل أسبوع؟'), hint: t('المقرر مقطع في موضوع واحد، من ١٠ إلى ٢٥ سطرا تقريبا.'), body: perField }
        : { question: t('في كم تختم؟'), hint: t('تقسم المقررات على الأسابيع بالتساوي، فيظهر لك ما في كل أسبوع.'), body: monthsField },
    far: {
      question: t('كم تراجع في المراجعة الكبيرة؟'),
      hint: t('في آخر كل أسبوع تراجع هذا المقدار من محفوظك، وتكمل في الأسبوع التالي من حيث وقفت. ويمكنك زيادته من تعديل الخطة.'),
      body: farField,
    },
    reminder: {
      question: t('هل تريد تذكيرا يوميا؟'),
      hint: t('يصلك إشعار في الوقت الذي تختاره، إلا إذا أتممت يومك قبله.'),
      body: <ReminderField bare value={reminder} onChange={setReminderTime} label={t('الحفظ والتدبر')} />,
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
              { step: 'range', label: t('النطاق'), value: range },
              before && {
                step: 'known',
                label: t('المراجعة الكبيرة تشمل'),
                value: known ? t('ما قبل البداية وما تحفظه') : t('ما تحفظه في الختمة وحده'),
              },
              { step: 'mode', label: t('طريقة التحديد'), value: mode === 'count' ? t('مقدار كل أسبوع') : t('أختم في مدة') },
              { step: 'amount', label: mode === 'count' ? t('المقدار') : t('المدة'), value: amountText },
              { step: 'far', label: t('المراجعة الكبيرة'), value: t('{amount} كل أسبوع', { amount: t(BIG_NAMES[far]) }) },
              remindersAvailable() && { step: 'reminder', label: t('التذكير اليومي'), value: isTime(reminder) ? timeText(reminder) : t('بلا تذكير') },
            ].filter(Boolean)}
          />
          {preview}
        </>
      ),
      primary: { label: t('ابدأ ختمة الحفظ والتدبر'), disabled: !ready, onClick: submit },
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
    <StepCard
      title={t('ختمة حفظ وتدبر جديدة')}
      steps={steps}
      question={step.question}
      hint={step.hint}
      primary={step.primary ?? next}
      className="ht-form"
      after={picker}
    >
      {step.body}
    </StepCard>
  );
}

// إتمام مهمة من يوم الأسبوع (من البطاقة أو من صفحتها): 'hifz' · 'listen' · مهمة اليوم
export function finishHifzTadabburPart(hafs, part, onToast) {
  const result = completeHifzTadabbur(hafs, part);
  if (result === 'part') onToast(part === 'listen' ? t('أحسنت، بقيت مهمة اليوم') : t('أحسنت، بقي الاستماع لمقرر الأسبوع'));
  else if (result === 'day') onToast(t('أحسنت، تم تسجيل اليوم'));
  else if (result === 'week') onToast(t('أحسنت، أتممت الأسبوع'));
  else if (result === 'finished') onToast(t('أتممت ختمة الحفظ والتدبر، تقبل الله منك'));
}

// ---------- أثناء الختمة ----------
// onOpen(part): يفتح صفحة المهمة ('hifz' · 'listen' · 'tafsir' · 'meanings' · 'near' · 'fawaid' · 'actions' · 'far')
export function HifzTadabburCard({ quran, hafs, k, onOpen, onEdit, onToast, doneCount }) {
  const today = dayKey();
  const s = hifzTadabburState(hafs, k, today);
  const [confirm, setConfirm] = useState(false);
  const dates = formatDates(s.end);
  const status = s.behind
    ? { text: t('متأخر عن الخطة {days}', { days: daysText(s.behind, n) }), kind: 'behind' }
    : s.ahead
      ? { text: t('متقدم على الخطة {days}', { days: daysText(s.ahead, n) }), kind: 'ahead' }
      : s.doneToday
        ? { text: t('أتممت يومك ✓'), kind: 'done' }
        : { text: t('على الخطة'), kind: 'on' };
  const check = (part) => () => withUndo(onToast, (toast) => finishHifzTadabburPart(hafs, part, toast));
  const task = (part, title, label, sub, detail) => (
    <Task key={part} title={title} sub={sub} detail={detail} done={s.parts.includes(part)} action={{ label, onClick: () => onOpen(part) }} onCheck={check(part)} />
  );
  const lines = {
    hifz: () => task('hifz', t('الحفظ والتسميع'), t('احفظ'), t('استمع واحفظ، ثم اختبر حفظك لمقرر الأسبوع بالتسميع')),
    tafsir: () => task('tafsir', t('التفسير'), t('اقرأ'), t('اقرأ تفسير آيات المقدار')),
    meanings: () => task('meanings', t('معاني الكلمات'), t('تسميع'), t('احفظ معاني الكلمات ثم اختبر حفظك لها بالتسميع')),
    near: () => task('near', t('المراجعة القريبة'), t('تسميع'), t('تسميع مقدار الأسبوعين السابقين'), tadabburLabel(quran, s.near)),
    fawaid: () => task('fawaid', t('الفوائد'), t('اقرأ'), t('اقرأ فوائد الآيات')),
    actions: () => task('actions', t('العمل بالآيات'), t('اقرأ'), t('اقرأ التوجيهات واعمل بها')),
    far: () => task('far', t('المراجعة الكبيرة'), t('تسميع'), s.far ? s.far.name : t('تسميع من محفوظك')),
  };

  return (
    <div className="khatma">
      <section className="khatma__card ht-card">
        <CardHead
          title={t('ختمة الحفظ والتدبر')}
          noun={t('الأسبوع')}
          index={s.index}
          total={s.total}
          percent={s.percent}
          label={t('تقدم ختمة الحفظ والتدبر')}
          status={status}
        />
        {s.current && (
          <div className="tdb__now">
            <p className="tdb__day">
              {t(s.doneToday ? 'التالي: {a}، {b}' : '{a}، {b}', { a: dayIndexText(s.step, s.days), b: t(DAY_NAMES[s.day]) })}
            </p>
            <p className="tdb__range">
              {t('{range}، {pages} تقريبا', { range: tadabburLabel(quran, s.ranges), pages: pagesText(pagesOf(hafs, s.ranges), n, true) })}
            </p>
            {!s.days.includes('fawaid') && <p className="tdb__note">{t('لا فوائد في هذا المقدار')}</p>}
          </div>
        )}
        <ul className="tasks">
          {s.doneToday && <Task title={t('يومك')} done />}
          {s.need.includes('listen') && task('listen', t('الاستماع'), t('استمع'), t('استمع لمقرر الأسبوع'))}
          {s.day && lines[s.day]()}
        </ul>
        <Details>
          <p className="khatma__date">
            <span>{t('الختم المتوقع')}</span>
            <strong>{dates.gregorian}</strong>
            <strong>{dates.hijri}</strong>
          </p>
          <p className="khatma__progress">{t('المراجعة الكبيرة: {amount} كل أسبوع', { amount: t(BIG_NAMES[k.far]) })}</p>
          <ReminderLine time={k.reminder} />
          {doneCount > 0 && <p className="khatma__count">{t('أتممت قبلها {count} حفظ وتدبر', { count: countText(doneCount, KHATMAS, n) })}</p>}
          <AmalLogButton quran={quran} onToast={onToast} className="khatma__btn amal__cardbtn" />
          <DetailsFooter
            confirm={confirm}
            setConfirm={setConfirm}
            onEdit={onEdit}
            onRemove={removeHifzTadabbur}
            question={t('حذف ختمة الحفظ والتدبر وكل تقدمها؟')}
          />
        </Details>
      </section>
    </div>
  );
}

// ---------- بعد الختم ----------
export function HifzTadabburFinished({ hafs, date, doneCount }) {
  const dates = formatDates(date);
  return (
    <div className="khatma">
      <section className="khatma__card khatma__card--done ht-card">
        <h3 className="khatma__title">{t('أتممت ختمة الحفظ والتدبر')}</h3>
        <p className="khatma__hint">{t('تقبل الله منك، وجعلك من أهل القرآن العاملين به.')}</p>
        <p className="khatma__date">
          <span>{t('ختمت يوم')}</span>
          <strong>{dates.gregorian}</strong>
          <strong>{dates.hijri}</strong>
        </p>
        <p className="khatma__progress">{t('أتممت {count} حفظ وتدبر في هذا التطبيق', { count: countText(doneCount, KHATMAS, n) })}</p>
        <div className="khatma__actions">
          <button type="button" className="khatma__btn khatma__btn--primary" onClick={() => restartHifzTadabbur(hafs)}>
            {t('ابدأ ختمة حفظ وتدبر جديدة')}
          </button>
        </div>
      </section>
    </div>
  );
}
