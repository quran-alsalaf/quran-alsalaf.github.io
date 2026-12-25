# بيانات متجر آب ستور — «قرآن السلف»

جاهزة للنسخ في App Store Connect (٢٠٢٦-١٢-٢٠، «آيفون ٥ أ»)، بالعربية وحدها (بقرار صاحب المشروع، كجوجل بلاي).
والصور في `store/screenshots/app-store/` (تُعاد بـ`npm run build` ثم `npm run store:shots`).
وحدود الطول يفحصها `tests/unit/app-store.test.js`.

الخطوات نفسها (أين يُلصق كل حقل) في `store/PUBLISH-IOS.md`.

---

## ١. معلومات التطبيق (App Information)

**الاسم (Name)** (٣٠ حرفًا كحد أقصى):

```
قرآن السلف
```

**العنوان الفرعي (Subtitle)** (٣٠ حرفًا كحد أقصى، يظهر تحت الاسم):

```
المصحف والتفسير والختمات
```

- **اللغة الأساسية (Primary Language):** Arabic (العربية).
- **معرّف الحزمة (Bundle ID):** `com.quranalsalaf.app` (كأندرويد).
- **SKU** (رمز داخلي لا يظهر للناس): `quran-alsalaf`
- **الفئة الأساسية (Primary Category):** Reference (مراجع).
- **الفئة الثانوية (Secondary Category):** Books (كتب).
- **حقوق المحتوى (Content Rights):** ← **Yes, it contains, shows, or accesses third-party content, and I have the necessary rights**. المحتوى من مصادر مأذون بنشرها ومذكورة في «عن التطبيق»: نص المصحف وخطه من مجمع الملك فهد لطباعة المصحف الشريف، والتفاسير، والتلاوات من مواقعها المعروفة، وترجمة المعاني الإنجليزية من مركز رواد (QuranEnc.com).
- **تصنيف العمر (Age Rating):** كل الأسئلة **None** أو **No** (لا عنف، ولا محتوى للكبار، ولا قمار، ولا محادثة بين المستخدمين، ولا محتوى يكتبه المستخدمون للآخرين، ولا متصفح داخل التطبيق، ولا ضوابط أبوية) ← النتيجة المتوقعة: **4+**.

## ٢. صفحة النسخة (iOS App Version 1.0.0)

**النص الترويجي (Promotional Text)** (١٧٠ حرفًا كحد أقصى، يُعدَّل في أي وقت بلا مراجعة):

```
المصحف كاملًا للقراءة والاستماع والتدبر، مع التفاسير المعتمدة والختمات اليومية. مجاني تمامًا وبلا إعلانات، والمصحف يعمل بلا إنترنت.
```

**الكلمات المفتاحية (Keywords)** (١٠٠ حرف كحد أقصى، مفصولة بفواصل بلا مسافات؛ وكلمات الاسم والعنوان الفرعي لا تُكرَّر فيها لأن آبل تبحث فيهما أصلًا):

```
مصحف,القران,تلاوة,قراء,تدبر,حفظ,ورد,تسميع,السعدي,ابن كثير,الميسر,المختصر,ورش,حفص,معاني,اية اليوم
```

**الوصف (Description)** (٤٠٠٠ حرف كحد أقصى):

```
«قرآن السلف» يعين على تلقّي القرآن على نهج الصحابة رضي الله عنهم؛ فقد كانوا يتعلمون عشر آيات، فلا يتجاوزونها حتى يتعلموا ما فيها من العلم والعمل.

مجاني تمامًا، بلا إعلانات، ولا يحتاج حسابًا، والمصحف يعمل بلا إنترنت. للآيفون والآيباد.

◆ المصحف
• مصحف المدينة بخط مجمع الملك فهد لطباعة المصحف الشريف، ٦٠٤ صفحات كالمطبوع.
• روايتا حفص عن عاصم وورش عن نافع.
• عرض صفحة أو صفحتين بحسب حجم الشاشة، وخلفيات وألوان متعددة منها الداكن.
• البحث بالكلمات وأسماء السور وأرقام الصفحات والآيات، والفهرس بالسور والأجزاء والأرباع.
• العلامات والملاحظات على الآيات.
• وضع القراءة ووضع التسميع لمراجعة الحفظ.

◆ التدبر
• تفاسير معتمدة: الميسّر، والمختصر، والسعدي، والبغوي، وابن كثير، والطبري.
• معاني الكلمات.
• العمل بالآيات: توجيهات عملية للعمل بما في الآيات.
• فوائد الآيات.
• تحديد مقدار من الآيات وتدبّره كاملًا: تفسيره ومعانيه والعمل به وفوائده.

◆ الاستماع
• أكثر من ٣٠ قارئًا، مع تمييز الآية أثناء التلاوة.
• تكرار الآية أو المقدار، ومؤقّت للتلاوة.
• تحميل المصحف كاملًا بصوت القارئ للاستماع بلا إنترنت، ويستمر التحميل في الخلفية.
• الاستماع والشاشة مقفلة، والتحكم من شاشة القفل ومركز التحكم.

◆ الختمات
• ختمة الورد اليومي.
• ختمة الحفظ مع التسميع والمراجعة.
• ختمة «الحفظ والتدبر» بخطة أسبوعية.
• ختمة التدبر.
• ختمة المراجعة.
• تذكير يومي بالوقت الذي تختاره، وسجل لما عملت به من الآيات.

◆ أدوات على الشاشة الرئيسية
• «ختمتي اليوم»: ورد اليوم وتقدّمك فيه، على الشاشة الرئيسية وشاشة القفل.
• «آية اليوم» بخط المصحف.

◆ وأيضًا
• مشاركة الآية والتفسير صورةً، وحفظها في «الصور»، ونسخهما نصًّا.
• نسخة احتياطية لبياناتك تحفظها حيث تشاء.
• خصوصيتك محفوظة: لا نجمع أي بيانات، وكل ما تحفظه يبقى على جهازك.

نسأل الله أن ينفع به.
```

