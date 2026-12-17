import Foundation

/// ملفات الصوت المحفوظة على الجهاز في الآيفون («آيفون ٢ ب»، ٢٠٢٦-١٢-١٨) — مقابل AudioFiles.java في أندرويد.
///
/// كل ملف آية يُحفظ في مجلد دائم داخل التطبيق (Application Support/audio، مستثنى من نسخ iCloud الاحتياطي؛ لا في
/// Caches التي قد يمسحها الآيفون وحده إذا ضاقت المساحة) بمسار رابطه في الشبكة نفسه:
///   https://everyayah.com/data/Husary_128kbps/001001.mp3 ← audio/everyayah.com/data/Husary_128kbps/001001.mp3
/// فملفات القارئ كلها في مجلد واحد، سواء جاءت من تحميله لكامل القرآن أو من «تنزيل» مقدار، ولا يُحمَّل الملف مرتين.
/// والمشغّل (AudioEngine.url) يقرأ الآية من هنا إن وُجدت، وإلا بثّها.
///
/// لا حذف لما حُمِّل (بقرار صاحب المشروع). وتُحذف كلها إذا حُذف التطبيق.
/// Foundation وحده، فيُختبر بلا محاكٍ (ios/tests/downloads/main.swift).
enum AudioFiles {

    /// المسار النسبي لملف الرابط، أو nil إن لم يكن رابطًا يُحفظ: ما في التطبيق نفسه (localhost، مقاطع ورش
    /// المبنية معه) أو رابط غير صالح أو فيه «..».
    static func relPath(_ url: String?) -> String? {
        guard let url, let c = URLComponents(string: url) else { return nil }
        guard let scheme = c.scheme?.lowercased(), scheme == "https" || scheme == "http" else { return nil }
        guard let host = c.host?.lowercased(), !host.isEmpty, host != "localhost" else { return nil }
        let path = c.percentEncodedPath
        if path.isEmpty || path.hasSuffix("/") { return nil }
        var out = safe(host)
        for part in path.split(separator: "/", omittingEmptySubsequences: true) {
            if part == "." || part == ".." { return nil }
            out += "/" + safe(String(part))
        }
        return out
    }

    private static func safe(_ s: String) -> String {
        String(s.map { ch -> Character in
            guard let a = ch.asciiValue else { return "_" }
            let ok = (a >= 97 && a <= 122) || (a >= 65 && a <= 90) || (a >= 48 && a <= 57) || ch == "." || ch == "-" || ch == "_" || ch == "%"
            return ok ? ch : "_"
        })
    }

    /// ملف الرابط تحت root (موجودًا أو لا)، أو nil إن لم يكن رابطًا يُحفظ.
    static func fileFor(_ root: URL, _ url: String) -> URL? {
        guard let rel = relPath(url) else { return nil }
        return root.appendingPathComponent(rel, isDirectory: false)
    }

    /// الملف المحفوظ للرابط إن اكتمل تحميله (موجود وغير فارغ)، وإلا nil.
    static func saved(_ root: URL, _ url: String) -> URL? {
        guard let f = fileFor(root, url),
              let attrs = try? FileManager.default.attributesOfItem(atPath: f.path),
              (attrs[.type] as? FileAttributeType) == .typeRegular,
              let size = attrs[.size] as? NSNumber, size.int64Value > 0 else { return nil }
        return f
    }

    /// هل يحتاج الرابط تحميلًا؟ (ما لا يُحفظ — ما في التطبيق نفسه — لا يحتاجه)
    static func needs(_ root: URL, _ url: String) -> Bool {
        fileFor(root, url) != nil && saved(root, url) == nil
    }

    /// الروابط التي لم تُحفظ بعد، بترتيبها وبلا تكرار.
    static func missing(_ root: URL, _ urls: [String]) -> [String] {
        var seen = Set<String>()
        var out: [String] = []
        for u in urls where seen.insert(u).inserted && needs(root, u) { out.append(u) }
        return out
    }

    /// كم من urls (بلا تكرار، وبلا ما في التطبيق نفسه) محفوظ؟ ومجموعها.
    static func counts(_ root: URL, _ urls: [String]) -> (saved: Int, total: Int) {
        var seen = Set<String>()
        var total = 0
        var saved = 0
        for u in urls where seen.insert(u).inserted && fileFor(root, u) != nil {
            total += 1
            if self.saved(root, u) != nil { saved += 1 }
        }
        return (saved, total)
    }

    /// ينقل ملفًا اكتمل تحميله (from) إلى مكانه لـ url، ويُرجع true إن نجح. الملف الفارغ لا يُحفظ.
    @discardableResult
    static func store(_ root: URL, _ url: String, from: URL) -> Bool {
        guard let dest = fileFor(root, url) else { return false }
        let fm = FileManager.default
        guard let size = (try? fm.attributesOfItem(atPath: from.path))?[.size] as? NSNumber, size.int64Value > 0 else { return false }
        do {
            try fm.createDirectory(at: dest.deletingLastPathComponent(), withIntermediateDirectories: true)
            if fm.fileExists(atPath: dest.path) { try fm.removeItem(at: dest) }
            try fm.moveItem(at: from, to: dest)
            return true
        } catch {
            return false
        }
    }
}
