import Foundation

/// سجلّ تحميل القرّاء لكامل القرآن في الآيفون («آيفون ٢ ب»، ٢٠٢٦-١٢-١٨) — مقابل DownloadBook.java في أندرويد:
/// حالة كل قارئ، والجاري تحميله، ومن ينتظر دوره. قارئ واحد يُحمَّل في كل مرة، وما يُطلب بعده ينتظر («بالانتظار»)
/// ويبدأ وحده بعد الجاري.
///
/// الحالات: downloading · queued · paused · done.
/// الفرق عن أندرويد في الحفظ والاستعادة: التحميل في الآيفون يقوم به النظام نفسه (جلسة تحميل في الخلفية)، فيستمر
/// ولو أغلق الآيفون التطبيق، ويكمل بعد سحبه من قائمة التطبيقات المفتوحة عند فتحه من جديد. فالجاري والمنتظر يُحفظان
/// كما هما (لا يصيران «متوقفين» كما في أندرويد)، ومعهما اسم كل قارئ. وروابط الملفات لا تُحفظ هنا (كبيرة):
/// يحفظها QuranDownloads في ملف لكل قارئ، ويعيدها بـ setUrls.
///
/// شكل الحالة للصفحة (json) كشكل src/lib/downloader.js، ومعه queue:
///   { items: { [id]: { status, count, total } }, active, queue: [id] }
/// Foundation وحده، فيُختبر بلا محاكٍ (ios/tests/downloads/main.swift).
final class DownloadBook {

    static let downloading = "downloading"
    static let queued = "queued"
    static let paused = "paused"
    static let done = "done"
    /// نتيجة enqueue حين يبدأ تحميله.
    static let started = "started"

    final class Item {
        var status: String
        var count: Int
        var total: Int
        init(_ status: String, _ count: Int, _ total: Int) {
            self.status = status
            self.count = count
            self.total = total
        }
    }

    /// بترتيب الإضافة (كـ LinkedHashMap في أندرويد).
    private var order: [String] = []
    private var items: [String: Item] = [:]
    private(set) var queue: [String] = []
    private var urls: [String: [String]] = [:]
    private var names: [String: String] = [:]
    private(set) var active: String?

    init() {}

    private func put(_ id: String, _ it: Item) {
        if items[id] == nil { order.append(id) }
        items[id] = it
    }

    private func remove(_ id: String) {
        items[id] = nil
        order.removeAll { $0 == id }
    }

    func item(_ id: String) -> Item? { items[id] }

    /// يطلب تحميل القارئ id: يبدأ إن لم يكن غيره يُحمَّل («started»)، وإلا ينتظر دوره («queued»).
    /// و«done» إن كان محمَّلًا.
    func enqueue(_ id: String, _ name: String, _ list: [String]) -> String {
        let it = items[id]
        if it?.status == DownloadBook.done { return DownloadBook.done }
        if id == active { return DownloadBook.started }
        urls[id] = list
        names[id] = name
        let count = it?.count ?? 0
        if active == nil {
            active = id
            put(id, Item(DownloadBook.downloading, count, list.count))
            return DownloadBook.started
        }
        if !queue.contains(id) { queue.append(id) }
        put(id, Item(DownloadBook.queued, count, list.count))
        return DownloadBook.queued
    }

    /// يبدأ التالي في الانتظار إن لم يكن شيء يُحمَّل، ويُرجعه (أو الجاري، أو nil إن لم يبق شيء).
    func next() -> String? {
        if let active { return active }
        guard !queue.isEmpty else { return nil }
        let id = queue.removeFirst()
        active = id
        if let it = items[id] {
            it.status = DownloadBook.downloading
        } else {
            put(id, Item(DownloadBook.downloading, 0, urls[id]?.count ?? 0))
        }
        return id
    }

    func urlsOf(_ id: String) -> [String] { urls[id] ?? [] }

    func setUrls(_ id: String, _ list: [String]) { urls[id] = list }

    func nameOf(_ id: String) -> String { names[id] ?? "" }

    func progress(_ id: String, _ count: Int, _ total: Int) {
        guard let it = items[id], it.status != DownloadBook.done else { return }
        it.count = count
        it.total = total
    }

