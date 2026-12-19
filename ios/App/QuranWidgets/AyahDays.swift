import Foundation

/// حساب ما يعرضه ويدجت «آية اليوم» في الآيفون والآيباد («آيفون ٤ ب»، ٢٠٢٦-١٢-١٩) — بلا SwiftUI، فيُختبر وحده
/// (ios/tests/ayah/main.swift بـ swiftc في فحص «تطبيق الآيفون»). نقلٌ لـ AyahDays.java في أندرويد.
///
///   • القائمة ملف أندرويد نفسه (android/app/src/main/res/raw/ayah_of_day.json، يبنيه scripts/data/18-ayah-of-day.mjs)
///     مضمَّنًا في الامتداد والتطبيق: { epoch, entries: [{ h, e, hafs: { text, ref, refEn }, warsh: {…}, en }] }.
///   • آية كل يوم بترتيبها من يوم ثابت (epoch)، فيرى كل المستخدمين الآية نفسها في اليوم نفسه، وتعود الدورة بعد آخرها.
///     كـ ayahIndex في src/lib/ayahOfDay.js وAyahDays.index في أندرويد.
///   • ما ترسله الصفحة: ألوان التطبيق وروايته ولغته وحدها (setAyah ← syncAyahWidget في src/lib/widgets.js):
///     { theme, riwayah: "hafs" | "warsh", lang }، وقبل أول فتح: المظهر الافتراضي وحفص.
enum AyahDays {

    struct Shown: Codable, Equatable {
        var text: String
        var ref: String
        var refEn: String?
    }

    struct Entry: Codable, Equatable {
        var h: [Int]
        var e: String?
        var hafs: Shown
        var warsh: Shown
        var en: String?
    }

    struct List: Codable, Equatable {
        var epoch: String
        var entries: [Entry]
    }

    /// ما ترسله الصفحة.
    struct Settings: Codable, Equatable {
        var theme: KhatmaDays.Theme?
        var riwayah: String?
        var lang: String?

        var warsh: Bool { riwayah == "warsh" }
        var en: Bool { lang == "en" }
    }

    static func parseList(_ json: Data?) -> List? {
        guard let json else { return nil }
        return try? JSONDecoder().decode(List.self, from: json)
    }

    static func parseSettings(_ json: Data?) -> Settings? {
        guard let json else { return nil }
        return try? JSONDecoder().decode(Settings.self, from: json)
    }

    // ---------- اليوم ----------

    /// رقم يوم «YYYY-MM-DD» (أيام منذ ١٩٧٠-٠١-٠١) بلا أثر للمنطقة الزمنية، أو nil إن لم يصح.
    static func dayNumber(_ day: String) -> Int? {
        let p = day.split(separator: "-").compactMap { Int($0) }
        guard p.count == 3 else { return nil }
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = TimeZone(identifier: "UTC")!
        guard let d = cal.date(from: DateComponents(year: p[0], month: p[1], day: p[2])) else { return nil }
        return Int((d.timeIntervalSince1970 / 86400).rounded())
    }

    /// موضع آية يوم day في قائمة من count آية: ٠ يوم epoch، ثم بالترتيب، وتعود الدورة بعد آخرها (وقبله بالعكس).
    static func index(day: String, epoch: String, count: Int) -> Int {
        guard count > 0, let d = dayNumber(day), let e = dayNumber(epoch) else { return 0 }
        let k = (d - e) % count
        return k < 0 ? k + count : k
    }

    /// آية اليوم (بيوم الجهاز المحلي)، أو nil إن لم تكن القائمة.
    static func entry(_ list: List?, today: String) -> Entry? {
        guard let list, !list.entries.isEmpty else { return nil }
        return list.entries[index(day: today, epoch: list.epoch, count: list.entries.count)]
    }

    /// لحظات تبدّل الويدجت: الآن، ثم أول الأيام السبعة التالية (بعد منتصف الليل بثانية). والآيات مضمَّنة، فلا ينتهي الجدول
    /// إلى رسالة؛ ويطلب الويدجت جدولًا جديدًا بعد آخرها.
    static func entryDates(now: Date, days: Int = 7, tz: TimeZone = .current) -> [Date] {
        var out = [now]
        var at = now
        for _ in 0..<days {
            at = KhatmaDays.nextMidnight(at, tz)
            out.append(at.addingTimeInterval(1))
        }
        return out
    }

    // ---------- العرض ----------

    /// الآية بالرواية: نصها وسطر سورتها بلغة التطبيق («سورة الشرح · ٥–٦» · «Surah Ash-Sharh · 5–6»).
    static func shown(_ entry: Entry, _ settings: Settings?) -> (text: String, ref: String) {
        let s = settings?.warsh == true ? entry.warsh : entry.hafs
        return (s.text, settings?.en == true ? (s.refEn ?? s.ref) : s.ref)
    }

    /// علامة نهاية الآية برقمها لا تبدأ سطرًا وحدها: المسافة قبلها مسافة لا يُكسر عندها السطر (U+00A0)، فتلتصق بآخر
    /// كلمة من آيتها (ظهر رقم آية الكرسي وحده في سطر في لقطات المحاكي). والعلامة في حفص حرف واحد من حروف العرض
    /// الخاصة بالخط، وفي ورش أرقام عربية.
    static func joinMarkers(_ text: String) -> String {
        let words = text.components(separatedBy: " ")
        guard words.count > 1 else { return text }
        var out = words[0]
        for w in words.dropFirst() {
            out += (isMarker(w) ? "\u{00A0}" : " ") + w
        }
        return out
    }

    static func isMarker(_ word: String) -> Bool {
        !word.isEmpty && word.unicodeScalars.allSatisfy { u in
            let v = u.value
            return (0x0660...0x0669).contains(v) || (0x06F0...0x06F9).contains(v) || (0xFB50...0xFDFF).contains(v)
                || (0xFE70...0xFEFF).contains(v) || (0xE000...0xF8FF).contains(v)
        }
    }

    /// ترجمة المعاني تحت الآية: في الإنجليزية وحدها (مركز رواد، بلا حواشٍ)، كأندرويد.
    static func translation(_ entry: Entry, _ settings: Settings?) -> String? {
        guard settings?.en == true, let en = entry.en, !en.isEmpty else { return nil }
        return en
    }

    static func title(_ en: Bool) -> String { en ? "Verse of the day" : "آية اليوم" }

    /// نوع حدث «open» عند الضغط: يفتح صفحة آية حفص h (من ٠) ويميّزها — parseAyahOpen في الصفحة.
    static func openType(_ entry: Entry) -> String { "ayah:\(entry.h.first ?? 0)" }

    // حجم خط الآية (نقطة): أكبره للآيات القصيرة، وأصغره قبل أن تُصغَّر كلها، كأندرويد
    static let maxSize = 24.0
    static let minSize = 8.0
    static let step = 0.5
    /// الترجمة تحت الآية بنسبة من حجمها، والمسافة بينهما.
    static let translationRatio = 0.6
    static let gapRatio = 0.35

    /// أكبر حجم من max نزولًا بخطوة step تسع به المساحةُ النصَّ، وإلا min.
    static func fitSize(max: Double = maxSize, min: Double = minSize, step: Double = step, fits: (Double) -> Bool) -> Double {
        var s = max
        while s > min {
            if fits(s) { return s }
            s -= step
        }
        return min
    }
}
