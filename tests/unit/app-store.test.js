// بيانات آب ستور ولقطاته («آيفون ٥ أ»، ٢٠٢٦-١٢-٢٠): حدود آبل للطول، ووصف لا يذكر ما ليس في الآيفون،
// ولقطات بالمقاسات التي تقبلها آبل، وسؤال التشفير مُجاب في التطبيق
import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { SITE_URL } from '../../src/lib/native.js';

const read = (f) => readFileSync(f, 'utf8');
const MD = read('store/app-store.md');

// نص كتلة الكود الأولى بعد السطر الذي فيه label
function field(label) {
  const at = MD.indexOf(label);
  if (at < 0) throw new Error(`لا حقل: ${label}`);
  const m = MD.slice(at).match(/```\n([\s\S]*?)\n```/);
  return m[1];
}
const len = (s) => [...s].length;

const NAME = field('**الاسم (Name)**');
const SUBTITLE = field('**العنوان الفرعي (Subtitle)**');
const PROMO = field('**النص الترويجي (Promotional Text)**');
const KEYWORDS = field('**الكلمات المفتاحية (Keywords)**');
const DESCRIPTION = field('**الوصف (Description)**');
const NOTES = field('**الملاحظات (Notes)**');

describe('نصوص آب ستور', () => {
  it('كل نص داخل حد آبل لطوله', () => {
    expect(NAME).toBe('قرآن السلف');
    expect(len(SUBTITLE)).toBeLessThanOrEqual(30);
    expect(len(PROMO)).toBeLessThanOrEqual(170);
    expect(len(KEYWORDS)).toBeLessThanOrEqual(100);
    expect(len(DESCRIPTION)).toBeLessThanOrEqual(4000);
    expect(len(NOTES)).toBeLessThanOrEqual(4000);
  });

  it('الكلمات المفتاحية مفصولة بفواصل بلا مسافات حولها، ولا تكرر كلمات الاسم والعنوان الفرعي', () => {
    const words = KEYWORDS.split(',');
    for (const w of words) {
      expect(w).toBe(w.trim());
      expect(w.length).toBeGreaterThan(0);
    }
    expect(new Set(words).size).toBe(words.length);
    const taken = `${NAME} ${SUBTITLE}`.split(/\s+/);
    for (const w of words) expect(taken).not.toContain(w);
  });

  it('الوصف بأوصاف الآيفون: شاشة القفل ومركز التحكم والصور، لا إشعار أندرويد', () => {
    expect(DESCRIPTION).toContain('والتحكم من شاشة القفل ومركز التحكم');
    expect(DESCRIPTION).not.toContain('التحكم من الإشعار');
    expect(DESCRIPTION).toContain('للآيفون والآيباد');
    expect(DESCRIPTION).toContain('وحفظها في «الصور»');
    expect(DESCRIPTION).toContain('والمصحف يعمل بلا إنترنت.');
    // ميزات أندرويد وحده لا تُذكر
    for (const android of ['أندرويد', 'جوجل', 'الخدمة الأمامية']) expect(DESCRIPTION).not.toContain(android);
  });

  it('الوصف يوافق وصف جوجل بلاي في أقسامه', () => {
    const play = read('store/google-play.md');
    for (const line of ['◆ المصحف', '◆ التدبر', '◆ الاستماع', '◆ الختمات', '• أكثر من ٣٠ قارئًا، مع تمييز الآية أثناء التلاوة.', 'نسأل الله أن ينفع به.']) {
      expect(play).toContain(line);
      expect(DESCRIPTION).toContain(line);
    }
  });

  it('الحقول الثابتة: الفئة والعمر والخصوصية والنشر اليدوي وحقوق النشر', () => {
    expect(MD).toContain('**الفئة الأساسية (Primary Category):** Reference');
    expect(MD).toContain('**الفئة الثانوية (Secondary Category):** Books');
    expect(MD).toContain('**4+**');
    expect(MD).toContain('No, we do not collect data from this app');
    expect(MD).toContain('Manually release this version');
    expect(MD).toContain('`2026 sand alasalah Company`');
    expect(MD).toContain(`\`${SITE_URL}privacy.html\``);
    expect(MD).toContain('`com.quranalsalaf.app`');
  });

  it('ملاحظات المراجع بالإنجليزية تذكر الميزات الأصلية (حماية من رفض 4.2) وبلا تسجيل دخول', () => {
    for (const s of ['AVQueuePlayer', 'background URLSession', 'local notifications', 'WidgetKit', 'Save to Photos', 'not a website wrapper']) {
      expect(NOTES).toContain(s);
    }
    expect(MD).toContain('**تسجيل الدخول (Sign-in required):** لا');
  });
});

// مقاس PNG من ترويسته: العرض والارتفاع في البايتات ١٦–٢٤
function pngSize(file) {
  const b = readFileSync(file);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}
const SHOTS = ['1-mushaf', '2-verse', '3-study', '4-listen', '5-khatma', '6-surahs', '7-mushaf-dark'];

describe('لقطات آب ستور', () => {
  it.each([
    ['iphone', [1320, 2868]],
    ['ipad', [2064, 2752]],
  ])('%s: اللقطات السبع بمقاس آبل بالضبط', (device, size) => {
    for (const name of SHOTS) {
      const file = `store/screenshots/app-store/${device}/${name}.png`;
      expect(existsSync(file), file).toBe(true);
      expect(pngSize(file), file).toEqual(size);
    }
  });

  it('تُصنع بأمر لقطات جوجل نفسه، بمقاسيها، بلا صورة واجهة', () => {
    const config = read('store/playwright.config.js');
    expect(config).toContain("name: 'iphone', use: { viewport: { width: 440, height: 956 }, deviceScaleFactor: 3");
    expect(config).toContain("name: 'ipad', use: { viewport: { width: 1032, height: 1376 }, deviceScaleFactor: 2");
    const spec = read('store/shots.spec.js');
    expect(spec).toContain("iphone: 'screenshots/app-store/iphone'");
    expect(spec).toContain("test.info().project.name !== 'phone'");
  });

  it('لقطات المتجرين بالخلفية البيج ولون التطبيق الذهبي العنبري (والداكن باللون نفسه)', () => {
    const spec = read('store/shots.spec.js');
    expect(spec).toContain("const LIGHT = { 'hq.bg': 'beige', 'hq.accent': 'amber' };");
    expect(spec).toContain("{ 'hq.bg': 'gray', 'hq.accent': 'amber', 'hq.page': '582' }");
    expect(spec).not.toContain("'hq.accent': 'blue'");
  });
});

describe('التشفير ودليل النشر', () => {
  it('التطبيق يجيب سؤال التشفير بنفسه (لا يُسأل عند كل رفع)', () => {
    const plist = read('ios/App/App/Info.plist');
    expect(plist).toMatch(/<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/);
  });

  it('دليل النشر: حساب منشأة باسم السجل، والنطاق والإيميل، ورقم التطبيق لـ Claude', () => {
    const guide = read('store/PUBLISH-IOS.md');
    for (const s of ['**Organization**', '`sand alasalah Company`', '`sandalasalah.com`', '`info@sandalasalah.com`', '`apps@sandalasalah.com`', 'D-U-N-S', 'Apple ID', 'TestFlight']) {
      expect(guide).toContain(s);
    }
  });
});
