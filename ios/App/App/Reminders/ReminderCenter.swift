import Foundation
import UserNotifications

/// تذكير الختمة في الآيفون («آيفون ٣ أ»، ٢٠٢٦-١٢-١٨): حفظ ما أرسلته الصفحة وجدولته عند الآيفون، والضغط على الإشعار.
///
/// • ما ترسله الصفحة لكل نوع يُحفظ في UserDefaults، ثم يُجدول أقرب ٦٤ من كل الأنواع معًا (ReminderPlan.select)،
///   كل إشعار بيومه ووقته المحليين (UNCalendarNotificationTrigger بلا منطقة زمنية): فيبقى بعد إعادة تشغيل الجوال،
///   ويتبع وقت الجهاز المحلي إن تغيّرت المنطقة — بلا ما يحتاجه أندرويد لذلك (ReminderBootReceiver).
/// • الآيفون يُظهر الإشعار في وقته بالدقيقة (لا نافذة العشر دقائق التي في أندرويد).
/// • والتطبيق مفتوح يظهر إشعار التذكير في أعلى الشاشة كأندرويد (والآيفون يخفيه إن لم يُطلب). وإشعار تحميل القرّاء
///   يبقى كما كان («آيفون ٢ ب»: لا يُرسل أصلًا والتطبيق ظاهر).
/// • الضغط على الإشعار يُرسل نوع الختمة إلى الصفحة (الحدث «open» في QuranRemindersPlugin)، ولو فُتح التطبيق به من
///   الإغلاق: يُحفظ حتى تُحمَّل الإضافة. ولذلك يُنصَّب مندوب الإشعارات في AppDelegate قبل أن يكتمل الإقلاع.
final class ReminderCenter: NSObject, UNUserNotificationCenterDelegate {
    static let shared = ReminderCenter()
    /// ما أرسلته الصفحة لكل نوع: { type: [ReminderItem] }
    static let storeKey = "quranReminders"
    /// مفتاح نوع الختمة في بيانات الإشعار.
    static let typeKey = "reminderType"

    private let center = UNUserNotificationCenter.current()
    private var pendingOpen: String?
    private var rescheduleWork: DispatchWorkItem?

    /// تستقبل نوع الختمة عند الضغط على إشعارها (تضعه الإضافة عند تحميلها)، ويُسلَّم إليها ما سبقها.
    var onOpen: ((String) -> Void)? {
        didSet {
            if let type = pendingOpen, let onOpen {
                pendingOpen = nil
                onOpen(type)
            }
        }
    }

    /// يُنادى في AppDelegate عند الإقلاع.
    func install() {
        center.delegate = self
    }

    // ---------- الحفظ والجدولة ----------
    func stored() -> [String: [ReminderItem]] {
        guard let data = UserDefaults.standard.data(forKey: ReminderCenter.storeKey),
              let all = try? JSONDecoder().decode([String: [ReminderItem]].self, from: data) else { return [:] }
        return all
    }

    /// يستبدل إشعارات النوع بـ items (وفارغةً يلغيها)، ثم يعيد الجدولة.
    func set(type: String, items: [ReminderItem]) {
        var all = stored()
        all[type] = items.isEmpty ? nil : items
        if let data = try? JSONEncoder().encode(all) {
            UserDefaults.standard.set(data, forKey: ReminderCenter.storeKey)
        }
        scheduleSoon()
    }

    /// الصفحة ترسل الأنواع الخمسة متتابعة، فتُجمع في جدولة واحدة بعدها.
    private func scheduleSoon() {
        rescheduleWork?.cancel()
        let work = DispatchWorkItem { [weak self] in self?.reschedule() }
        rescheduleWork = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3, execute: work)
    }

    /// يُجدول أقرب ٦٤ إشعارًا، ويلغي ما كان مجدولًا من التذكير ولم يعد منها.
    func reschedule(now: Date = Date()) {
        let plan = ReminderPlan.select(stored(), now: now)
        let keep = Set(plan.map(ReminderPlan.identifier))
        center.getPendingNotificationRequests { [center = self.center] requests in
            let stale = requests.map(\.identifier).filter { $0.hasPrefix(ReminderPlan.idPrefix) && !keep.contains($0) }
            if !stale.isEmpty { center.removePendingNotificationRequests(withIdentifiers: stale) }
            // إضافة إشعار بمعرّف مجدول تستبدله (بنصّه الجديد)
            for item in plan {
                guard let c = ReminderPlan.components(day: item.day, time: item.time) else { continue }
                let content = UNMutableNotificationContent()
                content.title = item.title
                content.body = item.body
                content.sound = .default
                content.threadIdentifier = item.type
                content.userInfo = [ReminderCenter.typeKey: item.type]
                let trigger = UNCalendarNotificationTrigger(dateMatching: c, repeats: false)
                center.add(UNNotificationRequest(identifier: ReminderPlan.identifier(item), content: content, trigger: trigger))
            }
        }
    }

    /// يزيل إشعار النوع الظاهر (أتمّ ما عليه اليوم).
    func dismiss(type: String) {
        center.getDeliveredNotifications { [center = self.center] list in
            let ids = list.map(\.request.identifier).filter { ReminderPlan.belongs($0, to: type) }
            if !ids.isEmpty { center.removeDeliveredNotifications(withIdentifiers: ids) }
        }
    }

    // ---------- مندوب الإشعارات ----------
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        if notification.request.identifier.hasPrefix(ReminderPlan.idPrefix) {
            completionHandler([.banner, .list, .sound])
        } else {
            completionHandler([])
        }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler completionHandler: @escaping () -> Void) {
        let info = response.notification.request.content.userInfo
        if response.actionIdentifier == UNNotificationDefaultActionIdentifier,
           let type = info[ReminderCenter.typeKey] as? String, ReminderPlan.isType(type) {
            deliverOpen(type: type)
        }
        completionHandler()
    }

    /// يُرسل نوع الفتح إلى الصفحة (الحدث «open»)، أو يحفظه حتى تُحمَّل الإضافة: الضغط على إشعار التذكير، أو على
    /// ويدجت «ختمتي اليوم» («آيفون ٤ أ»، WidgetLink) بنوع ختمة أو khatma.
    func deliverOpen(type: String) {
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            if let onOpen = self.onOpen { onOpen(type) } else { self.pendingOpen = type }
        }
    }
}
