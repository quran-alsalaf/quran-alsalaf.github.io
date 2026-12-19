import Foundation

/// حساب ما يعرضه ويدجت «ختمتي اليوم» في الآيفون والآيباد («آيفون ٤ أ»، ٢٠٢٦-١٢-١٩) — بلا SwiftUI ولا WidgetKit،
/// فيُختبر وحده (ios/tests/widgets/main.swift بـ swiftc في فحص «تطبيق الآيفون»). نقلٌ لـ WidgetDays.java في أندرويد.
///
/// الصفحة (src/lib/widgets.js ← setKhatma) ترسل حال الأيام القادمة بنصوصها وألوان التطبيق ولغته:
///   { theme: { bg, ink, accent, accentText, dark }, lang: "ar" | "en",
///     days: [{ day: "YYYY-MM-DD", wird, hifz, hifzTadabbur, tadabbur, review }] }
/// والويدجت يختار منها يوم الجهاز المحلي، ويتبدّل عند منتصف الليل بجدول WidgetKit (entryDates)، بلا منبّه كأندرويد.
/// ومن لم يفتح التطبيق بعد الأيام المرسلة: «افتح التطبيق لتحديث ختمتك».
///
/// يُبنى في التطبيق (لقطات الويدجت في جولة المحاكي، QuranWidgetsPlugin) وفي امتداد الويدجت (QuranWidgets) معًا.
enum KhatmaDays {

    // ---------- البيانات ----------

    struct Theme: Codable, Equatable {
        var bg: String?
        var ink: String?
        var accent: String?
        var accentText: String?
        var dark: Bool?
    }

    struct Step: Codable, Equatable {
        var name: String
        var done: Bool?
    }

    /// حال ختمة في يوم: { line, percent, done } أو { finished, line } أو (الحفظ) { steps, done }.
    struct Item: Codable, Equatable {
        var line: String?
        var percent: Double?
        var done: Bool?
        var finished: Bool?
        var steps: [Step]?

        var isDone: Bool { done ?? false }
        var isFinished: Bool { finished ?? false }
    }

    struct Day: Codable, Equatable {
        var day: String
        var wird: Item?
        var hifz: Item?
        var hifzTadabbur: Item?
        var tadabbur: Item?
        var review: Item?

        func item(_ key: String) -> Item? {
            switch key {
            case "wird": return wird
            case "hifz": return hifz
            case "hifzTadabbur": return hifzTadabbur
            case "tadabbur": return tadabbur
            case "review": return review
            default: return nil
            }
        }
    }

    struct Payload: Codable, Equatable {
        var theme: Theme?
        var lang: String?
        var days: [Day]?

        var en: Bool { lang == "en" }
    }

    /// ما أرسلته الصفحة (JSON)، أو nil إن لم يصح.
    static func parse(_ json: Data?) -> Payload? {
        guard let json else { return nil }
        return try? JSONDecoder().decode(Payload.self, from: json)
    }

    // ---------- اليوم ----------

    /// ما يُعرض: لا ختمة (ابدأ ختمة)، أو انتهت الأيام المرسلة (افتح التطبيق)، أو يوم.
    enum Kind: Equatable { case empty, stale, day }

    /// «YYYY-MM-DD» ليوم اللحظة date في التقويم الميلادي بمنطقة tz (يوم الجهاز المحلي).
    static func dayKey(_ date: Date, _ tz: TimeZone = .current) -> String {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = tz
        let c = cal.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }

    /// لحظة منتصف الليل التالي (أول اليوم التالي) بعد date في منطقة tz.
    static func nextMidnight(_ date: Date, _ tz: TimeZone = .current) -> Date {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = tz
        let start = cal.startOfDay(for: date)
        return cal.date(byAdding: .day, value: 1, to: start) ?? date.addingTimeInterval(86400)
    }

    static func kind(_ data: Payload?, today: String) -> Kind {
        guard let days = data?.days, !days.isEmpty else { return .empty }
        return dayOf(data, today: today) == nil ? .stale : .day
    }

