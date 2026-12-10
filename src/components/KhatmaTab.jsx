import { useState } from 'react';
import { suraName, toArabicDigits } from '../data/quran.js';
import { pageVerses } from '../lib/study.js';
import {
  DAY_PRESETS,
  DEFAULT_PLAN,
  PAGE_PRESETS,
  completeWird,
  dayKey,
  addDays,
  daysText,
  editWird,
  formatDates,
  pagesText,
  previewPlan,
  removeWird,
  setReminder,
  startWird,
  useKhatma,
  wirdState,
} from '../lib/khatma.js';
import { FIRST_PAGE, LAST_PAGE } from '../lib/position.js';
import { countNoun, countText, KHATMAS, PAGES } from '../lib/count.js';
import { HifzCard, HifzFinished, HifzForm } from './HifzTab.jsx';
import { ReviewCard, ReviewFinished, ReviewForm } from './ReviewTab.jsx';
import { TadabburCard, TadabburFinished, TadabburForm } from './TadabburTab.jsx';
import { HifzTadabburCard, HifzTadabburFinished, HifzTadabburForm } from './HifzTadabburTab.jsx';
import ReminderField, { ReminderLine } from './ReminderField.jsx';
import { StepCard, SummaryRows, useSteps } from './PlanSteps.jsx';
import KhatmaChooser from './KhatmaChooser.jsx';
import { availability, canAdd } from '../lib/khatmaTypes.js';
import { planSteps } from '../lib/planSteps.js';
import { isTime, remindersAvailable, timeText } from '../lib/reminders.js';
import { CardHead, Details, DetailsFooter, Task, withUndo } from './KhatmaTasks.jsx';
import { t } from '../lib/i18n.js';
import './Khatma.css';

/*
  تبويب «الختمة» في القائمة اليمنى (٢٠٢٦-١١-١٢): ختمة الورد اليومي (src/lib/khatma.js)، وختمة الحفظ
  (٢٠٢٦-١١-١٦، HifzTab.jsx). ومن كل نوع واحدة، وما يجتمع منها في src/lib/khatmaTypes.js.
  • شاشة «ختمة جديدة» (٢٠٢٦-١٢-٠٩، KhatmaChooser.jsx): بلا ختمة هي أول ما يظهر، ومع ختمات يفتحها زرّ
    «إضافة ختمة» تحت البطاقات (ويختفي إذا لم تبقَ ختمة تُضاف).
  • الإنشاء خطوات (الجزء ٢، PlanSteps.jsx) — بالأيام أو بالصفحات يوميا، ويظهر المقابل ويوم الختم
    تحت العدد وفي الملخص قبل «ابدأ».
  • أثناء الختمة (تنسيق ٢٠٢٦-١١-٢٠): بطاقة مختصرة — التقدم والحالة، ثم مهمة اليوم سطرًا بدائرة تسجّله
    (ومعها «تراجع») وزرّ «اقرأ» يفتح صفحة الختمة، ثم «التفاصيل» المطوية: الختم المتوقع بالميلادي والهجري،
    والتذكير، وتعديل الخطة وحذف الختمة (KhatmaTasks.jsx).
  • بعد الختم: تهنئة وزر «ابدأ ختمة جديدة».
*/
const n = toArabicDigits;

