// اختبار ويدجت «ختمتي اليوم» في الآيفون («آيفون ٤ أ»): حساب ما يُعرض (KhatmaDays.swift) — مقابل WidgetDaysTest.java
// في أندرويد، ومعه ما يخص الآيفون: جدول التبدّل عند منتصف الليل، ورابط الضغط، والضغط على الصغير وشاشة القفل.
// يعمل في فحص «تطبيق الآيفون» (.github/workflows/ios.yml) قبل بناء التطبيق:
//   swiftc ios/App/QuranWidgets/KhatmaDays.swift ios/tests/widgets/main.swift -o wdgtest && ./wdgtest tests/fixtures/widget-khatma.json
import Foundation

var failed = 0
func check(_ ok: Bool, _ what: String, line: Int = #line) {
    if !ok {
        failed += 1
        print("  ✗ \(what) (السطر \(line))")
    }
}

func test(_ name: String, _ body: () throws -> Void) {
    let before = failed
    do { try body() } catch { failed += 1; print("  ✗ خطأ: \(error)") }
    print(failed == before ? "  ✓ \(name)" : "  ✗ \(name)")
}

let riyadh = TimeZone(identifier: "Asia/Riyadh")!
var cal = Calendar(identifier: .gregorian)
cal.timeZone = riyadh
func at(_ y: Int, _ mo: Int, _ d: Int, _ h: Int, _ mi: Int, _ s: Int = 0) -> Date {
    cal.date(from: DateComponents(year: y, month: mo, day: d, hour: h, minute: mi, second: s))!
}

// ما ترسله الصفحة فعلًا (widgetDays في src/lib/widgets.js)، يكتبه اختبار الوحدات tests/unit/widgets-ios.test.js
let fixturePath = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "tests/fixtures/widget-khatma.json"
let fixture = FileManager.default.contents(atPath: fixturePath)

func payload(_ json: String) -> KhatmaDays.Payload? { KhatmaDays.parse(json.data(using: .utf8)) }

let three = payload("""
{ "theme": { "bg": "#16181D", "ink": "#E8E2D6", "accent": "#C9A04A", "accentText": "#D9B25E", "dark": true }, "lang": "ar",
  "days": [
    { "day": "2026-12-19", "wird": { "line": "الورد ١٢ من ٣٠ · من ص ٢٢١ إلى ٢٤٠", "percent": 37, "done": true },
      "hifz": { "steps": [{ "name": "المراجعة البعيدة", "done": true }, { "name": "المراجعة القريبة", "done": false }, { "name": "حفظ الورد", "done": false }], "done": false },
      "hifzTadabbur": null, "tadabbur": null,
      "review": { "finished": true, "line": "أتممت ختمة المراجعة، تقبل الله منك" } },
    { "day": "2026-12-20", "wird": { "line": "الورد ١٣ من ٣٠", "percent": 40, "done": false }, "hifz": null, "hifzTadabbur": null, "tadabbur": null, "review": null }
  ] }
""")!

test("يوم الجهاز ومنتصف الليل التالي بمنطقته") {
    check(KhatmaDays.dayKey(at(2026, 12, 19, 23, 59), riyadh) == "2026-12-19", "قبل منتصف الليل")
    check(KhatmaDays.dayKey(at(2026, 12, 20, 0, 0), riyadh) == "2026-12-20", "منتصف الليل")
    check(KhatmaDays.dayKey(at(2026, 12, 20, 2, 0), TimeZone(identifier: "UTC")!) == "2026-12-19", "منطقة أخرى")
    check(KhatmaDays.nextMidnight(at(2026, 12, 19, 15, 30), riyadh) == at(2026, 12, 20, 0, 0), "منتصف الليل التالي")
    check(KhatmaDays.nextMidnight(at(2026, 12, 31, 23, 0), riyadh) == at(2027, 1, 1, 0, 0), "آخر السنة")
}

