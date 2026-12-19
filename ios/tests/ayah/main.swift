// اختبار ويدجت «آية اليوم» في الآيفون («آيفون ٤ ب»): آية كل يوم (AyahDays.swift) — مقابل AyahDaysTest.java في أندرويد،
// وعلى القائمة المبنية نفسها (android/app/src/main/res/raw/ayah_of_day.json)، ومع آية كل يوم كما تحسبها الصفحة
// (tests/fixtures/ayah-days.json، يكتبه tests/unit/widgets-ios.test.js من ayahIndex في src/lib/ayahOfDay.js).
// يعمل في فحص «تطبيق الآيفون» (.github/workflows/ios.yml) قبل بناء التطبيق:
//   swiftc ios/App/QuranWidgets/KhatmaDays.swift ios/App/QuranWidgets/AyahDays.swift ios/tests/ayah/main.swift -o ayahtest
//   ./ayahtest android/app/src/main/res/raw/ayah_of_day.json tests/fixtures/ayah-days.json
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

let args = CommandLine.arguments
let listPath = args.count > 1 ? args[1] : "android/app/src/main/res/raw/ayah_of_day.json"
let daysPath = args.count > 2 ? args[2] : "tests/fixtures/ayah-days.json"
let list = AyahDays.parseList(FileManager.default.contents(atPath: listPath))
let EPOCH = "2026-11-21"

test("رقم اليوم بلا أثر للمنطقة الزمنية (كأندرويد)") {
    check(AyahDays.dayNumber("1970-01-01") == 0, "أول يوم")
    check(AyahDays.dayNumber("1970-01-02") == 1, "اليوم الثاني")
    check(AyahDays.dayNumber("2028-03-01")! - AyahDays.dayNumber("2028-02-29")! == 1, "السنة الكبيسة")
    check(AyahDays.dayNumber("2027-01-01")! - AyahDays.dayNumber("2026-12-31")! == 1, "آخر السنة")
    check(AyahDays.dayNumber("x") == nil, "يوم غير صحيح")
}

test("موضع آية اليوم: من epoch بالترتيب، وتعود الدورة (كأندرويد)") {
    check(AyahDays.index(day: EPOCH, epoch: EPOCH, count: 47) == 0, "يوم epoch")
    check(AyahDays.index(day: "2026-11-22", epoch: EPOCH, count: 47) == 1, "التالي")
    check(AyahDays.index(day: "2026-12-01", epoch: EPOCH, count: 47) == 10, "بعد عشرة أيام")
    check(AyahDays.index(day: "2027-01-06", epoch: EPOCH, count: 47) == 46, "آخرها")
    check(AyahDays.index(day: "2027-01-07", epoch: EPOCH, count: 47) == 0, "تعود الدورة")
    check(AyahDays.index(day: "2026-11-20", epoch: EPOCH, count: 47) == 46, "قبل epoch بالعكس")
    check(AyahDays.index(day: EPOCH, epoch: EPOCH, count: 0) == 0, "قائمة فارغة")
}

test("القائمة المبنية مع التطبيق: ٤٧ آية من epoch، بنصّي الروايتين والترجمة") {
    guard let list else {
        check(false, "لا تُقرأ \(listPath)")
        return
    }
    check(list.epoch == EPOCH, "epoch")
    check(list.entries.count == 47, "٤٧ آية: \(list.entries.count)")
    for e in list.entries {
        check(!e.hafs.text.isEmpty && !e.warsh.text.isEmpty && !e.hafs.ref.isEmpty, "نص الآية وسطر سورتها \(e.h)")
        check(e.hafs.refEn?.hasPrefix("Surah ") == true, "سطر السورة بالإنجليزية \(e.h)")
        check(!(e.en ?? "").isEmpty, "الترجمة \(e.h)")
    }
    // اليوم الأول: الزمر ٥٣
    let first = AyahDays.entry(list, today: EPOCH)!
    check(first.hafs.ref == "سورة الزمر · ٥٣" && first.warsh.ref == "سورة الزمر · ٥٠", "آية epoch")
}

test("آية كل يوم كما تحسبها الصفحة (ayahIndex)") {
    guard let list, let data = FileManager.default.contents(atPath: daysPath),
          let days = try? JSONDecoder().decode([[String: String]].self, from: data) else {
        check(false, "لا يُقرأ \(daysPath)")
        return
    }
    check(days.count > 100, "أيام كثيرة: \(days.count)")
    for d in days {
        guard let day = d["day"], let ref = d["ref"] else { continue }
        check(AyahDays.entry(list, today: day)?.hafs.ref == ref, "\(day): \(ref)")
    }
}

