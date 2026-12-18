/*
  أنواع الختمات وقواعد اجتماعها (٢٠٢٦-١٢-٠٩، بقرار صاحب المشروع) — شاشة «ختمة جديدة» (KhatmaChooser.jsx):
  خمس ختمات: الورد، والحفظ، و«الحفظ والتدبر»، والتدبر، والمراجعة. ومن كل نوع ختمة واحدة.
  • الورد يجتمع مع كل الختمات.
  • الحفظ لا يجتمع مع «الحفظ والتدبر» (كلاهما حفظ جديد)، ولا مع المراجعة (في الحفظ مراجعة بعيدة للمحفوظ كله).
  • التدبر لا يجتمع مع «الحفظ والتدبر» (فيها التدبر).
  • «الحفظ والتدبر» تجتمع مع المراجعة: في مراجعتها الكبيرة ما حُفظ في الختمة، وما قبل بدايتها إن اختاره.
  وتظهر في الشاشة الختمات الجاهزة وحدها (READY)، وكل جلسة تضيف ختمتها لما تكتمل.
*/
import { t as tr } from './i18n.js';

export const KHATMA_TYPES = ['wird', 'hifz', 'hifzTadabbur', 'tadabbur', 'review'];

// الجاهزة في التطبيق الآن، بترتيب الشاشة
export const READY = ['wird', 'hifz', 'hifzTadabbur', 'tadabbur', 'review'];

export const TYPE_NAMES = {
  wird: 'ختمة الورد',
  hifz: 'ختمة الحفظ',
  hifzTadabbur: 'ختمة الحفظ والتدبر',
  tadabbur: 'ختمة التدبر',
  review: 'ختمة المراجعة',
};

// (أسماء ثابتة بالعربية تُترجم عند العرض: tr(TYPE_NAMES[type]))
// سطر الشرح تحت اسم الختمة في شاشة الاختيار (بلا تشكيل، كنصوص الختمة كلها)
export const TYPE_HINTS = {
  wird: 'تقرأ القرآن كله بورد كل يوم حتى تختمه.',
  hifz: 'تحفظ كل يوم وردا جديدا، مع التسميع ومراجعة محفوظك.',
  hifzTadabbur: 'تحفظ مقدار كل أسبوع وتتدبره: التفسير، ومعاني الكلمات، والفوائد، والعمل بالآيات، وتراجع محفوظك.',
  tadabbur: 'تتدبر القرآن مقدارا مقدارا: التفسير، ومعاني الكلمات، والفوائد، والعمل بالآيات.',
  review: 'تراجع محفوظك بالتسميع حتى تختمه.',
};

// الأنواع التي لا تجتمع (في الاتجاهين)
const CONFLICTS = [
  ['hifz', 'hifzTadabbur'],
  ['hifz', 'review'],
  ['tadabbur', 'hifzTadabbur'],
];

export const conflictsWith = (type) => CONFLICTS.flatMap(([a, b]) => (a === type ? [b] : b === type ? [a] : []));

// سبب المنع إذا كانت ختمة قائمة من نوع other تمنع type
const REASONS = {
  'hifz:hifzTadabbur': 'عندك ختمة الحفظ والتدبر، وفيها الحفظ',
  'hifz:review': 'عندك ختمة مراجعة، وفي ختمة الحفظ مراجعة المحفوظ',
  'hifzTadabbur:hifz': 'عندك ختمة حفظ',
  'review:hifz': 'عندك ختمة حفظ، وفيها مراجعة المحفوظ',
  'tadabbur:hifzTadabbur': 'عندك ختمة الحفظ والتدبر، وفيها التدبر',
  'hifzTadabbur:tadabbur': 'عندك ختمة تدبر',
};

/*
  هل تُبدأ ختمة من هذا النوع مع الختمات القائمة؟ { ok, reason }
  • الختمة المختومة تبقى في مكانها حتى «ابدأ ختمة جديدة» أو الحذف، فتمنع نوعها وحده (من كل نوع واحدة)،
    ولا تمنع ما يتعارض معها: من ختم الحفظ يبدأ ختمة المراجعة.
*/
export function availability(type, khatmas = []) {
  if (khatmas.some((k) => k.type === type)) return { ok: false, reason: tr('عندك {name}، ومن كل ختمة واحدة', { name: tr(TYPE_NAMES[type]) }) };
  const active = khatmas.filter((k) => !k.finished).map((k) => k.type);
  const blocker = conflictsWith(type).find((t) => active.includes(t));
  return blocker ? { ok: false, reason: tr(REASONS[`${type}:${blocker}`]) } : { ok: true, reason: null };
}

// الختمات التي في الشاشة، ولكلٍّ حالتها
export const choices = (khatmas = [], ready = READY) => ready.map((type) => ({ type, ...availability(type, khatmas) }));

// هل بقيت ختمة تُضاف؟ (وإلا لا يظهر زرّ «إضافة ختمة»)
export const canAdd = (khatmas = [], ready = READY) => choices(khatmas, ready).some((c) => c.ok);
