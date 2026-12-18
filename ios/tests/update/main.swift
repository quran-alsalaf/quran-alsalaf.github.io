import Foundation

// اختبار سؤال آب ستور عن آخر نسخة (تنبيه التحديث في الآيفون، «آيفون ٣ ب») — ios/App/App/Update/StoreLookup.swift
//   swiftc ios/App/App/Update/StoreLookup.swift ios/tests/update/main.swift -o uptest && ./uptest

var failed = 0
func check(_ ok: Bool, _ name: String) {
    print(ok ? "✓ \(name)" : "✗ \(name)")
    if !ok { failed += 1 }
}
let data = { (s: String) in s.data(using: .utf8)! }

// الرابط: باسم التطبيق ومتجر بلد المستخدم
check(StoreLookup.url(bundleId: "com.quranalsalaf.app", country: "SA")?.absoluteString
      == "https://itunes.apple.com/lookup?bundleId=com.quranalsalaf.app&country=sa", "الرابط بالبلد")
check(StoreLookup.url(bundleId: "com.quranalsalaf.app", country: nil)?.absoluteString
      == "https://itunes.apple.com/lookup?bundleId=com.quranalsalaf.app", "الرابط بلا بلد")
check(StoreLookup.url(bundleId: "com.quranalsalaf.app", country: "001")?.absoluteString
      == "https://itunes.apple.com/lookup?bundleId=com.quranalsalaf.app", "رمز بلد غير صالح يُترك")

// الجواب
let ok = """
{"resultCount":1,"results":[{"version":"1.2.0","trackViewUrl":"https://apps.apple.com/sa/app/id123?uo=4","trackId":123}]}
"""
check(StoreLookup.parse(data(ok)) == StoreLookup.Found(version: "1.2.0", url: "https://apps.apple.com/sa/app/id123?uo=4"), "النسخة والصفحة من الجواب")
check(StoreLookup.parse(data("{\"resultCount\":0,\"results\":[]}")) == nil, "لا تطبيق في متجر البلد")
check(StoreLookup.parse(data("<html>")) == nil, "جواب ليس JSON")
check(StoreLookup.parse(data("{\"results\":[{\"version\":\"\",\"trackViewUrl\":\"https://a\"}]}")) == nil, "نسخة فارغة")
check(StoreLookup.parse(data("{\"results\":[{\"version\":\"1.0\",\"trackViewUrl\":\"http://a\"}]}")) == nil, "صفحة بلا https")

if failed > 0 {
    print("فشل \(failed)")
    exit(1)
}
print("نجح الكل")
