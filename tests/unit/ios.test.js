// تطبيق الآيفون والآيباد (الآيفون ١، ٢٠٢٦-١٢-١٦): الميزات الأصلية لكل منصة (ما لم يُبنَ بعد للآيفون يعمل بنسخة
// الموقع أو يُخفى، وأندرويد كما هو)، ومعلومات الجهاز في رسالة الواتساب، وحساب سحب الرجوع، وملفات مشروع ios/
import { readFileSync, existsSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// المنصة يُتحكَّم فيها من الاختبار: 'web' أو 'android' أو 'ios'
const fake = vi.hoisted(() => ({ platform: 'web' }));
vi.mock('@capacitor/core', async (orig) => {
  const real = await orig();
  return {
    ...real,
    Capacitor: { ...real.Capacitor, isNativePlatform: () => fake.platform !== 'web', getPlatform: () => fake.platform },
    registerPlugin: () => new Proxy({}, { get: () => () => Promise.reject(new Error('لا إضافة')) }),
  };
});
vi.mock('@capacitor/app', () => ({ App: { getInfo: async () => ({ version: '1.0.0' }) } }));

const N = await import('../../src/lib/native.js');
const F = await import('../../src/lib/feedback.js');
const { remindersAvailable } = await import('../../src/lib/reminders.js');
const { widgetsAvailable } = await import('../../src/lib/widgets.js');
const { useNativeAudio } = await import('../../src/lib/nativeAudio.js');
const { nativeSaving, supported: offlineSupported } = await import('../../src/lib/offline.js');
const { rangeDownloadAvailable } = await import('../../src/lib/player.js');
const { saveAvailable } = await import('../../src/lib/shareFiles.js');
const { faqFor } = await import('../../src/lib/faq.js');
const E = await import('../../src/lib/edgeBack.js');
const { readVersion, versionCode } = await import('../../scripts/release/version.mjs');

// المسارات من جذر المستودع (مجلد تشغيل الاختبارات)
const read = (p) => readFileSync(p, 'utf8');

beforeEach(() => {
  fake.platform = 'web';
});

describe('الميزات الأصلية لكل منصة', () => {
  const each = () => ({
    audio: useNativeAudio(),
    downloads: nativeSaving(),
    reminders: remindersAvailable(),
    widgets: widgetsAvailable(),
    rating: F.ratingAvailable(),
    save: saveAvailable(),
  });

  it('المنصة: الموقع وأندرويد والآيفون', () => {
    expect(N.platform()).toBe('web');
    fake.platform = 'ios';
    expect(N.platform()).toBe('ios');
    expect(N.isIOS()).toBe(true);
    expect(N.isNative()).toBe(true);
  });

  it('أندرويد: كل الميزات بإضافاته كما كانت', () => {
    fake.platform = 'android';
    expect(each()).toEqual({ audio: true, downloads: true, reminders: true, widgets: true, rating: true, save: true });
  });

  it('الآيفون الآن: التلاوة والتحميل والتذكير والحفظ في الصور والتقييم وتنبيه التحديث وويدجت «ختمتي اليوم» بإضافات الآيفون (حتى آيفون ٤ أ)، و«آية اليوم» مخفي', () => {
    fake.platform = 'ios';
    expect(each()).toEqual({ audio: true, downloads: true, reminders: true, widgets: false, rating: true, save: true });
    expect(N.NATIVE_FEATURES.ios).toEqual(['audio', 'downloads', 'reminders', 'khatmaWidget', 'gallery', 'rating', 'update']);
    expect(N.hasNative('khatmaWidget', 'ios')).toBe(true);
    expect(N.hasNative('update', 'ios')).toBe(true);
    // واتساب ومعلومات الجهاز في الآيفون كما كانا
    expect(N.hasNative('feedback', 'ios')).toBe(false);
  });

  it('سطر «تقييم التطبيق» في الإعدادات: أندرويد، والآيفون مخفي حتى رقمه في آب ستور (آيفون ٥)', () => {
    expect(F.APP_STORE_ID).toBe('');
    expect(F.rateLineAvailable('android')).toBe(true);
    expect(F.rateLineAvailable('ios')).toBe(false);
    expect(F.rateLineAvailable('ios', '1234567890')).toBe(true);
    expect(F.rateLineAvailable('web', '1234567890')).toBe(false);
    expect(F.appStoreReviewUrl('1234567890')).toBe('itms-apps://apps.apple.com/app/id1234567890?action=write-review');
  });

  it('تنزيل الصوت: في الموقع وأندرويد والآيفون (آيفون ٢ ب)', () => {
    const can = () => ({ range: rangeDownloadAvailable(), reciter: offlineSupported() });
    fake.platform = 'android';
    expect(can()).toEqual({ range: true, reciter: true });
    fake.platform = 'ios';
    expect(can()).toEqual({ range: true, reciter: true });
    fake.platform = 'web';
    expect(can().range).toBe(true);
  });

  it('الموقع: لا ميزة أصلية، و«حفظ في الصور» تنزيلًا', () => {
    expect(each()).toEqual({ audio: false, downloads: false, reminders: false, widgets: false, rating: false, save: true });
  });

  it('hasNative بمنصة صريحة', () => {
    expect(N.hasNative('audio', 'android')).toBe(true);
    expect(N.hasNative('audio', 'ios')).toBe(true);
    expect(N.hasNative('downloads', 'ios')).toBe(true);
    expect(N.hasNative('reminders', 'ios')).toBe(true);
    expect(N.hasNative('widgets', 'ios')).toBe(false);
    expect(N.hasNative('audio', 'web')).toBe(false);
    expect(N.hasNative('شيء', 'android')).toBe(false);
  });

  it('الأسئلة الشائعة: في الآيفون سؤال التلاوة والشاشة مقفلة والاستماع بلا إنترنت والتذكير (آيفون ٣ أ)، ولا يظهر الويدجت قبل بنائه', () => {
    const qs = (has) => faqFor(has, { offline: offlineSupported() }).flatMap((s) => s.items.map((i) => i.q));
    fake.platform = 'ios';
    const ios = qs(N.hasNative);
    fake.platform = 'android';
    const android = qs(N.hasNative);
    expect(android).toEqual(qs(true));
    expect(android.length - ios.length).toBe(1);
    expect(ios).toContain('هل تستمر التلاوة إذا أقفلت الشاشة؟');
    expect(ios).toContain('هل أستطيع الاستماع بلا إنترنت؟');
    expect(android).toContain('هل أستطيع الاستماع بلا إنترنت؟');
    expect(ios).toContain('كيف أضبط تذكيرًا يوميًا لختمتي؟');
    expect(ios.filter((q) => !android.includes(q))).toEqual([]);
    expect(android.filter((q) => !ios.includes(q))).toHaveLength(1);
    expect(android.filter((q) => !ios.includes(q))[0]).toContain('ويدجت');
  });
});

describe('المشاركة والتواصل في الآيفون', () => {
  it('رابط المشاركة: الموقع في الآيفون حتى يُنشر في آب ستور، والمتجر في أندرويد', () => {
    fake.platform = 'ios';
    expect(F.shareLink()).toBe(N.SITE_URL);
    fake.platform = 'android';
    expect(F.shareLink()).toBe(F.STORE_URL);
    fake.platform = 'web';
    expect(F.shareLink()).toBe(N.SITE_URL);
  });

  it('نسخة النظام ونوع الجهاز من وصف المتصفح', () => {
    const phone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
    expect(F.iosFromAgent(phone, 5)).toEqual({ ios: '18.2', ipad: false });
    expect(F.iosFromAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5_1 like Mac OS X)', 5)).toEqual({ ios: '17.5.1', ipad: false });
    expect(F.iosFromAgent('Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X)', 5)).toEqual({ ios: '17.5', ipad: true });
    // الآيباد يصف نفسه كماك بلا رقم النظام
    expect(F.iosFromAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15', 5)).toEqual({ ios: undefined, ipad: true });
  });

  it('معلومات الجهاز في الآيفون بلا إضافة أصلية: نسخة التطبيق من Capacitor', async () => {
    fake.platform = 'ios';
    const d = await F.deviceInfo();
    expect(d).toMatchObject({ native: true, platform: 'ios', version: '1.0.0' });
  });

  it('واتساب في الآيفون يُفتح بالرابط (لا بإضافة أندرويد)', async () => {
    fake.platform = 'ios';
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    await F.openExternal('https://wa.me/966548470724');
    expect(open).toHaveBeenCalledWith('https://wa.me/966548470724', '_blank', 'noopener');
    open.mockRestore();
  });
});

describe('سحب الرجوع (src/lib/edgeBack.js)', () => {
  it('يبدأ من شريط الحافة اليمنى وحده (واليسرى بالإنجليزية)', () => {
    expect(E.atEdge(389, 390)).toBe(true);
    expect(E.atEdge(390 - E.EDGE_PX, 390)).toBe(true);
    expect(E.atEdge(390 - E.EDGE_PX - 1, 390)).toBe(false);
    expect(E.atEdge(5, 390)).toBe(false);
    expect(E.atEdge(5, 390, false)).toBe(true);
    expect(E.atEdge(385, 390, false)).toBe(false);
  });

  it('الاتجاه: أفقي نحو الداخل رجوع، والرأسي والخارج ليس رجوعًا', () => {
    expect(E.swipeState(3, 2)).toBe('wait');
    expect(E.swipeState(30, 5)).toBe('track');
    expect(E.swipeState(20, 40)).toBe('abort');
    expect(E.swipeState(-15, 0)).toBe('abort');
  });

  it('يرجع إذا اكتمل السحب أو كان سريعًا، ولا يرجع لسحبة قصيرة بطيئة', () => {
    expect(E.shouldGoBack(E.TRIGGER_PX)).toBe(true);
    expect(E.shouldGoBack(E.TRIGGER_PX - 1, 0.1)).toBe(false);
    expect(E.shouldGoBack(E.FLICK_PX, E.FLICK_SPEED)).toBe(true);
    expect(E.shouldGoBack(E.FLICK_PX - 1, 2)).toBe(false);
    expect(E.progress(0)).toBe(0);
    expect(E.progress(E.TRIGGER_PX * 2)).toBe(1);
  });

  it('لا يُربط في الموقع وأندرويد', () => {
    const add = vi.spyOn(window, 'addEventListener');
    fake.platform = 'android';
    E.installEdgeBack()();
    fake.platform = 'web';
    E.installEdgeBack()();
    expect(add.mock.calls.filter(([t]) => t === 'pointerdown')).toHaveLength(0);
    fake.platform = 'ios';
    const off = E.installEdgeBack();
    expect(add.mock.calls.filter(([t]) => t === 'pointerdown')).toHaveLength(1);
    off();
    add.mockRestore();
  });
});

describe('مشروع الآيفون (ios/)', () => {
  const plist = read('ios/App/App/Info.plist');
  const pbx = read('ios/App/App.xcodeproj/project.pbxproj');

  it('إضافات آيفون ٣ ب في المشروع ومسجلة في الواجهة، وسؤال إذن «الإضافة إلى الصور» بلا إذن كامل', () => {
    const main = read('ios/App/App/MainViewController.swift');
    for (const [dir, name, js] of [
      ['Gallery', 'QuranGalleryPlugin', 'QuranGallery'],
      ['Feedback', 'QuranFeedbackPlugin', 'QuranFeedback'],
      ['Update', 'QuranUpdatePlugin', 'QuranUpdate'],
    ]) {
      expect(existsSync(`ios/App/App/${dir}/${name}.swift`)).toBe(true);
      expect(read(`ios/App/App/${dir}/${name}.swift`)).toContain(`public let jsName = "${js}"`);
      expect(pbx).toContain(`/* ${name}.swift in Sources */,`);
      expect(main).toContain(`registerPluginInstance(${name}())`);
    }
    expect(pbx).toContain('/* StoreLookup.swift in Sources */,');
    expect(plist).toMatch(/<key>NSPhotoLibraryAddUsageDescription<\/key>\s*<string>[^<]+<\/string>/);
    expect(plist).not.toContain('NSPhotoLibraryUsageDescription');
    expect(read('ios/App/App/Gallery/QuranGalleryPlugin.swift')).toContain('requestAuthorization(for: .addOnly)');
    expect(read('.github/workflows/ios.yml')).toContain('ios/tests/update/main.swift');
  });

  it('المعرّف واسم التطبيق والعربية (والويدجت بمعرّف تحته، آيفون ٤ أ)', () => {
    expect(pbx.match(/PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/g)).toEqual([
      ...Array(2).fill('PRODUCT_BUNDLE_IDENTIFIER = com.quranalsalaf.app;'),
      ...Array(2).fill('PRODUCT_BUNDLE_IDENTIFIER = com.quranalsalaf.app.widgets;'),
    ]);
    expect(JSON.parse(read('capacitor.config.json')).appId).toBe('com.quranalsalaf.app');
    expect(plist).toMatch(/<key>CFBundleDisplayName<\/key>\s*<string>قرآن السلف<\/string>/);
    expect(plist).toMatch(/<key>CFBundleDevelopmentRegion<\/key>\s*<string>ar<\/string>/);
  });

  it('الآيفون والآيباد معًا، بالطول والعرض (التطبيق والويدجت)', () => {
    expect(pbx.match(/TARGETED_DEVICE_FAMILY = ([^;]+);/g)).toEqual(Array(4).fill('TARGETED_DEVICE_FAMILY = "1,2";'));
    for (const o of ['Portrait', 'LandscapeLeft', 'LandscapeRight']) expect(plist).toContain(`UIInterfaceOrientation${o}`);
    expect(plist).not.toContain('armv7');
  });

  it('رقم النسخة من package.json كأندرويد (1.0.0، والرقم الداخلي 10000)، والويدجت برقم التطبيق نفسه (شرط آبل)', () => {
    const v = readVersion();
    expect(pbx.match(/MARKETING_VERSION = ([^;]+);/g)).toEqual(Array(4).fill(`MARKETING_VERSION = ${v};`));
    expect(pbx.match(/CURRENT_PROJECT_VERSION = ([^;]+);/g)).toEqual(Array(4).fill(`CURRENT_PROJECT_VERSION = ${versionCode(v)};`));
  });

  it('جولة اللقطات لا تدخل نسخة النشر: لا رابط للتطبيق، ولا يُبنى ملفها إلا بـ IOS_SHOTS', () => {
    expect(plist).not.toContain('CFBundleURLTypes');
    expect(read('vite.config.js')).toContain("__IOS_SHOTS__: JSON.stringify(process.env.IOS_SHOTS === '1')");
    expect(read('.github/workflows/ios.yml')).toMatch(/IOS_SHOTS: '1'\s+run: npm run ios/);
  });

  it('الأيقونة ١٠٢٤ بلا شفافية (شرط آب ستور)', () => {
    const png = readFileSync('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png');
    expect(png.readUInt32BE(16)).toBe(1024);
    expect(png.readUInt32BE(20)).toBe(1024);
    expect(png[25]).toBe(2); // نوع الألوان RGB بلا قناة شفافية
  });

  it('شاشة الإقلاع: خلفية كحلية وكتاب الأيقونة في الوسط، وخلفية الصفحة قبل رسمها كحلية', () => {
    const sb = read('ios/App/App/Base.lproj/LaunchScreen.storyboard');
    expect(sb).toContain('image="SplashBook"');
    expect(sb).toContain('red="0.10196078431372549" green="0.0039215686274509803" blue="0.396078431372549"');
    for (const k of [1, 2, 3]) expect(existsSync(`ios/App/App/Assets.xcassets/SplashBook.imageset/splash-book@${k}x.png`)).toBe(true);
    expect(existsSync('ios/App/App/Assets.xcassets/Splash.imageset')).toBe(false);
    expect(JSON.parse(read('capacitor.config.json')).ios.backgroundColor).toBe('#1A0165');
  });

  it('مشغل التلاوة: إذن التشغيل في الخلفية، وملفات Swift في المشروع، والإضافة مسجّلة في الصفحة', () => {
    expect(plist).toMatch(/<key>UIBackgroundModes<\/key>\s*<array>\s*<string>audio<\/string>\s*<\/array>/);
    for (const f of ['MainViewController.swift', 'Sequencer.swift', 'AudioEngine.swift', 'QuranAudioPlugin.swift']) {
      // مرجع الملف، وبناؤه ضمن مصادر التطبيق
      expect(pbx).toContain(`path = ${f};`);
      expect(pbx).toMatch(new RegExp(`/\\* ${f.replace('.', '\\.')} in Sources \\*/,`));
    }
    expect(read('ios/App/App/Base.lproj/Main.storyboard')).toContain('customClass="MainViewController" customModule="App"');
    // الواجهة تُنشأ في SceneDelegate لا من Main.storyboard: فيها يجب أن تكون MainViewController وإلا لم تُسجل الإضافة
    const scene = read('ios/App/App/SceneDelegate.swift');
    expect(scene).toContain('rootViewController = MainViewController()');
    expect(scene).not.toContain('CAPBridgeViewController()');
    expect(read('ios/App/App/MainViewController.swift')).toContain('registerPluginInstance(QuranAudioPlugin())');
  });

  it('حفظ الصوت على الجهاز (آيفون ٢ ب): ملفات Swift في المشروع، والإضافة مسجّلة، وجلسة التحميل في الخلفية توقظ التطبيق', () => {
    for (const f of ['AudioFiles.swift', 'DownloadBook.swift', 'QuranDownloads.swift', 'QuranDownloadsPlugin.swift']) {
      expect(existsSync(`ios/App/App/Audio/${f}`)).toBe(true);
      expect(pbx).toContain(`path = ${f};`);
      expect(pbx).toMatch(new RegExp(`/\\* ${f.replace('.', '\\.')} in Sources \\*/,`));
    }
    expect(read('ios/App/App/MainViewController.swift')).toContain('registerPluginInstance(QuranDownloadsPlugin())');
    const d = read('ios/App/App/Audio/QuranDownloads.swift');
    expect(d).toContain('URLSessionConfiguration.background(withIdentifier:');
    expect(d).toContain('isDiscretionary = false');
    expect(d).toContain('sessionSendsLaunchEvents = true');
    // مستثنى من نسخ iCloud الاحتياطي، وفي مجلد دائم لا في Caches
    expect(d).toContain('isExcludedFromBackup = true');
    expect(d).toContain('.applicationSupportDirectory');
    expect(d).not.toContain('.cachesDirectory');
    // النظام يوقظ التطبيق لأحداث الجلسة
    const app = read('ios/App/App/AppDelegate.swift');
    expect(app).toContain('handleEventsForBackgroundURLSession');
    expect(app).toContain('QuranDownloads.shared.backgroundCompletion = completionHandler');
    // جلسة الخلفية المعطّلة (خطأ منها قبل أن يكتمل ملف، كما في المحاكي): يكمل بجلسة عادية والتطبيق مفتوح
    expect(d).toContain('NSURLErrorUnknown || e.code == NSURLErrorBackgroundSessionWasDisconnected');
    expect(d).toMatch(/backgroundErrors >= 3 \{\s*useForeground\(id\)/);
    expect(d).toContain('URLSessionConfiguration.default');
    // المشغل يقرأ المحفوظ قبل البثّ
    expect(read('ios/App/App/Audio/AudioEngine.swift')).toContain('AudioFiles.saved(QuranDownloads.root, s)');
  });

  it('إضافة QuranDownloads في الآيفون: الاسم والأوامر والأحداث نفسها التي في أندرويد، وإذن الإشعارات عند أول تحميل', () => {
    const swift = read('ios/App/App/Audio/QuranDownloadsPlugin.swift');
    const java = read('android/app/src/main/java/com/quranalsalaf/app/audio/QuranDownloadsPlugin.java');
    expect(swift).toContain('jsName = "QuranDownloads"');
    expect(read('src/lib/nativeFiles.js')).toContain("registerPlugin('QuranDownloads')");
    const methods = (src, re) => [...src.matchAll(re)].map((m) => m[1]).sort();
    const ios = methods(swift, /CAPPluginMethod\(name: "(\w+)"/g);
    const android = methods(java, /@PluginMethod[^\n]*\n\s*public void (\w+)\(/g);
    expect(ios).toEqual(['cancelFiles', 'freeSpace', 'getState', 'missing', 'pause', 'saveFiles', 'start']);
    expect(ios).toEqual(android);
    for (const ev of ['"state"', '"notice"', '"files"']) expect(swift).toContain(`notifyListeners(${ev}`);
    expect(swift).toContain('requestAuthorization');
    // لا ينتظر التحميل جواب السؤال (قد لا يظهر السؤال أبدًا والشاشة مقفلة): يبدأ قبله، والجواب لا يفعل شيئًا
    expect(swift).toContain('requestAuthorization(options: [.alert, .sound]) { _, _ in }');
    expect(swift.indexOf('QuranDownloads.shared.start(')).toBeLessThan(swift.indexOf('requestAuthorization('));
  });

  it('اختبارات Swift لحفظ الصوت تعمل في فحص GitHub', () => {
    expect(read('.github/workflows/ios.yml')).toContain(
      'swiftc ios/App/App/Audio/AudioFiles.swift ios/App/App/Audio/DownloadBook.swift ios/tests/downloads/main.swift'
    );
  });

  it('إضافة QuranAudio في الآيفون: الاسم والأوامر نفسها التي تستدعيها الصفحة وأندرويد', () => {
    const swift = read('ios/App/App/Audio/QuranAudioPlugin.swift');
    const java = read('android/app/src/main/java/com/quranalsalaf/app/audio/QuranAudioPlugin.java');
    expect(swift).toContain('jsName = "QuranAudio"');
    expect(read('src/lib/nativeAudio.js')).toContain("registerPlugin('QuranAudio')");
    const methods = (src, re) => [...src.matchAll(re)].map((m) => m[1]).sort();
    const ios = methods(swift, /CAPPluginMethod\(name: "(\w+)"/g);
    const android = methods(java, /@PluginMethod[^\n]*\n\s*public void (\w+)\(/g);
    expect(ios).toEqual(['getState', 'loadRange', 'pause', 'resume', 'setOptions', 'setTimer', 'skip', 'stop']);
    expect(ios).toEqual(android);
    // حدث الحالة نفسه
    expect(swift).toContain('notifyListeners("state"');
  });

  it('ترتيب التلاوة في الآيفون يُختبر على الحالات نفسها في فحص GitHub', () => {
    expect(existsSync('ios/App/App/Audio/Sequencer.swift')).toBe(true);
    expect(read('ios/tests/sequencer/main.swift')).toContain('sequence.json');
    expect(read('.github/workflows/ios.yml')).toContain('swiftc ios/App/App/Audio/Sequencer.swift ios/tests/sequencer/main.swift');
  });

  it('شاشة القفل: السابق والتالي والتشغيل، ولا تقديم داخل الآية', () => {
    const e = read('ios/App/App/Audio/AudioEngine.swift');
    for (const c of ['playCommand', 'pauseCommand', 'togglePlayPauseCommand', 'nextTrackCommand', 'previousTrackCommand']) expect(e).toContain(c);
    expect(e).toMatch(/changePlaybackPositionCommand[\s\S]*isEnabled = false/);
    expect(e).toContain('.spokenAudio');
    expect(e).toContain('interruptionNotification');
    expect(e).toContain('oldDeviceUnavailable');
  });

  it('الإضافات المشتركة في مشروع الآيفون (Swift Package Manager)', () => {
    const pkg = read('ios/App/CapApp-SPM/Package.swift');
    for (const p of ['CapacitorApp', 'CapacitorFilesystem', 'CapacitorShare']) expect(pkg).toContain(p);
  });
});