test("ما يُعرض: لا ختمة، أو انتهت الأيام، أو يوم") {
    check(KhatmaDays.kind(nil, today: "2026-12-19") == .empty, "لم يُفتح التطبيق")
    check(KhatmaDays.kind(payload(#"{ "days": [] }"#), today: "2026-12-19") == .empty, "بلا ختمة")
    check(KhatmaDays.kind(three, today: "2026-12-19") == .day, "اليوم")
    check(KhatmaDays.kind(three, today: "2026-12-20") == .day, "الغد")
    check(KhatmaDays.kind(three, today: "2026-12-21") == .stale, "بعد الأيام المرسلة")
    check(KhatmaDays.parse("x".data(using: .utf8)) == nil, "حال غير صحيحة")
}

test("الختمات بترتيب تبويب الختمة، وسطر واحد مع ثلاث") {
    let d = KhatmaDays.dayOf(three, today: "2026-12-19")
    check(KhatmaDays.present(d) == ["wird", "hifz", "review"], "الترتيب، بلا ما ليس فيه (null)")
    check(KhatmaDays.compact(d), "ثلاث ختمات: سطر واحد")
    let d2 = KhatmaDays.dayOf(three, today: "2026-12-20")
    check(KhatmaDays.present(d2) == ["wird"] && !KhatmaDays.compact(d2), "ختمة واحدة")
    check(KhatmaDays.khatmas == ["wird", "hifz", "hifzTadabbur", "tadabbur", "review"], "كأندرويد WidgetDays.KHATMAS")
}

test("العلامات والأسطر") {
    let d = KhatmaDays.dayOf(three, today: "2026-12-19")!
    check(KhatmaDays.doneMark(d.wird!), "أتمّ ورد اليوم: ✓")
    check(!KhatmaDays.doneMark(d.hifz!), "الحفظ لم يتم")
    check(KhatmaDays.doneMark(d.review!), "خُتمت: ✓")
    check(KhatmaDays.line("hifz", d.hifz!, en: false) == "١ من ٣", "خطوات الحفظ مختصرة")
    check(KhatmaDays.line("wird", d.wird!, en: false) == "الورد ١٢ من ٣٠ · من ص ٢٢١ إلى ٢٤٠", "سطر الورد من الصفحة")
    check(KhatmaDays.stepsSummary(d.hifz!.steps, en: true) == "1 of 3", "بالإنجليزية")
    check(KhatmaDays.stepsSummary(nil, en: false) == "", "بلا خطوات")
    check(abs(KhatmaDays.fraction(d.wird!) - 0.37) < 0.0001, "نسبة الشريط")
    check(KhatmaDays.fraction(KhatmaDays.Item(percent: 140)) == 1 && KhatmaDays.fraction(KhatmaDays.Item(percent: -3)) == 0, "النسبة بين ٠ و١")
    check(KhatmaDays.arabicDigits("12 من 30") == "١٢ من ٣٠", "الأرقام العربية")
}

test("النصوص بلغة التطبيق كأندرويد (Texts وKhatmaWidget)") {
    check(KhatmaDays.title(false) == "ختمتي اليوم" && KhatmaDays.title(true) == "My khatma today", "العنوان")
    check(KhatmaDays.name("hifzTadabbur", en: false) == "ختمة الحفظ والتدبر", "اسم ختمة")
    check(KhatmaDays.name("review", en: true) == "Revision Khatma", "اسم ختمة بالإنجليزية")
    let empty = KhatmaDays.message(.empty, en: false)
    check(empty.text == "لا ختمة لديك الآن" && empty.action == "ابدأ ختمة", "بلا ختمة")
    let stale = KhatmaDays.message(.stale, en: true)
    check(stale.text == "Open the app to update your khatma" && stale.action == "Open the app", "بعد الأيام المرسلة")
}

test("جدول التبدّل عند منتصف الليل: الآن ثم أول كل يوم مرسل، ثم أول اليوم بعد آخرها") {
    let now = at(2026, 12, 19, 21, 15)
    let dates = KhatmaDays.entryDates(three, now: now, tz: riyadh)
    check(dates == [now, at(2026, 12, 20, 0, 0, 1), at(2026, 12, 21, 0, 0, 1)], "اليومان ثم «افتح التطبيق»: \(dates)")
    check(KhatmaDays.dayKey(dates[2], riyadh) == "2026-12-21" && KhatmaDays.kind(three, today: KhatmaDays.dayKey(dates[2], riyadh)) == .stale, "آخرها بعد الأيام المرسلة")
    check(KhatmaDays.entryDates(nil, now: now, tz: riyadh) == [now], "بلا حال: الآن وحدها")
}

test("ما ترسله الصفحة فعلًا (٣٠ يومًا من widgetDays)") {
    guard let fixture, let p = KhatmaDays.parse(fixture) else {
        check(false, "لا يُقرأ \(fixturePath)")
        return
    }
    check(p.days?.count == 30, "٣٠ يومًا")
    check(p.lang == "ar" && p.theme?.bg != nil, "اللغة والألوان")
    let first = p.days![0]
    check(KhatmaDays.present(first) == ["wird", "hifz", "tadabbur"], "ختمات اليوم الأول: \(KhatmaDays.present(first))")
    check(first.hifz?.steps?.isEmpty == false, "خطوات الحفظ")
    let now = cal.date(from: DateComponents(year: 2026, month: 12, day: 19, hour: 10))!
    let dates = KhatmaDays.entryDates(p, now: now, tz: riyadh)
    check(dates.count == 31, "الآن و٢٩ منتصف ليل ثم «افتح التطبيق»: \(dates.count)")
}

test("رابط الضغط ونوع الفتح") {
    let url = KhatmaDays.link("hifzTadabbur")
    check(url.absoluteString == "quranalsalaf://open?type=hifzTadabbur", url.absoluteString)
    for t in KhatmaDays.khatmas + ["khatma", "ayah:2255"] {
        check(KhatmaDays.openType(KhatmaDays.link(t)) == t, t)
    }
    for s in ["quranalsalaf://open?type=x", "quranalsalaf://other?type=wird", "https://open?type=wird", "quranalsalaf://open", "quranalsalaf://open?type=ayah:x"] {
        check(KhatmaDays.openType(URL(string: s)!) == nil, s)
    }
}

test("الضغط على الصغير وشاشة القفل: ختمة واحدة ← مهمتها، وإلا تبويب «الختمة»") {
    check(KhatmaDays.singleTap(KhatmaDays.dayOf(three, today: "2026-12-20")) == "wird", "ختمة واحدة")
    check(KhatmaDays.singleTap(KhatmaDays.dayOf(three, today: "2026-12-19")) == "khatma", "ثلاث")
    check(KhatmaDays.singleTap(nil) == "khatma", "بلا ختمة")
}

test("الألوان: ألوان التطبيق، والمظهر الافتراضي قبلها") {
    let p = KhatmaDays.palette(three.theme)
    check(p.bg == KhatmaDays.RGBA(r: 0x16 / 255.0, g: 0x18 / 255.0, b: 0x1D / 255.0, a: 1), "الخلفية")
    check(abs(p.muted.a - 0xB8 / 255.0) < 0.0001 && p.muted.r == p.ink.r, "النص الثانوي: نص المصحف بشفافية")
    let def = KhatmaDays.palette(nil)
    check(def.bg == KhatmaDays.parseColor("#F5EDDC", "#000000") && def.accentText == def.accent, "الافتراضي")
    check(KhatmaDays.parseColor("red", "#8A6110") == KhatmaDays.parseColor("#8A6110", "#000000"), "لون غير صحيح")
    check(KhatmaDays.parseColor("#80FFFFFF", "#000000").a == 128 / 255.0, "بشفافية")
}

print(failed == 0 ? "نجحت كل اختبارات ويدجت «ختمتي اليوم»" : "فشل \(failed)")
exit(failed == 0 ? 0 : 1)
