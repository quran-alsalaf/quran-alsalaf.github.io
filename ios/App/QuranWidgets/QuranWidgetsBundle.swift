import SwiftUI
import WidgetKit

/// امتداد الويدجت في الآيفون والآيباد («آيفون ٤ أ»، ٢٠٢٦-١٢-١٩): برنامج صغير داخل التطبيق يرسمه الآيفون والتطبيق
/// مغلق. فيه ويدجت «ختمتي اليوم» («آيفون ٤ أ») و«آية اليوم» («آيفون ٤ ب»).
@main
struct QuranWidgetsBundle: WidgetBundle {
    var body: some Widget {
        KhatmaWidget()
        AyahWidget()
    }
}

// ---------- «آية اليوم» («آيفون ٤ ب») ----------

/// ويدجت «آية اليوم»: المتوسط والكبير وحدهما (بقرار صاحب المشروع: الآية تتغير كل يوم، ولا يُقرأ بعضها في الصغير).
struct AyahWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetStore.ayahKind, provider: AyahProvider()) { entry in
            AyahWidgetEntryView(entry: entry)
        }
        .configurationDisplayName(Text("ayah.name"))
        .description(Text("ayah.description"))
        .supportedFamilies([.systemMedium, .systemLarge])
        .ownMargins()
    }
}

struct AyahEntry: TimelineEntry {
    let date: Date
    let settings: AyahDays.Settings?
    let ayah: AyahDays.Entry?
}

/// آية كل يوم من القائمة المضمَّنة بيوم الجهاز، فيتبدّل عند منتصف الليل بلا حاجة إلى التطبيق؛ والألوان والرواية واللغة
/// مما حفظه التطبيق (وقبل أول فتح: المظهر الافتراضي وحفص).
struct AyahProvider: TimelineProvider {
    func placeholder(in context: Context) -> AyahEntry {
        AyahEntry(date: Date(), settings: nil, ayah: AyahList.preview)
    }

    /// معاينة قائمة الويدجتات: الرعد ٢٨ كأندرويد، بألوان التطبيق ولغته.
    func getSnapshot(in context: Context, completion: @escaping (AyahEntry) -> Void) {
        let settings = WidgetStore.ayah()
        let ayah = context.isPreview ? AyahList.preview : AyahDays.entry(AyahList.shared, today: KhatmaDays.dayKey(Date()))
        completion(AyahEntry(date: Date(), settings: settings, ayah: ayah))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<AyahEntry>) -> Void) {
        let settings = WidgetStore.ayah()
        let entries = AyahDays.entryDates(now: Date()).map {
            AyahEntry(date: $0, settings: settings, ayah: AyahDays.entry(AyahList.shared, today: KhatmaDays.dayKey($0)))
        }
        completion(Timeline(entries: entries, policy: .atEnd))
    }
}

struct AyahWidgetEntryView: View {
    let entry: AyahEntry

    var body: some View {
        let view = AyahWidgetView(settings: entry.settings, entry: entry.ayah)
        let bg = Color(KhatmaDays.palette(entry.settings?.theme).bg)
        if #available(iOS 17.0, *) {
            view.containerBackground(for: .widget) { bg }
        } else {
            view.background(bg)
        }
    }
}

/// ويدجت «ختمتي اليوم»: للعرض فقط (لا يُسجَّل منه شيء، بقرار صاحب المشروع)، كأندرويد.
struct KhatmaWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetStore.khatmaKind, provider: KhatmaProvider()) { entry in
            KhatmaWidgetEntryView(entry: entry)
        }
        // الاسم والوصف في قائمة الويدجتات بلغة الجوال (Localizable.strings في الامتداد)
        .configurationDisplayName(Text("khatma.name"))
        .description(Text("khatma.description"))
        .supportedFamilies(Self.families)
        .ownMargins()
    }

    /// الصغير والمتوسط والكبير، ومستطيل شاشة القفل من iOS 16 (بقرار صاحب المشروع).
    static var families: [WidgetFamily] {
        if #available(iOS 16.0, *) {
            return [.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular]
        }
        return [.systemSmall, .systemMedium, .systemLarge]
    }
}