export default function KhatmaTab({ quran, hafs, onRead, onHifz, onTadabbur, onHifzTadabbur, onToast }) {
  const { wird, hifz, review, tadabbur, hifzTadabbur, doneCount, hifzDoneCount, reviewDoneCount, tadabburDoneCount, hifzTadabburDoneCount } =
    useKhatma();
  const [editing, setEditing] = useState(false);
  const [hifzEditing, setHifzEditing] = useState(false);
  const [reviewEditing, setReviewEditing] = useState(false);
  const [tadabburEditing, setTadabburEditing] = useState(false);
  const [htEditing, setHtEditing] = useState(false);
  // إضافة ختمة (٢٠٢٦-١٢-٠٩): null، أو 'choose' (شاشة «ختمة جديدة»)، أو نوع تُنشأ خطواته
  const [adding, setAdding] = useState(null);
  const today = dayKey();
  const khatmas = [wird, hifz, hifzTadabbur, tadabbur, review].filter(Boolean);

  const wirdForm = (cancel, creating = false) => {
    const state = wird && wirdState(wird, today);
    return (
      <PlanForm
        editing={!creating}
        initial={!creating ? { mode: wird.mode, value: wird.value, reminder: wird.reminder ?? null } : { ...DEFAULT_PLAN, reminder: null }}
        from={state ? state.next : FIRST_PAGE}
        start={wird?.lastDone === today ? addDays(today, 1) : today}
        doneCount={doneCount}
        onSubmit={(mode, value, reminder) => {
          if (!creating) {
            // تغيير التذكير وحده لا يعيد تقسيم الخطة
            const onlyReminder = mode === wird.mode && value === wird.value && reminder !== (wird.reminder ?? null);
            if (!onlyReminder) editWird(mode, value, today);
            setReminder('wird', reminder);
            onToast(onlyReminder ? t('تم حفظ التذكير') : t('تم تعديل الخطة'));
          } else startWird(mode, value, today, reminder);
          setEditing(false);
          setAdding(null);
        }}
        onCancel={cancel}
      />
    );
  };
  const hifzForm = (cancel, creating = false) => (
    <HifzForm
      quran={quran}
      hafs={hafs}
      k={!creating && hifz && !hifz.finished ? hifz : null}
      onDone={(msg) => {
        if (msg) onToast(msg);
        setHifzEditing(false);
        setAdding(null);
      }}
      onCancel={cancel}
    />
  );
  const reviewForm = (cancel, creating = false) => (
    <ReviewForm
      quran={quran}
      hafs={hafs}
      k={!creating && review && !review.finished ? review : null}
      onDone={(msg) => {
        if (msg) onToast(msg);
        setReviewEditing(false);
        setAdding(null);
      }}
      onCancel={cancel}
    />
  );
  const tadabburForm = (cancel, creating = false) => (
    <TadabburForm
      quran={quran}
      hafs={hafs}
      k={!creating && tadabbur && !tadabbur.finished ? tadabbur : null}
      onDone={(msg) => {
        if (msg) onToast(msg);
        setTadabburEditing(false);
        setAdding(null);
      }}
      onCancel={cancel}
    />
  );
  const htForm = (cancel, creating = false) => (
    <HifzTadabburForm
      quran={quran}
      hafs={hafs}
      k={!creating && hifzTadabbur && !hifzTadabbur.finished ? hifzTadabbur : null}
      onDone={(msg) => {
        if (msg) onToast(msg);
        setHtEditing(false);
        setAdding(null);
      }}
      onCancel={cancel}
    />
  );
  // خطوات إنشاء الختمة المختارة، و«رجوع» في أولاها يعود إلى شاشة الاختيار
  const createForm = (type) => {
    const back = () => setAdding('choose');
    if (type === 'wird') return wirdForm(back, true);
    if (type === 'review') return reviewForm(back, true);
    if (type === 'tadabbur') return tadabburForm(back, true);
    if (type === 'hifzTadabbur') return htForm(back, true);
    return hifzForm(back, true);
  };

  // بلا ختمة: شاشة «ختمة جديدة» أولًا، ثم خطوات المختارة
  if (!khatmas.length) {
    return adding && adding !== 'choose' ? createForm(adding) : <KhatmaChooser khatmas={khatmas} onPick={setAdding} />;
  }

  return (
    <>
      {wird &&
        (editing ? (
          wirdForm(() => setEditing(false))
        ) : wird.finished ? (
          <Finished date={wird.finished} doneCount={doneCount} />
        ) : (
          <Active quran={quran} wird={wird} today={today} doneCount={doneCount} onRead={onRead} onEdit={() => setEditing(true)} onToast={onToast} />
        ))}
      {hifz &&
        (hifzEditing ? (
          hifzForm(() => setHifzEditing(false))
        ) : hifz.finished ? (
          <HifzFinished date={hifz.finished} doneCount={hifzDoneCount} />
        ) : (
          <HifzCard quran={quran} hafs={hafs} k={hifz} doneCount={hifzDoneCount} onOpen={onHifz} onEdit={() => setHifzEditing(true)} onToast={onToast} />
        ))}
      {hifzTadabbur &&
        (htEditing ? (
          htForm(() => setHtEditing(false))
        ) : hifzTadabbur.finished ? (
          <HifzTadabburFinished hafs={hafs} date={hifzTadabbur.finished} doneCount={hifzTadabburDoneCount} />
        ) : (
          <HifzTadabburCard
            quran={quran}
            hafs={hafs}
            k={hifzTadabbur}
            doneCount={hifzTadabburDoneCount}
            onOpen={onHifzTadabbur}
            onEdit={() => setHtEditing(true)}
            onToast={onToast}
          />
        ))}
      {tadabbur &&
        (tadabburEditing ? (
          tadabburForm(() => setTadabburEditing(false))
        ) : tadabbur.finished ? (
          <TadabburFinished hafs={hafs} date={tadabbur.finished} doneCount={tadabburDoneCount} />
        ) : (
          <TadabburCard quran={quran} hafs={hafs} k={tadabbur} doneCount={tadabburDoneCount} onOpen={onTadabbur} onEdit={() => setTadabburEditing(true)} onToast={onToast} />
        ))}
      {review &&
        (reviewEditing ? (
          reviewForm(() => setReviewEditing(false))
        ) : review.finished ? (
          <ReviewFinished hafs={hafs} date={review.finished} doneCount={reviewDoneCount} />
        ) : (
          <ReviewCard quran={quran} hafs={hafs} k={review} doneCount={reviewDoneCount} onOpen={onHifz} onEdit={() => setReviewEditing(true)} onToast={onToast} />
        ))}
      {adding === 'choose' ? (
        <KhatmaChooser khatmas={khatmas} onPick={setAdding} onCancel={() => setAdding(null)} />
      ) : adding && availability(adding, khatmas).ok ? (
        createForm(adding)
      ) : (
        canAdd(khatmas) && (
          <div className="khatma-extra khatma-extra--add">
            <button type="button" className="khatma__btn khatma__add" onClick={() => setAdding('choose')}>
              {t('إضافة ختمة')}
            </button>
          </div>
        )
      )}
    </>
  );
}

