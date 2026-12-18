import Foundation

/// تذكير الختمة في الآيفون («آيفون ٣ أ»، ٢٠٢٦-١٢-١٨): حساب ما يُجدول، بلا UIKit ولا إشعارات، فيُختبر وحده
/// (ios/tests/reminders/main.swift في فحص «تطبيق الآيفون»)، كـ ReminderSchedule.java في أندرويد.
///
/// الصفحة (src/lib/reminders.js) ترسل إشعارات كل ختمة بيومها ووقتها المحليين: { day: "YYYY-MM-DD", time: "HH:MM",
/// title, body }. والآيفون لا يقبل أكثر من ٦٤ إشعارًا مجدولًا للتطبيق كله، فيُجدول أقربها من كل الأنواع معًا
/// (بقرار صاحب المشروع؛ والصفحة تحدّها كذلك قبل الإرسال — capReminders).
struct ReminderItem: Codable, Equatable {
    let type: String
    let day: String
    let time: String
    let title: String
    let body: String
}

enum ReminderPlan {
    /// أنواع الختمة التي لها تذكير، بترتيبها في الصفحة (وبه يُقدَّم نوع على نوع إذا تساوت اللحظة).
    static let types = ["wird", "hifz", "review", "tadabbur", "hifzTadabbur"]
    /// أكثر ما يقبله الآيفون من الإشعارات المجدولة للتطبيق.
    static let maxPending = 64
    /// بادئة معرّف إشعار التذكير (وإشعار تحميل القرّاء غيرها، فلا يمسّه الإلغاء).
    static let idPrefix = "reminder-"

    static func isType(_ type: String) -> Bool { types.contains(type) }

    /// قائمة الصفحة بعد التحقق: يُترك ما ليس فيه يوم ووقت صحيحان.
    static func parse(type: String, _ raw: [Any]) -> [ReminderItem] {
        raw.compactMap { any in
            guard let o = any as? [String: Any],
                  let day = o["day"] as? String, let time = o["time"] as? String,
                  components(day: day, time: time) != nil else { return nil }
            return ReminderItem(type: type, day: day, time: time,
                                title: o["title"] as? String ?? "", body: o["body"] as? String ?? "")
        }
    }

    /// السنة والشهر واليوم والساعة والدقيقة، أو nil إن لم يكن اليوم أو الوقت صحيحًا.
    static func components(day: String, time: String) -> DateComponents? {
        let d = day.split(separator: "-", omittingEmptySubsequences: false)
        let t = time.split(separator: ":", omittingEmptySubsequences: false)
        guard d.count == 3, t.count == 2, d[0].count == 4, d[1].count == 2, d[2].count == 2, t[0].count == 2, t[1].count == 2,
              let y = Int(d[0]), let mo = Int(d[1]), let dd = Int(d[2]), let h = Int(t[0]), let mi = Int(t[1]),
              (1...12).contains(mo), (1...31).contains(dd), (0...23).contains(h), (0...59).contains(mi) else { return nil }
        return DateComponents(year: y, month: mo, day: dd, hour: h, minute: mi)
    }

    /// لحظة الإشعار بتقويم الجهاز ومنطقته، أو nil ليوم لا وجود له (٣١ من شهر ثلاثيني).
    /// (والإشعار نفسه يُجدول باليوم والوقت المحليين لا باللحظة، فيبقى على وقته المحلي إن تغيّرت المنطقة)
    static func date(_ item: ReminderItem, calendar: Calendar = .current) -> Date? {
        guard let c = components(day: item.day, time: item.time), let at = calendar.date(from: c) else { return nil }
        let back = calendar.dateComponents([.year, .month, .day], from: at)
        guard back.year == c.year, back.month == c.month, back.day == c.day else { return nil }
        return at
    }

    /// معرّف الإشعار: نوعه ويومه (لكل نوع إشعار واحد في اليوم).
    static func identifier(_ item: ReminderItem) -> String { "\(idPrefix)\(item.type)-\(item.day)" }

    /// هل المعرّف لإشعار من هذا النوع؟ (reminder-hifz- لا يطابق reminder-hifzTadabbur-)
    static func belongs(_ identifier: String, to type: String) -> Bool { identifier.hasPrefix("\(idPrefix)\(type)-") }

    /// ما يُجدول الآن: أقرب max إشعارًا لم تمضِ لحظتها، من كل الأنواع معًا، بترتيب اللحظة ثم ترتيب الأنواع.
    static func select(_ byType: [String: [ReminderItem]], now: Date, calendar: Calendar = .current,
                       max: Int = maxPending) -> [ReminderItem] {
        var all: [(at: Date, order: Int, item: ReminderItem)] = []
        for (ti, type) in types.enumerated() {
            for (i, item) in (byType[type] ?? []).enumerated() {
                guard let at = date(item, calendar: calendar), at > now else { continue }
                all.append((at, ti * 1000 + i, item))
            }
        }
        all.sort { $0.at != $1.at ? $0.at < $1.at : $0.order < $1.order }
        return all.prefix(Swift.max(0, max)).map(\.item)
    }
}
