import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import RangePicker from './RangePicker.jsx';
import { toArabicDigits } from '../data/quran.js';
import { hafsOf, shownOf } from '../lib/verseMap.js';
import { addDays, dayKey, daysText, formatDates, pagesText, setReminder } from '../lib/khatma.js';
import { mergeRanges, monthsText, validPlan } from '../lib/hifz.js';
import {
  DAY_NAMES,
  DEFAULT_MONTHS,
  DEFAULT_PER,
  MAX_MONTHS,
  MAX_PER,
  MONTH_PRESETS,
  PER_PRESETS,
  UNITS,
  completeTadabbur,
  cyclesText,
  dayIndexText,
  editTadabbur,
  pagesOf,
  planUnits,
  previewEdit,
  previewTadabbur,
  removeTadabbur,
  restartTadabbur,
  tadabburState,
  startTadabbur,
  unitRanges,
  unitsText,
} from '../lib/tadabbur.js';
import ReminderField, { ReminderLine } from './ReminderField.jsx';
import { StepCard, SummaryRows, useSteps } from './PlanSteps.jsx';
import { planSteps } from '../lib/planSteps.js';
import { isTime, remindersAvailable, timeText } from '../lib/reminders.js';
import { CardHead, Details, DetailsFooter, Task, withUndo } from './KhatmaTasks.jsx';
import { AmalLogButton } from './AmalLog.jsx';
import { hifzLabel } from './HifzTab.jsx';
import { countNoun, countText, KHATMAS } from '../lib/count.js';
import { t } from '../lib/i18n.js';
import './Khatma.css';

/*
  ختمة التدبر في تبويب «الختمة» (٢٠٢٦-١٢-٠٩، الجلسة ٤أ من الختمات، بقرار صاحب المشروع) — المنطق في src/lib/tadabbur.js.
  • TadabburForm: الإنشاء خطوات (الاتجاه، والنطاق على حدود المقررات، وطريقة التحديد، وعدد المقررات في كل دورة أو
    المدة بالأشهر، والتذكير، ثم الملخص)، و«تعديل الخطة» شاشة واحدة (الطريقة والمقدار أو المدة والتذكير).
  • TadabburCard: التقدّم بالدورات، واليوم الجاري من الدورة ومقدارها، وسطوره: في اليوم الأول «التفسير» و«معاني
    الكلمات» (ولا يكتمل إلا بهما)، ثم «الفوائد» (ويُتخطّى إن لم تكن في المقدار فوائد)، ثم «العمل بالآيات». لكلٍّ دائرة
    (ومعها «تراجع») وزرّ يفتح صفحة اليوم (TadabburPage.jsx)، ثم «التفاصيل».
  • TadabburFinished: تهنئة وعدد ختمات التدبر، و«ابدأ ختمة تدبر جديدة» بالإعدادات نفسها.
  الخطة بترقيم حفص (hafs)، وتُعرض بترقيم المصحف المعروض (quran). ونصوص الختمة بلا تشكيل.
*/
const n = toArabicDigits;
const toNumber = (text) => parseInt(text.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), 10);

// مقدار دورة في المصحف المعروض: «الكهف ٩–٢٦»، ومقاديرها غير المتصلة مفصولة («الملك ١–١٥، التحريم ١–١٢»)
export const tadabburLabel = (quran, ranges) =>
  mergeRanges(ranges.map(([a, b]) => [a, b]))
    .map((r) => hifzLabel(quran, r))
    .join(t('، '));

// مقررات الدورة: «مقرر واحد في كل دورة» · «مقرر أو مقرران في كل دورة» · «٤–٥ مقررات في كل دورة»
export const perText = (min, max) =>
  t('{units} في كل دورة', {
    units: min === max ? unitsText(max) : max === 2 ? t('مقرر أو مقرران') : `${n(min)}–${n(max)} ${countNoun(max, UNITS)}`,
  });

