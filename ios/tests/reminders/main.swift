// اختبار تذكير الختمة في الآيفون («آيفون ٣ أ»): حساب ما يُجدول (ReminderPlan.swift) — مقابل ReminderScheduleTest.java
// في أندرويد، ومعه حدّ الآيفون: أقرب ٦٤ إشعارًا من كل الختمات معًا.
// يعمل في فحص «تطبيق الآيفون» (.github/workflows/ios.yml) قبل بناء التطبيق:
//   swiftc ios/App/App/Reminders/ReminderPlan.swift ios/tests/reminders/main.swift -o remtest && ./remtest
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

// تقويم بمنطقة ثابتة، فلا يتغيّر الاختبار بمنطقة الجهاز
var cal = Calendar(identifier: .gregorian)
cal.timeZone = TimeZone(identifier: "Asia/Riyadh")!

func at(_ y: Int, _ mo: Int, _ d: Int, _ h: Int, _ mi: Int) -> Date {
    cal.date(from: DateComponents(year: y, month: mo, day: d, hour: h, minute: mi))!
}

func day(_ start: Date, _ i: Int) -> String {
    let d = cal.date(byAdding: .day, value: i, to: start)!
    let c = cal.dateComponents([.year, .month, .day], from: d)
    return String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
}

// أيام متتالية لنوع من يومٍ بوقتٍ (كما ترسلها الصفحة)
func days(_ type: String, from start: Date, count: Int, time: String) -> [ReminderItem] {
    (0..<count).map { ReminderItem(type: type, day: day(start, $0), time: time, title: "t", body: "b") }
}

test("اليوم والوقت الصحيحان وحدهما") {
    check(ReminderPlan.components(day: "2026-12-18", time: "20:05") == DateComponents(year: 2026, month: 12, day: 18, hour: 20, minute: 5), "صحيح")
    for (d, t) in [("2026-13-01", "10:00"), ("2026-12-00", "10:00"), ("2026-12-18", "24:00"), ("2026-12-18", "10:60"),
                   ("2026-1-18", "10:00"), ("2026-12-18", "8:00"), ("x", "10:00"), ("2026-12-18", "")] {
        check(ReminderPlan.components(day: d, time: t) == nil, "\(d) \(t)")
    }
    let bad = ReminderItem(type: "wird", day: "2026-11-31", time: "10:00", title: "", body: "")
    check(ReminderPlan.date(bad, calendar: cal) == nil, "٣١ من شهر ثلاثيني")
    let ok = ReminderItem(type: "wird", day: "2026-12-18", time: "20:00", title: "", body: "")
    check(ReminderPlan.date(ok, calendar: cal) == at(2026, 12, 18, 20, 0), "لحظة يوم ووقت محليين")
}

test("قائمة الصفحة: يُترك ما ليس فيه يوم ووقت صحيحان") {
    let raw: [Any] = [
        ["day": "2026-12-18", "time": "20:00", "title": "حان وقت وردك", "body": "الورد ١ من ٣٠"],
        ["day": "2026-12-19", "time": "25:00", "title": "x", "body": "y"],
        ["time": "20:00"],
        "نص",
    ]
    let items = ReminderPlan.parse(type: "wird", raw)
    check(items.count == 1, "واحد صحيح")
    check(items.first == ReminderItem(type: "wird", day: "2026-12-18", time: "20:00", title: "حان وقت وردك", body: "الورد ١ من ٣٠"), "بنصّه")
}

test("المعرّف: نوعه ويومه، والحفظ لا يطابق «الحفظ والتدبر»") {
    let it = ReminderItem(type: "hifz", day: "2026-12-18", time: "20:00", title: "", body: "")
    check(ReminderPlan.identifier(it) == "reminder-hifz-2026-12-18", "المعرّف")
    check(ReminderPlan.belongs("reminder-hifz-2026-12-18", to: "hifz"), "من نوعه")
    check(!ReminderPlan.belongs("reminder-hifzTadabbur-2026-12-18", to: "hifz"), "ليس من الحفظ")
    check(!ReminderPlan.belongs("quran-download-result", to: "wird"), "إشعار التحميل ليس تذكيرًا")
    check(ReminderPlan.isType("hifzTadabbur") && !ReminderPlan.isType("ayah"), "الأنواع الخمسة")
}

test("ختمة واحدة: أيامها الثلاثون كلها، وما مضى وقته لا يُجدول") {
    let now = at(2026, 12, 18, 21, 0)
    let wird = days("wird", from: now, count: 30, time: "20:00")
    let plan = ReminderPlan.select(["wird": wird], now: now, calendar: cal)
    check(plan.count == 29, "اليوم مضى وقته (\(plan.count))")
    check(plan.first?.day == day(now, 1), "من الغد")
    let morning = ReminderPlan.select(["wird": wird], now: at(2026, 12, 18, 9, 0), calendar: cal)
    check(morning.count == 30, "قبل الوقت: الثلاثون كلها")
}

test("حدّ الآيفون: أقرب ٦٤ من كل الختمات معًا بترتيب الوقت") {
    let now = at(2026, 12, 18, 6, 0)
    let all = [
        "wird": days("wird", from: now, count: 30, time: "20:00"),
        "hifz": days("hifz", from: now, count: 30, time: "05:30"),
        "review": days("review", from: now, count: 30, time: "20:00"),
    ]
    let plan = ReminderPlan.select(all, now: now, calendar: cal)
    check(plan.count == ReminderPlan.maxPending, "٦٤ (\(plan.count))")
    // الحفظ اليوم مضى وقته (٥:٣٠)، فأول ما يُجدول الورد ثم المراجعة في الوقت نفسه بترتيب الأنواع
    check(plan[0].type == "wird" && plan[1].type == "review" && plan[0].day == day(now, 0), "الأقرب أولًا، والتساوي بترتيب الأنواع")
    let dates = plan.map { ReminderPlan.date($0, calendar: cal)! }
    check(dates == dates.sorted(), "بترتيب الوقت")
    // ٦٤ من ٣ ختمات: نحو ٢١ يومًا لكلٍّ، ولا يُترك يوم قريب لختمة ويُؤخذ أبعد منه لأخرى
    let last = dates.last!
    let chosen = Set(plan.map(ReminderPlan.identifier))
    let leftOut = all.values.joined().filter { !chosen.contains(ReminderPlan.identifier($0)) }
        .compactMap { ReminderPlan.date($0, calendar: cal) }.filter { $0 > now }
    check(leftOut.allSatisfy { $0 >= last }, "كل ما تُرك بعد آخر ما جُدول")
    check(Set(plan.map(\.type)) == ["wird", "hifz", "review"], "الثلاث كلها")
}

test("بلا شيء، وحدّ أصغر") {
    check(ReminderPlan.select([:], now: Date(), calendar: cal).isEmpty, "بلا ختمات")
    let now = at(2026, 12, 18, 6, 0)
    check(ReminderPlan.select(["wird": days("wird", from: now, count: 30, time: "20:00")], now: now, calendar: cal, max: 5).count == 5, "حدّ ٥")
    check(ReminderPlan.select(["ayah": days("ayah", from: now, count: 3, time: "20:00")], now: now, calendar: cal).isEmpty, "نوع غير معروف")
}

if failed > 0 {
    print("فشل \(failed)")
    exit(1)
}
print("نجحت كلها")
