import SwiftUI
import WidgetKit

/// مقاسات ويدجت «ختمتي اليوم» («آيفون ٤ أ»، بقرار صاحب المشروع): الصغير والمتوسط والكبير على الشاشة الرئيسية،
/// والمستطيل تحت الساعة في شاشة القفل (من iOS 16). وفي الآيباد المقاسات نفسها.
enum KhatmaLayout: String, CaseIterable {
    case small, medium, large, lock
}

extension Color {
    init(_ c: KhatmaDays.RGBA) {
        self.init(.sRGB, red: c.r, green: c.g, blue: c.b, opacity: c.a)
    }
}

/// ما يرسمه الويدجت في كل مقاس — بلا خلفيته (يضعها الامتداد بـ containerBackground، والتطبيق في لقطاته).
/// يُبنى في الامتداد (QuranWidgets) وفي التطبيق (لقطات الويدجت في جولة المحاكي، QuranWidgetsPlugin).
///
///   • الصغير: «ختمتي اليوم» وأسماء الختمات وبجانب كل اسم ✓ أو ○. والضغط عليه كله: مع ختمة واحدة مهمة يومها، وإلا تبويب «الختمة».
///   • المتوسط: كأندرويد ٤×٢ — سطر الورد وشريطه، وخطوات الحفظ (سطرًا واحدًا إن كانت معه ختمة أخرى)، وسطر يوم
///     غيرهما؛ ومع ثلاث ختمات كل ختمة سطر واحد بلا العنوان. والضغط على سطر ختمة يفتح مهمة يومها.
///   • الكبير: حتى ثلاث ختمات بتفاصيلها كاملة، بلا اختصار.
///   • شاشة القفل: مع ختمة واحدة اسمها وسطر يومها، ومع أكثر كل ختمة باسمها و✓ أو ○. بلون واحد يحدده الآيفون.
///   • بلا ختمة: «لا ختمة لديك الآن / ابدأ ختمة»، وبعد الأيام المرسلة: «افتح التطبيق لتحديث ختمتك / فتح التطبيق».
///   • ألوانه ألوان التطبيق، واتجاهه من اليمين بالعربية ومن اليسار بالإنجليزية.
struct KhatmaWidgetView: View {
    let data: KhatmaDays.Payload?
    let date: Date
    let layout: KhatmaLayout

    private var en: Bool { data?.en ?? false }
    private var today: String { KhatmaDays.dayKey(date) }
    private var kind: KhatmaDays.Kind { KhatmaDays.kind(data, today: today) }
    private var day: KhatmaDays.Day? { kind == .day ? KhatmaDays.dayOf(data, today: today) : nil }
    private var keys: [String] { KhatmaDays.present(day) }
    private var pal: KhatmaDays.Palette { KhatmaDays.palette(data?.theme) }

    // ---------- الخطوط والمسافات ----------
    private var nameSize: CGFloat { layout == .large ? 16 : layout == .medium ? 15 : 13 }
    private var lineSize: CGFloat { layout == .large ? 14 : layout == .medium ? 13 : 12 }
    private var pad: CGFloat { layout == .large ? 16 : 14 }
    /// المتوسط: ثلاث ختمات أو أكثر سطرًا سطرًا (كأندرويد)، والكبير بتفاصيلها دائمًا.
    private var compact: Bool { layout == .medium && KhatmaDays.compact(day) }
    /// خطوات الحفظ سطرًا واحدًا في المتوسط إن كانت معه ختمة أخرى (لا يتسع لثلاثة أسطر معها).
    private var inlineSteps: Bool { layout == .medium && keys.count >= 2 }

    var body: some View {
        content
            .environment(\.layoutDirection, en ? .leftToRight : .rightToLeft)
            .widgetURL(KhatmaDays.link(layout == .small || layout == .lock ? KhatmaDays.singleTap(day) : "khatma"))
    }

    @ViewBuilder private var content: some View {
        switch layout {
        case .lock: lock
        case .small: small
        case .medium, .large: home
        }
    }

