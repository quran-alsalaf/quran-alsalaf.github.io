// ويدجت «ختمتي اليوم» في الآيفون والآيباد («آيفون ٤ أ»، ٢٠٢٦-١٢-١٩): الصفحة ترسل إلى الآيفون الحال نفسها التي
// ترسلها إلى أندرويد (src/lib/widgets.js)، وامتداد الويدجت (ios/App/QuranWidgets/) يرسمها بمقاساته الأربعة.
// وهنا: الميزة في الآيفون دون «آية اليوم»، والإرسال، ومثال الحال الذي يقرؤه اختبار Swift (tests/fixtures/
// widget-khatma*.json)، وتطابق حقول الحال مع ما يقرؤه الآيفون، وملفات المشروع.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as H from '../../src/lib/hifz.js';
import * as K from '../../src/lib/khatma.js';
import * as T from '../../src/lib/tadabbur.js';
import * as W from '../../src/lib/widgets.js';
import * as N from '../../src/lib/native.js';
import { setLang } from '../../src/lib/i18n.js';
import { FAQ, faqFor } from '../../src/lib/faq.js';
import en from '../../src/i18n/en.js';

const read = (p) => readFileSync(p, 'utf8');
const load = (f) => JSON.parse(read(`public/data/${f}.json`));
const Q = { ...load('quran'), qcf: load('qcf4'), memos: load('memos') };
const at = (s, a) => Q.verses.findIndex((v) => v.s === s && v.a === a);
const LAST = Q.verses.length - 1;

beforeEach(() => localStorage.clear());
afterEach(() => setLang('ar'));

// ---------- مثال الحال (ثلاث ختمات: الورد وقد أتمه، والحفظ، والتدبر) ----------
const THEME = { bg: '#F5EDDC', ink: '#2E2A24', accent: '#8A6110', accentText: '#8A6110', dark: false };
function sample(lang) {
  setLang(lang);
  const day = '2026-12-19';
  K.startWird('days', 30, day);
  K.completeWird(day);
  const hifz = H.startHifz({ dir: 'forward', start: at(19, 1), end: LAST, known: true, lines: 15, near: 3, far: 'hizb' }, day);
  const tadabbur = T.startTadabbur(Q, { dir: 'reverse', start: at(114, 1), end: at(112, 1), mode: 'count', per: 1 }, day);
  const days = W.widgetDays({ wird: K.readWird(), hifz, tadabbur, quran: Q, now: new Date(2026, 11, 19, 10, 0) });
  return { theme: THEME, lang, days };
}

describe('مثال الحال لاختبار Swift ولقطات المحاكي', () => {
  // يُكتب من جديد بـ WRITE_FIXTURES=1 npx vitest run tests/unit/widgets-ios.test.js
  for (const [lang, file] of [
    ['ar', 'tests/fixtures/widget-khatma.json'],
    ['en', 'tests/fixtures/widget-khatma-en.json'],
  ]) {
    it(`${file}: ما ترسله الصفحة الآن (${lang})`, () => {
      const data = sample(lang);
      if (process.env.WRITE_FIXTURES || !existsSync(file)) writeFileSync(file, `${JSON.stringify(data, null, 1)}\n`);
      expect(JSON.parse(read(file))).toEqual(data);
      expect(data.days).toHaveLength(W.WIDGET_DAYS);
      expect(Object.keys(data.days[0]).filter((k) => data.days[0][k] && k !== 'day')).toEqual(['wird', 'hifz', 'tadabbur']);
      expect(data.days[0].wird.done).toBe(true);
      expect(data.days[0].hifz.steps.length).toBeGreaterThan(1);
    });
  }

  it('بالإنجليزية أسطرها إنجليزية', () => {
    const en = sample('en');
    expect(en.days[0].wird.line).toMatch(/^Portion 1 of 30/);
    expect(en.days[0].hifz.steps.every((s) => /^[\x20-\x7E]+$/.test(s.name))).toBe(true);
  });
});

