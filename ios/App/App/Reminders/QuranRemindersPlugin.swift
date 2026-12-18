import Capacitor
import Foundation
import UIKit
import UserNotifications

/// صلة الصفحة بتذكير الختمة في الآيفون (src/lib/reminders.js ← registerPlugin('QuranReminders')) — «آيفون ٣ أ».
///
/// الأوامر والحدث كما في QuranRemindersPlugin.java بأندرويد:
///   set({ type, items, dismiss }): يستبدل إشعارات النوع بـ items [{ day, time, title, body }] (وفارغةً يلغيها)،
///     وdismiss يزيل إشعار النوع الظاهر. والجدولة عند ReminderCenter (أقرب ٦٤ من كل الأنواع).
///   checkPermission() / requestPermission() ← { granted }: إذن الإشعارات (يُسأل عنه مرة واحدة في الآيفون؛ ومن سُئل
///     عند تحميل قارئ لا يُسأل ثانية).
///   openSettings(): إعدادات إشعارات التطبيق في الجهاز (لمن رفض الإذن).
///   والحدث «open» { type } عند الضغط على الإشعار، ولو فُتح التطبيق به من الإغلاق (يُحفظ حتى تستمع الصفحة).
/// تُسجَّل في MainViewController.
@objc(QuranRemindersPlugin)
public class QuranRemindersPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "QuranRemindersPlugin"
    public let jsName = "QuranReminders"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "checkPermission", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestPermission", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise),
    ]

    override public func load() {
        DispatchQueue.main.async {
            ReminderCenter.shared.onOpen = { [weak self] type in
                self?.notifyListeners("open", data: ["type": type], retainUntilConsumed: true)
            }
        }
    }

    @objc func set(_ call: CAPPluginCall) {
        guard let type = call.options["type"] as? String, ReminderPlan.isType(type) else {
            call.reject("unknown type")
            return
        }
        let items = ReminderPlan.parse(type: type, call.options["items"] as? [Any] ?? [])
        let dismiss = call.options["dismiss"] as? Bool ?? false
        DispatchQueue.main.async {
            ReminderCenter.shared.set(type: type, items: items)
            if dismiss { ReminderCenter.shared.dismiss(type: type) }
            call.resolve()
        }
    }

    private static func allowed(_ status: UNAuthorizationStatus) -> Bool {
        status == .authorized || status == .provisional || status == .ephemeral
    }

    @objc func checkPermission(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().getNotificationSettings { s in
            call.resolve(["granted": QuranRemindersPlugin.allowed(s.authorizationStatus)])
        }
    }

    /// يسأل المستخدم إن لم يُسأل قبل، وإلا فجواب الإذن كما هو (الآيفون لا يسأل مرتين: يبقى زرّ الإعدادات).
    @objc func requestPermission(_ call: CAPPluginCall) {
        let center = UNUserNotificationCenter.current()
        center.getNotificationSettings { s in
            guard s.authorizationStatus == .notDetermined else {
                call.resolve(["granted": QuranRemindersPlugin.allowed(s.authorizationStatus)])
                return
            }
            center.requestAuthorization(options: [.alert, .sound]) { granted, _ in
                call.resolve(["granted": granted])
            }
        }
    }

    @objc func openSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let link: String
            if #available(iOS 16.0, *) {
                link = UIApplication.openNotificationSettingsURLString
            } else {
                link = UIApplication.openSettingsURLString
            }
            if let url = URL(string: link) { UIApplication.shared.open(url) }
            call.resolve()
        }
    }
}
