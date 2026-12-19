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
///   ويدجت «آية اليوم» (setAyah) في «آيفون ٤ ب».
///
///   ونسخة التطوير وحدها (جولة لقطات المحاكي، scripts/ios/shots.sh):
///   snapshot({ name, layout, data? }): يرسم الويدجت بمقاسه (small · medium · large · lock) صورةً في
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

    @objc func getState(_ call: CAPPluginCall) {
        let k = WidgetStore.khatma()
        call.resolve([
            "shared": WidgetStore.shared,
            "stored": k != nil,
            "days": k?.days?.count ?? 0,
            "lang": k?.lang ?? "",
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
        let payload: KhatmaDays.Payload?
        if let obj = call.options["data"] as? [String: Any], JSONSerialization.isValidJSONObject(obj) {
            payload = KhatmaDays.parse(try? JSONSerialization.data(withJSONObject: obj))
        } else {
            payload = WidgetStore.khatma()
        }
        DispatchQueue.main.async {
            let renderer = ImageRenderer(content: WidgetShot(data: payload, layout: layout))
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
    let data: KhatmaDays.Payload?
    let layout: KhatmaLayout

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
        let widget = KhatmaWidgetView(data: data, date: Date(), layout: layout).frame(width: size.width, height: size.height)
        if layout == .lock {
            widget
                .foregroundColor(.white)
                .environment(\.colorScheme, .dark)
                .padding(16)
                .background(Color(red: 0.13, green: 0.15, blue: 0.22))
        } else {
            widget
                .background(Color(KhatmaDays.palette(data?.theme).bg))
                .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
                .padding(16)
                .background(Color(red: 0.55, green: 0.58, blue: 0.64))
        }
    }
}
#endif
