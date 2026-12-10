import { useState } from 'react';
import {
  DEFAULT_REMINDER,
  askNotifications,
  isTime,
  openNotificationSettings,
  remindersAvailable,
  timeText,
} from '../lib/reminders.js';
import { t } from '../lib/i18n.js';

/*
  «التذكير اليومي» في نموذج إنشاء الختمة وتعديل خطتها (ختمة الورد وختمة الحفظ، الجلسة ٣ أ) — src/lib/reminders.js.
  • «بلا تذكير» افتراضيًّا (بقرار صاحب المشروع)، و«تذكير يومي» يطلب إذن الإشعارات (أندرويد ١٣ فأحدث)، ثم يظهر
    منتقي الوقت بالساعة والدقيقة (منتقي الجهاز نفسه).
  • إن رُفض الإذن بقي «بلا تذكير»، ومعه شرح وزرّ يفتح إعدادات إشعارات التطبيق في الجهاز.
  • داخل التطبيق الأصلي وحده: في الموقع لا يظهر شيء.
  value: «HH:MM» أو null · onChange(value) · bare: بلا اسم الحقل (في خطوة التذكير، سؤالها اسمه)
*/
// جملة الشرح بعد اختيار الوقت: لكل اسم معروف (label) جملته، فترتيب الكلمات يختلف في الإنجليزية.
// ويُقبل الاسم بالعربية أو مترجمًا؛ وغير المعروف يدخل في الجملة العامة
const HINTS = {
  'ورد اليوم': (time) => t('يصلك إشعار كل يوم نحو {time}، إلا إذا أتممت ورد اليوم قبله.', { time }),
  'خطوات اليوم': (time) => t('يصلك إشعار كل يوم نحو {time}، إلا إذا أتممت خطوات اليوم قبله.', { time }),
  'الحفظ والتدبر': (time) => t('يصلك إشعار كل يوم نحو {time}، إلا إذا أتممت الحفظ والتدبر قبله.', { time }),
  'تدبر اليوم': (time) => t('يصلك إشعار كل يوم نحو {time}، إلا إذا أتممت تدبر اليوم قبله.', { time }),
  'مراجعة اليوم': (time) => t('يصلك إشعار كل يوم نحو {time}، إلا إذا أتممت مراجعة اليوم قبله.', { time }),
  'ما عليك': (time) => t('يصلك إشعار كل يوم نحو {time}، إلا إذا أتممت ما عليك قبله.', { time }),
};
function reminderHint(label, time) {
  const ar = Object.keys(HINTS).find((k) => label === k || label === t(k));
  return ar ? HINTS[ar](time) : t('يصلك إشعار كل يوم نحو {time}، إلا إذا أتممت {label} قبله.', { time, label: t(label) });
}

export default function ReminderField({ value, onChange, label = 'ما عليك', bare = false }) {
  const [denied, setDenied] = useState(false);
  const [asking, setAsking] = useState(false);
  if (!remindersAvailable()) return null;
  const on = isTime(value);

  const enable = async () => {
    if (on || asking) return;
    setAsking(true);
    const granted = await askNotifications();
    setAsking(false);
    setDenied(!granted);
    if (granted) onChange(DEFAULT_REMINDER);
  };

  return (
    <div className="hifz__field reminder">
      {!bare && <span className="hifz__label">{t('التذكير اليومي')}</span>}
      <div className="khatma__segment" role="radiogroup" aria-label={t('التذكير اليومي')}>
        <button
          type="button"
          role="radio"
          aria-checked={!on}
          onClick={() => {
            setDenied(false);
            onChange(null);
          }}
        >
          {t('بلا تذكير')}
        </button>
        <button type="button" role="radio" aria-checked={on} onClick={enable}>
          {t('تذكير يومي')}
        </button>
      </div>
      {on && (
        <>
          <label className="khatma__custom reminder__time">
            <span>{t('الوقت')}</span>
            <input type="time" value={value} required onChange={(e) => isTime(e.target.value) && onChange(e.target.value)} />
          </label>
          <p className="khatma__hint">{reminderHint(label, timeText(value))}</p>
        </>
      )}
      {denied && (
        <div className="hifz__error reminder__denied" role="alert">
          <p>{t('الإشعارات غير مسموحة لهذا التطبيق. اسمح بها من إعدادات الجهاز، ثم اختر «تذكير يومي».')}</p>
          <button type="button" className="khatma__link" onClick={openNotificationSettings}>
            {t('فتح إعدادات الإشعارات')}
          </button>
        </div>
      )}
    </div>
  );
}

// سطر هادئ في بطاقة الختمة بوقت تذكيرها (داخل التطبيق وحده)
export function ReminderLine({ time }) {
  if (!remindersAvailable() || !isTime(time)) return null;
  return <p className="khatma__reminder">{t('التذكير اليومي: {time}', { time: timeText(time) })}</p>;
}
