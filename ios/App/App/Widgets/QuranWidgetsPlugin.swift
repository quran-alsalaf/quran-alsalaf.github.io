import Capacitor
import Foundation
import SwiftUI
import UIKit
import WidgetKit

/// صلة الصفحة بويدجت الآيفون والآيباد (src/lib/widgets.js ← registerPlugin('QuranWidgets')) — «آيفون ٤ أ».
///
///   setKhatma({ data: { theme, lang, days } }): كأندرويد — يحفظ حال الأيام القادمة في المكان المشترك (WidgetStore)
///     ويعيد رسم كل ويدجت «ختمتي اليوم» (WidgetCenter). والويدجت نفسه في امتداد QuranWidgets (ios/App/QuranWidgets/).
///   getState() ← { shared, stored, days, lang }: هل المكان المشترك متاح، وما حُفظ فيه (للتشخيص في جولة المحاكي).
///   والضغط على الويدجت يفتح التطبيق برابط quranalsalaf://open?type=… (SceneDelegate ← WidgetLink)، فيصل إلى
///   الصفحة بحدث «open» في QuranReminders كالضغط على إشعار التذكير.
///   setAyah({ data: { theme, riwayah, lang } }): كأندرويد — ألوان التطبيق وروايته ولغته لويدجت «آية اليوم» («آيفون ٤ ب»)،
///     والآيات نفسها مضمَّنة في الويدجت (AyahDays).
///
///   ونسخة التطوير وحدها (جولة لقطات المحاكي، scripts/ios/shots.sh):
///   snapshot({ name, layout, data?, widget?, index? }) (widget: "ayah" لـ«آية اليوم»، وindex آية بعينها): يرسم الويدجت بمقاسه (small · medium · large · lock) صورةً في
///     Documents/widgets/<name>.png بحال data أو بما حفظه التطبيق — المحاكي لا يضع ويدجت على الشاشة الرئيسية آليًا.
///   handleLink({ url }): رابط الويدجت نفسه كأنه ضُغط (يُفحص به الفتح بلا ضغط على الشاشة الرئيسية).
/// تُسجَّل في MainViewController.
@objc(QuranWidgetsPlugin)
public class QuranWidgetsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "QuranWidgetsPlugin"
    public let jsName = "QuranWidgets"
    public let pluginMethods: [CAPPluginMethod] = QuranWidgetsPlugin.methods

    private static var methods: [CAPPluginMethod] {
        var m: [CAPPluginMethod] = [
            CAPPluginMethod(name: "setKhatma", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "setAyah", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "getState", returnType: CAPPluginReturnPromise),
        ]
        #if DEBUG
        m.append(CAPPluginMethod(name: "snapshot", returnType: CAPPluginReturnPromise))
        m.append(CAPPluginMethod(name: "handleLink", returnType: CAPPluginReturnPromise))
        #endif
        return m
    }

    @objc func setKhatma(_ call: CAPPluginCall) {
        guard let data = call.options["data"] as? [String: Any], JSONSerialization.isValidJSONObject(data),
              let json = try? JSONSerialization.data(withJSONObject: data) else {
            call.reject("no data")
            return
        }
        WidgetStore.saveKhatma(json)
        WidgetCenter.shared.reloadTimelines(ofKind: WidgetStore.khatmaKind)
        call.resolve()
    }

    /// «آية اليوم» («آيفون ٤ ب»): ألوان التطبيق وروايته ولغته، كأندرويد. والآيات نفسها مضمَّنة في الويدجت.
    @objc func setAyah(_ call: CAPPluginCall) {
        guard let data = call.options["data"] as? [String: Any], JSONSerialization.isValidJSONObject(data),
              let json = try? JSONSerialization.data(withJSONObject: data) else {
            call.reject("no data")
            return
        }
        WidgetStore.saveAyah(json)
        WidgetCenter.shared.reloadTimelines(ofKind: WidgetStore.ayahKind)
        call.resolve()
    }

    @objc func getState(_ call: CAPPluginCall) {
        let k = WidgetStore.khatma()
        let a = WidgetStore.ayah()
        let today = AyahDays.entry(AyahList.shared, today: KhatmaDays.dayKey(Date()))
        call.resolve([
            "shared": WidgetStore.shared,
            "stored": k != nil,
            "days": k?.days?.count ?? 0,
            "lang": k?.lang ?? "",
            // «آية اليوم»: ما حفظه التطبيق، وعدد الآيات المضمَّنة وآية اليوم وخطّاها (للتشخيص في جولة المحاكي)
            "ayahStored": a != nil,
            "riwayah": a?.riwayah ?? "",
            "ayahCount": AyahList.shared?.entries.count ?? 0,
            "ayahToday": today.map(AyahDays.openType) ?? "",
            "fonts": [AyahFonts.hafs ?? "", AyahFonts.warsh ?? ""],
        ])
    }

    #if DEBUG
    @objc func handleLink(_ call: CAPPluginCall) {
        guard let s = call.getString("url"), let url = URL(string: s) else {
            call.reject("no url")
            return
        }
        DispatchQueue.main.async {
            call.resolve(["handled": WidgetLink.handle(url)])
        }
    }

    @objc func snapshot(_ call: CAPPluginCall) {
        guard #available(iOS 16.0, *) else {
            call.reject("iOS 16")
            return
        }
        let name = call.getString("name") ?? "widget"
        let layout = KhatmaLayout(rawValue: call.getString("layout") ?? "") ?? .medium
        let given = (call.options["data"] as? [String: Any]).flatMap {
            JSONSerialization.isValidJSONObject($0) ? try? JSONSerialization.data(withJSONObject: $0) : nil
        }
        // «آية اليوم» («آيفون ٤ ب»): widget: "ayah"، وindex آية بعينها من القائمة (وإلا آية اليوم)
        let ayah = call.getString("widget") == "ayah"
        let payload = ayah ? nil : (given.map { KhatmaDays.parse($0) } ?? WidgetStore.khatma())
        let settings = ayah ? (given.map { AyahDays.parseSettings($0) } ?? WidgetStore.ayah()) : nil
        let list = AyahList.shared
        let entry: AyahDays.Entry? = call.getInt("index").flatMap { i in list.flatMap { i >= 0 && i < $0.entries.count ? $0.entries[i] : nil } }
            ?? AyahDays.entry(list, today: KhatmaDays.dayKey(Date()))
        DispatchQueue.main.async {
            let shot = ayah ? WidgetShot(ayah: settings, entry: entry, layout: layout) : WidgetShot(data: payload, layout: layout)
            let renderer = ImageRenderer(content: shot)
            renderer.scale = UIScreen.main.scale
            guard let png = renderer.uiImage?.pngData() else {
                call.reject("render")
                return
            }
            do {
                let dir = try FileManager.default.url(for: .documentDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
                    .appendingPathComponent("widgets", isDirectory: true)
                try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
                let file = dir.appendingPathComponent("\(name).png")
                try png.write(to: file)
                call.resolve(["path": file.path])
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }
    #endif
}

/// رابط الويدجت عند الضغط عليه (quranalsalaf://open?type=…، KhatmaDays.link): يُرسل نوع الفتح إلى الصفحة بحدث
/// «open» نفسه في إشعار التذكير (ReminderCenter)، ولو فُتح التطبيق به من الإغلاق (يُحفظ حتى تستمع الصفحة).
/// والآيفون يسلّم رابط الويدجت إلى تطبيقه وحده، فلا يُسجَّل للتطبيق رابط يفتحه غيره (CFBundleURLTypes).
enum WidgetLink {
    @discardableResult
    static func handle(_ url: URL) -> Bool {
        guard let type = KhatmaDays.openType(url) else { return false }
        ReminderCenter.shared.deliverOpen(type: type)
        return true
    }
}

#if DEBUG
/// الويدجت كما يُرى (لقطات جولة المحاكي): بمقاسه في هذا الجهاز وخلفيته وزواياه المستديرة، على خلفية رمادية
/// كخلفية الشاشة الرئيسية؛ وويدجت شاشة القفل بالأبيض على خلفية داكنة.
@available(iOS 16.0, *)
struct WidgetShot: View {
    var data: KhatmaDays.Payload?
    let layout: KhatmaLayout
    /// «آية اليوم» بدل «ختمتي اليوم» (آيفون ٤ ب)
    var isAyah = false
    var settings: AyahDays.Settings?
    var entry: AyahDays.Entry?

    init(data: KhatmaDays.Payload?, layout: KhatmaLayout) {
        self.data = data
        self.layout = layout
    }

    init(ayah settings: AyahDays.Settings?, entry: AyahDays.Entry?, layout: KhatmaLayout) {
        self.layout = layout
        self.isAyah = true
        self.settings = settings
        self.entry = entry
    }

    /// مقاسات ويدجت الآيفون والآيباد بالنقاط (إرشادات آبل): بحسب عرض الشاشة.
    static func size(_ layout: KhatmaLayout) -> CGSize {
        let ipad = UIDevice.current.userInterfaceIdiom == .pad
        let wide = min(UIScreen.main.bounds.width, UIScreen.main.bounds.height) >= 428
        let s: CGFloat = ipad ? 155 : wide ? 170 : 158
        let w: CGFloat = ipad ? 342 : wide ? 364 : 338
        switch layout {
        case .small: return CGSize(width: s, height: s)
        case .medium: return CGSize(width: w, height: s)
        case .large: return CGSize(width: w, height: ipad ? 342 : wide ? 382 : 354)
        case .lock: return CGSize(width: wide ? 170 : 158, height: wide ? 76 : 72)
        }
    }

    var body: some View {
        let size = Self.size(layout)
        let theme = isAyah ? settings?.theme : data?.theme
        let widget = Group {
            if isAyah {
                AyahWidgetView(settings: settings, entry: entry)
            } else {
                KhatmaWidgetView(data: data, date: Date(), layout: layout)
            }
        }
        .frame(width: size.width, height: size.height)
        if layout == .lock {
            widget
                .foregroundColor(.white)
                .environment(\.colorScheme, .dark)
                .padding(16)
                .background(Color(red: 0.13, green: 0.15, blue: 0.22))
        } else {
            widget
                .background(Color(KhatmaDays.palette(theme).bg))
                .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
                .padding(16)
                .background(Color(red: 0.55, green: 0.58, blue: 0.64))
        }
    }
}
#endif
