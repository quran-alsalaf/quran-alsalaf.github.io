// اختبار حفظ الصوت على الجهاز في الآيفون («آيفون ٢ ب»): مسارات الملفات (AudioFiles.swift) وسجلّ تحميل القرّاء
// (DownloadBook.swift) — مقابل AudioFilesTest.java وDownloadBookTest.java في أندرويد.
// يعمل في فحص «تطبيق الآيفون» (.github/workflows/ios.yml) قبل بناء التطبيق:
//   swiftc ios/App/App/Audio/AudioFiles.swift ios/App/App/Audio/DownloadBook.swift ios/tests/downloads/main.swift -o dltest && ./dltest
import Foundation

var failed = 0
func check(_ ok: Bool, _ what: String, line: Int = #line) {
    if !ok {
        failed += 1
        print("  ✗ \(what) (السطر \(line))")
    }
}

func test(_ name: String, _ body: () throws -> Void) {
    let before = failed
    do { try body() } catch { failed += 1; print("  ✗ خطأ: \(error)") }
    print(failed == before ? "  ✓ \(name)" : "  ✗ \(name)")
}

// ---------- AudioFiles ----------
test("ملف كل رابط بمساره في الشبكة") {
    check(AudioFiles.relPath("https://everyayah.com/data/Husary_128kbps/001001.mp3") == "everyayah.com/data/Husary_128kbps/001001.mp3", "everyayah")
    check(AudioFiles.relPath("https://Server8.mp3quran.net/afs/001.mp3") == "server8.mp3quran.net/afs/001.mp3", "المضيف بحروف صغيرة")
    check(AudioFiles.relPath("https://everyayah.com/data/A/001001.mp3") != AudioFiles.relPath("https://everyayah.com/data/B/001001.mp3"), "قارئان في مجلدين")
}

test("ما في التطبيق نفسه والروابط الغريبة لا تُحفظ") {
    for u in ["https://localhost/audio/warsh/x.mp3", "capacitor://localhost/audio/warsh/x.mp3", "asset:///public/audio/x.mp3",
              "file:///etc/passwd", "https://a.com/../../etc/passwd", "https://a.com/", "not a url"] {
        check(AudioFiles.relPath(u) == nil, u)
    }
    check(AudioFiles.relPath(nil) == nil, "nil")
}

test("الحروف الغريبة في المسار تُستبدل") {
    check(AudioFiles.relPath("https://a.com/x%20y/z.mp3") == "a.com/x%20y/z.mp3", "%20 كما هي")
    check(AudioFiles.relPath("https://a.com/a:b.mp3") == "a.com/a_b.mp3", ": ← _")
}

test("الناقص والمحفوظ، والنقل إلى المكان") {
    let root = FileManager.default.temporaryDirectory.appendingPathComponent("dltest-\(UUID().uuidString)", isDirectory: true)
    defer { try? FileManager.default.removeItem(at: root) }
    let a = "https://a.com/r/001001.mp3"
    let b = "https://a.com/r/001002.mp3"
    let local = "https://localhost/audio/warsh/1.mp3"
    check(AudioFiles.missing(root, [a, b, a, local]) == [a, b], "كلها ناقصة، بلا تكرار وبلا ما في التطبيق")
    let c0 = AudioFiles.counts(root, [a, b, a, local])
    check(c0.saved == 0 && c0.total == 2, "العدّ قبل الحفظ")
    // ملف مؤقت يُنقل إلى مكانه
    let tmp = FileManager.default.temporaryDirectory.appendingPathComponent("dl-\(UUID().uuidString).mp3")
    try Data(repeating: 1, count: 10).write(to: tmp)
    check(AudioFiles.store(root, a, from: tmp), "النقل")
    check(!FileManager.default.fileExists(atPath: tmp.path), "المؤقت نُقل")
    // ملف فارغ لا يُحفظ ولا يُعدّ محفوظًا
    let empty = FileManager.default.temporaryDirectory.appendingPathComponent("dl-\(UUID().uuidString).mp3")
    try Data().write(to: empty)
    check(!AudioFiles.store(root, b, from: empty), "الفارغ لا يُحفظ")
    try FileManager.default.createDirectory(at: AudioFiles.fileFor(root, b)!.deletingLastPathComponent(), withIntermediateDirectories: true)
    try Data().write(to: AudioFiles.fileFor(root, b)!)
    check(AudioFiles.missing(root, [a, b]) == [b], "الفارغ ناقص")
    check(AudioFiles.saved(root, a) != nil && AudioFiles.saved(root, b) == nil, "saved")
    check(!AudioFiles.needs(root, local), "ما في التطبيق لا يحتاج تحميلًا")
    let c1 = AudioFiles.counts(root, [a, b])
    check(c1.saved == 1 && c1.total == 2, "العدّ بعد الحفظ")
}