**الروابط:**
- **رابط الدعم (Support URL)** (إلزامي، صفحة فيها وسيلة تواصل): `https://sandalasalah.com/apps/quran-alsalaf/`
  (صفحة التطبيق في موقع الشركة، وفيها إيميل التواصل. وقبل ربط النطاق تعمل على `https://quran-alsalaf.github.io/sandalasalah.com/apps/quran-alsalaf/`)
- **رابط التسويق (Marketing URL)** (اختياري): `https://quran-alsalaf.github.io/`
- **حقوق النشر (Copyright):** `2026 sand alasalah Company`

**الإصدار (Version Release):** ← **Manually release this version** (النشر اليدوي بعد الموافقة)، لينزل في يوم نزوله على جوجل بلاي نفسه (بقرار صاحب المشروع ٢٠٢٦-١٢-١٤).

## ٣. الصور (Previews and Screenshots)

| الحقل في App Store Connect | الملفات بالترتيب | المقاس |
|---|---|---|
| iPhone 6.9" Display | `store/screenshots/app-store/iphone/1-mushaf.png` … `7-mushaf-dark.png` | 1320×2868 |
| iPad 13" Display | `store/screenshots/app-store/ipad/1-mushaf.png` … `7-mushaf-dark.png` | 2064×2752 |

آبل تأخذ من مقاس ٦٫٩ لكل الآيفونات الأصغر، ومن ١٣ لكل الآيبادات. وأيقونة المتجر (1024×1024) تأخذها آبل من التطبيق نفسه.

## ٤. خصوصية التطبيق (App Privacy)

- **سياسة الخصوصية (Privacy Policy URL):** `https://quran-alsalaf.github.io/privacy.html`
- **هل تجمع أنت أو شركاؤك بيانات من هذا التطبيق؟** ← **No, we do not collect data from this app** ← فيظهر في صفحة التطبيق «لا تُجمع البيانات» (Data Not Collected).
  - لا حساب، ولا تحليلات، ولا إعلانات، ولا تتبّع، وكل البيانات على الجهاز.
  - رسالة واتساب يرسلها المستخدم بنفسه، وفيها «السلام عليكم» وحدها.
  - سؤال آب ستور عن آخر نسخة (تنبيه التحديث) لا يُرسل فيه إلا اسم التطبيق وبلد المتجر.

## ٥. التسعير والتوفر (Pricing and Availability)

- **السعر:** Free (مجاني).
- **التوفر:** كل الدول.
- **الآيفون والآيباد:** معًا. ولا يُتاح على أجهزة ماك ذات معالجات آبل ولا Vision Pro (اترك خيارهما مطفأً).

## ٦. التشفير (Export Compliance)

لا يُسأل عنه عند كل رفع: في التطبيق `ITSAppUsesNonExemptEncryption = NO` (`ios/App/App/Info.plist`)، لأنه لا يستعمل إلا تشفير الاتصال المعتاد (HTTPS) من نظام الآيفون.

## ٧. معلومات المراجعة (App Review Information)

- **تسجيل الدخول (Sign-in required):** لا (أطفئ الخيار). التطبيق كله بلا حساب.
- **بيانات التواصل:** اسمك وجوالك و`apps@sandalasalah.com` (لا تظهر للناس، لمراجعي آبل وحدهم).
- **الملاحظات (Notes)** — بالإنجليزية لأن مراجعي آبل يقرؤونها (٤٠٠٠ حرف كحد أقصى):

```
Quran Alsalaf is a free Quran app (Arabic interface, optional English) for reading, listening and studying the Quran. No account, no ads, no data collection. The full Mushaf (604 pages, King Fahd Complex script) is bundled and works offline.

Native iOS features (the app is not a website wrapper):
1. Background audio: recitation plays through AVQueuePlayer and continues with the screen locked or in other apps, with Lock Screen / Control Center controls (play/pause, previous/next verse). Try: long-press a verse > "تشغيل" (Play) > "بدء التشغيل من هذه الآية" (play from this verse), then lock the device.
2. Background downloads: a full reciter (about 6,236 audio files) downloads with a background URLSession for offline listening, with a completion notification. Try: bottom bar "الاستماع للآيات" (Listen) > reciter list > download icon next to a reciter.
3. Daily reminders: local notifications scheduled for each reading plan (khatma). Try: Menu > "الختمة" (Khatma) tab > start a plan > "التذكير اليومي" (daily reminder).
4. Widgets (WidgetKit): "My Khatma today" (small, medium, large and Lock Screen) and "Verse of the day" (medium, large). Add them from the Home Screen widget gallery by searching "قرآن السلف".
5. Save to Photos: share a verse as an image and save it with add-only Photos permission. Try: long-press a verse > "تفسير" (Tafsir) > "مشاركة" (Share) > "حفظ في الصور" (Save to Photos).
6. Native share sheet, an edge-swipe back gesture, and an App Store update check.

Third-party content (Mushaf text and fonts from the King Fahd Complex, tafsir books, recitations, and the Rowwad English translation from QuranEnc.com) is used with permission and credited in Settings > "عن التطبيق" (About).

Contact: apps@sandalasalah.com
```
