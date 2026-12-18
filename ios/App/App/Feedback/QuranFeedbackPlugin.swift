import Capacitor
import Foundation
import StoreKit
import UIKit

/// التقييم وروابط آب ستور في الآيفون (src/lib/feedback.js ← registerPlugin('QuranFeedback')) — «آيفون ٣ ب».
///
/// أمران وحدهما من أوامر إضافة أندرويد (QuranFeedbackPlugin.java):
///   requestReview(): نافذة نجوم آبل داخل التطبيق. وآبل تقرر هل تظهر: ثلاث مرات في السنة على الأكثر، ولا تظهر في
///     TestFlight، وتظهر دائمًا في نسخة التطوير (المحاكي)؛ ولا تخبر هل ظهرت
///   openUrl({ url }): يفتح رابط آب ستور (صفحة كتابة التقييم itms-apps://، وصفحة التطبيق https://apps.apple.com
///     في تنبيه التحديث) في تطبيق آب ستور
/// تُسجَّل في MainViewController.
@objc(QuranFeedbackPlugin)
public class QuranFeedbackPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "QuranFeedbackPlugin"
    public let jsName = "QuranFeedback"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "requestReview", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openUrl", returnType: CAPPluginReturnPromise),
    ]

    @objc func requestReview(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
            guard let scene = scenes.first(where: { $0.activationState == .foregroundActive }) ?? scenes.first else {
                call.resolve()
                return
            }
            if #available(iOS 16.0, *) {
                AppStore.requestReview(in: scene)
            } else {
                SKStoreReviewController.requestReview(in: scene)
            }
            call.resolve()
        }
    }

    @objc func openUrl(_ call: CAPPluginCall) {
        guard let link = call.getString("url"), let url = URL(string: link),
              ["itms-apps", "https"].contains(url.scheme ?? "") else {
            call.reject("bad url")
            return
        }
        DispatchQueue.main.async {
            UIApplication.shared.open(url) { ok in
                if ok { call.resolve() } else { call.reject("cannot open") }
            }
        }
    }
}
