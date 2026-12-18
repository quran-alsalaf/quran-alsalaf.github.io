import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import RangePicker from './RangePicker.jsx';
import { toArabicDigits } from '../data/quran.js';
import { verseLabel } from '../lib/study.js';
import { hafsOf, shownOf } from '../lib/verseMap.js';
import { dayKey, addDays, daysText, formatDates, setReminder } from '../lib/khatma.js';
import ReminderField, { ReminderLine } from './ReminderField.jsx';
import { StepCard, SummaryRows, useSteps } from './PlanSteps.jsx';
import { planSteps } from '../lib/planSteps.js';
import { isTime, remindersAvailable, timeText } from '../lib/reminders.js';
import { CardHead, Details, DetailsFooter, Task, withUndo } from './KhatmaTasks.jsx';
import {
  DEFAULT_LINES,
  DEFAULT_MONTHS,
  DEFAULT_NEAR,
  FAR_NAMES,
  FAR_UNITS,
  LINE_PRESETS,
  LINES,
  MAX_LINES,
  MAX_MONTHS,
  MAX_NEAR,
  MONTH_PRESETS,
  NEAR_PRESETS,
  approxLinesText,
  beforeRanges,
  completeHifz,
  completeReview,
  dismissHint,
  durationDays,
  editHifz,
  hifzState,
  linesForDays,
  linesOf,
  linesText,
  memorizedText,
  monthsText,
  readHifz,
  removeHifz,
  splitHifz,
  startHifz,
  suggestFar,
  validPlan,
  wirdsText,
} from '../lib/hifz.js';
import { countText, KHATMAS } from '../lib/count.js';
import { t } from '../lib/i18n.js';
import './Khatma.css';

/*
  ختمة الحفظ في تبويب «الختمة» (٢٠٢٦-١١-١٦) — المنطق في src/lib/hifz.js.
  • HifzForm: الإنشاء خطوات (الجزء ٢، PlanSteps.jsx: الاتجاه، والبداية والنهاية و«لا أراجع ما قبل البداية»،
    وطريقة التحديد (٢٠٢٦-١٢-٠٩: «مقدار كل يوم» أو «أختم في مدة»)، والحفظ اليومي بالأسطر أو المدة بالأشهر،
    والمراجعتان، والتذكير، ثم الملخص) وتعديل الخطة شاشة واحدة (طريقة التحديد والحفظ اليومي والمراجعتان وحدها).
  • HifzCard: التقدّم والمحفوظ، وخطوات اليوم الثلاث أسطرًا: المراجعة البعيدة، والمراجعة القريبة، وحفظ الورد. لكل
    خطوة زرّ يفتح صفحتها (HifzPage) ودائرة تسجّلها لمن سمّع على شيخ أو من مصحف ورقي (ومعها «تراجع»)، و✓ إذا
    أُتمّت اليوم؛ ثم «التفاصيل» المطوية (KhatmaTasks.jsx).
  • HifzFinished: بعد الختم.
  الخطة بترقيم حفص (hafs)، وتُعرض بترقيم المصحف المعروض (quran) — في ورش بما يقابلها.
*/
const n = toArabicDigits;
const toNumber = (text) =>
  parseInt(
    text.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)),
    10,
  );

// اسم مقدار بترقيم حفص [a, b] في المصحف المعروض: «الملك ١–١٥» أو «النصر ١ – الناس ٦»
export function hifzLabel(quran, [a, b]) {
  const first = shownOf(quran, a)[0] ?? a;
  const last = shownOf(quran, b).at(-1) ?? b;
  return verseLabel(quran, [first, last]);
}