    // ---------- الشاشة الرئيسية: المتوسط والكبير ----------

    private var home: some View {
        VStack(alignment: .leading, spacing: layout == .large ? 10 : 6) {
            if !compact {
                titleText
            }
            if keys.isEmpty {
                emptyMessage
            } else {
                ForEach(keys, id: \.self) { key in
                    if let item = day?.item(key) {
                        Link(destination: KhatmaDays.link(key)) { block(key, item) }
                    }
                }
            }
            Spacer(minLength: 0)
        }
        .padding(pad)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    private var titleText: some View {
        Text(KhatmaDays.title(en))
            .font(.system(size: layout == .large ? 15 : layout == .medium ? 13 : 12, weight: .bold))
            .foregroundColor(Color(pal.accentText))
            .lineLimit(1)
            .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var emptyMessage: some View {
        let m = KhatmaDays.message(kind, en: en)
        return VStack(alignment: .leading, spacing: 4) {
            Text(m.text).font(.system(size: lineSize)).foregroundColor(Color(pal.muted))
            Text(m.action).font(.system(size: nameSize, weight: .semibold)).foregroundColor(Color(pal.accentText))
        }
        .lineLimit(2)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// ختمة: اسمها وعلامة ✓ وحالها في سطرين (أو سطر واحد في المتوسط مع ثلاث ختمات)، وشريط الورد، وخطوات الحفظ.
    @ViewBuilder private func block(_ key: String, _ item: KhatmaDays.Item) -> some View {
        let lineColor = Color(KhatmaDays.doneMark(item) ? pal.accentText : pal.muted)
        // علامة ✓ بجانب الاسم: أتمّ يومها (وفي الحفظ: كل خطواته)
        let check = item.isDone && !item.isFinished
        VStack(alignment: .leading, spacing: 3) {
            if compact {
                HStack(spacing: 6) {
                    nameText(key)
                    Text(KhatmaDays.line(key, item, en: en)).font(.system(size: lineSize)).foregroundColor(lineColor)
                        .lineLimit(1).minimumScaleFactor(0.75)
                    if check { checkText }
                    Spacer(minLength: 0)
                }
            } else {
                HStack(spacing: 6) {
                    nameText(key)
                    if check { checkText }
                    Spacer(minLength: 0)
                }
                if key == "hifz", !item.isFinished, let steps = item.steps {
                    stepsView(steps)
                } else {
                    Text(item.line ?? "").font(.system(size: lineSize)).foregroundColor(lineColor)
                        .lineLimit(layout == .large ? 2 : 1).minimumScaleFactor(0.8)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
            if key == "wird", !item.isFinished {
                bar(KhatmaDays.fraction(item))
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// اسم الختمة بمقاسه كاملًا دائمًا (لا يصغر ليتسع حالها بجانبه: كان اسم الورد يصغر عن غيره في لقطات المحاكي).
    private func nameText(_ key: String) -> some View {
        Text(KhatmaDays.name(key, en: en))
            .font(.system(size: nameSize, weight: .semibold))
            .foregroundColor(Color(pal.ink))
            .lineLimit(1)
            .fixedSize(horizontal: true, vertical: false)
            .layoutPriority(1)
    }

    /// علامة ✓ بجانب الاسم: رمز الآيفون نفسه (لا حرف ✓ من خط آخر).
    private var checkText: some View {
        Image(systemName: "checkmark")
            .font(.system(size: nameSize - 2, weight: .bold))
            .foregroundColor(Color(pal.accentText))
    }

    /// خطوات الحفظ: كل خطوة بسطرها («✓  المراجعة البعيدة»)، أو سطرًا واحدًا («✓ المراجعة البعيدة  ·  ○ حفظ الورد»).
    @ViewBuilder private func stepsView(_ steps: [KhatmaDays.Step]) -> some View {
        if inlineSteps {
            Text(steps.map { (($0.done ?? false) ? "✓ " : "○ ") + $0.name }.joined(separator: "  ·  "))
                .font(.system(size: lineSize)).foregroundColor(Color(pal.muted))
                .lineLimit(1).minimumScaleFactor(0.7)
                .frame(maxWidth: .infinity, alignment: .leading)
        } else {
            VStack(alignment: .leading, spacing: 2) {
                ForEach(Array(steps.enumerated()), id: \.offset) { _, s in
                    let done = s.done ?? false
                    Text((done ? "✓  " : "○  ") + s.name)
                        .font(.system(size: lineSize)).foregroundColor(Color(done ? pal.accentText : pal.muted))
                        .lineLimit(1).minimumScaleFactor(0.8)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    /// شريط ما أُنجز من ختمة الورد: يمتلئ من بداية السطر (اليمين بالعربية، واليسار بالإنجليزية).
    private func bar(_ fraction: Double) -> some View {
        GeometryReader { g in
            ZStack(alignment: .leading) {
                Capsule().fill(Color(pal.ink.alpha(0x2E / 255.0)))
                Capsule().fill(Color(pal.accent)).frame(width: max(fraction > 0 ? 4 : 0, g.size.width * fraction))
            }
        }
        .frame(height: 4)
        .padding(.top, 2)
    }

    // ---------- الصغير ----------

    private var small: some View {
        VStack(alignment: .leading, spacing: 7) {
            titleText
            if keys.isEmpty {
                emptyMessage
            } else {
                ForEach(keys, id: \.self) { key in
                    if let item = day?.item(key) {
                        markRow(key, item, size: 13)
                    }
                }
            }
            Spacer(minLength: 0)
        }
        .padding(pad)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    /// «✓  ختمة الورد» بلون التطبيق، أو «○  ختمة الحفظ».
    private func markRow(_ key: String, _ item: KhatmaDays.Item, size: CGFloat) -> some View {
        let done = KhatmaDays.doneMark(item)
        return HStack(spacing: 6) {
            Text(done ? "✓" : "○").font(.system(size: size, weight: .bold)).foregroundColor(Color(done ? pal.accentText : pal.muted))
            Text(KhatmaDays.name(key, en: en)).font(.system(size: size, weight: .semibold)).foregroundColor(Color(pal.ink))
                .lineLimit(1).minimumScaleFactor(0.7)
            Spacer(minLength: 0)
        }
    }

    // ---------- شاشة القفل ----------

    /// بلون واحد يحدده الآيفون (لا ألوان التطبيق): الأساسي للأسماء، والثانوي للحال.
    @ViewBuilder private var lock: some View {
        VStack(alignment: .leading, spacing: 1) {
            if keys.isEmpty {
                let m = KhatmaDays.message(kind, en: en)
                Text(KhatmaDays.title(en)).font(.system(size: 13, weight: .bold))
                Text(m.action).font(.system(size: 12)).foregroundColor(.secondary)
            } else if keys.count == 1, let item = day?.item(keys[0]) {
                HStack(spacing: 4) {
                    Text(KhatmaDays.name(keys[0], en: en)).font(.system(size: 13, weight: .bold)).lineLimit(1).minimumScaleFactor(0.8)
                    if KhatmaDays.doneMark(item) { lockMark(true) }
                    Spacer(minLength: 0)
                }
                Text(KhatmaDays.line(keys[0], item, en: en)).font(.system(size: 12)).foregroundColor(.secondary)
                    .lineLimit(2).minimumScaleFactor(0.8)
            } else {
                ForEach(keys.prefix(3), id: \.self) { key in
                    if let item = day?.item(key) {
                        HStack(spacing: 4) {
                            lockMark(KhatmaDays.doneMark(item))
                            Text(KhatmaDays.name(key, en: en)).font(.system(size: 13, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.7)
                            Spacer(minLength: 0)
                        }
                    }
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    @ViewBuilder private func lockMark(_ done: Bool) -> some View {
        let t = Text(done ? "✓" : "○").font(.system(size: 13, weight: .bold))
        if #available(iOS 16.0, *) {
            t.widgetAccentable()
        } else {
            t
        }
    }
}
