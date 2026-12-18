// تذكير الختمة في الآيفون («آيفون ٣ أ»، ٢٠٢٦-١٢-١٨): الآيفون لا يقبل أكثر من ٦٤ إشعارًا مجدولًا للتطبيق كله، فتُرسل
// الصفحة أقرب ٦٤ من كل الختمات معًا بترتيب الوقت (بقرار صاحب المشروع) — capReminders وsyncReminders في
// src/lib/reminders.js، وإضافة الآيفون ios/App/App/Reminders/ بأوامر أندرويد نفسها.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => ({ calls: [], platform: 'ios' }));
vi.mock('@capacitor/core', async (orig) => {
  const real = await orig();
  const plugin = {
    set: (args) => {
      fake.calls.push(args);
      return Promise.resolve();
    },
    checkPermission: () => Promise.resolve({ granted: true }),
    requestPermission: () => Promise.resolve({ granted: true }),
    openSettings: () => Promise.resolve(),
    addListener: () => Promise.resolve({ remove() {} }),
  };
  return {
    ...real,
    Capacitor: { ...real.Capacitor, isNativePlatform: () => true, getPlatform: () => fake.platform },
    registerPlugin: () => plugin,
  };
});

const load = (f) => JSON.parse(readFileSync(`public/data/${f}.json`, 'utf8'));
const Q = { ...load('quran'), qcf: load('qcf4') };
const at = (s, a) => Q.verses.findIndex((v) => v.s === s && v.a === a);
const LAST = Q.verses.length - 1;
const read = (p) => readFileSync(p, 'utf8');

let R;
let K;
let H;
let V;
beforeEach(async () => {
  Object.assign(fake, { calls: [], platform: 'ios' });
  localStorage.clear();
  vi.resetModules();
  R = await import('../../src/lib/reminders.js');
  K = await import('../../src/lib/khatma.js');
  H = await import('../../src/lib/hifz.js');
  V = await import('../../src/lib/review.js');
});

const item = (day, time) => ({ day, time, title: 't', body: 'b' });
const days = (n, time, from = 20) => Array.from({ length: n }, (_, i) => item(`2026-11-${String(from + i).padStart(2, '0')}`, time));

describe('capReminders: أقرب ٦٤ من كل الأنواع معًا', () => {
  it('ما دون الحدّ يبقى كما هو', () => {
    const lists = { wird: days(5, '20:00'), hifz: [] };
    expect(R.capReminders(lists)).toBe(lists);
    expect(R.IOS_MAX_REMINDERS).toBe(64);
  });

  it('فوق الحدّ: الأقرب وقتًا، وكل قائمة بترتيبها، والتساوي بترتيب الأنواع', () => {
    const lists = { wird: days(4, '20:00'), hifz: days(4, '05:00'), review: days(4, '20:00') };
    const out = R.capReminders(lists, 6);
    // ٢٠: الحفظ ٥:٠٠ ثم الورد والمراجعة ٨:٠٠ · ٢١: الحفظ ثم الورد والمراجعة
    expect(out.hifz.map((x) => x.day)).toEqual(['2026-11-20', '2026-11-21']);
    expect(out.wird.map((x) => x.day)).toEqual(['2026-11-20', '2026-11-21']);
    expect(out.review.map((x) => x.day)).toEqual(['2026-11-20', '2026-11-21']);
    expect(R.capReminders(lists, 5).review.map((x) => x.day)).toEqual(['2026-11-20']);
    expect(R.capReminders(lists, 5).wird.map((x) => x.day)).toEqual(['2026-11-20', '2026-11-21']);
  });

  it('ختمة واحدة تأخذ أيامها الثلاثين، وثلاث ختمات نحو ٢١ يومًا لكلٍّ', () => {
    const one = R.capReminders({ wird: R.reminderItems('wird', K.startWird('days', 30, '2026-11-20', '20:00'), null, new Date(2026, 10, 20, 9)) });
    expect(one.wird).toHaveLength(30);
    const three = R.capReminders({ wird: days(30, '20:00', 1), hifz: days(30, '17:00', 1), review: days(30, '06:00', 1) });
    const counts = Object.values(three).map((l) => l.length);
    expect(counts.reduce((a, b) => a + b)).toBe(64);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  });
});