describe('حقول الحال كما يقرؤها الآيفون (KhatmaDays.swift)', () => {
  const swift = read('ios/App/QuranWidgets/KhatmaDays.swift');
  const fields = (name) => [...swift.match(new RegExp(`struct ${name}: Codable, Equatable \\{([^}]+)\\}`))[1].matchAll(/var (\w+): [^{\n]*\n/g)].map((m) => m[1]);

  it('كل حقل ترسله الصفحة يقرؤه الآيفون', () => {
    const data = sample('ar');
    const items = data.days.flatMap((d) => ['wird', 'hifz', 'hifzTadabbur', 'tadabbur', 'review'].map((k) => d[k]).filter(Boolean));
    const keys = new Set(items.flatMap((i) => Object.keys(i)));
    // حال الختمة المنتهية أيضًا ({ finished, line })
    for (const k of Object.keys(W.wirdDay({ ...K.startWird('days', 30, '2026-12-19'), finished: '2026-12-19' }, '2026-12-20'))) keys.add(k);
    expect([...keys].filter((k) => !fields('Item').includes(k))).toEqual([]);
    expect(Object.keys(data).sort()).toEqual(fields('Payload').sort());
    expect(Object.keys(data.theme).sort()).toEqual(fields('Theme').sort());
    expect(Object.keys(data.days[0]).sort()).toEqual(fields('Day').sort());
    expect(Object.keys(data.days[0].hifz.steps[0]).sort()).toEqual(fields('Step').sort());
  });

  it('الختمات بترتيب أندرويد ونصوصه', () => {
    const java = read('android/app/src/main/java/com/quranalsalaf/app/widgets/WidgetDays.java');
    const list = (src, re) => [...src.match(re)[1].matchAll(/"(\w+)"/g)].map((m) => m[1]);
    expect(list(swift, /static let khatmas = \[([^\]]+)\]/)).toEqual(list(java, /KHATMAS = \{([^}]+)\}/));
    const kw = read('android/app/src/main/java/com/quranalsalaf/app/widgets/KhatmaWidget.java');
    for (const s of ['ختمتي اليوم', 'My khatma today', 'ختمة الحفظ والتدبر', 'Memorize & Reflect Khatma', 'افتح التطبيق لتحديث ختمتك', 'Open the app to update your khatma', 'لا ختمة لديك الآن', 'ابدأ ختمة', 'Start a khatma']) {
      expect(kw).toContain(`"${s}"`);
      expect(swift).toContain(`"${s}"`);
    }
  });
});

describe('الميزة في الآيفون', () => {
  it('الويدجتان في الآيفون وأندرويد: «ختمتي اليوم» (آيفون ٤ أ) و«آية اليوم» وسؤال الويدجت (آيفون ٤ ب)', () => {
    expect(N.hasNative('khatmaWidget', 'ios')).toBe(true);
    expect(N.hasNative('khatmaWidget', 'android')).toBe(true);
    expect(N.hasNative('widgets', 'ios')).toBe(true);
    expect(N.hasNative('widgets', 'android')).toBe(true);
    expect(N.hasNative('khatmaWidget', 'web')).toBe(false);
  });

  it('يُرسل حال «ختمتي اليوم» و«آية اليوم» (الألوان والرواية واللغة) إلى الآيفون', async () => {
    const calls = [];
    vi.resetModules();
    vi.doMock('@capacitor/core', async (orig) => {
      const real = await orig();
      const plugin = {
        setKhatma: (args) => (calls.push(['khatma', args]), Promise.resolve()),
        setAyah: (args) => (calls.push(['ayah', args]), Promise.resolve()),
      };
      return { ...real, Capacitor: { ...real.Capacitor, isNativePlatform: () => true, getPlatform: () => 'ios' }, registerPlugin: () => plugin };
    });
    const W2 = await import('../../src/lib/widgets.js');
    const K2 = await import('../../src/lib/khatma.js');
    expect(W2.khatmaWidgetAvailable()).toBe(true);
    expect(W2.widgetsAvailable()).toBe(true);
    W2.syncWidgets({ wird: K2.startWird('days', 30, '2026-12-19'), hafs: null, now: new Date(2026, 11, 19, 10), theme: THEME });
    W2.syncAyahWidget({ riwayah: 'warsh', theme: THEME });
    expect(calls.map((c) => c[0])).toEqual(['khatma', 'ayah']);
    expect(calls[1][1].data).toEqual({ theme: THEME, riwayah: 'warsh', lang: 'ar' });
    expect(calls[0][1].data.days).toHaveLength(W2.WIDGET_DAYS);
    expect(calls[0][1].data.lang).toBe('ar');
    vi.doUnmock('@capacitor/core');
  });
});

