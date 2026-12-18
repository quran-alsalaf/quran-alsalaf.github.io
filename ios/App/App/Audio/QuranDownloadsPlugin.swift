import Capacitor
import Foundation
import UserNotifications

/// صلة الصفحة بحفظ الصوت على الجهاز في الآيفون (src/lib/nativeFiles.js ← registerPlugin('QuranDownloads')) — «آيفون ٢ ب».
///
/// الأوامر والأحداث كما في QuranDownloadsPlugin.java بأندرويد:
///   تحميل القارئ لكامل القرآن (في الخلفية، QuranDownloads):
///     getState() ← { items, active, queue } · start({ id, name, urls, lang }) ← { result: started | queued | done }
///     pause({ id }) · والحدثان «state» (عند كل تغيّر) و«notice» { id, name, result } عند انتهاء تحميل قارئ.
///   «تنزيل» مقدار (والتطبيق مفتوح، FileSaver):
///     saveFiles({ urls }) ← { result: ok | cancelled | failed | nospace }، والحدث «files» { saved, total }
///     cancelFiles() · missing({ urls }) ← { count } · freeSpace() ← { mb }
/// تُسجَّل في MainViewController.
@objc(QuranDownloadsPlugin)
public class QuranDownloadsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "QuranDownloadsPlugin"
    public let jsName = "QuranDownloads"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getState", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pause", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveFiles", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancelFiles", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "missing", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "freeSpace", returnType: CAPPluginReturnPromise),
    ]

    /// سُئل المستخدم عن إذن الإشعارات (مرة واحدة، عند أول تحميل قارئ).
    private static let askedKey = "quranDownloadsAskedNotifications"
    private var saving: Task<Void, Never>?

    override public func load() {
        DispatchQueue.main.async {
            let d = QuranDownloads.shared
            d.onState = { [weak self] state in self?.notifyListeners("state", data: state) }
            d.onNotice = { [weak self] id, name, result in
                self?.notifyListeners("notice", data: ["id": id, "name": name, "result": result])
            }
        }
    }

    private static func urls(_ call: CAPPluginCall) -> [String] {
        (call.options["urls"] as? [Any] ?? []).compactMap { $0 as? String }
    }

    @objc func getState(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(QuranDownloads.shared.state()) }
    }

    /// يبدأ تحميل قارئ أو يضعه في الانتظار. ويُطلب إذن الإشعارات مرة واحدة عند أول تحميل، معه لا قبله، ويُحمَّل ولو رُفض.
    @objc func start(_ call: CAPPluginCall) {
        guard let id = call.options["id"] as? String, !id.isEmpty else {
            call.reject("no id")
            return
        }
        let name = call.options["name"] as? String ?? ""
        let list = QuranDownloadsPlugin.urls(call)
        // لغة التطبيق لنص الإشعار ('ar' | 'en')
        if let lang = call.options["lang"] as? String, lang == "ar" || lang == "en" {
            UserDefaults.standard.set(lang, forKey: QuranDownloads.langKey)
        }
        DispatchQueue.main.async {
            call.resolve(["result": QuranDownloads.shared.start(id, name: name, urls: list)])
            // يبدأ التحميل دون انتظار الجواب: سؤال لا يظهر (الشاشة مقفلة) لا يؤخّره (٢٠٢٦-١٢-١٧، لقطات المحاكي)
            let defaults = UserDefaults.standard
            if !defaults.bool(forKey: QuranDownloadsPlugin.askedKey) {
                defaults.set(true, forKey: QuranDownloadsPlugin.askedKey)
                UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { _, _ in }
            }
        }
    }

    @objc func pause(_ call: CAPPluginCall) {
        let id = call.options["id"] as? String
        DispatchQueue.main.async {
            if let id { QuranDownloads.shared.pause(id) }
            call.resolve()
        }
    }

    // ---------- «تنزيل» المقدار ----------
    @objc func saveFiles(_ call: CAPPluginCall) {
        let list = QuranDownloadsPlugin.urls(call)
        saving?.cancel()
        saving = Task { [weak self] in
            let result = await FileSaver.run(list) { saved, total in
                guard !Task.isCancelled else { return }
                self?.notifyListeners("files", data: ["saved": saved, "total": total])
            }
            call.resolve(["result": result])
        }
    }

    @objc func cancelFiles(_ call: CAPPluginCall) {
        saving?.cancel()
        saving = nil
        call.resolve()
    }

    /// كم ملفًّا من urls لم يُحفظ بعد؟
    @objc func missing(_ call: CAPPluginCall) {
        let list = QuranDownloadsPlugin.urls(call)
        DispatchQueue.global(qos: .userInitiated).async {
            call.resolve(["count": AudioFiles.missing(QuranDownloads.root, list).count])
        }
    }

    /// المساحة الفارغة على الجهاز بالميغابايت.
    @objc func freeSpace(_ call: CAPPluginCall) {
        if let mb = QuranDownloads.freeMB() {
            call.resolve(["mb": Int(mb)])
        } else {
            call.resolve([:])
        }
    }
}
