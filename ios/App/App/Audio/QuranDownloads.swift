import Foundation
import UIKit
import UserNotifications

/// تحميل صوت القرّاء لكامل القرآن في الآيفون («آيفون ٢ ب»، ٢٠٢٦-١٢-١٨) — مقابل QuranDownloads.java
/// وQuranDownloadService.java في أندرويد، بالسجلّ نفسه (DownloadBook) والحالة نفسها للصفحة.
///
/// الآيفون لا يسمح بخدمة تحمّل في الخلفية كأندرويد، فالتحميل يقوم به النظام نفسه: جلسة تحميل في الخلفية
/// (URLSessionConfiguration.background)، يُسلَّم إليها ما يُحمَّل فيكمله والشاشة مقفلة وفي تطبيق آخر، ولو أغلق
/// الآيفون التطبيق بنفسه (ثم يوقظه ليُعطيه التالي، AppDelegate). ويتوقف إذا سحب المستخدم التطبيق من قائمة التطبيقات
/// المفتوحة، ويكمل من حيث وقف عند فتحه (بقرار صاحب المشروع).
///   • قارئ واحد في كل مرة، وما يُطلب بعده «بالانتظار» يبدأ وحده بعده، والسجلّ محفوظ (book.json) بجاريه ومنتظريه.
///   • يُسلَّم للنظام دفعات (BATCH ملف): آلاف المهام دفعة واحدة تُثقله، وكل دفعة تكتمل والتطبيق في الخلفية يوقظه
///     النظام ليُعطيه التالية.
///   • إن رفض النظام ملفات جلسة الخلفية كلها بخطأ منها هي قبل أن يكتمل ملف (-1 أو -997؛ وهو حال المحاكي)، يكمل
///     بجلسة عادية والتطبيق مفتوح، ويعود إلى جلسة الخلفية عند فتحه من جديد (٢٠٢٦-١٢-١٨).
///   • انقطاع الاتصال لا يوقفه: النظام ينتظر رجوعه ويكمل وحده. ومحاولتان أُخريان لكل ملف يفشل، ثم يتوقف القارئ.
///   • يتوقف القارئ ومن ينتظر إذا قلّت المساحة الفارغة عن ٥٠ ميغا.
///   • لا إشعار بنسبة التقدّم (الآيفون لا يقبله)؛ والتقدّم في قائمة القرّاء. وعند النهاية إشعار واحد والتطبيق ليس
///     ظاهرًا: «اكتمل تحميل تلاوة …» أو «توقّف تحميل …» وسببه (إذن الإشعارات يُطلب عند أول تحميل، QuranDownloadsPlugin).
///
/// كل ما هنا على الخيط الرئيسي (ومنه أحداث الجلسة).
final class QuranDownloads: NSObject, URLSessionDownloadDelegate {

    static let shared = QuranDownloads()

    static let sessionId = "com.quranalsalaf.app.downloads"
    /// أكثر ما يُسلَّم للنظام من ملفات القارئ معًا، ويُزاد إليه إذا قلّ ما بقي عنده عن TOP_UP.
    static let batch = 400
    static let topUp = 150
    static let minFreeMB: Int64 = 50
    static let retries = 2
    private static let emitEvery: TimeInterval = 0.25
    private static let saveEvery: TimeInterval = 2
    static let langKey = "quran_lang"