// ---------- نموذج الإنشاء وتعديل الخطة ----------
// الإنشاء خطوات (الجزء ٢، ٢٠٢٦-١١-٢٠؛ والنوع قبلها في شاشة «ختمة جديدة»): طريقة التحديد ← العدد ← التذكير ← الملخص و«ابدأ»؛
// و«تعديل الخطة» شاشة واحدة كما كان (بقرار صاحب المشروع)
function PlanForm({ editing, initial, from, start, doneCount, onSubmit, onCancel }) {
  const [mode, setMode] = useState(initial.mode);
  const presets = mode === 'days' ? DAY_PRESETS : PAGE_PRESETS;
  const [value, setValue] = useState(initial.value);
  const [custom, setCustom] = useState(!presets.includes(initial.value));
  const [draft, setDraft] = useState(custom ? String(initial.value) : '');
  const [reminder, setReminderTime] = useState(initial.reminder ?? null);
  const [modeChanged, setModeChanged] = useState(false);
  const steps = useSteps(planSteps('wird', { withReminder: remindersAvailable() }), onCancel);
  const remaining = LAST_PAGE - from + 1;

  const switchMode = (m) => {
    if (m === mode) return;
    setMode(m);
    setValue(m === 'days' ? DEFAULT_PLAN.value : 5);
    setCustom(false);
    setDraft('');
    setModeChanged(true);
  };
  // العدد المكتوب باليد: من ١ إلى عدد الصفحات الباقية (فلا يقل ورد اليوم عن صفحة)
  const typed = parseInt(draft.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), 10);
  const chosen = custom ? (typed >= 1 ? Math.min(typed, remaining) : null) : value;
  const plan = chosen ? previewPlan(mode, chosen, from, start) : null;
  const dates = plan && formatDates(plan.end);
  const submit = () => onSubmit(mode, chosen, reminder);

  const modeField = (
    <div className="khatma__segment" role="radiogroup" aria-label={t('طريقة التحديد')}>
      <button type="button" role="radio" aria-checked={mode === 'days'} onClick={() => switchMode('days')}>
        {t('بالأيام')}
      </button>
      <button type="button" role="radio" aria-checked={mode === 'pages'} onClick={() => switchMode('pages')}>
        {t('بالصفحات يوميا')}
      </button>
    </div>
  );
  const countField = (
    <>
      <div className="khatma__chips" role="radiogroup" aria-label={mode === 'days' ? t('عدد الأيام') : t('عدد الصفحات يوميا')}>
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={!custom && value === p}
            onClick={() => {
              setCustom(false);
              setValue(p);
            }}
          >
            {mode === 'days' ? daysText(p, n, true) : pagesText(p, n, true)}
          </button>
        ))}
        <button type="button" role="radio" aria-checked={custom} onClick={() => setCustom(true)}>
          {t('عدد آخر')}
        </button>
      </div>

      {custom && (
        <label className="khatma__custom">
          <span>{mode === 'days' ? t('عدد الأيام') : t('عدد الصفحات يوميا')}</span>
          <input
            type="text"
            inputMode="numeric"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value.replace(/[^0-9٠-٩]/g, '').slice(0, 3))}
            placeholder={`${n(1)}–${n(remaining)}`}
          />
        </label>
      )}
    </>
  );
  // عدد الأيام وقدر الورد ويوم الختم بالتاريخين
  const preview = plan ? (
    <div className="khatma__summary" aria-live="polite">
      <p className="khatma__summaryMain">
        {t('{days}، {pages} يوميا', {
          days: daysText(plan.days, n, true),
          pages:
            mode === 'days'
              ? plan.min === plan.max
                ? pagesText(plan.max, n, true)
                : `${n(plan.min)}–${n(plan.max)} ${countNoun(plan.max, PAGES)}`
              : pagesText(chosen, n, true),
        })}
      </p>
      <p className="khatma__date">
        <span>{t('تختم يوم')}</span>
        <strong>{dates.gregorian}</strong>
        <strong>{dates.hijri}</strong>
      </p>
    </div>
  ) : (
    <p className="khatma__summary khatma__summary--empty">{t('اكتب عددا من {a} إلى {b}', { a: n(1), b: n(remaining) })}</p>
  );
  const count = doneCount > 0 && <p className="khatma__count">{t('أتممت {count} في هذا التطبيق', { count: khatmasText(doneCount) })}</p>;

  if (editing) {
    return (
      <div className="khatma">
        <section className="khatma__card">
          <h3 className="khatma__title">{t('تعديل الخطة')}</h3>
          {/* يبين ما يعاد تقسيمه */}
          <p className="khatma__hint">
            {t('يعاد تقسيم ما بقي ({pages}، من الصفحة {from}) دون أن يضيع ما قرأته.', { pages: pagesText(remaining, n, true), from: n(from) })}
          </p>
          {modeField}
          {countField}
          {preview}
          <ReminderField value={reminder} onChange={setReminderTime} label="ورد اليوم" />
          <div className="khatma__actions">
            <button type="button" className="khatma__btn khatma__btn--primary" disabled={!plan} onClick={submit}>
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
    mode: {
      question: t('كيف تحدد ختمتك؟'),
      hint: t('بعدد الأيام التي تختم فيها، أو بعدد الصفحات التي تقرؤها كل يوم.'),
      body: modeField,
      primary: { label: steps.nextLabel(modeChanged), onClick: () => (setModeChanged(false), steps.next(modeChanged)) },
    },
    count:
      mode === 'days'
        ? { question: t('في كم يوما تختم؟'), hint: t('يقسم المصحف على الأيام بالتساوي، فيظهر لك ورد كل يوم ويوم الختم.') }
        : { question: t('كم صفحة تقرأ كل يوم؟'), hint: t('يظهر لك عدد الأيام ويوم الختم.') },
    reminder: {
      question: t('هل تريد تذكيرا يوميا؟'),
      hint: t('يصلك إشعار في الوقت الذي تختاره، إلا إذا أتممت ورد اليوم قبله.'),
      body: <ReminderField bare value={reminder} onChange={setReminderTime} label="ورد اليوم" />,
    },
    summary: {
      question: t('ملخص الختمة'),
      hint: t('راجع ختمتك، واضغط على أي سطر لتغييره.'),
      body: (
        <>
          <SummaryRows
            onOpen={(id) => {
              setModeChanged(false);
              steps.open(id);
            }}
            rows={[
              { step: 'mode', label: t('طريقة التحديد'), value: mode === 'days' ? t('بالأيام') : t('بالصفحات يوميا') },
              {
                step: 'count',
                label: mode === 'days' ? t('عدد الأيام') : t('الصفحات يوميا'),
                value: chosen ? (mode === 'days' ? daysText(chosen, n, true) : pagesText(chosen, n, true)) : '—',
              },
              remindersAvailable() && { step: 'reminder', label: t('التذكير اليومي'), value: isTime(reminder) ? timeText(reminder) : t('بلا تذكير') },
            ].filter(Boolean)}
          />
          {preview}
        </>
      ),
      primary: { label: t('ابدأ الختمة'), disabled: !plan, onClick: submit },
    },
  }[steps.id];
  if (steps.id === 'count') {
    step.body = (
      <>
        {countField}
        {preview}
      </>
    );
    step.primary = { ...next, disabled: !plan };
  }

  return (
    <StepCard title={t('ختمة ورد جديدة')} steps={steps} question={step.question} hint={step.hint} primary={step.primary ?? next} after={count}>
      {step.body}
    </StepCard>
  );
}

