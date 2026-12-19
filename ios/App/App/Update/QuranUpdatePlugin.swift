import Capacitor
import Foundation

/// تنبيه التحديث في الآيفون (src/lib/appUpdate.js ← registerPlugin('QuranUpdate')) — «آيفون ٣ ب».
///
/// آبل بلا أداة تحديث داخل التطبيق كأداة جوجل، فيُسأل آب ستور عن آخر نسخة منشورة (StoreLookup)، والصفحة تقارنها
/// بالمثبتة وتُظهر الشريط:
///   check() ← { current: النسخة المثبتة، store: نسخة آب ستور، url: صفحة التطبيق فيه }؛ وبلا store وurl إن لم
///     يوجد التطبيق في متجر البلد، أو فشل السؤال (بلا إنترنت)
/// تُسجَّل في MainViewController.
@objc(QuranUpdatePlugin)
public class QuranUpdatePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "QuranUpdatePlugin"
    public let jsName = "QuranUpdate"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "check", returnType: CAPPluginReturnPromise),
    ]

    private static func region() -> String? {
        if #available(iOS 16.0, *) { return Locale.current.region?.identifier }
        return Locale.current.regionCode
    }

    @objc func check(_ call: CAPPluginCall) {
        let current = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? ""
        let bundleId = Bundle.main.bundleIdentifier ?? "com.quranalsalaf.app"
        guard let url = StoreLookup.url(bundleId: bundleId, country: QuranUpdatePlugin.region()) else {
            call.resolve(["current": current])
            return
        }
        let request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15)
        URLSession.shared.dataTask(with: request) { data, response, _ in
            var out: [String: Any] = ["current": current]
            if let data, (response as? HTTPURLResponse)?.statusCode == 200, let found = StoreLookup.parse(data) {
                out["store"] = found.version
                out["url"] = found.url
            }
            call.resolve(out)
        }.resume()
    }
}
