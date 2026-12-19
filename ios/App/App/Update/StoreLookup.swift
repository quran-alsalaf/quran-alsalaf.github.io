import Foundation

/// سؤال آب ستور عن آخر نسخة منشورة من التطبيق (تنبيه التحديث في الآيفون، «آيفون ٣ ب»): منطق خالص بلا Capacitor،
/// يختبره ios/tests/update/main.swift.
///   url: رابط السؤال باسم التطبيق (bundleId) ومتجر بلد المستخدم (country: رمزه بحرفين، وإلا فبلا بلد)
///   parse: من الجواب نسخة المتجر (version) وصفحة التطبيق فيه (trackViewUrl)، أو nil إن لم يوجد التطبيق فيه
/// ولا يُرسَل في السؤال شيء عن المستخدم (سياسة الخصوصية: public/privacy.html).
enum StoreLookup {
    static let endpoint = "https://itunes.apple.com/lookup"

    struct Found: Equatable {
        let version: String
        let url: String
    }

    static func url(bundleId: String, country: String?) -> URL? {
        guard var c = URLComponents(string: endpoint) else { return nil }
        var q = [URLQueryItem(name: "bundleId", value: bundleId)]
        if let country, country.count == 2, country.allSatisfy({ $0.isASCII && $0.isLetter }) {
            q.append(URLQueryItem(name: "country", value: country.lowercased()))
        }
        c.queryItems = q
        return c.url
    }

    static func parse(_ data: Data) -> Found? {
        guard let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let results = obj["results"] as? [[String: Any]], let first = results.first,
              let version = first["version"] as? String, !version.isEmpty,
              let url = first["trackViewUrl"] as? String, url.hasPrefix("https://") else { return nil }
        return Found(version: version, url: url)
    }
}