describe('الإرسال إلى الآيفون', () => {
  const sets = () => fake.calls;
  const total = () => {
    const last = {};
    for (const c of sets()) last[c.type] = c.items;
    return Object.values(last).reduce((n, l) => n + l.length, 0);
  };

  it('التذكير متاح في الآيفون', () => {
    expect(R.remindersAvailable()).toBe(true);
  });

  it('ختمة واحدة: ثلاثون يومًا كأندرويد', () => {
    const now = new Date(2026, 10, 20, 9, 0);
    R.syncReminders({ wird: K.startWird('days', 30, '2026-11-20', '20:00'), hafs: Q, now });
    expect(sets().find((c) => c.type === 'wird').items).toHaveLength(30);
  });

  it('ثلاث ختمات بتذكير: لا يتجاوز المرسل كله ٦٤، والأقرب وقتًا', () => {
    const now = new Date(2026, 10, 20, 9, 0);
    const wird = K.startWird('days', 30, '2026-11-20', '20:00');
    const hifz = H.startHifz({ dir: 'forward', start: at(19, 1), end: LAST, known: true, lines: 15, near: 3, far: 'hizb', reminder: '17:00' }, '2026-11-20');
    const review = V.startReview(Q, { dir: 'reverse', start: at(114, 1), end: at(67, 1), mode: 'unit', unit: 'juz', reminder: '06:30' }, '2026-11-20');
    R.syncReminders({ wird, hifz, review, hafs: Q, now });
    expect(total()).toBe(64);
    const by = Object.fromEntries(sets().map((c) => [c.type, c.items]));
    // المراجعة ٦:٣٠ اليوم مضى وقتها (٩:٠٠)، فتبدأ من الغد
    expect(by.review[0].day).toBe('2026-11-21');
    expect(by.wird[0].day).toBe('2026-11-20');
    const lastDay = (l) => l.at(-1).day;
    // كلها تنتهي في يومين متتاليين على الأكثر: لا يُترك يوم قريب لختمة ويُؤخذ أبعد منه لأخرى
    const ends = [by.wird, by.hifz, by.review].map(lastDay).sort();
    expect(K.daysBetween(ends[0], ends.at(-1))).toBeLessThanOrEqual(1);
  });

  it('أندرويد بلا حدّ: ثلاثون لكل ختمة', () => {
    fake.platform = 'android';
    const now = new Date(2026, 10, 20, 9, 0);
    const wird = K.startWird('days', 30, '2026-11-20', '20:00');
    const hifz = H.startHifz({ dir: 'forward', start: at(19, 1), end: LAST, known: true, lines: 15, near: 3, far: 'hizb', reminder: '17:00' }, '2026-11-20');
    const review = V.startReview(Q, { dir: 'reverse', start: at(114, 1), end: at(67, 1), mode: 'unit', unit: 'juz', reminder: '06:30' }, '2026-11-20');
    R.syncReminders({ wird, hifz, review, hafs: Q, now });
    expect(total()).toBe(90);
  });

  it('حذف ختمة يعيد إرسال الأخرى بأيامها كاملة', () => {
    const now = new Date(2026, 10, 20, 9, 0);
    const wird = K.startWird('days', 30, '2026-11-20', '20:00');
    const hifz = H.startHifz({ dir: 'forward', start: at(19, 1), end: LAST, known: true, lines: 15, near: 3, far: 'hizb', reminder: '17:00' }, '2026-11-20');
    const review = V.startReview(Q, { dir: 'reverse', start: at(114, 1), end: at(67, 1), mode: 'unit', unit: 'juz', reminder: '06:30' }, '2026-11-20');
    R.syncReminders({ wird, hifz, review, hafs: Q, now });
    R.syncReminders({ wird, hifz: null, review: null, hafs: Q, now });
    const last = sets().filter((c) => c.type === 'wird').at(-1);
    expect(last.items).toHaveLength(30);
    expect(total()).toBe(30);
  });
});

