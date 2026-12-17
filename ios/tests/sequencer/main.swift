// اختبار ترتيب التلاوة في مشغّل الآيفون («آيفون ٢ أ»، ٢٠٢٦-١٢-١٧): Sequencer.swift يطابق مشغّل الموقع وأندرويد
// على الحالات نفسها (tests/fixtures/sequence.json، يولّدها tests/unit/sequence.test.js)، ثم ما لا يظهر في قرّاء
// حفص — نقلُ SequencerTest.java في أندرويد.
//
// يعمل في فحص «تطبيق الآيفون» (.github/workflows/ios.yml) بلا Xcode ولا محاكي:
//   swiftc ios/App/App/Audio/Sequencer.swift ios/tests/sequencer/main.swift -o seqtest && ./seqtest tests/fixtures/sequence.json
import Foundation

var failures = 0
func check(_ ok: Bool, _ what: String) {
    if ok {
        print("  ✓ \(what)")
    } else {
        failures += 1
        print("  ✗ \(what)")
    }
}

func play(_ s: Sequencer, limit: Int, skipAt: [String: Int]) -> [String] {
    var out: [String] = []
    var c: Sequencer.Cursor? = s.start(0, verseRep: 0, rangeRep: 0, withBasmala: true)
    var i = 0
    while i < limit, let cur = c {
        out.append(s.file(cur))
        if let d = skipAt[String(i)] { c = s.skip(cur, d) } else { c = s.advance(cur) }
        i += 1
    }
    return out
}

// الحالات المشتركة مع الموقع وأندرويد
let path = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "tests/fixtures/sequence.json"
guard let data = FileManager.default.contents(atPath: path),
      let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
      let cases = root["cases"] as? [[String: Any]] else {
    print("تعذّرت قراءة \(path)")
    exit(1)
}
check(cases.count >= 9, "عدد الحالات \(cases.count)")
for c in cases {
    let items = (c["items"] as? [[String: Any]] ?? []).map {
        Sequencer.Item(files: $0["f"] as? [String] ?? [], basmala: $0["b"] as? String)
    }
    let s = Sequencer(items: items, verseRepeat: c["verseRepeat"] as? Int ?? 1, rangeRepeat: c["rangeRepeat"] as? Int ?? 1,
                      continuous: c["continuous"] as? Bool ?? false)
    let skipAt = (c["skipAt"] as? [String: Any] ?? [:]).compactMapValues { $0 as? Int }
    let got = play(s, limit: c["limit"] as? Int ?? 60, skipAt: skipAt)
    let expected = c["expected"] as? [String] ?? []
    check(got == expected, c["name"] as? String ?? "?")
    if got != expected { print("    المتوقع: \(expected)\n    الناتج:  \(got)") }
}

// آية ورش في ملفين (من ملفات حفص): يُقرآن متتاليين، والتكرار يعيدهما معًا بلا بسملة
do {
    let s = Sequencer(items: [.init(files: ["a1", "a2"], basmala: "B"), .init(files: ["b"], basmala: nil)],
                      verseRepeat: 2, rangeRepeat: 1, continuous: false)
    check(play(s, limit: 50, skipAt: [:]) == ["B", "a1", "a2", "a1", "a2", "b", "b"], "آية في ملفين")
}

// مؤقّت التلاوة يُفحص عند نهاية الآية وحدها: لا بعد البسملة، ولا بين ملفَّي الآية
do {
    let s = Sequencer(items: [.init(files: ["a1", "a2"], basmala: "B")], verseRepeat: 1, rangeRepeat: 1, continuous: false)
    var c = s.start(0, verseRep: 0, rangeRep: 0, withBasmala: true)
    var ok = c.isBasmala && !s.endsVerse(c)
    c = s.advance(c)!
    ok = ok && !s.endsVerse(c)
    c = s.advance(c)!
    ok = ok && s.endsVerse(c) && s.advance(c) == nil
    check(ok, "نهاية الآية لمؤقّت التلاوة")
}

// تغيّر التكرار أثناء التلاوة يسري من نهاية الجاري (setOptions)
do {
    let s = Sequencer(items: [.init(files: ["a"], basmala: nil), .init(files: ["b"], basmala: nil)],
                      verseRepeat: 1, rangeRepeat: 1, continuous: false)
    var c = s.start(0, verseRep: 0, rangeRep: 0, withBasmala: true)
    s.verseRepeat = 3
    c = s.advance(c)!
    var ok = s.file(c) == "a" && c.verseRep == 1
    s.rangeRepeat = Sequencer.forever
    for _ in 0..<4 { c = s.advance(c)! }
    ok = ok && s.file(c) == "b"
    // بلا نهاية: يعود إلى أول المقدار ولا يُعدّ التكرار (كما في الموقع)
    c = s.advance(c)!
    ok = ok && s.file(c) == "a" && c.rangeRep == 0
    s.rangeRepeat = 1
    var n: Sequencer.Cursor? = c
    for _ in 0..<6 { n = n.flatMap { s.advance($0) } }
    ok = ok && n == nil
    check(ok, "تغيّر التكرار أثناء التلاوة")
}

if failures > 0 {
    print("فشل \(failures)")
    exit(1)
}
print("نجح كل شيء")