    static func dayOf(_ data: Payload?, today: String) -> Day? {
        data?.days?.first { $0.day == today }
    }

    /// لحظات تبدّل الويدجت لجدول WidgetKit: الآن، ثم أول كل يوم مرسل بعده (بعد منتصف الليل بثانية)، ثم أول اليوم
    /// الذي بعد آخرها (فيظهر «افتح التطبيق لتحديث ختمتك»). وبلا أيام: الآن وحدها.
    static func entryDates(_ data: Payload?, now: Date, tz: TimeZone = .current) -> [Date] {
        var out = [now]
        guard let days = data?.days, !days.isEmpty else { return out }
        let keys = Set(days.map(\.day))
        var at = now
        // ٦٠ يومًا على الأكثر (الصفحة ترسل ٣٠)
        for _ in 0..<60 {
            at = nextMidnight(at, tz)
            let key = dayKey(at, tz)
            out.append(at.addingTimeInterval(1))
            if !keys.contains(key) { break }
        }
        return out
    }

    // ---------- الختمات (بترتيب تبويب الختمة، كـ WidgetDays.KHATMAS) ----------

    static let khatmas = ["wird", "hifz", "hifzTadabbur", "tadabbur", "review"]

    /// الختمات الموجودة في اليوم بترتيبها.
    static func present(_ day: Day?) -> [String] {
        guard let day else { return [] }
        return khatmas.filter { day.item($0) != nil }
    }

    static func count(_ day: Day?) -> Int { present(day).count }

    /// ثلاث ختمات أو أكثر: كل ختمة سطر واحد، وخطوات الحفظ «٢ من ٣» (في المتوسط وحده؛ والكبير بتفاصيلها).
    static func compact(_ day: Day?) -> Bool { count(day) >= 3 }

    /// أتمّ يوم الختمة (أو خُتمت): علامة ✓.
    static func doneMark(_ item: Item) -> Bool { item.isDone || item.isFinished }

    /// «٢ من ٣» · «2 of 3» (ما أُتمّ من خطوات الحفظ).
    static func stepsSummary(_ steps: [Step]?, en: Bool) -> String {
        guard let steps, !steps.isEmpty else { return "" }
        let done = steps.filter { $0.done ?? false }.count
        return en ? "\(done) of \(steps.count)" : arabicDigits("\(done) من \(steps.count)")
    }

    static func arabicDigits(_ s: String) -> String {
        String(s.map { ch -> Character in
            guard let d = ch.wholeNumberValue, ch.isASCII else { return ch }
            return Character(UnicodeScalar(UInt32(0x0660 + d))!)
        })
    }

    /// نسبة شريط الورد بين ٠ و١.
    static func fraction(_ item: Item) -> Double {
        max(0, min(100, item.percent ?? 0)) / 100
    }

    // ---------- النصوص (بلغة التطبيق، كـ Texts.java) ----------

    static func pick(_ en: Bool, _ ar: String, _ english: String) -> String { en ? english : ar }

    static func title(_ en: Bool) -> String { pick(en, "ختمتي اليوم", "My khatma today") }

    static func name(_ key: String, en: Bool) -> String {
        switch key {
        case "wird": return pick(en, "ختمة الورد", "Daily Reading Khatma")
        case "hifz": return pick(en, "ختمة الحفظ", "Memorization Khatma")
        case "hifzTadabbur": return pick(en, "ختمة الحفظ والتدبر", "Memorize & Reflect Khatma")
        case "tadabbur": return pick(en, "ختمة التدبر", "Reflection Khatma")
        case "review": return pick(en, "ختمة المراجعة", "Revision Khatma")
        default: return key
        }
    }

    /// رسالة الويدجت بلا ختمة أو بعد الأيام المرسلة، وزرّها.
    static func message(_ kind: Kind, en: Bool) -> (text: String, action: String) {
        kind == .stale
            ? (pick(en, "افتح التطبيق لتحديث ختمتك", "Open the app to update your khatma"), pick(en, "فتح التطبيق", "Open the app"))
            : (pick(en, "لا ختمة لديك الآن", "You have no khatma right now"), pick(en, "ابدأ ختمة", "Start a khatma"))
    }

