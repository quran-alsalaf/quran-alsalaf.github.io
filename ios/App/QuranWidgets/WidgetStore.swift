import Foundation

/// المكان المشترك بين التطبيق وامتداد الويدجت («آيفون ٤ أ»، ومعه «آية اليوم» في «آيفون ٤ ب»): مجموعة التطبيق (App Group) نفسها في
/// App/App.entitlements وQuranWidgets/QuranWidgets.entitlements. التطبيق يكتب فيها ما ترسله الصفحة، والويدجت يقرأ.
///
/// في نسخة النشر يسجّل المعرّفان والمجموعة في حساب المطوّر («آيفون ٥»). وإن لم تتح المجموعة (نسخة بلا توقيع)
/// كُتب في ذاكرة التطبيق وحده، فيعمل كل شيء إلا أن الويدجت لا يرى الحال (shared في getState يقول ذلك).
enum WidgetStore {
    static let group = "group.com.quranalsalaf.app"
    /// اسم ويدجت «ختمتي اليوم» في WidgetKit (لإعادة رسمه بعد كل إرسال).
    static let khatmaKind = "KhatmaWidget"
    static let khatmaKey = "khatma"
    /// ويدجت «آية اليوم» («آيفون ٤ ب»): ألوان التطبيق وروايته ولغته.
    static let ayahKind = "AyahWidget"
    static let ayahKey = "ayah"

    /// هل المجموعة المشتركة متاحة (مسموح للتطبيق بها في توقيعه)؟
    static var shared: Bool {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) != nil
    }

    private static var defaults: UserDefaults {
        (shared ? UserDefaults(suiteName: group) : nil) ?? .standard
    }

    static func saveKhatma(_ json: Data) {
        defaults.set(json, forKey: khatmaKey)
    }

    static func khatma() -> KhatmaDays.Payload? {
        KhatmaDays.parse(defaults.data(forKey: khatmaKey))
    }

    static func saveAyah(_ json: Data) {
        defaults.set(json, forKey: ayahKey)
    }

    static func ayah() -> AyahDays.Settings? {
        AyahDays.parseSettings(defaults.data(forKey: ayahKey))
    }
}