// ---------- DownloadBook ----------
let URLS = ["https://a.com/1.mp3", "https://a.com/2.mp3", "https://a.com/3.mp3", "https://a.com/4.mp3"]
func item(_ b: DownloadBook, _ id: String) -> [String: Any]? {
    ((b.json()["items"] as? [String: Any])?[id]) as? [String: Any]
}
func status(_ b: DownloadBook, _ id: String) -> String? { item(b, id)?["status"] as? String }
func count(_ b: DownloadBook, _ id: String) -> Int? { item(b, id)?["count"] as? Int }

test("الأول يبدأ والثاني ينتظر دوره") {
    let b = DownloadBook()
    check(b.enqueue("husary", "الحصري", URLS) == "started", "يبدأ")
    check(b.enqueue("afs", "العفاسي", URLS) == "queued", "ينتظر")
    check(b.enqueue("husary", "الحصري", URLS) == "started", "طلبه مرة ثانية لا يغيّر شيئًا")
    check(b.active == "husary", "الجاري")
    check(status(b, "husary") == "downloading" && status(b, "afs") == "queued", "الحالتان")
    check(item(b, "afs")?["total"] as? Int == 4, "المجموع")
    check((b.json()["queue"] as? [String]) == ["afs"], "الانتظار")
    check(b.nameOf("husary") == "الحصري", "الاسم")
    b.progress("husary", 4, 4)
    b.finish("husary", done: true)
    check(b.isDone("husary") && b.active == nil, "اكتمل")
    check(b.next() == "afs" && status(b, "afs") == "downloading", "التالي يبدأ")
    check((b.json()["queue"] as? [String]) == [], "الانتظار فارغ")
    check(b.enqueue("husary", "الحصري", URLS) == "done", "المحمَّل لا يُعاد")
}

test("الإيقاف يُبقي ما حُمِّل ويُخرج المنتظر") {
    let b = DownloadBook()
    _ = b.enqueue("husary", "الحصري", URLS)
    _ = b.enqueue("afs", "العفاسي", URLS)
    b.progress("husary", 2, 4)
    check(b.pause("husary"), "الجاري")
    check(status(b, "husary") == "paused" && count(b, "husary") == 2 && b.active == nil, "متوقف بعدده")
    check(!b.pause("afs") && item(b, "afs") == nil, "المنتظر بلا شيء محمَّل يُزال")
    check(b.next() == nil, "لا تالي")
    check(b.enqueue("husary", "الحصري", URLS) == "started" && count(b, "husary") == 2, "الاستئناف من العدد نفسه")
}

test("التوقف لسبب آخر، وإيقاف الكل (امتلأت المساحة)") {
    let b = DownloadBook()
    _ = b.enqueue("husary", "الحصري", URLS)
    b.progress("husary", 1, 4)
    b.finish("husary", done: false)
    check(status(b, "husary") == "paused" && b.active == nil, "متوقف")
    _ = b.enqueue("a", "أ", URLS)
    _ = b.enqueue("c", "ج", URLS)
    b.pauseAll()
    check(b.active == nil && b.next() == nil, "لا شيء يجري ولا ينتظر")
}

test("الحفظ والاستعادة: الجاري والمنتظر يبقيان (يكمل النظام التحميل بعد إغلاق التطبيق)") {
    let b = DownloadBook()
    _ = b.enqueue("husary", "الحصري", URLS)
    b.finish("husary", done: true)
    _ = b.enqueue("afs", "العفاسي", URLS)
    b.progress("afs", 3, 4)
    _ = b.enqueue("q", "ق", URLS)
    _ = b.enqueue("z", "ز", URLS)
    b.pause("z") // منتظر أُخرج بلا شيء محمَّل: لا يُحفظ
    let r = DownloadBook.restore(b.save())
    check(status(r, "husary") == "done", "المحمَّل")
    check(r.active == "afs" && status(r, "afs") == "downloading" && count(r, "afs") == 3, "الجاري كما هو")
    check(r.queue == ["q"] && status(r, "q") == "queued", "المنتظر كما هو")
    check(r.nameOf("afs") == "العفاسي", "الاسم محفوظ")
    check(item(r, "z") == nil, "المُخرَج بلا شيء لا يُحفظ")
    check(r.urlsOf("afs").isEmpty, "الروابط لا تُحفظ في السجلّ")
    r.setUrls("afs", URLS)
    check(r.urlsOf("afs") == URLS, "تُعاد بـ setUrls")
    check((DownloadBook.restore("not json".data(using: .utf8)).json()["items"] as? [String: Any])?.isEmpty == true, "حفظ تالف")
    check((DownloadBook.restore(nil).json()["items"] as? [String: Any])?.isEmpty == true, "بلا حفظ")
}

if failed > 0 {
    print("فشل \(failed)")
    exit(1)
}
print("نجحت كلها")