    /// سطر حال الختمة: سطرها من الصفحة، وللحفظ «٢ من ٣» أو سطر ختمها.
    static func line(_ key: String, _ item: Item, en: Bool) -> String {
        if key == "hifz", !item.isFinished, let steps = item.steps { return stepsSummary(steps, en: en) }
        return item.line ?? ""
    }

    // ---------- الضغط (رابط يفتح التطبيق، فيصل إلى الصفحة بحدث «open» كإشعار التذكير) ----------

    static let scheme = "quranalsalaf"

    /// رابط فتح التطبيق على type: نوع الختمة، أو khatma (تبويب «الختمة»).
    static func link(_ type: String) -> URL {
        var c = URLComponents()
        c.scheme = scheme
        c.host = "open"
        c.queryItems = [URLQueryItem(name: "type", value: type)]
        return c.url!
    }

    /// نوع الفتح من رابط الويدجت، أو nil إن لم يكن رابطه. (وآية «ayah:رقم» لويدجت «آية اليوم» في «آيفون ٤ ب»)
    static func openType(_ url: URL) -> String? {
        guard url.scheme == scheme, url.host == "open",
              let type = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "type" })?.value
        else { return nil }
        if type == "khatma" || khatmas.contains(type) { return type }
        if type.hasPrefix("ayah:"), Int(type.dropFirst(5)) != nil { return type }
        return nil
    }

    /// الضغط على الويدجت الصغير وويدجت شاشة القفل (رابط واحد للويدجت كله): مع ختمة واحدة مهمة يومها، وإلا تبويب «الختمة».
    static func singleTap(_ day: Day?) -> String {
        let p = present(day)
        return p.count == 1 ? p[0] : "khatma"
    }

    // ---------- الألوان ----------

    /// لون بقنواته بين ٠ و١.
    struct RGBA: Equatable {
        var r: Double, g: Double, b: Double, a: Double
        func alpha(_ a: Double) -> RGBA { RGBA(r: r, g: g, b: b, a: a) }
    }

    // المظهر الافتراضي (بيج وذهبي عنبري) قبل أن يرسل التطبيق ألوانه، كأندرويد
    static let defaultBG = "#F5EDDC"
    static let defaultInk = "#2E2A24"
    static let defaultAccent = "#8A6110"

    /// «#RRGGBB» أو «#AARRGGBB» (كأندرويد)، أو fallback إن لم يصح.
    static func parseColor(_ hex: String?, _ fallback: String) -> RGBA {
        func parse(_ s: String?) -> RGBA? {
            guard let h = s?.trimmingCharacters(in: .whitespaces), h.hasPrefix("#"),
                  h.count == 7 || h.count == 9, let v = UInt64(h.dropFirst(), radix: 16) else { return nil }
            let a = h.count == 9 ? Double((v >> 24) & 0xFF) / 255 : 1
            return RGBA(r: Double((v >> 16) & 0xFF) / 255, g: Double((v >> 8) & 0xFF) / 255, b: Double(v & 0xFF) / 255, a: a)
        }
        return parse(hex) ?? parse(fallback)!
    }

    /// ألوان الويدجت: الخلفية، ونص المصحف، ولون التطبيق، ولونه للنصوص، والنص الثانوي (نص المصحف بشفافية ٧٢٪ كأندرويد).
    struct Palette: Equatable {
        var bg: RGBA, ink: RGBA, accent: RGBA, accentText: RGBA, muted: RGBA
    }

    static func palette(_ theme: Theme?) -> Palette {
        let ink = parseColor(theme?.ink, defaultInk)
        let accent = parseColor(theme?.accent, defaultAccent)
        return Palette(
            bg: parseColor(theme?.bg, defaultBG),
            ink: ink,
            accent: accent,
            accentText: theme?.accentText == nil ? accent : parseColor(theme?.accentText, defaultAccent),
            muted: ink.alpha(0xB8 / 255.0)
        )
    }
}