    /// انتهى تحميل الجاري: done يجعله محمَّلًا، وغيره (امتلأت المساحة، تعذّر الوصول…) يجعله متوقفًا يُستأنف بزرّه
    /// (أو يزيله إن لم يُحمَّل منه شيء).
    func finish(_ id: String, done: Bool) {
        if done {
            let total = items[id]?.total ?? urlsOf(id).count
            put(id, Item(DownloadBook.done, total, total))
            urls[id] = nil
        } else if let it = items[id], it.status != DownloadBook.done {
            stopItem(id, it)
        }
        if id == active { active = nil }
    }

    /// إيقاف القارئ id بطلب المستخدم: المنتظر يخرج من الانتظار، والجاري يتوقف. يُرجع true إن كان هو الجاري
    /// (فتُلغى ملفاته الجارية).
    @discardableResult
    func pause(_ id: String) -> Bool {
        let it = items[id]
        if let i = queue.firstIndex(of: id) {
            queue.remove(at: i)
            if let it { stopItem(id, it) }
            return false
        }
        guard id == active else { return false }
        if let it { stopItem(id, it) }
        active = nil
        return true
    }

    /// يوقف الجاري ومن ينتظر كلهم (امتلأت المساحة).
    func pauseAll() {
        if let a = active { finish(a, done: false) }
        for id in queue { pause(id) }
    }

    private func stopItem(_ id: String, _ it: Item) {
        if it.count > 0 { it.status = DownloadBook.paused } else { remove(id) }
    }

    func isDone(_ id: String) -> Bool { items[id]?.status == DownloadBook.done }

    /// الحالة للصفحة.
    func json() -> [String: Any] {
        var m: [String: Any] = [:]
        for id in order {
            guard let it = items[id] else { continue }
            m[id] = ["status": it.status, "count": it.count, "total": it.total]
        }
        return ["items": m, "active": active ?? NSNull(), "queue": queue]
    }

    /// ما يُحفظ على الجهاز: كل قارئ بحالته (الجاري والمنتظر كما هما) واسمه، والجاري والانتظار. ولا يُحفظ
    /// من لم يُحمَّل منه شيء إلا الجاري والمنتظر.
    func save() -> Data {
        var m: [String: Any] = [:]
        var keep: [String] = []
        for id in order {
            guard let it = items[id] else { continue }
            let pending = id == active || queue.contains(id)
            if it.status != DownloadBook.done && it.count == 0 && !pending { continue }
            m[id] = ["status": it.status, "count": it.count, "total": it.total, "name": names[id] ?? ""]
            keep.append(id)
        }
        let o: [String: Any] = ["items": m, "order": keep, "active": active ?? NSNull(), "queue": queue]
        return (try? JSONSerialization.data(withJSONObject: o)) ?? Data()
    }

    /// يستعيد ما حفظه save. وبلا حفظ صالح: سجلّ فارغ.
    static func restore(_ data: Data?) -> DownloadBook {
        let b = DownloadBook()
        guard let data, let o = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              let m = o["items"] as? [String: Any] else { return b }
        let order = (o["order"] as? [String]) ?? Array(m.keys).sorted()
        for id in order {
            guard let j = m[id] as? [String: Any] else { continue }
            let status = j["status"] as? String ?? DownloadBook.paused
            let known = [DownloadBook.downloading, DownloadBook.queued, DownloadBook.paused, DownloadBook.done]
            b.put(id, Item(known.contains(status) ? status : DownloadBook.paused, (j["count"] as? NSNumber)?.intValue ?? 0,
                           (j["total"] as? NSNumber)?.intValue ?? 0))
            if let n = j["name"] as? String { b.names[id] = n }
        }
        if let a = o["active"] as? String, b.items[a] != nil { b.active = a }
        b.queue = ((o["queue"] as? [String]) ?? []).filter { b.items[$0] != nil && $0 != b.active }
        // ما بقي «يُحمَّل» أو «بالانتظار» وليس جاريًا ولا منتظرًا: متوقف
        for id in b.order {
            guard let it = b.items[id] else { continue }
            if (it.status == DownloadBook.downloading && id != b.active) || (it.status == DownloadBook.queued && !b.queue.contains(id)) {
                it.status = DownloadBook.paused
            }
        }
        return b
    }
}