// ---------- أثناء الختمة ----------
// البطاقة: الرأس (الاسم ورقم الورد، والتقدّم والحالة)، ثم المهمة (ورد اليوم، وبعد إتمامه «الورد التالي» لمن يتقدّم)،
// ثم «التفاصيل» المطوية
function Active({ quran, wird, today, doneCount, onRead, onEdit, onToast }) {
  const s = wirdState(wird, today);
  const [confirm, setConfirm] = useState(false);
  const [a, b] = s.current;
  const dates = formatDates(s.end);
  const status = s.behind
    ? { text: t('متأخر عن الخطة {days}', { days: daysText(s.behind, n) }), kind: 'behind' }
    : s.ahead
      ? { text: t('متقدم على الخطة {days}', { days: daysText(s.ahead, n) }), kind: 'ahead' }
      : s.doneToday
        ? { text: t('أتممت ورد اليوم ✓'), kind: 'done' }
        : { text: t('على الخطة'), kind: 'on' };
  // ورد اليوم المتمّ (إن بقي في الخطة الحالية بعد تعديلها)
  const doneWird = s.doneToday ? s.wirds[wird.done - 1] : null;

  const complete = () =>
    withUndo(onToast, (toast) => {
      const result = completeWird(today);
      if (result === 'next') toast(t('أحسنت، تم تسجيل الورد'));
      else if (result === 'finished') toast(t('أتممت الختمة، تقبل الله منك'));
    });

  return (
    <div className="khatma">
      <section className="khatma__card">
        <CardHead title={t('ختمة الورد')} index={s.index} total={s.total} percent={s.percent} label={t('تقدم الختمة')} status={status} />

        <ul className="tasks">
          {s.doneToday && <Task title={t('ورد اليوم')} done detail={doneWird ? pagesRange(doneWird) : null} />}
          <Task
            title={s.doneToday ? t('الورد التالي') : t('ورد اليوم')}
            detail={pagesRange(s.current)}
            sub={t('{suras}، {pages}', { suras: wirdSuras(quran, a, b), pages: pagesText(b - a + 1, n, true) })}
            action={{ label: t('اقرأ'), onClick: onRead }}
            onCheck={complete}
          />
        </ul>

        <Details>
          <p className="khatma__progress">
            {t('قرأت {read} من {total} {noun}', { read: n(s.read), total: n(LAST_PAGE), noun: countNoun(LAST_PAGE, PAGES) })}
          </p>
          <p className="khatma__date">
            <span>{t('الختم المتوقع')}</span>
            <strong>{dates.gregorian}</strong>
            <strong>{dates.hijri}</strong>
          </p>
          <ReminderLine time={wird.reminder} />
          {doneCount > 0 && <p className="khatma__count">{t('أتممت قبلها {count}', { count: khatmasText(doneCount) })}</p>}
          <DetailsFooter confirm={confirm} setConfirm={setConfirm} onEdit={onEdit} onRemove={removeWird} question={t('حذف الختمة وكل تقدمها؟')} />
        </Details>
      </section>
    </div>
  );
}

