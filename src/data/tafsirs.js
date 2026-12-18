// مصادر التفسير بترتيب قائمة الاختيار. name: في زر الاختيار، title: اسم الكتاب أسفل التفسير وفي النسخ.
//   • بلا bytes: مبني مع التطبيق (public/data/tafsir-{id}.json)، يحفظه عامل الخدمة مسبقًا فيعمل بلا إنترنت.
//   • بـbytes (٢٠٢٦-١١-١٥): يُحمل بزر في قائمة التفاسير، ولا يُختار قبل اكتمال تحميله
//     (src/lib/tafsirDownload.js). ملفاته: public/data/tafsir/{id}/{السورة}.json، وbytes مجموع أحجامها
//     (يكتبه سكربت التفسير في scripts/data، ويطابقه tests/unit/tafsir-download.test.js).
// shared: نص يظهر عند آية لم يُفرد لها المفسر كلامًا (يفسر الآيات مجموعاتٍ).
// lang (٢٠٢٦-١٢-١١، «اللغات» الجلسة ٣أ): تفسير مترجم يظهر في تلك اللغة وحدها، وهو فيها التفسير الافتراضي وأول القائمة؛
//   والتفاسير العربية (بلا lang) متاحة في كل لغة. mt: ترجمة آلية (بالـAPI، scripts/translate)، فيُوسم بذلك تحت التفسير.
//   base: التفسير العربي المترجَم عنه (يأخذ صفاته: المختصر له مقاصد وفوائد وروابط).
export const TAFSIR_SOURCES = [
  {
    id: 'mukhtasar-en',
    name: 'المختصر (بالإنجليزية)',
    title: 'المختصر في تفسير القرآن الكريم — ترجمة آلية إلى الإنجليزية',
    lang: 'en',
    mt: true,
    base: 'mukhtasar',
  },
  { id: 'muyassar', name: 'الميسر', title: 'التفسير الميسر' },
  { id: 'mukhtasar', name: 'المختصر', title: 'المختصر في تفسير القرآن الكريم' },
  {
    id: 'saadi',
    name: 'السعدي',
    title: 'تيسير الكريم الرحمن في تفسير كلام المنان (تفسير السعدي)',
    bytes: 6153337,
    shared: 'لم يُفرد السعدي لهذه الآية كلامًا، وتفسيرها داخل في كلامه على الآيات التي حولها.',
  },
  {
    id: 'baghawy',
    name: 'البغوي',
    title: 'معالم التنزيل في تفسير القرآن (تفسير البغوي)',
    bytes: 7489513,
    shared: 'لم يُفرد البغوي لهذه الآية كلامًا، وتفسيرها داخل في كلامه على الآيات التي حولها.',
  },
  {
    id: 'katheer',
    name: 'ابن كثير',
    title: 'تفسير القرآن العظيم (تفسير ابن كثير)',
    bytes: 15031535,
    shared: 'لم يُفرد ابن كثير لهذه الآية كلامًا، وتفسيرها داخل في كلامه على الآيات التي حولها.',
  },
  {
    id: 'tabary',
    name: 'الطبري',
    title: 'جامع البيان عن تأويل آي القرآن (تفسير الطبري)',
    bytes: 29104982,
    shared: 'لم يُفرد الطبري لهذه الآية كلامًا، وتفسيرها داخل في كلامه على الآيات التي حولها.',
  },
];

export const tafsirInfo = (id) => TAFSIR_SOURCES.find((s) => s.id === id);
// التفاسير المتاحة في اللغة lang بترتيب قائمتها: المترجم إليها أولًا، ثم العربية
export const tafsirSourcesFor = (lang) => [
  ...TAFSIR_SOURCES.filter((s) => s.lang && s.lang === lang),
  ...TAFSIR_SOURCES.filter((s) => !s.lang),
];
export const availableIn = (id, lang) => {
  const s = tafsirInfo(id);
  return !!s && (!s.lang || s.lang === lang);
};
// التفسير العربي الذي تُبنى عليه صفات المصدر (المختصر الإنجليزي ⇐ المختصر)
export const baseOf = (id) => tafsirInfo(id)?.base ?? id;
// هل يُحمل بزر؟
export const isDownloadable = (id) => !!tafsirInfo(id)?.bytes;