describe('مشروع الآيفون: امتداد الويدجت', () => {
  const pbx = read('ios/App/App.xcodeproj/project.pbxproj');
  const dir = 'ios/App/QuranWidgets';

  it('الامتداد هدف في المشروع، يُضمَّن في التطبيق ويُبنى قبله', () => {
    expect(pbx).toContain('productType = "com.apple.product-type.app-extension";');
    expect(pbx).toContain('/* QuranWidgets.appex in Embed Foundation Extensions */');
    expect(pbx).toMatch(/dstSubfolderSpec = 13;\s+files = \(\s+\w+ \/\* QuranWidgets\.appex in Embed Foundation Extensions \*\/,/);
    expect(pbx).toMatch(/dependencies = \(\s+\w+ \/\* PBXTargetDependency \*\/,\s+\);\s+name = App;/);
    expect(pbx.match(/PRODUCT_BUNDLE_IDENTIFIER = com\.quranalsalaf\.app\.widgets;/g)).toHaveLength(2);
  });

  it('ملفات المنطق والرسم في التطبيق والامتداد معًا، ونقطة البدء في الامتداد وحده', () => {
    for (const f of ['KhatmaDays.swift', 'WidgetStore.swift', 'KhatmaWidgetView.swift']) {
      expect(existsSync(`${dir}/${f}`)).toBe(true);
      expect(pbx.match(new RegExp(`/\\* ${f.replace('.', '\\.')} in Sources \\*/ = \\{`, 'g'))).toHaveLength(2);
    }
    expect(pbx.match(/\/\* QuranWidgetsBundle\.swift in Sources \*\/ = \{/g)).toHaveLength(1);
    expect(read(`${dir}/QuranWidgetsBundle.swift`)).toContain('@main');
    expect(read(`${dir}/Info.plist`)).toContain('<string>com.apple.widgetkit-extension</string>');
  });

  it('المكان المشترك: مجموعة التطبيق نفسها في التطبيق والامتداد', () => {
    const group = '<string>group.com.quranalsalaf.app</string>';
    expect(read('ios/App/App/App.entitlements')).toContain(group);
    expect(read(`${dir}/QuranWidgets.entitlements`)).toContain(group);
    expect(read(`${dir}/WidgetStore.swift`)).toContain('static let group = "group.com.quranalsalaf.app"');
    expect(pbx.match(/CODE_SIGN_ENTITLEMENTS = App\/App\.entitlements;/g)).toHaveLength(2);
    expect(pbx.match(/CODE_SIGN_ENTITLEMENTS = QuranWidgets\/QuranWidgets\.entitlements;/g)).toHaveLength(2);
  });

  it('المقاسات: الصغير والمتوسط والكبير، وشاشة القفل من iOS 16', () => {
    const b = read(`${dir}/QuranWidgetsBundle.swift`);
    expect(b).toContain('[.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular]');
    expect(b).toMatch(/if #available\(iOS 16\.0, \*\) \{\s+return \[\.systemSmall, \.systemMedium, \.systemLarge, \.accessoryRectangular\]/);
    expect(read(`${dir}/KhatmaWidgetView.swift`)).toContain('case small, medium, large, lock');
  });

  it('اسم الويدجت ووصفه في قائمة الويدجتات بلغة الجوال، كأندرويد', () => {
    const strings = (p) => Object.fromEntries([...read(p).matchAll(/"([\w.]+)" = "([^"]+)";/g)].map((m) => [m[1], m[2]]));
    const xml = (p) => Object.fromEntries([...read(p).matchAll(/<string name="(\w+)">([^<]+)<\/string>/g)].map((m) => [m[1], m[2].replace(/\\'/g, "'")]));
    for (const [lp, rp] of [
      ['ar.lproj', 'values'],
      ['en.lproj', 'values-en'],
    ]) {
      const ios = strings(`${dir}/${lp}/Localizable.strings`);
      const android = xml(`android/app/src/main/res/${rp}/strings.xml`);
      expect(ios['khatma.name']).toBe(android.widget_khatma_label);
      expect(ios['khatma.description']).toBe(android.widget_khatma_desc);
    }
  });

  it('الإضافة مسجّلة بأوامر أندرويد، والضغط يصل إلى الصفحة بحدث «open» نفسه، بلا رابط يفتحه غير الويدجت', () => {
    const plugin = read('ios/App/App/Widgets/QuranWidgetsPlugin.swift');
    expect(plugin).toContain('public let jsName = "QuranWidgets"');
    expect(plugin).toContain('CAPPluginMethod(name: "setKhatma"');
    expect(read('android/app/src/main/java/com/quranalsalaf/app/widgets/QuranWidgetsPlugin.java')).toContain('public void setKhatma(');
    expect(plugin).toContain('WidgetCenter.shared.reloadTimelines(ofKind: WidgetStore.khatmaKind)');
    expect(read(`${dir}/WidgetStore.swift`)).toContain('static let khatmaKind = "KhatmaWidget"');
    expect(read(`${dir}/QuranWidgetsBundle.swift`)).toContain('StaticConfiguration(kind: WidgetStore.khatmaKind');
    expect(read('ios/App/App/MainViewController.swift')).toContain('registerPluginInstance(QuranWidgetsPlugin())');
    expect(pbx).toContain('/* QuranWidgetsPlugin.swift in Sources */,');
    // أوامر جولة اللقطات في نسخة التطوير وحدها
    expect(plugin).toMatch(/#if DEBUG\s+m\.append\(CAPPluginMethod\(name: "snapshot"/);
    const scene = read('ios/App/App/SceneDelegate.swift');
    expect(scene).toContain('for context in connectionOptions.urlContexts');
    expect(scene).toContain('WidgetLink.handle');
    expect(read('ios/App/App/Reminders/ReminderCenter.swift')).toContain('func deliverOpen(type: String)');
    expect(read('ios/App/App/Info.plist')).not.toContain('CFBundleURLTypes');
  });

  it('اختبار Swift لمنطق الويدجت ولقطاته في فحص «تطبيق الآيفون»', () => {
    const yml = read('.github/workflows/ios.yml');
    expect(yml).toContain('swiftc ios/App/QuranWidgets/KhatmaDays.swift ios/tests/widgets/main.swift');
    expect(yml).toContain('tests/fixtures/widget-khatma.json');
    const shots = read('scripts/ios/shots.sh');
    expect(shots).toContain('go widgets');
    expect(shots).toContain('widgetopen?type=wird');
    expect(read('src/lib/iosShots.js')).toContain('async widgets(');
  });
});

// ---------- «آية اليوم» (آيفون ٤ ب) ----------
describe('«آية اليوم» في الآيفون', () => {
  const swift = read('ios/App/QuranWidgets/AyahDays.swift');
  const view = read('ios/App/QuranWidgets/AyahWidgetView.swift');
  const bundle = read('ios/App/QuranWidgets/QuranWidgetsBundle.swift');
  const pbx = read('ios/App/App.xcodeproj/project.pbxproj');
  const fields = (name) => [...swift.match(new RegExp(`struct ${name}: Codable, Equatable \\{([^}]+)\\}`))[1].matchAll(/var (\w+): [^{\n]*\n/g)].map((m) => m[1]);

  // يُكتب من جديد بـ WRITE_FIXTURES=1
  it('tests/fixtures/ayah-days.json: آية كل يوم كما تحسبها الصفحة (ayahIndex)، لاختبار Swift', async () => {
    const { ayahIndex } = await import('../../src/lib/ayahOfDay.js');
    const list = JSON.parse(read('android/app/src/main/res/raw/ayah_of_day.json'));
    const days = [];
    for (let i = -30; i < 400; i += 3) {
      const day = K.addDays('2026-12-19', i);
      days.push({ day, ref: list.entries[ayahIndex(day)].hafs.ref });
    }
    const file = 'tests/fixtures/ayah-days.json';
    if (process.env.WRITE_FIXTURES || !existsSync(file)) writeFileSync(file, `${JSON.stringify(days, null, 1)}\n`);
    expect(JSON.parse(read(file))).toEqual(days);
  });

  it('حقول القائمة وما ترسله الصفحة كما يقرؤها الآيفون', () => {
    const list = JSON.parse(read('android/app/src/main/res/raw/ayah_of_day.json'));
    expect(Object.keys(list).sort()).toEqual(fields('List').sort());
    const e = list.entries[0];
    // topic للصفحة وحدها
    expect(Object.keys(e).filter((k) => k !== 'topic').sort()).toEqual(fields('Entry').sort());
    expect(Object.keys(e.hafs).sort()).toEqual(fields('Shown').sort());
    expect(['theme', 'riwayah', 'lang'].sort()).toEqual(fields('Settings').sort());
    expect(swift).toContain('static let maxSize = 24.0');
    expect(swift).toContain('static let translationRatio = 0.6');
    const java = read('android/app/src/main/java/com/quranalsalaf/app/widgets/AyahWidget.java');
    expect(java).toContain('MAX_SP = 24f');
    expect(java).toContain('TRANSLATION_RATIO = 0.6f');
  });

  it('المتوسط والكبير وحدهما، والاسم والوصف كأندرويد', () => {
    expect(bundle).toContain('AyahWidget()');
    expect(bundle).toContain('.supportedFamilies([.systemMedium, .systemLarge])');
    expect(bundle).toContain('StaticConfiguration(kind: WidgetStore.ayahKind');
    const strings = (p) => Object.fromEntries([...read(p).matchAll(/"([\w.]+)" = "([^"]+)";/g)].map((m) => [m[1], m[2]]));
    const xml = (p) => Object.fromEntries([...read(p).matchAll(/<string name="(\w+)">([^<]+)<\/string>/g)].map((m) => [m[1], m[2]]));
    for (const [lp, rp] of [
      ['ar.lproj', 'values'],
      ['en.lproj', 'values-en'],
    ]) {
      const ios = strings(`ios/App/QuranWidgets/${lp}/Localizable.strings`);
      const android = xml(`android/app/src/main/res/${rp}/strings.xml`);
      expect(ios['ayah.name']).toBe(android.widget_ayah_label);
      expect(ios['ayah.description']).toBe(android.widget_ayah_desc);
    }
  });

  it('الآيات وخطّا المصحف ملفات أندرويد نفسها، في التطبيق والامتداد', () => {
    for (const [name, path] of [
      ['ayah_of_day.json', 'android/app/src/main/res/raw/ayah_of_day.json'],
      ['ayah_hafs.ttf', 'android/app/src/main/res/font/ayah_hafs.ttf'],
      ['ayah_warsh.ttf', 'android/app/src/main/res/font/ayah_warsh.ttf'],
    ]) {
      expect(existsSync(path)).toBe(true);
      expect(pbx).toContain(`path = ../../${path}; sourceTree = SOURCE_ROOT;`);
      expect(pbx.match(new RegExp(`/\\* ${name.replace('.', '\\.')} in Resources \\*/ = \\{`, 'g'))).toHaveLength(2);
    }
    for (const f of ['AyahDays.swift', 'AyahWidgetView.swift']) {
      expect(pbx.match(new RegExp(`/\\* ${f.replace('.', '\\.')} in Sources \\*/ = \\{`, 'g'))).toHaveLength(2);
    }
    expect(view).toContain('CTFontManagerRegisterFontsForURL');
    expect(view).toContain('forResource: "ayah_of_day", withExtension: "json"');
  });

  it('الإضافة: setAyah كأندرويد، ويعيد رسم الويدجت', () => {
    const plugin = read('ios/App/App/Widgets/QuranWidgetsPlugin.swift');
    expect(plugin).toContain('CAPPluginMethod(name: "setAyah"');
    expect(plugin).toContain('WidgetCenter.shared.reloadTimelines(ofKind: WidgetStore.ayahKind)');
    expect(read('android/app/src/main/java/com/quranalsalaf/app/widgets/QuranWidgetsPlugin.java')).toContain('public void setAyah(');
  });

  it('اختبار Swift ولقطات «آية اليوم» في فحص «تطبيق الآيفون»', () => {
    const yml = read('.github/workflows/ios.yml');
    expect(yml).toContain('ios/tests/ayah/main.swift');
    expect(yml).toContain('tests/fixtures/ayah-days.json');
    expect(read('src/lib/iosShots.js')).toContain("widget: 'ayah'");
    expect(read('scripts/ios/shots.sh')).toContain('widgetopen?type=ayah:');
  });
});

describe('سؤال الويدجت في الآيفون (آيفون ٤ ب)', () => {
  const Q = 'كيف أضع ويدجت «ختمتي اليوم» أو «آية اليوم» على الشاشة الرئيسية؟';
  const IOS =
    'اضغط مطولًا على مكان فارغ في الشاشة الرئيسية، ثم «تعديل» ← «إضافة أدوات» (أو زر + في أعلى الشاشة)، وابحث عن قرآن السلف، واختر ما تريد منهما ومقاسه. ولوضع «ختمتي اليوم» على شاشة القفل: اضغط مطولًا عليها ← «تخصيص» ← المكان الذي تحت الساعة.';
  const item = (ios) => faqFor(true, { ios }).flatMap((s) => s.items).find((i) => i.q === Q);

  it('جواب الآيفون بالنص المعتمد، وأندرويد كما كان', () => {
    expect(item(true).a).toBe(IOS);
    expect(item(false).a).toBe(FAQ.flatMap((s) => s.items).find((i) => i.q === Q).a);
    expect(item(false).a).toContain('واختر الأدوات (الويدجت)');
    // بلا شدة كنصوص الواجهة
    expect(IOS).not.toContain('\u0651');
  });

  it('وترجمته الإنجليزية بأسماء أزرار الآيفون', () => {
    expect(en[IOS]).toContain('“Edit” → “Add Widget”');
    expect(en[IOS]).toContain('“Customize”');
  });

  it('صفحة التواصل تختار جواب الآيفون في الآيفون', () => {
    expect(read('src/components/ContactPage.jsx')).toContain('faqFor(has, { offline: canDownload(), ios: isIOS() })');
  });
});
