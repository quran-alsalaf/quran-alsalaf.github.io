// تحسينات ما قبل النشر (٢٠٢٦-١٢-١٨، بقرار صاحب المشروع بعد مراجعة نسخة أندرويد): رسالة الواتساب «السلام عليكم،»
// وحدها، ونص ملاحظة التواصل، ونصوص صُحّحت، ووصف الموقع، وقواعد النسخ الاحتياطي في أندرويد
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import * as F from '../../src/lib/feedback.js';
import { FAQ } from '../../src/lib/faq.js';
import { SLIDES } from '../../src/lib/welcome.js';
import { TYPE_HINTS } from '../../src/lib/khatmaTypes.js';
import { ABOUT_1, ABOUT_SOURCE } from '../../src/components/AboutPage.jsx';
import en from '../../src/i18n/en.js';

const read = (f) => readFileSync(f, 'utf8');
const DESCRIPTION =
  'قرآن السلف: المصحف كاملًا للقراءة والاستماع، مع التفسير ومعاني الكلمات والعمل بالآيات والفوائد، على نهج السلف في تلقّي القرآن.';

describe('الملاحظات والاقتراحات', () => {
  it('رسالة الواتساب الجاهزة «السلام عليكم،» وحدها، بلا الجهاز والنسخة والرواية', () => {
    expect(F.contactMessage()).toBe('السلام عليكم،');
    expect(new URL(F.whatsappUrl(F.contactMessage())).searchParams.get('text')).toBe('السلام عليكم،');
  });

  it('ملاحظة التواصل بنص صاحب المشروع حرفيًا، ولها ترجمة', () => {
    expect(F.CONTACT_NOTE).toBe(
      'نص المصحف والتفاسير من مصادرها المعتمدة. وقد بُرمج التطبيق بمساعدة الذكاء الاصطناعي، فقد يقع فيه خطأ؛ فإن وجدت خطأ أو كان لديك اقتراح فنبهنا.'
    );
    expect(en[F.CONTACT_NOTE]).toBeTruthy();
  });

  it('سياسة الخصوصية: الاسم الحالي للصفحة، والرسالة بلا معلومات الجهاز، ونسخ جوجل الاحتياطي', () => {
    const html = read('public/privacy.html');
    expect(html).not.toContain('للشكاوى والاقتراحات');
    expect(html).toContain('«الملاحظات والاقتراحات»');
    expect(html).not.toContain('المساعدة والتواصل');
    expect(html).not.toMatch(/نوع الجهاز ونسخة أندرويد/);
    expect(html).toContain('النسخ الاحتياطي من جوجل');
    expect(read('store/google-play.md')).not.toContain('للشكاوى والاقتراحات');
  });
});

