import CoreText
import SwiftUI
import UIKit
import WidgetKit

/// خطّا المصحف المقتصران على حروف الآيات (ملفا أندرويد نفساهما: res/font/ayah_hafs.ttf وayah_warsh.ttf، مضمَّنان في
/// الامتداد والتطبيق)، يُسجَّلان عند أول استعمال. والآيفون يقبل الخط الخاص في الويدجت، فتُكتب الآية نصًّا لا صورة كأندرويد.
enum AyahFonts {
    static let hafs = register("ayah_hafs")
    static let warsh = register("ayah_warsh")

    /// اسم الخط بعد تسجيله، أو nil إن لم يوجد ملفه.
    private static func register(_ file: String) -> String? {
        guard let url = Bundle.main.url(forResource: file, withExtension: "ttf") else { return nil }
        CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
        guard let all = CTFontManagerCreateFontDescriptorsFromURL(url as CFURL) as? [CTFontDescriptor], let d = all.first,
              let name = CTFontDescriptorCopyAttribute(d, kCTFontNameAttribute) as? String else { return nil }
        return name
    }

    static func name(warsh isWarsh: Bool) -> String? { isWarsh ? warsh : hafs }
}

/// قائمة الآيات المضمَّنة (ayah_of_day.json)، تُقرأ مرة واحدة.
enum AyahList {
    static let shared: AyahDays.List? = AyahDays.parseList(
        Bundle.main.url(forResource: "ayah_of_day", withExtension: "json").flatMap { try? Data(contentsOf: $0) }
    )

    /// آية معاينة قائمة الويدجتات (الرعد ٢٨، كمعاينة أندرويد widget_ayah_preview.png).
    static var preview: AyahDays.Entry? {
        shared?.entries.first { $0.e?.contains("تطمئن القلوب") ?? false } ?? shared?.entries.first
    }
}

/// ويدجت «آية اليوم» في الآيفون والآيباد («آيفون ٤ ب»، بقرار صاحب المشروع: المتوسط والكبير وحدهما):
///   • «آية اليوم» بلون التطبيق، ثم الآية بخط مصحف الرواية وتشكيله وعلامة نهاية كل آية برقمها، بأكبر خط تظهر به
///     كاملة (٢٤ نقطة فنازلًا، كأندرويد)، ثم «سورة الشرح · ٥–٦».
///   • بالإنجليزية: ترجمة رواد تحت الآية (بنسبة ٠٫٦ من حجمها، فيصغران معًا)، وسطر السورة بالإنجليزية، والويدجت من اليسار.
///   • الضغط يفتح صفحة الآية في المصحف ويميّزها (رابط ayah:رقم آية حفص).
///   • ألوانه ألوان التطبيق، وخلفيته يضعها الامتداد (والتطبيق في لقطاته).
struct AyahWidgetView: View {
    let settings: AyahDays.Settings?
    /// آية اليوم (من القائمة بيوم الجهاز)، أو nil إن لم تُقرأ القائمة.
    let entry: AyahDays.Entry?

    private var en: Bool { settings?.en ?? false }
    private var pal: KhatmaDays.Palette { KhatmaDays.palette(settings?.theme) }

    // المسافات والخطوط حول الآية، كأندرويد (widget_ayah.xml)
    private let padH: CGFloat = 16
    private let padV: CGFloat = 12
    private let titleSize: CGFloat = 13
    private let refSize: CGFloat = 12.5
    private let spacing: CGFloat = 6

    var body: some View {
        GeometryReader { g in
            content(g.size)
        }
        .environment(\.layoutDirection, en ? .leftToRight : .rightToLeft)
        .widgetURL(KhatmaDays.link(entry.map(AyahDays.openType) ?? "khatma"))
    }

    private func content(_ size: CGSize) -> some View {
        VStack(spacing: spacing) {
            Text(AyahDays.title(en))
                .font(.system(size: titleSize, weight: .bold))
                .foregroundColor(Color(pal.accentText))
                .lineLimit(1)
                .frame(maxWidth: .infinity, alignment: .leading)
            if let entry {
                let shown = AyahDays.shown(entry, settings)
                let verse = AyahDays.joinMarkers(shown.text)
                let tr = AyahDays.translation(entry, settings)
                // مساحة الآية: المقاس بلا الحواشي والعنوان وسطر السورة
                let area = CGSize(width: max(size.width - padH * 2, 60),
                                  height: max(size.height - padV * 2 - (titleSize + refSize) * 1.3 - spacing * 2, 24))
                let fontName = AyahFonts.name(warsh: settings?.warsh ?? false)
                let s = AyahFit.size(verse, fontName: fontName, translation: tr, in: area)
                VStack(spacing: s * CGFloat(AyahDays.gapRatio)) {
                    Text(verse)
                        .font(fontName.map { Font.custom($0, fixedSize: s) } ?? Font.system(size: s))
                        .foregroundColor(Color(pal.ink))
                        .multilineTextAlignment(.center)
                        .minimumScaleFactor(0.5)
                        .environment(\.layoutDirection, .rightToLeft)
                        .accessibilityLabel(entry.e ?? shown.text)
                    if let tr {
                        Text(tr)
                            .font(.system(size: s * CGFloat(AyahDays.translationRatio)))
                            .foregroundColor(Color(pal.muted))
                            .multilineTextAlignment(.center)
                            .minimumScaleFactor(0.5)
                            .environment(\.layoutDirection, .leftToRight)
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                Text(shown.ref)
                    .font(.system(size: refSize))
                    .foregroundColor(Color(pal.muted))
                    .lineLimit(1)
                    .frame(maxWidth: .infinity)
            } else {
                Spacer(minLength: 0)
            }
        }
        .padding(.horizontal, padH)
        .padding(.vertical, padV)
        .frame(width: size.width, height: size.height)
    }
}

/// أكبر خط تظهر به الآية كاملة (ومعها ترجمتها) في المساحة، ولا تنقسم كلمة على سطرين — كـ drawVerse في أندرويد.
/// يُقاس بخطوط UIKit نفسها، مع هامش صغير لفرق القياس عن رسم SwiftUI.
enum AyahFit {
    static func size(_ text: String, fontName: String?, translation: String?, in area: CGSize) -> CGFloat {
        let width = area.width * 0.96
        let height = area.height * 0.95
        // الكلمة مع علامة آيتها الملتصقة بها (joinMarkers) لا تنقسم
        let words = text.split(separator: " ").map(String.init)
        let s = AyahDays.fitSize { d in
            let size = CGFloat(d)
            let font = fontName.flatMap { UIFont(name: $0, size: size) } ?? UIFont.systemFont(ofSize: size)
            for w in words where (w as NSString).size(withAttributes: [.font: font]).width > width { return false }
            var total = measure(text, font, width)
            if let translation {
                let small = UIFont.systemFont(ofSize: size * CGFloat(AyahDays.translationRatio))
                total += size * CGFloat(AyahDays.gapRatio) + measure(translation, small, width)
            }
            return total <= height
        }
        return CGFloat(s)
    }

    private static func measure(_ text: String, _ font: UIFont, _ width: CGFloat) -> CGFloat {
        let p = NSMutableParagraphStyle()
        p.alignment = .center
        let r = (text as NSString).boundingRect(
            with: CGSize(width: width, height: .greatestFiniteMagnitude),
            options: [.usesLineFragmentOrigin, .usesFontLeading],
            attributes: [.font: font, .paragraphStyle: p],
            context: nil
        )
        return ceil(r.height)
    }
}