// «من الصفحة ٢١ إلى ٤٠» أو «الصفحة ٥»
const pagesRange = ([a, b]) => (a === b ? t('الصفحة {n}', { n: n(a) }) : t('من الصفحة {a} إلى {b}', { a: n(a), b: n(b) }));

// ---------- بعد الختم ----------
function Finished({ date, doneCount }) {
  const dates = formatDates(date);
  return (
    <div className="khatma">
      <section className="khatma__card khatma__card--done">
        <h3 className="khatma__title">{t('أتممت الختمة')}</h3>
        <p className="khatma__hint">{t('تقبل الله منك، وجعل القرآن ربيع قلبك.')}</p>
        <p className="khatma__date">
          <span>{t('ختمت يوم')}</span>
          <strong>{dates.gregorian}</strong>
          <strong>{dates.hijri}</strong>
        </p>
        <p className="khatma__progress">{t('أتممت {count} في هذا التطبيق', { count: khatmasText(doneCount) })}</p>
        <div className="khatma__actions">
          <button type="button" className="khatma__btn khatma__btn--primary" onClick={removeWird}>
            {t('ابدأ ختمة جديدة')}
          </button>
        </div>
      </section>
    </div>
  );
}

// «ختمة واحدة» · «ختمتين» · «٣ ختمات» · «١١ ختمة» (منصوبة: «أتممت ختمتين»)
const khatmasText = (c) => countText(c, KHATMAS, n);

// سور الورد: من سورة أول آية فيه إلى سورة آخر آية
export function wirdSuras(quran, a, b) {
  const first = quran.verses[pageVerses(quran, a)[0]].s;
  const last = quran.verses[pageVerses(quran, b).at(-1)].s;
  const name = (s) => suraName(quran, s);
  return first === last ? name(first) : `${name(first)} – ${name(last)}`;
}
