import Foundation

/// ترتيب التلاوة في مشغّل الآيفون («آيفون ٢ أ»، ٢٠٢٦-١٢-١٧): أيّ ملف يُقرأ بعد أيّ ملف.
///
/// نقلٌ حرفيّ لـ android/app/src/main/java/com/quranalsalaf/app/audio/Sequencer.java (وهو نقلٌ لمشغّل الموقع
/// src/lib/player.js)، بلا شيء من الآيفون، فيُختبر وحده (ios/tests/sequencer/main.swift) على الحالات نفسها التي
/// يُختبر بها الموقع وأندرويد (tests/fixtures/sequence.json).
///
///   • المقدار «مقاطع» (Item): آيات الملف الواحد معًا، ولكل مقطع ملف أو أكثر بالترتيب، وبسملة قبله إن كان أول سورته
///   • قبل أول قراءة للمقطع تُقرأ البسملة (لا عند تكرار الآية، وتعود عند تكرار المقدار)
///   • تكرار الآية verseRepeat مرة، ثم التالي؛ وفي آخر المقدار يُعاد rangeRepeat مرة (٠ = بلا نهاية)
///   • continuous: استماع بلا مقدار (من الصفحة إلى آخر المصحف): لا تكرار للمقدار، ويقف في آخره
///   • السابق والتالي (من شاشة القفل): مقطعًا مقطعًا، دائريًّا في المقدار، من أوله وببسملته
final class Sequencer {

    /// مقطع من المقدار: ملفاته بالترتيب، وبسملته (أو nil).
    struct Item {
        let files: [String]
        let basmala: String?
    }

    /// موضع القراءة: المقطع pos، والملف part منه (basmalaPart للبسملة)، وعدّادا تكرار الآية والمقدار.
    struct Cursor: Equatable {
        let pos: Int
        let part: Int
        let verseRep: Int
        let rangeRep: Int

        var isBasmala: Bool { part == Sequencer.basmalaPart }
    }

    static let basmalaPart = -1
    /// تكرار المقدار بلا نهاية (FOREVER في src/lib/player.js).
    static let forever = 0

    let items: [Item]
    var verseRepeat: Int
    var rangeRepeat: Int
    var continuous: Bool

    init(items: [Item], verseRepeat: Int, rangeRepeat: Int, continuous: Bool) {
        self.items = items
        self.verseRepeat = verseRepeat
        self.rangeRepeat = rangeRepeat
        self.continuous = continuous
    }

    /// أول ما يُقرأ من المقطع pos (startVerse): البسملة إن طُلبت وكانت هذه أول قراءة له، وإلا أول ملفاته.
    func start(_ pos: Int, verseRep: Int, rangeRep: Int, withBasmala: Bool) -> Cursor {
        let basmala = withBasmala && verseRep == 0 && items[pos].basmala != nil
        return Cursor(pos: pos, part: basmala ? Sequencer.basmalaPart : 0, verseRep: verseRep, rangeRep: rangeRep)
    }

    /// ما يُقرأ بعد انتهاء c (segmentDone، بلا مؤقّت التلاوة)، أو nil إذا انتهت التلاوة.
    func advance(_ c: Cursor) -> Cursor? {
        // بعد البسملة: الآية نفسها
        if c.isBasmala { return Cursor(pos: c.pos, part: 0, verseRep: c.verseRep, rangeRep: c.rangeRep) }
        // ملف المقطع التالي إن بقي له ملف (آية ورش في ملفين من ملفات حفص)
        if c.part + 1 < items[c.pos].files.count {
            return Cursor(pos: c.pos, part: c.part + 1, verseRep: c.verseRep, rangeRep: c.rangeRep)
        }
        // تكرار الآية: من أولها من جديد، بلا بسملة
        let vr = c.verseRep + 1
        if vr < verseRepeat { return start(c.pos, verseRep: vr, rangeRep: c.rangeRep, withBasmala: false) }
        var pos = c.pos + 1
        var rr = c.rangeRep
        if pos >= items.count {
            if continuous { return nil }
            pos = 0
            if rangeRepeat != Sequencer.forever {
                rr += 1
                if rr >= rangeRepeat { return nil }
            }
        }
        return start(pos, verseRep: 0, rangeRep: rr, withBasmala: true)
    }

    /// السابق (d = -1) أو التالي (d = 1) من شاشة القفل (skip).
    func skip(_ c: Cursor, _ d: Int) -> Cursor {
        let n = items.count
        let pos = ((c.pos + d) % n + n) % n
        return start(pos, verseRep: 0, rangeRep: c.rangeRep, withBasmala: true)
    }

    /// هل انتهاء c نهاية قراءة الآية؟ (لا البسملة ولا ملف قبل آخر ملفاتها) — عندها يُفحص مؤقّت التلاوة.
    func endsVerse(_ c: Cursor) -> Bool {
        !c.isBasmala && c.part == items[c.pos].files.count - 1
    }

    /// رابط ملف c.
    func file(_ c: Cursor) -> String {
        let it = items[c.pos]
        return c.isBasmala ? (it.basmala ?? "") : it.files[c.part]
    }
}