// ---------- الإنشاء وتعديل الخطة ----------
export function TadabburForm({ quran, hafs, k, onDone, onCancel }) {
  const editing = !!k;
  const last = hafs.verses.length - 1;
  const nasStart = hafs.verses.findIndex((v) => v.s === 114);
  const fatihaEnd = hafs.verses.findIndex((v) => v.s === 2) - 1;
  // الافتراضي المصحف كله من الفاتحة إلى الناس (بقرار صاحب المشروع)
  const [dir, setDir] = useState(k?.dir ?? 'forward');
  const [start, setStart] = useState(k?.start ?? 0);
  const [end, setEnd] = useState(k?.end ?? last);
  const [mode, setMode] = useState(k?.mode ?? 'count');
  const [per, setPer] = useState(k?.per && PER_PRESETS.includes(k.per) ? k.per : DEFAULT_PER);
  const [customPer, setCustomPer] = useState(!!k?.per && !PER_PRESETS.includes(k.per));
  const [perDraft, setPerDraft] = useState(k?.per && !PER_PRESETS.includes(k.per) ? String(k.per) : '');
  const [months, setMonths] = useState(k?.months && MONTH_PRESETS.includes(k.months) ? k.months : DEFAULT_MONTHS);
  const [customMonths, setCustomMonths] = useState(!!k?.months && !MONTH_PRESETS.includes(k.months));
  const [monthsDraft, setMonthsDraft] = useState(k?.months && !MONTH_PRESETS.includes(k.months) ? String(k.months) : '');
  const [reminder, setReminderTime] = useState(k?.reminder ?? null);
  const [picking, setPicking] = useState(null); // 'start' | 'end'
  const [dirChanged, setDirChanged] = useState(false);
  const [modeChanged, setModeChanged] = useState(false);
  const steps = useSteps(planSteps('tadabbur', { withReminder: remindersAvailable() }), onCancel);

  const today = dayKey();
  const startDay = editing && k.lastDone === today ? addDays(today, 1) : today;
  const valid = validPlan(hafs, dir, start, end);
  const units = useMemo(() => (valid ? planUnits(hafs, dir, start, end) : []), [hafs, valid, dir, start, end]);
  const chosenPer = customPer ? (toNumber(perDraft) >= 1 ? Math.min(toNumber(perDraft), MAX_PER) : null) : per;
  const chosenMonths = customMonths ? (toNumber(monthsDraft) >= 1 ? Math.min(toNumber(monthsDraft), MAX_MONTHS) : null) : months;
  const amount = mode === 'count' ? { mode, per: chosenPer } : { mode, months: chosenMonths };
  const plan = useMemo(
    () => (editing ? previewEdit(hafs, k, amount, startDay) : valid ? previewTadabbur(hafs, { dir, start, end, ...amount }, startDay) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editing, hafs, k, valid, dir, start, end, mode, chosenPer, chosenMonths, startDay]
  );
  const ready = !!plan && plan.count > 0;
  const dates = ready && formatDates(addDays(startDay, plan.days - 1));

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
      const same = mode === k.mode && (mode === 'count' ? chosenPer === k.per : chosenMonths === k.months);
      const onlyReminder = same && reminder !== (k.reminder ?? null);
      if (!onlyReminder) editTadabbur(hafs, amount, today);
      setReminder('tadabbur', reminder);
      onDone(onlyReminder ? t('تم حفظ التذكير') : t('تم تعديل الخطة'));
    } else {
      startTadabbur(hafs, { dir, start, end, mode, per: chosenPer, months: chosenMonths, reminder }, today);
      onDone(null);
    }
  };
  const shownVerse = (h) => shownOf(quran, h)[0] ?? h;
  const range = t('من {a} إلى {b}', { a: hifzLabel(quran, [start, start]), b: hifzLabel(quran, [end, end]) });
  const amountText =
    mode === 'count'
      ? chosenPer
        ? t('{units} في كل دورة', { units: unitsText(chosenPer) })
        : '—'
      : chosenMonths
        ? t('في {months}', { months: monthsText(chosenMonths) })
        : '—';
  // أول مقرر في الخطة وآخرها: الختمة على المقررات كاملة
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
  const modeField = (
    <div className="khatma__segment" role="radiogroup" aria-label={t('طريقة التحديد')}>
      <button type="button" role="radio" aria-checked={mode === 'count'} onClick={() => switchMode('count')}>
        {t('مقدار كل دورة')}
      </button>
      <button type="button" role="radio" aria-checked={mode === 'months'} onClick={() => switchMode('months')}>
        {t('أختم في مدة')}
      </button>
    </div>
  );
  const perField = (
    <>
      <div className="khatma__chips" role="radiogroup" aria-label={t('المقررات في كل دورة')}>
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
        {MONTH_PRESETS.map((m) => (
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
            onChange={(e) => setMonthsDraft(e.target.value.replace(/[^0-9٠-٩]/g, '').slice(0, 2))}
            placeholder={`${n(1)}–${n(MAX_MONTHS)}`}
          />
        </label>
      )}
    </>
  );
  const amountField = mode === 'count' ? perField : monthsField;
  // عدد الدورات ومقررات كل دورة ويوم الختم بالتاريخين
  const preview = ready ? (
    <div className="khatma__summary" aria-live="polite">
      <p className="khatma__summaryMain">
        {t('{a}، {b}', {
          a: cyclesText(plan.count),
          b:
            mode === 'count'
              ? t('{units} في كل دورة', { units: unitsText(chosenPer) })
              : plan.max
                ? perText(plan.min, plan.max)
                : daysText(plan.days, n, true),
        })}
      </p>
      <p className="khatma__date">
        <span>{t('تختم يوم')}</span>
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
      document.body
    );

  // تعديل الخطة: شاشة واحدة (الطريقة والمقدار أو المدة والتذكير)، والنطاق كما هو
  if (editing) {
    const mid = k.step > 0 || (k.parts ?? []).length > 0;
    return (
      <div className="khatma">
        <section className="khatma__card tadabbur-form">
          <h3 className="khatma__title">{t('تعديل خطة التدبر')}</h3>
          <p className="khatma__hint">
            {mid ? t('يعاد تقسيم ما بقي دون أن يضيع ما تدبرته، وتكمل الدورة الحالية كما هي.') : t('يعاد تقسيم ما بقي دون أن يضيع ما تدبرته.')}
          </p>
          <div className="hifz__field">
            <span className="hifz__label">{t('طريقة التحديد')}</span>
            {modeField}
          </div>
          <div className="hifz__field">
            <span className="hifz__label">{mode === 'count' ? t('المقررات في كل دورة') : t('المدة')}</span>
            {amountField}
          </div>
          {preview}
          <ReminderField value={reminder} onChange={setReminderTime} label={t('تدبر اليوم')} />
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
      question: t('بأي اتجاه تتدبر؟'),
      hint: t('اختر ترتيب السور في ختمتك.'),
      body: dirField,
      primary: { label: steps.nextLabel(dirChanged), onClick: () => (setDirChanged(false), steps.next(dirChanged)) },
    },
    range: {
      question: t('ما الذي تتدبره؟'),
      hint: t('اختر آية البداية وآية النهاية. والختمة على مقررات الأسابيع كاملة، فلا يقطع مقرر.'),
      body: rangeField,
      primary: { ...next, disabled: !valid },
    },
    mode: {
      question: t('كيف تحدد ختمتك؟'),
      hint: t('بعدد المقررات في كل دورة، أو بمدة تختم فيها. والدورة ثلاثة أيام: التفسير ومعاني الكلمات، ثم الفوائد، ثم العمل بالآيات.'),
      body: modeField,
      primary: { label: steps.nextLabel(modeChanged), onClick: () => (setModeChanged(false), steps.next(modeChanged)) },
    },
    amount:
      mode === 'count'
        ? { question: t('كم مقررا في كل دورة؟'), hint: t('المقرر مقطع في موضوع واحد، من ١٠ إلى ٢٥ سطرا تقريبا.'), body: perField }
        : { question: t('في كم تختم؟'), hint: t('تقسم المقررات على الدورات بالتساوي، فيظهر لك ما في كل دورة.'), body: monthsField },
    reminder: {
      question: t('هل تريد تذكيرا يوميا؟'),
      hint: t('يصلك إشعار في الوقت الذي تختاره، إلا إذا أتممت تدبر اليوم قبله.'),
      body: <ReminderField bare value={reminder} onChange={setReminderTime} label={t('تدبر اليوم')} />,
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
              { step: 'mode', label: t('طريقة التحديد'), value: mode === 'count' ? t('مقدار كل دورة') : t('أختم في مدة') },
              { step: 'amount', label: mode === 'count' ? t('المقدار') : t('المدة'), value: amountText },
              remindersAvailable() && { step: 'reminder', label: t('التذكير اليومي'), value: isTime(reminder) ? timeText(reminder) : t('بلا تذكير') },
            ].filter(Boolean)}
          />
          {preview}
        </>
      ),
      primary: { label: t('ابدأ ختمة التدبر'), disabled: !ready, onClick: submit },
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
    <StepCard title={t('ختمة تدبر جديدة')} steps={steps} question={step.question} hint={step.hint} primary={step.primary ?? next} className="tadabbur-form" after={picker}>
      {step.body}
    </StepCard>
  );
}