describe('إضافة QuranReminders في الآيفون', () => {
  const swift = read('ios/App/App/Reminders/QuranRemindersPlugin.swift');
  const center = read('ios/App/App/Reminders/ReminderCenter.swift');
  const plan = read('ios/App/App/Reminders/ReminderPlan.swift');
  const pbx = read('ios/App/App.xcodeproj/project.pbxproj');

  it('الاسم والأوامر والحدث نفسها التي في أندرويد', () => {
    const java = read('android/app/src/main/java/com/quranalsalaf/app/reminders/QuranRemindersPlugin.java');
    expect(swift).toContain('jsName = "QuranReminders"');
    expect(read('src/lib/reminders.js')).toContain("registerPlugin('QuranReminders')");
    const methods = (src, re) => [...src.matchAll(re)].map((m) => m[1]).sort();
    const ios = methods(swift, /CAPPluginMethod\(name: "(\w+)"/g);
    const android = methods(java, /@PluginMethod[^\n]*\n\s*public void (\w+)\(/g);
    expect(ios).toEqual(['checkPermission', 'openSettings', 'requestPermission', 'set']);
    expect(ios).toEqual(android);
    // الضغط على الإشعار يُحفظ حتى تستمع الصفحة (ولو فُتح التطبيق به من الإغلاق)
    expect(swift).toContain('notifyListeners("open", data: ["type": type], retainUntilConsumed: true)');
  });

  it('الأنواع الخمسة نفسها، والحدّ ٦٤ كالصفحة', () => {
    // الأسماء بين علامتي التنصيص في سطر TYPES / types
    const types = (src) => [...src.match(/types = [\[{]([^\]}]+)[\]}]/i)[1].matchAll(/"(\w+)"/g)].map((m) => m[1]);
    expect(types(plan)).toEqual(['wird', 'hifz', 'review', 'tadabbur', 'hifzTadabbur']);
    expect(types(read('android/app/src/main/java/com/quranalsalaf/app/reminders/ReminderSchedule.java'))).toEqual(types(plan));
    expect(plan).toContain('static let maxPending = 64');
  });

  it('الجدولة باليوم والوقت المحليين، وإظهار التذكير والتطبيق مفتوح، ولا يمسّ إشعار التحميل', () => {
    expect(center).toContain('UNCalendarNotificationTrigger(dateMatching: c, repeats: false)');
    expect(plan).toContain('return DateComponents(year: y, month: mo, day: dd, hour: h, minute: mi)'); // بلا منطقة زمنية
    expect(center).toContain('ReminderPlan.select(stored(), now: now)');
    expect(center).toMatch(/hasPrefix\(ReminderPlan\.idPrefix\) \{\s*completionHandler\(\[\.banner, \.list, \.sound\]\)/);
    expect(read('ios/App/App/Audio/QuranDownloads.swift')).toContain('identifier: "quran-download-result"');
    expect(plan).toContain('static let idPrefix = "reminder-"');
  });

  it('مندوب الإشعارات يُنصَّب عند الإقلاع، والإضافة مسجّلة، والملفات في المشروع', () => {
    expect(read('ios/App/App/AppDelegate.swift')).toMatch(/didFinishLaunchingWithOptions[\s\S]*ReminderCenter\.shared\.install\(\)[\s\S]*return true/);
    expect(read('ios/App/App/MainViewController.swift')).toContain('registerPluginInstance(QuranRemindersPlugin())');
    for (const f of ['ReminderPlan.swift', 'ReminderCenter.swift', 'QuranRemindersPlugin.swift']) {
      expect(pbx).toContain(`path = ${f};`);
      expect(pbx).toMatch(new RegExp(`/\\* ${f.replace('.', '\\.')} in Sources \\*/,`));
    }
    expect(pbx).toContain('path = Reminders;');
  });

  it('اختبار Swift للجدولة يعمل في فحص GitHub، ولقطة التذكير في جولة المحاكي', () => {
    const wf = read('.github/workflows/ios.yml');
    expect(wf).toContain('swiftc ios/App/App/Reminders/ReminderPlan.swift ios/tests/reminders/main.swift');
    expect(read('ios/tests/reminders/main.swift')).toContain('ReminderPlan.select(');
    const sh = read('scripts/ios/shots.sh');
    for (const s of ['go remind', 'go khatma', 'shot iphone-khatma-reminder', 'iphone-reminder-lockscreen']) expect(sh).toContain(s);
    const tour = read('src/lib/iosShots.js');
    for (const s of ['async remind()', 'async khatma()']) expect(tour).toContain(s);
  });
});