extension WidgetConfiguration {
    /// المسافات من الويدجت نفسه (KhatmaWidgetView) في كل نسخ iOS: من iOS 17 يضيف الآيفون مسافاته إن لم تُلغَ.
    func ownMargins() -> some WidgetConfiguration {
        if #available(iOSApplicationExtension 17.0, *) {
            return contentMarginsDisabled()
        } else {
            return self
        }
    }
}

struct KhatmaEntry: TimelineEntry {
    let date: Date
    let data: KhatmaDays.Payload?
}

/// حال الويدجت: ما حفظه التطبيق في المكان المشترك (WidgetStore)، ويتبدّل عند كل منتصف ليل بجدول الأيام المرسلة
/// (KhatmaDays.entryDates)، وبعد آخرها «افتح التطبيق لتحديث ختمتك». والتطبيق يعيد رسمه كلما أرسلت الصفحة حالًا جديدة.
struct KhatmaProvider: TimelineProvider {
    func placeholder(in context: Context) -> KhatmaEntry {
        KhatmaEntry(date: Date(), data: KhatmaSample.payload)
    }

    /// معاينة قائمة الويدجتات: حال المستخدم إن وُجدت، وإلا مثال.
    func getSnapshot(in context: Context, completion: @escaping (KhatmaEntry) -> Void) {
        let data = WidgetStore.khatma()
        let usable = data.map { KhatmaDays.kind($0, today: KhatmaDays.dayKey(Date())) == .day } ?? false
        completion(KhatmaEntry(date: Date(), data: context.isPreview && !usable ? KhatmaSample.payload : data))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<KhatmaEntry>) -> Void) {
        let data = WidgetStore.khatma()
        let entries = KhatmaDays.entryDates(data, now: Date()).map { KhatmaEntry(date: $0, data: data) }
        completion(Timeline(entries: entries, policy: .never))
    }
}

struct KhatmaWidgetEntryView: View {
    let entry: KhatmaEntry
    @Environment(\.widgetFamily) private var family

    private var layout: KhatmaLayout {
        switch family {
        case .systemSmall: return .small
        case .systemLarge, .systemExtraLarge: return .large
        case .systemMedium: return .medium
        default: return .lock
        }
    }

    var body: some View {
        let view = KhatmaWidgetView(data: entry.data, date: entry.date, layout: layout)
        // الخلفية: لون خلفية القراءة في التطبيق على الشاشة الرئيسية، وبلا خلفية في شاشة القفل
        let bg = layout == .lock ? Color.clear : Color(KhatmaDays.palette(entry.data?.theme).bg)
        if #available(iOS 17.0, *) {
            view.containerBackground(for: .widget) { bg }
        } else {
            view.background(bg)
        }
    }
}

/// مثال معاينة قائمة الويدجتات (قبل أول فتح للتطبيق): ختمة الورد في يومها الثاني عشر، والحفظ بخطوتين من ثلاث.
enum KhatmaSample {
    static var payload: KhatmaDays.Payload {
        let ar = Locale.preferredLanguages.first?.hasPrefix("ar") ?? true
        let today = KhatmaDays.dayKey(Date())
        let wird = KhatmaDays.Item(line: ar ? "الورد ١٢ من ٣٠ · من ص ٢٢١ إلى ٢٤٠" : "Portion 12 of 30 · pp. 221–240", percent: 37, done: false)
        let steps = ar
            ? [KhatmaDays.Step(name: "المراجعة البعيدة", done: true), KhatmaDays.Step(name: "المراجعة القريبة", done: true), KhatmaDays.Step(name: "حفظ الورد", done: false)]
            : [KhatmaDays.Step(name: "Long-term revision", done: true), KhatmaDays.Step(name: "Recent revision", done: true), KhatmaDays.Step(name: "Memorize the portion", done: false)]
        let hifz = KhatmaDays.Item(done: false, steps: steps)
        return KhatmaDays.Payload(theme: nil, lang: ar ? "ar" : "en", days: [KhatmaDays.Day(day: today, wird: wird, hifz: hifz)])
    }
}