// إتمام مهمة من يوم الدورة (من البطاقة أو من صفحة اليوم): part 'tafsir' · 'meanings' · 'fawaid' · 'actions'
export function finishTadabburPart(hafs, part, onToast) {
  const result = completeTadabbur(hafs, part);
  if (result === 'part') onToast(part === 'tafsir' ? t('أحسنت، بقيت معاني الكلمات') : t('أحسنت، بقي التفسير'));
  else if (result === 'day') onToast(t('أحسنت، تم تسجيل تدبر اليوم'));
  else if (result === 'cycle') onToast(t('أحسنت، أتممت الدورة'));
  else if (result === 'finished') onToast(t('أتممت ختمة التدبر، تقبل الله منك'));
}

// ---------- أثناء الختمة ----------
export function TadabburCard({ quran, hafs, k, onOpen, onEdit, onToast, doneCount }) {
  const today = dayKey();
  const s = tadabburState(hafs, k, today);
  const [confirm, setConfirm] = useState(false);
  const dates = formatDates(s.end);
  const status = s.behind
    ? { text: t('متأخر عن الخطة {days}', { days: daysText(s.behind, n) }), kind: 'behind' }
    : s.ahead
      ? { text: t('متقدم على الخطة {days}', { days: daysText(s.ahead, n) }), kind: 'ahead' }
      : s.doneToday
        ? { text: t('أتممت تدبر اليوم ✓'), kind: 'done' }
        : { text: t('على الخطة'), kind: 'on' };
  const check = (part) => () => withUndo(onToast, (toast) => finishTadabburPart(hafs, part, toast));
  const task = (part, title, label, sub) => (
    <Task
      key={part}
      title={title}
      sub={sub}
      done={s.parts.includes(part)}
      action={{ label, onClick: () => onOpen(part) }}
      onCheck={check(part)}
    />
  );

  return (
    <div className="khatma">
      <section className="khatma__card tadabbur-card">
        <CardHead
          title={t('ختمة التدبر')}
          noun={t('الدورة')}
          index={s.index}
          total={s.total}
          percent={s.percent}
          label={t('تقدم ختمة التدبر')}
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
          {s.doneToday && <Task title={t('تدبر اليوم')} done />}
          {s.day === 'study' && [
            task('tafsir', t('التفسير'), t('اقرأ'), t('اقرأ تفسير آيات المقدار')),
            task('meanings', t('معاني الكلمات'), t('تسميع'), t('احفظ معاني الكلمات ثم اختبر حفظك لها بالتسميع')),
          ]}
          {s.day === 'fawaid' && task('fawaid', t('الفوائد'), t('اقرأ'), t('اقرأ فوائد الآيات'))}
          {s.day === 'actions' && task('actions', t('العمل بالآيات'), t('اقرأ'), t('اقرأ التوجيهات واعمل بها'))}
        </ul>
        <Details>
          <p className="khatma__date">
            <span>{t('ختم التدبر المتوقع')}</span>
            <strong>{dates.gregorian}</strong>
            <strong>{dates.hijri}</strong>
          </p>
          <ReminderLine time={k.reminder} />
          {doneCount > 0 && <p className="khatma__count">{t('أتممت قبلها {count} تدبر', { count: countText(doneCount, KHATMAS, n) })}</p>}
          <AmalLogButton quran={quran} onToast={onToast} className="khatma__btn amal__cardbtn" />
          <DetailsFooter
            confirm={confirm}
            setConfirm={setConfirm}
            onEdit={onEdit}
            onRemove={removeTadabbur}
            question={t('حذف ختمة التدبر وكل تقدمها؟')}
          />
        </Details>
      </section>
    </div>
  );
}

// ---------- بعد الختم ----------
export function TadabburFinished({ hafs, date, doneCount }) {
  const dates = formatDates(date);
  return (
    <div className="khatma">
      <section className="khatma__card khatma__card--done tadabbur-card">
        <h3 className="khatma__title">{t('أتممت ختمة التدبر')}</h3>
        <p className="khatma__hint">{t('تقبل الله منك، وجعلك من أهل القرآن العاملين به.')}</p>
        <p className="khatma__date">
          <span>{t('ختمت التدبر يوم')}</span>
          <strong>{dates.gregorian}</strong>
          <strong>{dates.hijri}</strong>
        </p>
        <p className="khatma__progress">{t('أتممت {count} تدبر في هذا التطبيق', { count: countText(doneCount, KHATMAS, n) })}</p>
        <div className="khatma__actions">
          <button type="button" className="khatma__btn khatma__btn--primary" onClick={() => restartTadabbur(hafs)}>
            {t('ابدأ ختمة تدبر جديدة')}
          </button>
        </div>
      </section>
    </div>
  );
}