// ---------- الإنشاء وتعديل الخطة ----------
export function HifzForm({ quran, hafs, k, onDone, onCancel }) {
  const editing = !!k;
  const last = hafs.verses.length - 1;
  const nasStart = hafs.verses.findIndex((v) => v.s === 114);
  const fatihaEnd = hafs.verses.findIndex((v) => v.s === 2) - 1;
  const [dir, setDir] = useState(k?.dir ?? 'forward');
  const [start, setStart] = useState(k?.start ?? 0);
  const [end, setEnd] = useState(k?.end ?? last);
  const [known, setKnown] = useState(k?.known ?? true);
  // الحفظ اليومي بالأسطر (ومن كانت خطته بالمدة يبدأ من الافتراضي إن انتقل إلى «مقدار كل يوم»)
  const byLines = k && !k.months ? k : null;
  const [lines, setLines] = useState(byLines?.lines ?? DEFAULT_LINES);
  const [customLines, setCustomLines] = useState(!!byLines && !LINE_PRESETS.includes(byLines.lines));
  const [linesDraft, setLinesDraft] = useState(byLines && !LINE_PRESETS.includes(byLines.lines) ? String(byLines.lines) : '');
  // طريقة التحديد: 'lines' مقدار كل يوم، أو 'months' أختم في مدة (فيُحسب الحفظ اليومي منها)
  const [mode, setMode] = useState(k?.months ? 'months' : 'lines');
  const [modeChanged, setModeChanged] = useState(false);
  const [months, setMonths] = useState(k?.months && MONTH_PRESETS.includes(k.months) ? k.months : DEFAULT_MONTHS);
  const [customMonths, setCustomMonths] = useState(!!k?.months && !MONTH_PRESETS.includes(k.months));
  const [monthsDraft, setMonthsDraft] = useState(k?.months && !MONTH_PRESETS.includes(k.months) ? String(k.months) : '');
  const [near, setNear] = useState(k?.near ?? DEFAULT_NEAR);
  const [customNear, setCustomNear] = useState(!!k && !NEAR_PRESETS.includes(k.near));
  const [nearDraft, setNearDraft] = useState(k && !NEAR_PRESETS.includes(k.near) ? String(k.near) : '');
  const [far, setFar] = useState(k?.far ?? null); // null: المقترح
  const [picking, setPicking] = useState(null); // 'start' | 'end'
  const [reminder, setReminderTime] = useState(k?.reminder ?? null);
  const [dirChanged, setDirChanged] = useState(false);
  const steps = useSteps(planSteps('hifz', { withReminder: remindersAvailable() }), onCancel);

  const switchDir = (d) => {
    if (d === dir) return;
    setDir(d);
    setDirChanged(true);
    setStart(d === 'forward' ? 0 : nasStart);
    setEnd(d === 'forward' ? last : fatihaEnd);
  };

  const valid = validPlan(hafs, dir, start, end);
  const before = valid ? beforeRanges(hafs, dir, start) : [];
  const suggested = suggestFar(hafs, editing ? [] : known ? before : []);
  const farChosen = far ?? suggested;
  const typedLines = customLines ? (toNumber(linesDraft) >= 1 ? Math.min(toNumber(linesDraft), MAX_LINES) : null) : lines;
  const chosenMonths = customMonths ? (toNumber(monthsDraft) >= 1 ? Math.min(toNumber(monthsDraft), MAX_MONTHS) : null) : months;
  const typedNear = toNumber(nearDraft);
  const chosenNear = customNear ? (typedNear >= 0 ? Math.min(typedNear, MAX_NEAR) : null) : near;
  const today = dayKey();
  const from = editing ? k.next : start;
  const startDay = editing && k.lastDone === today ? addDays(today, 1) : today;
  // بالمدة: أقل حفظ يومي يختم ما بقي في أيامها (null إن زاد على الحد الأعلى: المدة قصيرة)
  const monthLines = useMemo(
    () => (mode === 'months' && valid && chosenMonths ? linesForDays(hafs, dir, from, end, durationDays(startDay, chosenMonths)) : null),
    [mode, hafs, valid, dir, from, end, startDay, chosenMonths],
  );
  const chosenLines = mode === 'months' ? monthLines : typedLines;
  const wirds = useMemo(
    () => (valid && chosenLines ? splitHifz(hafs, dir, from, end, chosenLines) : []),
    [hafs, valid, dir, from, end, chosenLines],
  );
  const ready = valid && chosenLines && chosenNear != null && wirds.length > 0;
  const tooShort = mode === 'months' && valid && chosenMonths && !monthLines;
  const dates = ready && formatDates(addDays(startDay, wirds.length - 1));

  const pick = (v) => {
    const keys = hafsOf(quran, v);
    if (picking === 'start') setStart(keys[0]);
    else setEnd(keys.at(-1));
    setPicking(null);
  };
  const submit = () => {
    const plan = { lines: chosenLines, months: mode === 'months' ? chosenMonths : null, near: chosenNear, far: farChosen };
    // تغيير التذكير وحده لا يعيد تقسيم الخطة (وبالمدة: المدة نفسها، والحفظ اليومي المحسوب منها يبقى كما كان)
    const samePlan =
      editing &&
      (plan.months ? plan.months === k.months : !k.months && plan.lines === k.lines) &&
      plan.near === k.near &&
      plan.far === k.far;
    const onlyReminder = samePlan && reminder !== (k.reminder ?? null);
    if (editing) {
      if (!onlyReminder) editHifz(plan, today);
      setReminder('hifz', reminder);
    } else startHifz({ ...plan, dir, start, end, known: before.length ? known : true, reminder }, today);
    onDone(onlyReminder ? t('تم حفظ التذكير') : editing ? t('تم تعديل الخطة') : null);
  };
  const shownVerse = (h) => shownOf(quran, h)[0] ?? h;
  const nearText = (p) => (p === 0 ? t('بلا') : p === 1 ? t('ورد واحد') : t('آخر {wirds}', { wirds: wirdsText(p, false) }));

  const switchMode = (m) => {
    if (m === mode) return;
    setMode(m);
    setModeChanged(true);
  };
  // الحقول: كلٌّ خطوة في الإنشاء، وتجتمع في «تعديل الخطة». و«label» اسم الحقل (null في الخطوة: سؤالها اسمه)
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
        <button
          type="button"
          className="hifz__pick"
          onClick={() => setPicking('end')}
          aria-label={t('النهاية: {v}', { v: hifzLabel(quran, [end, end]) })}
        >
          <span>{t('النهاية')}</span>
          <strong>{hifzLabel(quran, [end, end])}</strong>
        </button>
      </div>

      {!valid && (
        <p className="hifz__error" role="alert">
          {dir === 'forward' ? t('النهاية قبل البداية. اختر نهاية بعدها.') : t('في هذا الاتجاه تكون سورة النهاية قبل سورة البداية.')}
        </p>
      )}
      {valid && before.length > 0 && (
        <label className="hifz__check">
          <input type="checkbox" checked={!known} onChange={(e) => setKnown(!e.target.checked)} />
          <span>{t('لا أراجع ما قبل البداية')}</span>
        </label>
      )}
    </>
  );
  const linesField = (label) => (
    <div className="hifz__field">
      {label && <span className="hifz__label">{label}</span>}
      <div className="khatma__chips" role="radiogroup" aria-label={t('الحفظ اليومي')}>
        {LINE_PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={!customLines && lines === p}
            onClick={() => {
              setCustomLines(false);
              setLines(p);
            }}
          >
            {linesText(p)}
          </button>
        ))}
        <button type="button" role="radio" aria-checked={customLines} onClick={() => setCustomLines(true)}>
          {t('عدد آخر')}
        </button>
      </div>
      {customLines && (
        <label className="khatma__custom">
          <span>{t('عدد الأسطر يوميا')}</span>
          <input
            type="text"
            inputMode="numeric"
            autoFocus
            value={linesDraft}
            onChange={(e) => setLinesDraft(e.target.value.replace(/[^0-9٠-٩]/g, '').slice(0, 3))}
            placeholder={`${n(1)}–${n(MAX_LINES)}`}
          />
        </label>
      )}
    </div>
  );
  const modeField = (
    <div className="khatma__segment" role="radiogroup" aria-label={t('طريقة التحديد')}>
      <button type="button" role="radio" aria-checked={mode === 'lines'} onClick={() => switchMode('lines')}>
        {t('مقدار كل يوم')}
      </button>
      <button type="button" role="radio" aria-checked={mode === 'months'} onClick={() => switchMode('months')}>
        {t('أختم في مدة')}
      </button>
    </div>
  );
  const monthsField = (label) => (
    <div className="hifz__field">
      {label && <span className="hifz__label">{label}</span>}
      <div className="khatma__chips" role="radiogroup" aria-label={t('المدة')}>
        {MONTH_PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={!customMonths && months === p}
            onClick={() => {
              setCustomMonths(false);
              setMonths(p);
            }}
          >
            {monthsText(p)}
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
    </div>
  );
  // الحفظ اليومي: بالأسطر، أو المدة بحسب طريقة التحديد
  const amountField = (label) => (mode === 'months' ? monthsField(label && t('المدة')) : linesField(label));
  const dailyText = (l) => (mode === 'months' ? approxLinesText(l) : linesText(l));
  const nearField = (label) => (
    <div className="hifz__field">
      {label && <span className="hifz__label">{label}</span>}
      <div className="khatma__chips" role="radiogroup" aria-label={t('المراجعة القريبة')}>
        {NEAR_PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={!customNear && near === p}
            onClick={() => {
              setCustomNear(false);
              setNear(p);
            }}
          >
            {nearText(p)}
          </button>
        ))}
        <button type="button" role="radio" aria-checked={customNear} onClick={() => setCustomNear(true)}>
          {t('عدد آخر')}
        </button>
      </div>
      {customNear && (
        <label className="khatma__custom">
          <span>{t('عدد الأوراد')}</span>
          <input
            type="text"
            inputMode="numeric"
            autoFocus
            value={nearDraft}
            onChange={(e) => setNearDraft(e.target.value.replace(/[^0-9٠-٩]/g, '').slice(0, 2))}
            placeholder={`${n(0)}–${n(MAX_NEAR)}`}
          />
        </label>
      )}
    </div>
  );
  const farField = (label) => (
    <div className="hifz__field">
      {label && <span className="hifz__label">{label}</span>}
      <div className="khatma__chips" role="radiogroup" aria-label={t('المراجعة البعيدة')}>
        {FAR_UNITS.map((u) => (
          <button key={u} type="button" role="radio" aria-checked={farChosen === u} onClick={() => setFar(u)}>
            {t(FAR_NAMES[u])}
            {!editing && u === suggested ? ` ${t('(مقترح)')}` : ''}
          </button>
        ))}
      </div>
      {/* بلا جملة «تحفظ الآن أقل/أكثر من نصف القرآن، فيقترح…» (أزيلت بطلب صاحب المشروع ٢٠٢٦-١١-٢٠): يكفي «(مقترح)» */}
    </div>
  );
  // عدد الأوراد والحفظ اليومي ويوم الختم بالتاريخين
  const preview = ready ? (
    <div className="khatma__summary" aria-live="polite">
      <p className="khatma__summaryMain">
        {t('{a}، {b} يوميا', { a: wirdsText(wirds.length), b: dailyText(chosenLines) })}
      </p>
      <p className="khatma__date">
        <span>{t('تختم الحفظ يوم')}</span>
        <strong>{dates.gregorian}</strong>
        <strong>{dates.hijri}</strong>
      </p>
    </div>
  ) : (
    valid && (
      <p className="khatma__summary khatma__summary--empty">
        {tooShort ? t('المدة قصيرة: يزيد الحفظ فيها على {lines} كل يوم. اختر مدة أطول.', { lines: linesText(MAX_LINES) }) : t('اكتب عددا صحيحا')}
      </p>
    )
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

  // تعديل الخطة: شاشة واحدة كما كان (الحفظ اليومي والمراجعتان والتذكير)
  if (editing) {
    return (
      <div className="khatma">
        <section className="khatma__card hifz-form">
          <h3 className="khatma__title">{t('تعديل خطة الحفظ')}</h3>
          <div className="hifz__field">
            <span className="hifz__label">{t('طريقة التحديد')}</span>
            {modeField}
          </div>
          {amountField(t('الحفظ اليومي'))}
          {nearField(t('المراجعة القريبة قبل الحفظ'))}
          {farField(t('المراجعة البعيدة كل يوم'))}
          {preview}
          <ReminderField value={reminder} onChange={setReminderTime} label={t('خطوات اليوم')} />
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

  // الإنشاء خطوات (الجزء ٢؛ والنوع قبلها في شاشة «ختمة جديدة»): الاتجاه ← البداية والنهاية ← طريقة التحديد ←
  // الحفظ اليومي أو المدة ← المراجعة القريبة ←
  // المراجعة البعيدة ← التذكير ← الملخص و«ابدأ»
  const next = { label: steps.nextLabel(), onClick: () => steps.next() };
  const range = t('من {a} إلى {b}', { a: hifzLabel(quran, [start, start]), b: hifzLabel(quran, [end, end]) });
  const step = {
    dir: {
      question: t('بأي اتجاه تحفظ؟'),
      hint: t('اختر ترتيب السور في حفظك.'),
      body: dirField,
      // تغيير الاتجاه يعيد البداية والنهاية، فمن الملخص تمرّ بهما قبل الرجوع إليه
      primary: { label: steps.nextLabel(dirChanged), onClick: () => (setDirChanged(false), steps.next(dirChanged)) },
    },
    range: {
      question: t('من أين تبدأ؟ وأين تنتهي؟'),
      hint: t('اختر آية البداية وآية النهاية. وما قبل البداية تراجعه على أنه محفوظ، إلا إذا اخترت ألا تراجعه.'),
      body: rangeField,
      primary: { ...next, disabled: !valid },
    },
    mode: {
      question: t('كيف تحدد حفظك؟'),
      hint: t('بمقدار تحفظه كل يوم، أو بمدة تختم فيها فيحسب لك حفظ كل يوم.'),
      body: modeField,
      // تغيير الطريقة يغيّر الخطوة التالية (الأسطر أو المدة)، فمن الملخص تمرّ بها قبل الرجوع إليه
      primary: { label: steps.nextLabel(modeChanged), onClick: () => (setModeChanged(false), steps.next(modeChanged)) },
    },
    lines:
      mode === 'months'
        ? {
            question: t('في كم تختم الحفظ؟'),
            hint: t('يقسم ما تحفظه على المدة، فيظهر لك حفظ كل يوم ويوم الختم.'),
            body: (
              <>
                {monthsField(null)}
                {preview}
              </>
            ),
            primary: { ...next, disabled: !ready },
          }
        : {
            question: t('كم تحفظ كل يوم؟'),
            hint: t('بأسطر صفحة المصحف، وتظهر لك مدة الختمة ويوم ختمها.'),
            body: (
              <>
                {linesField(null)}
                {preview}
              </>
            ),
            primary: { ...next, disabled: !chosenLines || !ready },
          },
    near: {
      question: t('كم تراجع من آخر ما حفظت؟'),
      hint: t('المراجعة القريبة: تراجع آخر الأوراد التي حفظتها قبل أن تحفظ ورد اليوم.'),
      body: nearField(null),
      primary: { ...next, disabled: chosenNear == null },
    },
    far: {
      question: t('كم تراجع كل يوم من محفوظك القديم؟'),
      hint: t('المراجعة البعيدة: تبدأ من أول محفوظك، وتعود إليه كلما وصلت إلى ما تحفظه الآن.'),
      body: farField(null),
    },
    reminder: {
      question: t('هل تريد تذكيرا يوميا؟'),
      hint: t('يصلك إشعار في الوقت الذي تختاره، إلا إذا أتممت خطوات اليوم قبله.'),
      body: <ReminderField bare value={reminder} onChange={setReminderTime} label={t('خطوات اليوم')} />,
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
              {
                step: 'range',
                label: t('البداية والنهاية'),
                value: range,
                note: before.length > 0 && !known ? t('لا تراجع ما قبل البداية') : null,
              },
              { step: 'mode', label: t('طريقة التحديد'), value: mode === 'months' ? t('أختم في مدة') : t('مقدار كل يوم') },
              mode === 'months'
                ? {
                    step: 'lines',
                    label: t('المدة'),
                    value: chosenMonths && chosenLines ? t('{a}، {b} يوميا', { a: monthsText(chosenMonths), b: approxLinesText(chosenLines) }) : '—',
                  }
                : { step: 'lines', label: t('الحفظ اليومي'), value: chosenLines ? t('{lines} يوميا', { lines: linesText(chosenLines) }) : '—' },
              { step: 'near', label: t('المراجعة القريبة'), value: chosenNear == null ? '—' : nearText(chosenNear) },
              {
                step: 'far',
                label: t('المراجعة البعيدة'),
                value: t('{unit} كل يوم', { unit: t(FAR_NAMES[farChosen]) }) + (farChosen === suggested ? ` ${t('(مقترح)')}` : ''),
              },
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
      primary: { label: t('ابدأ ختمة الحفظ'), disabled: !ready, onClick: submit },
    },
  }[steps.id];

  return (
    <StepCard
      title={t('ختمة حفظ جديدة')}
      steps={steps}
      question={step.question}
      hint={step.hint}
      primary={step.primary ?? next}
      className="hifz-form"
      after={picker}
    >
      {step.body}
    </StepCard>
  );
}

// إتمام حفظ الورد (من البطاقة أو من صفحته)، ومعه التنبيه إن بقيت مراجعة اليوم (بطلب صاحب المشروع:
// من يهمل المراجعة ويكتفي بتسجيل الحفظ يُنبَّه إلى أهميتها)
export function finishHifz(hafs, onToast) {
  const k = readState(hafs);
  const result = completeHifz(hafs);
  if (result === 'finished') onToast(t('أتممت ختمة الحفظ، تقبل الله منك'));
  else if (result === 'next') {
    const missed = k && ((k.far && !k.farDone) || (k.near.length > 0 && !k.nearDone));
    onToast(missed ? t('سجل حفظ الورد. لا تترك المراجعة، فبها يثبت الحفظ') : t('أحسنت، سجل حفظ الورد'));
  }
  return result;
}
const readState = (hafs) => {
  const k = readHifz();
  return k && !k.finished ? hifzState(hafs, k) : null;
};

export function finishReview(hafs, kind, onToast) {
  completeReview(hafs, kind);
  onToast(kind === 'far' ? t('أحسنت، تمت المراجعة البعيدة') : t('أحسنت، تمت المراجعة القريبة'));
}

// ---------- أثناء الختمة ----------
// البطاقة (تنسيق ٢٠٢٦-١١-٢٠): الرأس (التقدّم والحالة والمحفوظ)، ثم التنبيهات، ثم خطوات اليوم الثلاث أسطرًا — لكلٍّ
// دائرة تسجّلها (ومعها «تراجع») وزرّ يفتح صفحتها — ثم «التفاصيل» المطوية
export function HifzCard({ quran, hafs, k, onOpen, onEdit, onToast, doneCount }) {
  const today = dayKey();
  const s = hifzState(hafs, k, today);
  const [confirm, setConfirm] = useState(false);
  const dates = formatDates(s.end);
  const status = s.behind
    ? { text: t('متأخر عن الخطة {days}', { days: daysText(s.behind, n) }), kind: 'behind' }
    : s.ahead
      ? { text: t('متقدم على الخطة {days}', { days: daysText(s.ahead, n) }), kind: 'ahead' }
      : s.doneToday
        ? { text: t('أتممت حفظ اليوم ✓'), kind: 'done' }
        : { text: t('على الخطة'), kind: 'on' };
  const nearLabel = s.near.length ? hifzLabel(quran, [Math.min(...s.near.map((r) => r[0])), Math.max(...s.near.map((r) => r[1]))]) : null;
  const lastLearned = s.doneToday ? (k.recent ?? []).at(-1) : null;
  const record = (fn) => () => withUndo(onToast, fn);

  return (
    <div className="khatma">
      <section className="khatma__card hifz-card">
        <CardHead
          title={t('ختمة الحفظ')}
          index={s.index}
          total={s.total}
          percent={s.percent}
          label={t('تقدم ختمة الحفظ')}
          status={status}
          extra={t('تحفظ الآن {amount}', { amount: memorizedText(hafs, s.memorized) })}
        />

        {s.suggest && (
          <div className="hifz__note" role="note">
            <p>{t('تجاوز حفظك نصف القرآن، فيقترح أن تزيد المراجعة البعيدة إلى جزء كل يوم.')}</p>
            <div className="hifz__noteActions">
              <button
                type="button"
                className="khatma__link"
                onClick={() => {
                  editHifz({ lines: k.lines, near: k.near, far: 'juz' }, today);
                  onToast(t('صارت المراجعة البعيدة جزءا كل يوم'));
                }}
              >
                {t('اجعلها جزءا')}
              </button>
              <button type="button" className="khatma__link" onClick={() => dismissHint('juz')}>
                {t('ليس الآن')}
              </button>
            </div>
          </div>
        )}
        {s.neglected && !s.farDone && (
          <p className="hifz__note hifz__note--warn" role="note">
            {t('لم تراجع منذ {days}. المراجعة تثبت الحفظ، فلا تتركها.', { days: daysText(s.idleDays, n) })}
          </p>
        )}

        <ul className="tasks">
          <Task
            title={t('المراجعة البعيدة')}
            done={s.farDone}
            detail={s.farDone ? null : s.far ? s.far.name : t('لا محفوظ للمراجعة بعد')}
            sub={!s.farDone && s.far && s.far.ranges.length ? hifzLabel(quran, [s.far.ranges[0][0], s.far.ranges.at(-1)[1]]) : null}
            action={s.far ? { label: t('راجع'), onClick: () => onOpen('far') } : null}
            onCheck={s.far ? record((toast) => finishReview(hafs, 'far', toast)) : null}
          />
          {k.near > 0 && (
            <Task
              title={t('المراجعة القريبة')}
              done={s.nearDone}
              detail={
                s.nearDone
                  ? null
                  : s.near.length
                    ? k.near === 1
                      ? t('الورد السابق')
                      : t('آخر {wirds}', { wirds: wirdsText(Math.min(k.near, s.near.length), false) })
                    : t('تبدأ بعد أول ورد تحفظه')
              }
              sub={s.nearDone ? null : nearLabel}
              action={s.near.length ? { label: t('تسميع'), onClick: () => onOpen('near') } : null}
              onCheck={s.near.length ? record((toast) => finishReview(hafs, 'near', toast)) : null}
            />
          )}
          {s.doneToday && <Task title={t('حفظ اليوم')} done detail={lastLearned ? hifzLabel(quran, lastLearned) : null} />}
          <Task
            title={s.doneToday ? t('الورد التالي') : t('حفظ اليوم')}
            detail={hifzLabel(quran, s.current)}
            sub={countText(Math.max(1, Math.round(linesOf(hafs, s.current[0], s.current[1]))), LINES, n, true)}
            action={{ label: t('احفظ'), onClick: () => onOpen('learn') }}
            onCheck={record((toast) => finishHifz(hafs, toast))}
          />
        </ul>

        <Details>
          <p className="khatma__date">
            <span>{t('ختم الحفظ المتوقع')}</span>
            <strong>{dates.gregorian}</strong>
            <strong>{dates.hijri}</strong>
          </p>
          <ReminderLine time={k.reminder} />
          {doneCount > 0 && <p className="khatma__count">{t('أتممت قبلها {count} حفظ', { count: countText(doneCount, KHATMAS, n) })}</p>}
          <DetailsFooter
            confirm={confirm}
            setConfirm={setConfirm}
            onEdit={onEdit}
            onRemove={removeHifz}
            question={t('حذف ختمة الحفظ وكل تقدمها؟')}
          />
        </Details>
      </section>
    </div>
  );
}

// ---------- بعد الختم ----------
export function HifzFinished({ date, doneCount }) {
  const dates = formatDates(date);
  return (
    <div className="khatma">
      <section className="khatma__card khatma__card--done hifz-card">
        <h3 className="khatma__title">{t('أتممت ختمة الحفظ')}</h3>
        <p className="khatma__hint">{t('تقبل الله منك، وجعلك من أهل القرآن الذين هم أهل الله وخاصته.')}</p>
        <p className="khatma__date">
          <span>{t('ختمت الحفظ يوم')}</span>
          <strong>{dates.gregorian}</strong>
          <strong>{dates.hijri}</strong>
        </p>
        <p className="khatma__progress">{t('أتممت {count} حفظ في هذا التطبيق', { count: countText(doneCount, KHATMAS, n) })}</p>
        <div className="khatma__actions">
          <button type="button" className="khatma__btn khatma__btn--primary" onClick={removeHifz}>
            {t('ابدأ ختمة حفظ جديدة')}
          </button>
        </div>
      </section>
    </div>
  );
}