describe('نصوص صُحّحت', () => {
  const ui = [
    read('src/components/Welcome.jsx'),
    ...['HifzTab', 'HifzTadabburTab', 'TadabburTab', 'ReviewTab', 'VerseMenu', 'SideMenu', 'StudySheet', 'ListenSheet'].map((c) =>
      read(`src/components/${c}.jsx`)
    ),
    read('src/lib/shareContent.js'),
    read('src/App.jsx'),
  ].join('\n');

  // «سمع» بلا تشكيل تُقرأ «سَمِعَ»، ونصوص الختمة بلا تشكيل بطلب صاحب المشروع، فصارت «تسميع» وما في معناها
  it('«تخط» لا «تخطٍّ»، ولا «سمع» ملتبسة في الختمات (صارت «تسميع» بلا تشكيل)', () => {
    expect(ui).not.toContain('تخطٍّ');
    expect(ui).toContain('تخط');
    expect(ui).not.toMatch(/t\('سمع'\)|ثم سمع |ثم سمعها|'سمع مقدار|'سمع من محفوظك/);
    expect(TYPE_HINTS.hifz).toBe('حفظ جديد كل يوم مع المراجعة');
    expect(TYPE_HINTS.review).toBe('تسميع محفوظك حتى تختمه');
    // سطر واحد في القائمة الجانبية (٢٠٢٦-١٢-٣٠)
    for (const s of Object.values(TYPE_HINTS)) expect(s.length, s).toBeLessThanOrEqual(34);
    expect(ui).toContain("t('تسميع')");
    for (const s of Object.values(TYPE_HINTS)) expect(s).not.toMatch(/[\u064B-\u0652]/);
    expect(TYPE_HINTS.tadabbur).not.toContain('ما تحفظه');
  });

  it('صياغات صُحّحت: إنشاء العلامة، والمشاركة الطويلة، والقوائم الفارغة، وتبويب «التفسير»', () => {
    expect(ui).not.toContain('إنشاء ووضعها');
    expect(ui).toContain('إنشاء العلامة ووضعها على الآية');
    expect(ui).not.toContain('فشُورك');
    expect(ui).not.toContain('علامات مرجعية');
    expect(ui).toContain("{ id: 'tafsir', name: 'التفسير' }");
  });

  it('«تحميل» لا «تنزيل» في نصوص التحميل الظاهرة', () => {
    expect(ui).not.toMatch(/t\('[^']*تنزيل[^']*'/);
    for (const s of FAQ.flatMap((x) => x.items)) expect(s.a + s.q).not.toMatch(/تنزيل|نزّلته|ينزل/);
  });

  it('الأسئلة الشائعة والدليل يصفان التطبيق الحالي: لا «الإعدادات التخصيصية»، والختمات كلها، و«يُحدث»', () => {
    const faq = FAQ.flatMap((s) => s.items.flatMap((i) => [i.q, i.a])).join('\n');
    expect(faq).not.toContain('الإعدادات التخصيصية');
    expect(faq).toContain('ما أنواع الختمات؟');
    expect(faq).toContain('كيف أضبط تذكيرًا يوميًا لختمتي؟');
    expect(faq).not.toContain('يُصحَّح');
    expect(faq).not.toContain('والعمل بالآية،');
    const guide = SLIDES.map((s) => s.text).join('\n');
    expect(guide).not.toContain('الإعدادات التخصيصية');
    expect(guide).not.toContain('ختمة الورد اليومي وختمة الحفظ');
    expect(guide).toContain('والمراجعة');
  });

  it('«عن التطبيق»: «عشر آيات»، والروايتان من المجمع', () => {
    expect(ABOUT_1).toContain('يتعلمون عشر آيات');
    expect(ABOUT_SOURCE).toContain('روايتا حفص عن عاصم وورش عن نافع');
    expect(en[ABOUT_1]).toBeTruthy();
    expect(en[ABOUT_SOURCE]).toContain('Warsh');
    expect(read('store/google-play.md')).not.toContain('العشر آيات');
  });
});

describe('المتجر والموقع', () => {
  it('وصف الموقع في البحث وفي ملف التطبيق المثبّت: وصف التطبيق، بلا اسم صاحبه', () => {
    expect(read('index.html')).toContain(`<meta name="description" content="${DESCRIPTION}" />`);
    expect(read('vite.config.js')).toContain(DESCRIPTION);
    for (const f of ['index.html', 'vite.config.js']) expect(read(f)).not.toContain('إنشاء:');
  });

  it('«بلا إنترنت» للمصحف وحده في وصف المتجر وصورة الواجهة', () => {
    const md = read('store/google-play.md');
    expect(md).toContain('والمصحف يعمل بلا إنترنت.');
    expect(md).not.toContain('ويعمل بلا إنترنت.');
    const shots = read('store/shots.spec.js');
    expect(shots).toContain('بلا إعلانات · المصحف بلا إنترنت');
    expect(shots).not.toContain('يعمل بلا إنترنت');
  });

  it('ملف المتجر فيه جوابا معرف الإعلانات والخدمات الأمامية', () => {
    const md = read('store/google-play.md');
    expect(md).toMatch(/Advertising ID.*No/);
    expect(md).toContain('FOREGROUND_SERVICE_MEDIA_PLAYBACK');
    expect(md).toContain('FOREGROUND_SERVICE_DATA_SYNC');
  });
});

describe('أندرويد', () => {
  it('النسخ الاحتياطي في جوجل يستثني التلاوات والتفاسير المحملة (لئلا يتجاوز حد ٢٥ ميجابايت فيتوقف)', () => {
    const manifest = read('android/app/src/main/AndroidManifest.xml');
    expect(manifest).toContain('android:fullBackupContent="@xml/backup_rules"');
    expect(manifest).toContain('android:dataExtractionRules="@xml/data_extraction_rules"');
    const legacy = read('android/app/src/main/res/xml/backup_rules.xml');
    expect(legacy).toContain('<exclude domain="file" path="audio/" />');
    const rules = read('android/app/src/main/res/xml/data_extraction_rules.xml');
    for (const part of ['cloud-backup', 'device-transfer']) {
      const block = rules.split(`<${part}>`)[1].split(`</${part}>`)[0];
      expect(block).toContain('<exclude domain="file" path="audio/" />');
      expect(block).toContain('CacheStorage');
    }
  });

  it('وصف الويدجت وقناة التذكير يشملان الختمات كلها، وزر إشعار التحميل «إيقاف مؤقت»', () => {
    expect(read('android/app/src/main/res/values/strings.xml')).toContain('<string name="widget_khatma_desc">ما عليك اليوم من ختماتك</string>');
    expect(read('android/app/src/main/java/com/quranalsalaf/app/reminders/ReminderAlarms.java')).toContain('"تذكير يومي بمهام ختماتك"');
    expect(read('android/app/src/main/java/com/quranalsalaf/app/audio/QuranDownloadService.java')).toContain('tr("إيقاف مؤقت", "Pause")');
  });
});

// الشدّة في نصوص الواجهة (٢٠٢٦-١٢-١٨، بطلب صاحب المشروع): خط الواجهة وقتها (Amiri، ثم Noto Kufi منذ ٢٠٢٦-١٢-٣٠) كان يرسمها منحرفة عن حرفها غير واضحة
// (مثل «التدبّر»)، فحُذفت من نصوص التطبيق كلها وحُذفت معها حركتها («التدبر»، «تخط»، «يحمل»)، وبقي التنوين.
// ولا يمسّ ذلك نص القرآن (خط المصحف) ولا محتوى التفاسير والمعاني والفوائد (ملفات public/data).
describe('لا شدّة في نصوص الواجهة', () => {
  const QURAN = 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ'; // مثال لون العلامة: آية بخط المصحف
  const files = execSync("git ls-files 'src/*.js' 'src/*.jsx' 'src/**/*.js' 'src/**/*.jsx' src/data/reciters.json src/data/appearance.json", { encoding: 'utf8' })
    .split('\n').filter((f) => f && !/src\/data\/(quran|suraNamesVoweled)\.js$/.test(f));
  it('ملفات الواجهة بلا شدّة', () => {
    expect(files.length).toBeGreaterThan(50);
    for (const f of files) expect(read(f).replace(QURAN, ''), f).not.toMatch(/\u0651/);
  });
  it('«التدبر» في الشريط والدليل ومفتاح الترجمة', () => {
    expect(SLIDES.map((s) => s.title)).toContain('التدبر');
    expect(en['التدبر']).toBeTruthy();
    expect(Object.keys(en).some((k) => /\u0651/.test(k))).toBe(false);
  });
});

describe('المطوّر', () => {
  it('«سند الأصالة» في سياسة الخصوصية وبيانات المتجر (حساب منشأة)', () => {
    const privacy = read('public/privacy.html');
    expect(privacy).toContain('تطبيق «قرآن السلف» من «سند الأصالة»');
    expect(privacy).toContain('<p>المطوّر: «سند الأصالة».</p>');
    expect(read('store/google-play.md')).toContain('- **اسم المطوّر (Developer name):** سند الأصالة');
  });
});

// خطا الواجهة (٢٠٢٦-١٢-٣٠): محزومان مع التطبيق، وأميري لترويسة المصحف وحدها، وأرقام الخط الرئيسي بالنسخ
describe('خطا الواجهة', () => {
  const tokens = read('src/styles/tokens.css');
  const css = execSync("git ls-files 'src/*.css' 'src/**/*.css'", { encoding: 'utf8' }).split('\n').filter(Boolean);
  it('الرئيسي كوفي وأرقامه نسخ، والفرعي نسخ، وكلاهما محزوم', () => {
    expect(tokens).toMatch(/--font-ui: 'UI Digits', 'Noto Kufi Arabic'/);
    expect(tokens).toMatch(/--font-sub: 'Noto Naskh Arabic'/);
    const main = read('src/main.jsx');
    for (const f of ['noto-kufi-arabic', 'noto-naskh-arabic']) for (const w of [400, 500, 600, 700]) expect(main).toContain(`@fontsource/${f}/${w}.css`);
    expect(read('src/styles/global.css')).toMatch(/font-family: 'UI Digits'[^}]*noto-naskh-arabic[^}]*unicode-range: U\+0660-066A/);
  });
  it('لا يُكتب أميري في أنماط الشاشات، ولا يبقى Rubik', () => {
    for (const f of css.filter((x) => x !== 'src/styles/tokens.css')) expect(read(f), f).not.toMatch(/Amiri|Rubik/);
    expect(read('src/lib/shareImage.js')).toMatch(/ui: "'UI Digits', 'Noto Kufi Arabic'/);
    expect(read('package.json')).not.toContain('fontsource/rubik');
  });
});