    /// مجلد ملفات الصوت المحفوظة (Application Support/audio، مستثنى من نسخ iCloud الاحتياطي).
    static let root: URL = {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        var dir = base.appendingPathComponent("audio", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        var rv = URLResourceValues()
        rv.isExcludedFromBackup = true
        try? dir.setResourceValues(rv)
        return dir
    }()

    /// مجلد السجلّ وروابط القرّاء الجارية.
    private static let dataDir: URL = {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        let dir = base.appendingPathComponent("downloads", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir.appendingPathComponent("urls"), withIntermediateDirectories: true)
        return dir
    }()

    /// المساحة الفارغة بالميغابايت (ما يتيحه الآيفون للتطبيق)، أو nil إن لم تُعرف.
    static func freeMB() -> Int64? {
        guard let v = try? root.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]),
              let bytes = v.volumeAvailableCapacityForImportantUsage else { return nil }
        return bytes / 1_000_000
    }

    /// ما يُبلَّغ به التطبيق (QuranDownloadsPlugin ← src/lib/nativeFiles.js): الحالة عند كل تغيّر، والنتيجة عند انتهاء
    /// تحميل قارئ (done · failed · nospace).
    var onState: (([String: Any]) -> Void)?
    var onNotice: ((_ id: String, _ name: String, _ result: String) -> Void)?
    /// ما يُنادى حين يفرغ النظام من أحداث الجلسة بعد أن أيقظ التطبيق لها (AppDelegate).
    var backgroundCompletion: (() -> Void)?

    private let book: DownloadBook
    private var session: URLSession!
    /// إن تعطّلت جلسة الخلفية (يرفض النظام كل ملف بخطأ قبل أن يكتمل واحد — كما في المحاكي، وقد يحدث على الجهاز:
    /// «انقطعت الصلة بخدمة التحميل في الخلفية»)، يكمل التحميل بجلسة عادية والتطبيق مفتوح، ويعود إلى جلسة الخلفية
    /// عند فتح التطبيق من جديد.
    private var foreground: URLSession?
    private var backgroundOk = false
    private var backgroundErrors = 0
    private var current: URLSession {
        if let foreground { return foreground }
        return session
    }
    /// ما سُلِّم للنظام من ملفات الجاري ولم ينته بعد.
    private var outstanding = Set<String>()
    /// ما بقي من ملفات الجاري لم يُسلَّم بعد (يُؤخذ من آخره).
    private var remaining: [String] = []
    /// ملفات حُفظت في هذه الجولة (بين didFinishDownloadingTo وdidCompleteWithError).
    private var stored = Set<String>()
    private var failures: [String: Int] = [:]
    private var saved = 0
    private var total = 0
    /// ما زال يطابق السجلّ بما بقي عند النظام من الجولة السابقة.
    private var reconciling = true
    private var lastEmit: TimeInterval = 0
    private var lastSave: TimeInterval = 0
    /// تفاصيل للتشخيص (getState وحده؛ تطبعها جولة لقطات المحاكي في سجل الفحص): آخر نهاية وآخر خطأ.
    private var diag: [String: Any] = [:]

    private override init() {
        book = DownloadBook.restore(try? Data(contentsOf: QuranDownloads.dataDir.appendingPathComponent("book.json")))
        super.init()
        for id in [book.active].compactMap({ $0 }) + book.queue {
            book.setUrls(id, QuranDownloads.loadUrls(id))
        }
        let config = URLSessionConfiguration.background(withIdentifier: QuranDownloads.sessionId)
        config.isDiscretionary = false
        config.sessionSendsLaunchEvents = true
        config.httpMaximumConnectionsPerHost = 4
        config.allowsCellularAccess = true
        session = URLSession(configuration: config, delegate: self, delegateQueue: OperationQueue.main)
        reconcile()
    }

    /// عند فتح التطبيق (أو إيقاظ النظام له): ما بقي عند النظام من ملفات الجاري يُحسب، وما ليس منه يُلغى، ثم يكمل.
    /// وما ألغاه النظام لأن المستخدم سحب التطبيق من قائمة التطبيقات المفتوحة يُسلَّم من جديد.
    private func reconcile() {
        session.getAllTasks { tasks in
            DispatchQueue.main.async {
                let active = self.book.active
                for t in tasks {
                    guard let p = QuranDownloads.parse(t.taskDescription), p.id == active, t.state != .canceling else {
                        t.cancel()
                        continue
                    }
                    self.outstanding.insert(p.url)
                }
                self.reconciling = false
                if let id = active { self.run(id) } else { self.runNext() }
            }
        }
    }

    func state() -> [String: Any] {
        var o = book.json()
        var d = diag
        d["outstanding"] = outstanding.count
        d["remaining"] = remaining.count
        d["reconciling"] = reconciling
        d["mode"] = foreground == nil ? "background" : "foreground"
        if let free = QuranDownloads.freeMB() { d["freeMB"] = Int(free) }
        o["detail"] = d
        return o
    }

    // ---------- أوامر التطبيق ----------
    /// يطلب تحميل القارئ id. النتيجة: started · queued · done.
    func start(_ id: String, name: String, urls: [String]) -> String {
        let result = book.enqueue(id, name, urls)
        if result != DownloadBook.done { QuranDownloads.saveUrls(id, urls) }
        changed(force: true)
        if result == DownloadBook.started && !reconciling { run(id) }
        return result
    }

    /// إيقاف القارئ id بطلب المستخدم: المنتظر يخرج من الانتظار، والجاري تُلغى ملفاته عند النظام.
    func pause(_ id: String) {
        let wasActive = book.pause(id)
        changed(force: true)
        if wasActive {
            stopActive(id)
            runNext()
        }
    }

    // ---------- الجاري ----------
    private func runNext() {
        guard !reconciling, let id = book.next() else { return }
        changed(force: true)
        run(id)
    }

    /// يبدأ القارئ الجاري أو يكمله: يحسب ما حُفظ، ويُسلِّم للنظام ما بقي.
    private func run(_ id: String) {
        let list = book.urlsOf(id)
        if list.isEmpty { // لا روابط (فُقد ملفها): يتوقف ويُستأنف بزرّه
            diag["run"] = "no urls"
            finish(id, "paused")
            return
        }
        let c = AudioFiles.counts(QuranDownloads.root, list)
        saved = c.saved
        total = c.total
        book.progress(id, saved, total)
        remaining = Array(AudioFiles.missing(QuranDownloads.root, list).filter { !outstanding.contains($0) }.reversed())
        failures.removeAll()
        changed(force: true)
        if remaining.isEmpty && outstanding.isEmpty {
            finish(id, "done")
            return
        }
        if let free = QuranDownloads.freeMB(), free < QuranDownloads.minFreeMB {
            finish(id, "nospace")
            return
        }
        topUp(force: true)
    }

    /// يُسلِّم للنظام ملفات أخرى من الجاري إذا قلّ ما عنده (أو دائمًا مع force).
    private func topUp(force: Bool = false) {
        guard let id = book.active else { return }
        if !force && outstanding.count > QuranDownloads.topUp { return }
        while outstanding.count < QuranDownloads.batch, let url = remaining.popLast() {
            guard let u = URL(string: url) else { continue }
            let t = current.downloadTask(with: u)
            t.taskDescription = id + "\n" + url
            outstanding.insert(url)
            t.resume()
        }
    }

    private func stopActive(_ id: String) {
        outstanding.removeAll()
        remaining.removeAll()
        stored.removeAll()
        for s in [session, foreground].compactMap({ $0 }) {
            s.getAllTasks { tasks in
                for t in tasks where QuranDownloads.parse(t.taskDescription)?.id == id { t.cancel() }
            }
        }
    }

    /// انتهى تحميل الجاري بالنتيجة result: done · failed · nospace · paused.
    private func finish(_ id: String, _ result: String) {
        diag["finish"] = "\(id) \(result) saved=\(saved)/\(total)"
        let name = book.nameOf(id)
        if book.active == id { stopActive(id) }
        book.finish(id, done: result == "done")
        if result == "done" { QuranDownloads.removeUrls(id) }
        if result == "nospace" { book.pauseAll() }
        changed(force: true)
        if result != "paused" {
            onNotice?(id, name, result)
            notifyUser(name, result)
        }
        if result != "nospace" { runNext() }
    }

    // ---------- أحداث الجلسة ----------
    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo location: URL) {
        // بعد ترك جلسة الخلفية: ما يصل منها لا يُحسب (أُعيد تسليمه للجلسة العادية)
        if foreground != nil && session === self.session { return }
        // يُنقل الملف قبل الرجوع من هنا (يحذفه النظام بعده)
        guard let p = QuranDownloads.parse(downloadTask.taskDescription) else { return }
        if let h = downloadTask.response as? HTTPURLResponse, !(200..<300).contains(h.statusCode) {
            diag["http"] = "\(h.statusCode) \(p.url)"
            return
        }
        if AudioFiles.store(QuranDownloads.root, p.url, from: location) { stored.insert(p.url) } else { diag["store"] = "failed \(p.url)" }
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        if foreground != nil && session === self.session { return }
        guard let p = QuranDownloads.parse(task.taskDescription) else { return }
        let id = p.id
        let url = p.url
        let ok = stored.remove(url) != nil
        let ns = error as NSError?
        // سحب المستخدم التطبيق من قائمة التطبيقات المفتوحة فألغى النظام المهمة: تُسلَّم من جديد
        let forceQuit = ns?.userInfo[NSURLErrorBackgroundTaskCancelledReasonKey] != nil
        // ألغيناها نحن (إيقاف أو نهاية): لا شيء
        if !ok && !forceQuit && ns?.domain == NSURLErrorDomain && ns?.code == NSURLErrorCancelled { return }
        // ما ليس من الجاري، أو لم يُحسب له (من جولة سابقة): لا شيء
        guard id == book.active, outstanding.remove(url) != nil else { return }
        if ok && session === self.session { backgroundOk = true }
        if !ok && !forceQuit && session === self.session && !backgroundOk, let ns, QuranDownloads.backgroundBroken(ns) {
            backgroundErrors += 1
            diag["error"] = "\(ns.domain) \(ns.code) \(ns.localizedDescription) \(url)"
            if backgroundErrors >= 3 {
                useForeground(id)
                return
            }
        }
        if ok {
            saved += 1
            book.progress(id, saved, total)
            changed(force: false)
            if saved % 25 == 0, let free = QuranDownloads.freeMB(), free < QuranDownloads.minFreeMB {
                finish(id, "nospace")
                return
            }
        } else {
            if let ns { diag["error"] = "\(ns.domain) \(ns.code) \(ns.localizedDescription) \(url)" }
            let n = forceQuit ? 0 : (failures[url] ?? 0) + 1
            failures[url] = n
            if n <= QuranDownloads.retries {
                remaining.append(url)
            } else {
                finish(id, "failed")
                return
            }
        }
        if outstanding.isEmpty && remaining.isEmpty {
            // ما زال شيء ناقصًا (فشل حفظه): يُعاد مرة، وإلا يتوقف
            let left = AudioFiles.missing(QuranDownloads.root, book.urlsOf(id))
            if left.isEmpty {
                finish(id, "done")
            } else if left.allSatisfy({ (failures[$0] ?? 0) <= QuranDownloads.retries }) {
                remaining = left.reversed()
                topUp(force: true)
            } else {
                finish(id, "failed")
            }
            return
        }
        topUp()
    }

    /// خطأ من جلسة الخلفية نفسها لا من الملف: «خطأ غير معروف» (-1)، أو انقطعت الصلة بخدمة التحميل في الخلفية (-997).
    static func backgroundBroken(_ e: NSError) -> Bool {
        e.domain == NSURLErrorDomain && (e.code == NSURLErrorUnknown || e.code == NSURLErrorBackgroundSessionWasDisconnected)
    }

    /// يترك جلسة الخلفية المعطّلة: يُلغى ما عندها، ويُسلَّم ما بقي لجلسة عادية (والتطبيق مفتوح).
    private func useForeground(_ id: String) {
        diag["mode"] = "foreground"
        let config = URLSessionConfiguration.default
        config.httpMaximumConnectionsPerHost = 4
        foreground = URLSession(configuration: config, delegate: self, delegateQueue: OperationQueue.main)
        session.getAllTasks { tasks in tasks.forEach { $0.cancel() } }
        outstanding.removeAll()
        stored.removeAll()
        run(id)
    }

    func urlSessionDidFinishEvents(forBackgroundURLSession session: URLSession) {
        DispatchQueue.main.async {
            self.changed(force: true)
            let done = self.backgroundCompletion
            self.backgroundCompletion = nil
            done?()
        }
    }

    // ---------- الإشعار عند النهاية (والتطبيق ليس ظاهرًا) ----------
    private func notifyUser(_ name: String, _ result: String) {
        guard UIApplication.shared.applicationState != .active else { return }
        let en = UserDefaults.standard.string(forKey: QuranDownloads.langKey) == "en"
        let tr = { (ar: String, eng: String) in en ? eng : ar }
        let content = UNMutableNotificationContent()
        switch result {
        case "done":
            content.title = tr("اكتمل تحميل تلاوة " + name, "Finished downloading " + name)
            content.body = tr("تعمل الآن بلا إنترنت", "It now works without internet")
        case "nospace":
            content.title = tr("توقّف تحميل " + name, "Downloading " + name + " stopped")
            content.body = tr("لا تكفي المساحة المتاحة على الجهاز", "Not enough free space on the device")
        default:
            content.title = tr("توقّف تحميل " + name, "Downloading " + name + " stopped")
            content.body = tr("تعذّر الوصول إلى ملفات الصوت؛ أكمله من التطبيق", "Couldn't reach the audio files; resume it from the app")
        }
        let req = UNNotificationRequest(identifier: "quran-download-result", content: content, trigger: nil)
        UNUserNotificationCenter.current().add(req) { _ in }
    }

    // ---------- الحفظ والتبليغ ----------
    private func changed(force: Bool) {
        let now = ProcessInfo.processInfo.systemUptime
        if force || now - lastSave >= QuranDownloads.saveEvery {
            lastSave = now
            try? book.save().write(to: QuranDownloads.dataDir.appendingPathComponent("book.json"), options: .atomic)
        }
        if force || now - lastEmit >= QuranDownloads.emitEvery {
            lastEmit = now
            onState?(book.json())
        }
    }

    // ---------- روابط القرّاء الجارية والمنتظرة (ملف لكل قارئ) ----------
    private static func urlsFile(_ id: String) -> URL {
        let safe = String(id.map { $0.isLetter || $0.isNumber || $0 == "-" || $0 == "_" ? $0 : "_" })
        return dataDir.appendingPathComponent("urls").appendingPathComponent(safe + ".json")
    }

    private static func saveUrls(_ id: String, _ urls: [String]) {
        if let d = try? JSONSerialization.data(withJSONObject: urls) { try? d.write(to: urlsFile(id), options: .atomic) }
    }

    private static func loadUrls(_ id: String) -> [String] {
        guard let d = try? Data(contentsOf: urlsFile(id)) else { return [] }
        return (try? JSONSerialization.jsonObject(with: d)) as? [String] ?? []
    }

    private static func removeUrls(_ id: String) {
        try? FileManager.default.removeItem(at: urlsFile(id))
    }

    /// وصف المهمة: «القارئ\nالرابط».
    static func parse(_ desc: String?) -> (id: String, url: String)? {
        guard let desc, let i = desc.firstIndex(of: "\n") else { return nil }
        return (String(desc[..<i]), String(desc[desc.index(after: i)...]))
    }
}