test("الرواية واللغة والترجمة") {
    guard let e = AyahDays.entry(list, today: EPOCH) else {
        check(false, "لا قائمة")
        return
    }
    let hafs = AyahDays.shown(e, nil)
    check(hafs.text == e.hafs.text && hafs.ref == e.hafs.ref, "قبل أول فتح: حفص بالعربية")
    let warsh = AyahDays.shown(e, AyahDays.Settings(theme: nil, riwayah: "warsh", lang: "ar"))
    check(warsh.text == e.warsh.text && warsh.ref == "سورة الزمر · ٥٠", "ورش")
    let en = AyahDays.Settings(theme: nil, riwayah: "hafs", lang: "en")
    check(AyahDays.shown(e, en).ref == "Surah Az-Zumar · 53", "سطر السورة بالإنجليزية")
    check(AyahDays.translation(e, en) == e.en, "الترجمة بالإنجليزية")
    check(AyahDays.translation(e, nil) == nil, "لا ترجمة بالعربية")
    check(AyahDays.title(false) == "آية اليوم" && AyahDays.title(true) == "Verse of the day", "العنوان")
}

test("الضغط يفتح صفحة الآية (ayah:رقم آية حفص من ٠)") {
    guard let e = AyahDays.entry(list, today: EPOCH) else { return }
    check(AyahDays.openType(e) == "ayah:\(e.h[0])", AyahDays.openType(e))
    check(KhatmaDays.openType(KhatmaDays.link(AyahDays.openType(e))) == AyahDays.openType(e), "رابط الويدجت")
}

test("ما ترسله الصفحة (setAyah)") {
    let s = AyahDays.parseSettings(##"{ "theme": { "bg": "#2B2B2E", "ink": "#E8E6E1", "accent": "#E2B65A", "accentText": "#E2B65A", "dark": true }, "riwayah": "warsh", "lang": "en" }"##.data(using: .utf8))
    check(s?.warsh == true && s?.en == true && s?.theme?.bg == "#2B2B2E", "الألوان والرواية واللغة")
    check(AyahDays.parseSettings("x".data(using: .utf8)) == nil, "غير صحيح")
}

test("جدول التبدّل: الآن ثم أول الأيام السبعة التالية") {
    let riyadh = TimeZone(identifier: "Asia/Riyadh")!
    var cal = Calendar(identifier: .gregorian)
    cal.timeZone = riyadh
    let now = cal.date(from: DateComponents(year: 2026, month: 12, day: 19, hour: 21))!
    let dates = AyahDays.entryDates(now: now, tz: riyadh)
    check(dates.count == 8 && dates[0] == now, "ثمانية")
    check(dates[1] == cal.date(from: DateComponents(year: 2026, month: 12, day: 20, hour: 0, minute: 0, second: 1))!, "أول الغد")
    check(KhatmaDays.dayKey(dates[7], riyadh) == "2026-12-26", "السابع")
}

test("علامة نهاية الآية لا تبدأ سطرًا وحدها (تلتصق بآخر كلمة)") {
    guard let list else { return }
    for e in list.entries {
        for text in [e.hafs.text, e.warsh.text] {
            let joined = AyahDays.joinMarkers(text)
            let words = joined.components(separatedBy: " ")
            check(!words.contains(where: AyahDays.isMarker), "علامة منفصلة في \(e.h)")
            check(joined.replacingOccurrences(of: "\u{00A0}", with: " ") == text, "النص نفسه \(e.h)")
        }
    }
    let kursi = list.entries.first { $0.hafs.ref == "سورة البقرة · ٢٥٥" }!
    check(AyahDays.joinMarkers(kursi.hafs.text).contains("ٱلۡعَظِيمُ\u{00A0}"), "آية الكرسي: العلامة بعد «العظيم»")
    check(AyahDays.isMarker("٥٠") && AyahDays.isMarker("\u{FC34}") && !AyahDays.isMarker("ٱللَّهِ") && !AyahDays.isMarker("۞"), "ما العلامة")
    check(AyahDays.joinMarkers("كلمة") == "كلمة", "كلمة واحدة")
}

test("أكبر خط تسع به المساحة (كأندرويد fitSize)") {
    check(AyahDays.fitSize { _ in true } == 24, "الأكبر")
    check(AyahDays.fitSize { $0 <= 14 } == 14, "أول ما يسع")
    check(AyahDays.fitSize { _ in false } == 8, "الأصغر")
}

print(failed == 0 ? "نجحت كل اختبارات ويدجت «آية اليوم»" : "فشل \(failed)")
exit(failed == 0 ? 0 : 1)
