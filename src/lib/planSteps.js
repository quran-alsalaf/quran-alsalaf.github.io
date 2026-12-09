/*
  خطوات نموذج إنشاء الختمة (تنسيق تبويب الختمة، الجزء ٢، ٢٠٢٦-١١-٢٠ بقرار صاحب المشروع):
  سؤال في كل شاشة، و«التالي» و«رجوع»، وفي آخره ملخص كل سطر فيه يفتح خطوته. و«تعديل الخطة» شاشة واحدة كما كان.
  • لا خطوة لنوع الختمة: يُختار قبل الخطوات في شاشة «ختمة جديدة» (KhatmaChooser.jsx، ٢٠٢٦-١٢-٠٩)، فلا تُعدّ.
  • خطوة «التذكير» داخل تطبيق أندرويد وحده (في الموقع لا تذكير).
  • من الملخص: الخطوة تعود إليه، إلا خطوة غيّرت ما بعدها (reset) فبعدها تلك الخطوة ثم الملخص: «الاتجاه» يعيد
    البداية والنهاية، و«طريقة التحديد» تعيد العدد (في الورد) أو الحفظ اليومي (في الحفظ: بالأسطر أو بالمدة).
*/

export const WIRD_STEPS = ['mode', 'count', 'reminder', 'summary'];
// «طريقة التحديد» في الحفظ (٢٠٢٦-١٢-٠٩): مقدار كل يوم أو مدة، ثم «lines» الحفظ اليومي أو المدة
export const HIFZ_STEPS = ['dir', 'range', 'mode', 'lines', 'near', 'far', 'reminder', 'summary'];

// ختمة المراجعة (٢٠٢٦-١٢-٠٩): المحفوظ كالحفظ، ثم طريقة التحديد، ثم المقدار أو المدة
export const REVIEW_STEPS = ['dir', 'range', 'mode', 'amount', 'reminder', 'summary'];

// ختمة التدبر (٢٠٢٦-١٢-٠٩، الجلسة ٤أ): النطاق كالمراجعة، ثم طريقة التحديد، ثم عدد المقررات أو المدة
export const TADABBUR_STEPS = ['dir', 'range', 'mode', 'amount', 'reminder', 'summary'];

// خطوات نوع من الختمة بحسب ما يظهر منها
export function planSteps(kind, { withReminder = true } = {}) {
  const all = kind === 'hifz' ? HIFZ_STEPS : kind === 'review' ? REVIEW_STEPS : kind === 'tadabbur' ? TADABBUR_STEPS : WIRD_STEPS;
  return all.filter((s) => s !== 'reminder' || withReminder);
}

// بعد «التالي» (أو «العودة إلى الملخص»): الخطوة التالية، وهل ما زال الرجوع إلى الملخص
export function nextStep(steps, id, { fromSummary = false, reset = false } = {}) {
  const i = steps.indexOf(id);
  const after = steps[Math.min(i + 1, steps.length - 1)];
  if (fromSummary) return reset && after !== 'summary' ? { step: after, fromSummary: true } : { step: 'summary', fromSummary: false };
  return { step: after, fromSummary: false };
}

// «رجوع»: الخطوة السابقة، أو null في الأولى (إلغاء الإنشاء)
export function prevStep(steps, id) {
  const i = steps.indexOf(id);
  return i > 0 ? steps[i - 1] : null;
}

// زرّ الخطوة: «التالي»، أو «العودة إلى الملخص» لمن جاء منه (إلا خطوة غيّرت ما بعدها)
export function nextLabel(steps, id, opts = {}) {
  return nextStep(steps, id, opts).step === 'summary' && opts.fromSummary ? 'العودة إلى الملخص' : 'التالي';
}