/// «تنزيل» مقدار والتطبيق مفتوح (saveFiles) — مقابل BulkDownload.java: الناقص وحده، ٤ ملفات معًا، ومحاولتان أُخريان
/// لكل ملف، في مجلد القارئ نفسه فيبقى محفوظًا دائمًا (بقرار صاحب المشروع). النتيجة: ok · cancelled · failed · nospace
enum FileSaver {
    static let parallel = 4

    static func run(_ urls: [String], progress: @escaping (Int, Int) -> Void) async -> String {
        let root = QuranDownloads.root
        let list = AudioFiles.missing(root, urls)
        let total = AudioFiles.counts(root, urls).total
        var saved = total - list.count
        progress(saved, total)
        if list.isEmpty { return "ok" }
        if let free = QuranDownloads.freeMB(), free < QuranDownloads.minFreeMB { return "nospace" }
        let session = URLSession(configuration: .default)
        defer { session.finishTasksAndInvalidate() }
        var next = 0
        do {
            let ok = try await withThrowingTaskGroup(of: Bool.self, returning: Bool.self) { group in
                while next < min(parallel, list.count) {
                    let u = list[next]
                    next += 1
                    group.addTask { try await fetch(session, root, u) }
                }
                while let one = try await group.next() {
                    if !one {
                        group.cancelAll()
                        return false
                    }
                    saved += 1
                    progress(saved, total)
                    if next < list.count {
                        let u = list[next]
                        next += 1
                        group.addTask { try await fetch(session, root, u) }
                    }
                }
                return true
            }
            if Task.isCancelled { return "cancelled" }
            if ok { return "ok" }
            if let free = QuranDownloads.freeMB(), free < QuranDownloads.minFreeMB { return "nospace" }
            return "failed"
        } catch {
            return "cancelled"
        }
    }

    /// يحمّل ملفًا ويحفظه: true إن حُفظ، وfalse إن فشل بعد ثلاث محاولات. والإلغاء يرمي CancellationError.
    private static func fetch(_ session: URLSession, _ root: URL, _ url: String) async throws -> Bool {
        guard let u = URL(string: url) else { return false }
        for _ in 0...QuranDownloads.retries {
            try Task.checkCancellation()
            do {
                let (tmp, resp) = try await session.download(from: u)
                if let h = resp as? HTTPURLResponse, !(200..<300).contains(h.statusCode) {
                    try? FileManager.default.removeItem(at: tmp)
                    continue
                }
                if AudioFiles.store(root, url, from: tmp) { return true }
                try? FileManager.default.removeItem(at: tmp)
            } catch {
                if Task.isCancelled || (error as? URLError)?.code == .cancelled { throw CancellationError() }
            }
        }
        return false
    }
}
