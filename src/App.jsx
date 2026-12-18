import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import SplashScreen from './components/SplashScreen.jsx';
import Reader from './components/Reader.jsx';
import ReadingMode from './components/ReadingMode.jsx';
import { loadQuran, loadWarsh } from './data/quran.js';
import { loadPageFont } from './lib/qcfFonts.js';
import { readLastPage, saveLastPage } from './lib/position.js';
import SettingsSheet, { settingsParent } from './components/SettingsSheet.jsx';
import StudySheet from './components/StudySheet.jsx';
import VerseMenu from './components/VerseMenu.jsx';
import RangePicker from './components/RangePicker.jsx';
import ListenSheet from './components/ListenSheet.jsx';
import SideMenu from './components/SideMenu.jsx';
import SearchOverlay from './components/SearchOverlay.jsx';
import KhatmaPage from './components/KhatmaPage.jsx';
import HifzPage from './components/HifzPage.jsx';
import { finishHifz, finishReview } from './components/HifzTab.jsx';
import { finishReviewDay } from './components/ReviewTab.jsx';
import TadabburPage from './components/TadabburPage.jsx';
import { finishTadabburPart } from './components/TadabburTab.jsx';
import { tadabburState } from './lib/tadabbur.js';
import { finishHifzTadabburPart } from './components/HifzTadabburTab.jsx';
import { hifzTadabburState } from './lib/hifzTadabbur.js';
import { hifzState } from './lib/hifz.js';
import { reviewState } from './lib/review.js';
import { completeWird, useKhatma, wirdState } from './lib/khatma.js';
import { FOREVER, pause, play, resume, retarget, setSettings as setListenSettings, stop, timerShort, usePlayer, useTimerTick } from './lib/player.js';
import { countText, MINUTES } from './lib/count.js';
import { toArabicDigits } from './data/quran.js';
import { pageVerses, verseLabel } from './lib/study.js';
import { saveContentRange, saveRange, useUserData } from './lib/userdata.js';
import { spreadStart } from './lib/layout.js';
import { useRubAlert } from './lib/rubs.js';
import { onOfflineNotice, verifyDownloads } from './lib/offline.js';
import { verifyTafsirDownloads } from './lib/tafsirDownload.js';
import { readRiwayah, setRiwayah, useRiwayah } from './lib/riwayah.js';
import RiwayahChooser from './components/RiwayahChooser.jsx';
import LanguageChooser from './components/LanguageChooser.jsx';
import { CHOOSE_LANG, readLang, t, useLang } from './lib/i18n.js';
import Welcome from './components/Welcome.jsx';
import { markWelcomeSeen, shouldShowWelcome } from './lib/welcome.js';
import { MistakesPicker, ReciteBar } from './components/Recite.jsx';
import { hideFrom, reveal } from './lib/recite.js';
import { closeTopLayer, hasMouse, hasOpenLayer } from './lib/layers.js';
import { createBackHandler, exitApp, followSystemBars, leaveBackMode, listenBackButton } from './lib/native.js';
import { installEdgeBack } from './lib/edgeBack.js';
import { listenReminderOpen, openTarget, remindersAvailable, syncReminders } from './lib/reminders.js';
import { syncAyahWidget, syncWidgets } from './lib/widgets.js';
import { parseAyahOpen } from './lib/ayahOfDay.js';
import { useRatePrompt } from './lib/feedback.js';
import { useAppUpdate } from './lib/appUpdate.js';
import { useContentUpdates } from './lib/contentUpdate.js';
import { hafsList, hafsRange, shownBookmarks, shownNotes, shownOf, shownRange } from './lib/verseMap.js';
import './App.css';

// أقصر مدة تبقى فيها شاشة الافتتاح ولو كانت البيانات جاهزة فورًا من ذاكرة
// الجهاز، ليُرى الشعار لحظةً عند كل فتح كما نصت المواصفة (الفصل ١١) لا وميضًا.
// وتبقى أطول من ذلك إن طال تحميل المصحف أول مرة.
const SPLASH_MIN_MS = 0; // لا شاشة ثانية: تكفي شاشة النظام (أيقونة التطبيق) ثم المصحف مباشرة
const SPLASH_FADE_MS = 420;
// الأزرار العائمة الظاهرة بتحريك الفأرة تختفي بعد توقفها هذه المدة
const MOUSE_IDLE_MS = 2500;
// مهلة احتياطية لزوال التمييز المؤقت إن لم تُرسم الآية (كتعذر خط صفحتها)
const FLASH_FALLBACK_MS = 12000;

// مهام ختمة «الحفظ والتدبر» التي تُفتح في صفحة الحفظ، ونوع الصفحة لكلٍ (وما سواها في صفحة يوم التدبر)
const HT_PAGE = { hifz: 'learn', listen: 'listen', near: 'near', far: 'big' };

export default function App() {
  // مصحف حفص (يُحمل دائمًا)، ومصحف ورش (يُحمل متى اختيرت ورش). والمعروض quran: ورش إن اختيرت وحُملت،
  // وإلا حفص. وبيانات المستخدم والمحتوى بترقيم حفص، فتُنقل في ورش إلى ترقيمه وتُحفظ بترقيم حفص
  // (src/lib/verseMap.js، «الروايات» الجلسة ٢). والاستماع وحده موقوف في ورش حتى قرائه (الجلسة ٣)
  const [hafs, setHafs] = useState(null);
  const [warshData, setWarshData] = useState(null);
  const riwayah = useRiwayah();
  // لغة الواجهة (src/lib/i18n.js): يُعاد رسم التطبيق كله بتغييرها. وشاشة اختيارها عند أول فتح، لمن لم يختر لغة
  // ولا رواية (فالمستخدم القديم يبقى على العربية بلا سؤال)
  const lang = useLang();
  const [langPending, setLangPending] = useState(() => CHOOSE_LANG && readLang() === null && readRiwayah() === null);
  const warsh = riwayah === 'warsh' && !!warshData;
  const quran = warsh ? warshData : hafs;
  const [failed, setFailed] = useState(false);
  const [splashLeaving, setSplashLeaving] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  // الشاشة الترحيبية «دليل التطبيق» (src/lib/welcome.js): تلقائيًا للمستخدم الجديد، ومن الإعدادات متى شاء
  const [guideOpen, setGuideOpen] = useState(shouldShowWelcome);
  // فُتح الدليل من «عن التطبيق» (لا تلقائيًا عند أول فتح)
  const [guideManual, setGuideManual] = useState(false);
  // الأزرار العائمة (الشريط العلوي والخانتان السفليتان) مخفية أصلًا، فيملأ المصحف الشاشة؛
  // وتظهر معًا بلمسة على الصفحة وتختفي بأخرى (بطلب صاحب المشروع)
  const [chromeOpen, setChromeOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sideMenuOpen, setSideMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  // صفحة ورد الختمة (٢٠٢٦-١١-١٢): تُفتح من تبويب الختمة في القائمة اليمنى، ويُرجَع منها إليه
  const [khatmaOpen, setKhatmaOpen] = useState(false);
  const khatma = useKhatma();
  const wird = khatma.wird && !khatma.wird.finished ? wirdState(khatma.wird) : null;
  // صفحة ختمة الحفظ (٢٠٢٦-١١-١٦): 'learn' | 'near' | 'far'، أو null. والخطة بترقيم حفص ومصحفه
  const [hifzOpen, setHifzOpen] = useState(null);
  const hifz = useMemo(() => (hafs && khatma.hifz && !khatma.hifz.finished ? hifzState(hafs, khatma.hifz) : null), [hafs, khatma.hifz]);
  // ختمة المراجعة (٢٠٢٦-١٢-٠٩): تسميع مراجعة اليوم في صفحة الحفظ نفسها (hifzOpen === 'review')
  const review = useMemo(() => (hafs && khatma.review && !khatma.review.finished ? reviewState(hafs, khatma.review) : null), [hafs, khatma.review]);
  // صفحة يوم ختمة التدبر (٢٠٢٦-١٢-٠٩): 'tafsir' | 'meanings' | 'fawaid' | 'actions'، أو null
  const [tadabburOpen, setTadabburOpen] = useState(null);
  const tadabbur = useMemo(() => (hafs && khatma.tadabbur && !khatma.tadabbur.finished ? tadabburState(hafs, khatma.tadabbur) : null), [hafs, khatma.tadabbur]);
  // ختمة «الحفظ والتدبر» (٢٠٢٦-١٢-٠٩): مهامها تُفتح في الصفحتين نفسيهما، بنوع أوله «ht-» — الحفظ والاستماع والمراجعتان
  // في صفحة الحفظ (hifzOpen)، وأيام التدبر في صفحة يوم التدبر (tadabburOpen)
  const ht = useMemo(
    () => (hafs && khatma.hifzTadabbur && !khatma.hifzTadabbur.finished ? hifzTadabburState(hafs, khatma.hifzTadabbur) : null),
    [hafs, khatma.hifzTadabbur]
  );
  // الآية المميزة تمييزًا مؤقتًا بعد الانتقال إليها من البحث: { v: موضعها، n }
  const [flash, setFlash] = useState(null);
  // صفحة لوحة الإعدادات الظاهرة: الإعدادات نفسها، أو صفحة فرعية فيها («عن التطبيق»)
  const [settingsPage, setSettingsPage] = useState('main');
  // صفحات المحتوى (تفسير · معاني الكلمات · العمل بالآيات): تُفتح بزرها في الشريط السفلي —
  // صفحة كاملة في عرض الصفحة الواحدة، ولوحة متمركزة في عرض الصفحتين (الفصل ٥)
  const [studyOpen, setStudyOpen] = useState(false);
  // وضع القراءة (٢٠٢٦-١٠-١٨): تدفق رأسي بتمرير تلقائي. لا يُحفظ بين الجلسات: يفتح التطبيق بالعادي دائمًا
  const [reading, setReading] = useState(false);
  // التسميع بالكشف (٢٠٢٦-١١-١٦، src/lib/recite.js): null خارجه، وفيه حال الكشف { صفحة: عدد كلماتها المكشوفة }.
  // لا يُحفظ: الخروج منه يُنسي ما كُشف. وقائمة «أخطائي» فوقه
  const [recite, setRecite] = useState(null);
  const reciting = recite !== null;
  const [mistakesOpen, setMistakesOpen] = useState(false);
  const [page, setPage] = useState(readLastPage);
  // الصفحتان معًا (الشاشات الكبيرة): يبلغ به القارئ بحسب المساحة المتاحة
  const [spread, setSpread] = useState(false);
  const shownPages = useMemo(() => (spread ? [spreadStart(page), spreadStart(page) + 1] : [page]), [spread, page]);
  const user = useUserData();
  // المقداران المستقلان (٢٠٢٦-١١-١٠): مقدار الاستماع، ومقدار صفحات المحتوى (ويتبعه
  // إخفات ما خارجه في المصحف). وكلاهما إن لم يكتمل فالمعتمد آيات الصفحة الظاهرة، أو الصفحتين
  // الظاهرتين معًا من أول اليمنى إلى آخر اليسرى
  // والمقداران محفوظان بترقيم حفص، فيُنقلان إلى ترقيم المصحف المعروض (ورش) هنا، ويُحفظ اختيار المستخدم
  // بترقيم حفص (pickVerse)
  const listenRange = useMemo(() => (quran ? shownRange(quran, user.range) : null), [quran, user.range]);
  const contentRange = useMemo(() => (quran ? shownRange(quran, user.contentRange) : null), [quran, user.contentRange]);
  const selection = listenRange?.length === 2 ? listenRange : null;
  // مقدار استماع ببداية بلا نهاية (٢٠٢٦-١١-١٢): يبدأ من آيته متتابعًا إلى آخر المصحف
  const listenStart = listenRange?.length === 1 ? listenRange[0] : null;
  const contentSel = contentRange?.length === 2 ? contentRange : null;
  const shownVerses = useMemo(
    () => (quran ? [...new Set(shownPages.flatMap((p) => pageVerses(quran, p)))] : []),
    [quran, shownPages]
  );
  const span = (sel) => Array.from({ length: sel[1] - sel[0] + 1 }, (_, i) => sel[0] + i);
  const range = useMemo(() => (selection ? span(selection) : shownVerses), [shownVerses, selection?.[0], selection?.[1]]);
  const contentVerses = useMemo(
    () => (contentSel ? span(contentSel) : shownVerses),
    [shownVerses, contentSel?.[0], contentSel?.[1]]
  );
  // صفحات المقدار في مصحف حفص («من فوائد الآيات» في المختصر لكل صفحة منه)
  const contentPages = useMemo(
    () => (quran && hafs ? [...new Set(hafsList(quran, contentVerses).map((v) => hafs.verses[v].p))] : []),
    [quran, hafs, contentVerses]
  );

  // الضغط المطول على آية، وقائمة اختيار آية النطاق، والتنبيه القصير
  const [pressed, setPressed] = useState(null);
  // منتقي الآيات: { target: 'listen' | 'content', mode: 'start' | 'end' }
  const [picking, setPicking] = useState(null);
  const [gotoPage, setGotoPage] = useState(null);
  const [toast, setToast] = useState(null);
  // action: زر في الرسالة { label, run } (مثل «تراجع» بعد تسجيل مهمة في الختمة)، فتبقى أطول ليُضغط
  const showToast = useCallback((text, action = null) => setToast({ text, action, n: Date.now() }), []);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), toast.action ? 5000 : 2600);
    return () => clearTimeout(t);
  }, [toast]);
  // تحميل القراء على الجهاز (src/lib/offline.js): رسالة عند اكتماله أو توقفه أينما كان المستخدم،
  // والتحقق عند الفتح أن ما سُجل محملًا ما زال محفوظًا
  useEffect(() => onOfflineNotice(showToast), [showToast]);
  useEffect(() => {
    verifyDownloads();
    verifyTafsirDownloads();
  }, []);

  // الاستماع (الفصل ٦): المقدار المسموع مقدار الاستماع المحدد. وبلا مقدار (٢٠٢٦-١١-١١): من أول الصفحة
  // الظاهرة (أو أول اليمنى من الصفحتين) متتابعًا إلى آخر المصحف، يقلب الصفحات معه بلا توقف ولا تكرار
  // للمقدار. والتنزيل بلا مقدار يبقى للصفحة أو الصفحتين الظاهرتين (range)
  const player = usePlayer();
  const [listenOpen, setListenOpen] = useState(false);
  // ما يُنزل للاستماع بلا إنترنت: المقدار المحدد، أو من آية البداية إلى آخر صفحتها إن حُددت البداية
  // وحدها، وإلا الصفحة أو الصفحتان الظاهرتان
  const listenVerses = useMemo(
    () => (quran && !selection && listenStart != null ? pageVerses(quran, quran.verses[listenStart].p).filter((v) => v >= listenStart) : range),
    [quran, selection, listenStart, range]
  );
  const listenSuras = useMemo(() => (quran ? [...new Set(listenVerses.map((v) => quran.verses[v].s))] : []), [quran, listenVerses]);
  const listenLabel =
    quran &&
    (selection
      ? verseLabel(quran, selection)
      : listenStart != null
        ? t('من {v} إلى آخر المصحف', { v: verseLabel(quran, [listenStart]) })
        : spread
        ? t('من الصفحتين {a}–{b} متتابعًا', { a: toArabicDigits(shownPages[0]), b: toArabicDigits(shownPages[1]) })
        : t('من الصفحة {n} متتابعًا', { n: toArabicDigits(page) }));
  // ما يُشغل: المقدار المحدد؛ وإلا من آية البداية إن حُددت وحدها، أو من أول الآيات الظاهرة، إلى آخر المصحف
  const playFrom = listenStart ?? shownVerses[0];
  const playVerses = () =>
    selection ? range : Array.from({ length: quran.verses.length - playFrom }, (_, i) => playFrom + i);
  // مقدار الاستماع الذي بدأ به التشغيل الجاري (كما حُفظ: بداية ونهاية، أو بداية وحدها): إن عُدل أثناءه
  // طُبق عند إغلاق نافذة الاستماع («تم»)
  const playedSel = useRef(null);
  const sameSel = (a, b) => a?.[0] === b?.[0] && a?.[1] === b?.[1];
  // نقل المصحف إلى صفحة آية إن لم تكن ظاهرة: صفحتها في عرض الصفحة الواحدة، وزوجها في عرض الصفحتين
  // (Reader يحول الصفحة إلى أول زوجها)
  const showVerse = (v) => {
    const p = quran.verses[v].p;
    if (!shownPages.includes(p)) setGotoPage({ page: p, n: Date.now() });
  };
  const startListening = () => {
    playedSel.current = user.range;
    // الانتقال إلى بداية المقدار (٢٠٢٦-١١-١١): من أول ضغطة تشغيل، قبل أن يبدأ الصوت، ينتقل المصحف إلى
    // صفحة أول آية في مقدار الاستماع إن كان بعيدًا عن الظاهر — ومثله البداية وحدها. وبلا مقدار يبدأ من
    // الظاهر فلا انتقال
    if (listenRange?.length) showVerse(listenRange[0]);
    // play() ترجع 'unsupported' أو 'playing' (src/lib/player.js)، ونافذة الاستماع تبقى مفتوحة كما كانت
    if (play(quran, playVerses(), !selection) === 'unsupported') showToast(t('تسجيل هذا القارئ لا يشمل هذا الموضع؛ اختر قارئًا آخر.'));
    // أخطاء التشغيل نفسه تظهر من التأثير أدناه (player.error)
  };
  // زر «تشغيل» في بطاقة الضغط المطول (٢٠٢٦-١١-١٢): قراءة عادية من هذه الآية بالقارئ المحدد، بلا
  // نهاية ولا تكرار، متتابعةً إلى آخر المصحف. فيصير مقدار الاستماع «البداية = هذه الآية» بلا نهاية،
  // ويُرجَع تكرار الآية وتكرار المقدار كلاهما إلى «بدون تكرار» (فلا يعود تكرار سابق للمقدار إن أُضيفت
  // نهاية بعدها)؛ ثم يعدل المستخدم من نافذة الاستماع ما شاء (النهاية والقارئ والتكرار) فيُطبق عند
  // إغلاقها كالمعتاد. وإن كان استماع جارٍ بدأ من هذه الآية بدله
  const playFromVerse = (v) => {
    saveRange([v]);
    setListenSettings({ verseRepeat: 1, rangeRepeat: 1 });
    playedSel.current = [v];
    showVerse(v);
    const verses = Array.from({ length: quran.verses.length - v }, (_, i) => v + i);
    if (play(quran, verses, true) === 'unsupported') showToast(t('تسجيل هذا القارئ لا يشمل هذا الموضع؛ اختر قارئًا آخر.'));
  };
  // «تشغيل الآية وحدها» من مربع الضغط المطول (٢٠٢٦-١١-١٢): مقدار الاستماع يصير هذه الآية بدايةً ونهاية،
  // وتُقرأ times مرة: بتكرار الآية (فالبسملة قبلها مرة واحدة إن كانت أول سورتها)، و«بلا نهاية» بتكرار
  // المقدار (فتكرار الآية لا يعرف «بلا نهاية»). ثم يُعدل التكرار من نافذة الاستماع كالمعتاد
  const playVerseAlone = (v, times) => {
    saveRange([v, v]);
    setListenSettings(times === FOREVER ? { verseRepeat: 1, rangeRepeat: FOREVER } : { verseRepeat: times, rangeRepeat: 1 });
    playedSel.current = [v, v];
    showVerse(v);
    if (play(quran, [v]) === 'unsupported') showToast(t('تسجيل هذا القارئ لا يشمل هذا الموضع؛ اختر قارئًا آخر.'));
  };
  // إغلاق نافذة الاستماع أثناء التشغيل بعد تعديل المقدار: الآية الجارية خارج المقدار الجديد ⇐ يبدأ من
  // أوله بعداد تكرار جديد؛ وداخله ⇐ يكمل من حيث هو وينتهي عند النهاية الجديدة (retarget)
  const closeListen = () => {
    setListenOpen(false);
    if (player.status === 'idle' || sameSel(user.range, playedSel.current)) return;
    playedSel.current = user.range;
    if (retarget(quran, playVerses(), !selection) === 'unsupported') showToast(t('تسجيل هذا القارئ لا يشمل هذا الموضع؛ اختر قارئًا آخر.'));
  };
  useEffect(() => {
    if (player.error) showToast(player.error.text);
  }, [player.error, showToast]);
  // انتهاء مؤقت التلاوة (src/lib/player.js)
  useEffect(() => {
    if (player.notice) showToast(player.notice.text);
  }, [player.notice, showToast]);
  // التقليب التلقائي: عند بدء كل آية (ومنها إعادة المقدار وتكرار الآية) إن لم تكن صفحتها ظاهرة انتقل
  // المصحف إليها — صفحةً في عرض الصفحة الواحدة، وزوجًا في عرض الصفحتين (فالانتقال إلى صفحة من الزوج
  // الظاهر لا يغيره). ويُقارَن بالصفحات الظاهرة فعلًا لا بآخر صفحة طُلبت، فإن قلب المستخدم بيده أعاده
  // إلى صفحة القارئ عند بدء الآية التالية. (كان يُقارَن بآخر صفحة طلبها التقليب نفسه، فإذا قلب المستخدم
  // بيده لم يعُد المصحف إلى القارئ ما دامت الآيات في تلك الصفحة.)
  const shownRef = useRef(shownPages);
  shownRef.current = shownPages;
  const hifzOpenRef = useRef(null);
  hifzOpenRef.current = hifzOpen;
  useEffect(() => {
    // صفحة ختمة الحفظ تقلب مصحفها هي مع القارئ (HifzPage)، فلا يتحرك المصحف خلفها
    if (!quran || player.v == null || !quran.verses[player.v] || hifzOpenRef.current) return;
    const p = quran.verses[player.v].p;
    if (!shownRef.current.includes(p)) setGotoPage({ page: p, n: Date.now() });
  }, [quran, player.v, player.n]);

  // الإخفات (٢٠٢٦-١١-١١): يتبع مقدار صفحات المحتوى وحده، فيُخفت في المصحف ما خارجه ويزول بإلغائه،
  // ولو أثناء الاستماع. ومقدار الاستماع لا يُخفت شيئًا؛ والآية الجارية مظللة، وإن كانت خارج مقدار
  // صفحات المحتوى بقي نصها شفافًا وتظليلها خلفه (MushafPage.css)
  // التنبيه عند الوصول إلى صفحة فيها بداية ربع (٢٠٢٦-١١-١٣): رسالة بنوعه ووميض علامته. ولا تنبيه عند
  // أول فتح للتطبيق، ولا في وضع القراءة، ولا والمصحف خلف صفحات المحتوى أو صفحة الورد (src/lib/rubs.js)
  const rubFlash = useRubAlert({
    quran,
    pages: shownPages,
    enabled: !!quran && splashDone && !reading && !reciting && !studyOpen && !khatmaOpen && !hifzOpen && !tadabburOpen,
    onToast: showToast,
  });
  // الملاحظات والعلامات بترقيم المصحف المعروض (في ورش: كل آية حفص ⇐ ما يقابلها). والآيات الجارية تلاوتها:
  // آيات المقطع الجاري كلها (آيتان في ملف واحد تُظللان معًا، src/lib/player.js)
  const marks = useMemo(
    () => ({
      notes: quran ? shownNotes(quran, user.notes) : null,
      bookmarks: quran ? shownBookmarks(quran, user.bookmarks) : null,
      range: contentSel,
      selected: pressed?.v ?? null,
      playing: player.vs,
      flash: flash?.v ?? null,
      rubFlash,
    }),
    [quran, user.notes, user.bookmarks, contentSel?.[0], contentSel?.[1], pressed?.v, player.vs, flash?.v, rubFlash]
  );

  // دخول وضع القراءة من الإعدادات: يُوقَف الصوت بهدوء (الاستماع وتحديد المقدار لا يعملان فيه)،
  // ثم يبدأ التدفق من الصفحة الحالية. والخروج يعيد المصحف العادي على الصفحة التي في منتصف الشاشة
  const startReading = () => {
    closeSettings();
    setChromeOpen(false);
    if (player.status !== 'idle') stop();
    setReading(true);
  };
  const exitReading = (p) => {
    saveLastPage(p);
    setPage(p);
    setGotoPage({ page: p, n: Date.now() });
    setReading(false);
  };
  const readingMarks = useMemo(() => ({ ...marks, range: null, playing: null, rubFlash: null }), [marks]);

  // التسميع: يدخل من صفحته في الإعدادات على الصفحة الظاهرة، ويُوقَف الصوت (فلا يُسمع ما يُسمع ولا يقلب
  // المصحف وحده). وفيه لا تُظلل الآيات بالعلامات ولا غيرها، ولا إخفات لمقدار المحتوى
  const startRecite = () => {
    closeSettings();
    setChromeOpen(false);
    if (player.status !== 'idle') stop();
    setReading(false);
    setRecite({});
  };
  const exitRecite = () => {
    setMistakesOpen(false);
    setRecite(null);
  };
  const reciteMarks = useMemo(
    () => ({ ...marks, bookmarks: null, range: null, selected: null, playing: null, flash: null, rubFlash: null, recite }),
    [marks, recite]
  );
  // «كشف كلمة» (max = 1) و«كشف الآية» (بقيتها): في الصفحة الظاهرة، أو في الزوج اليمنى ثم اليسرى.
  // وإن كُشفت كلها قُلبت إلى التالية (بطلب صاحب المشروع)، فتظهر مخفية ويكشفها الضغط التالي. إلا أثناء
  // الضغط المطول على «كشف كلمة» (hold): يقف عند آخر الصفحة. النتيجة: أكُشف شيء؟
  const revealNext = (max, hold = false) => {
    const next = reveal(quran, shownPages, recite, max);
    if (next) {
      setRecite(next);
      return true;
    }
    if (hold) return false;
    if (shownPages.at(-1) >= 604) showToast(t('بلغت آخر المصحف'));
    else setGotoPage({ turn: 1, n: Date.now() });
    return false;
  };
  // لمس كلمة مكشوفة: تُخفى هي وما بعدها في الصفحة الظاهرة (وفي الزوج: واليسرى إن كانت في اليمنى)
  const onWordTap = useCallback((p, wi) => {
    setRecite((s) => (s ? hideFrom(s, shownRef.current, p, wi) ?? s : s));
  }, []);
  // صفحة الورد تنبه ببداية الربع وحدها (KhatmaPage)
  const khatmaMarks = useMemo(() => ({ ...marks, range: null, playing: null, flash: null, rubFlash: null }), [marks]);

  // تعديل الملاحظة من القائمة اليمنى (٢٠٢٦-١١-١٥): ينقل المصحف إلى صفحة الآية ويفتح بطاقة ملاحظتها نفسها.
  // key: آية حفص التي حُفظت بها (في ورش قد تقابل آيةُ ورش آيتين من حفص، فتُفتح ملاحظة التي اختيرت)
  const editNote = (v, key) => {
    gotoPageNumber(quran.verses[v].p);
    setChromeOpen(false);
    setPressed({ v, view: 'note', key });
  };

  const onLongPress = useCallback((v, rect) => {
    setChromeOpen(false);
    setPressed({ v, rect });
  }, []);

  // اختيار آية من المنتقي: البداية ثم النهاية، كلٌ في مقداره. واختيار البداية وحده لا يحرك المصحف.
  // ومقدار الاستماع لا يحركه عند التحديد أصلًا (ينتقل عند التشغيل، startListening). أما مقدار صفحات
  // المحتوى (٢٠٢٦-١١-١١، بدل إبقاء المصحف مكانه): عند اكتماله ينتقل المصحف خلف صفحات المحتوى إلى صفحة
  // أول آية فيه (وزوجها في عرض الصفحتين)، فإذا أغلقها وجد المقدار أمامه وما خارجه مُخفَت
  // (والمقدار يُحفظ بترقيم حفص: في ورش من أول ما يقابل البداية إلى آخر ما يقابل النهاية)
  const pickVerse = (v) => {
    const content = picking.target === 'content';
    const save = (r) => (content ? saveContentRange : saveRange)(hafsRange(quran, r));
    if (picking.mode === 'start') save([v]);
    else {
      const s = (content ? contentRange : listenRange)[0];
      save(v < s ? [v, s] : [s, v]);
      if (content) showVerse(Math.min(v, s));
    }
    setPicking(null);
  };

  // فتح صفحات المحتوى بزرها وحده، وإغلاقها بزر الرجوع (أو ✕) وEsc والنقر خارج اللوحة، وبزر
  // الرجوع في أندرويد: فتحها يضيف خطوة إلى سجل المتصفح، والرجوع فيه يغلقها
  const studyRef = useRef(null);
  const openStudy = useCallback(() => {
    setChromeOpen(false);
    setStudyOpen(true);
    try {
      window.history.pushState({ hqStudy: true }, '');
    } catch {
      // بلا سجل (نادر): تُغلق بأزرارها وحدها
    }
  }, []);
  const closeStudy = useCallback(() => {
    if (window.history.state?.hqStudy) window.history.back();
    else setStudyOpen(false);
  }, []);
  useEffect(() => {
    // خطوة متبقية من جلسة سابقة (إعادة تحميل والصفحة مفتوحة) لا تُعد مفتوحة
    if (window.history.state?.hqStudy) window.history.replaceState(null, '');
    const onPop = () => {
      if (window.history.state?.hqStudy) return;
      setStudyOpen(false);
      setPicking((p) => (p?.target === 'content' ? null : p));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // لوحة الإعدادات (يسارًا) والقائمة الجانبية (يمينًا) لا تُفتحان معًا: فتح إحداهما يغلق الأخرى.
  // فتح الإعدادات يضيف خطوة إلى سجل المتصفح (وصفحتها الفرعية خطوة ثانية)، فزر الرجوع في أندرويد
  // يرجع من «عن التطبيق» إلى الإعدادات ثم يغلقها. وكل إغلاق آخر (✕، النقر خارجها، السحب، Esc)
  // يرجع في السجل بقدر خطواتها
  const openSettings = useCallback(() => {
    setSideMenuOpen(false);
    setChromeOpen(false);
    setSettingsPage('main');
    setSettingsOpen(true);
    try {
      if (!window.history.state?.hqSettings) window.history.pushState({ hqSettings: 1, hqPage: 'main' }, '');
    } catch {
      // بلا سجل (نادر): تُغلق بأزرارها وحدها
    }
  }, []);
  const closeSettings = useCallback(() => {
    const depth = window.history.state?.hqSettings;
    if (depth) window.history.go(-depth);
    else {
      setSettingsOpen(false);
      setSettingsPage('main');
    }
  }, []);
  // كل صفحة فرعية خطوة في السجل فوق أبيها (الإعدادات نفسها، أو صفحة فرعية أخرى إن وُجد لها أب في PARENT)، فالرجوع إلى الأب
  // رجوع في السجل، وفتح صفحة من داخل أخرى خطوة جديدة
  const showSettingsPage = useCallback((next) => {
    const state = window.history.state;
    const depth = state?.hqSettings;
    const current = state?.hqPage ?? 'main';
    if (next === current) return;
    if (depth > 1 && next === settingsParent(current)) {
      window.history.back();
      return;
    }
    setSettingsPage(next);
    try {
      if (depth && next !== 'main') window.history.pushState({ hqSettings: depth + 1, hqPage: next }, '');
    } catch {
      // بلا سجل: سهم الرجوع وحده
    }
  }, []);
  // صفحة الختمة: فتحها يغلق القائمة ويضيف خطوة إلى سجل المتصفح (فزر الرجوع في أندرويد يغلقها)،
  // وإغلاقها بأي طريق يعيد القائمة على تبويب الختمة، فيُرى الورد التالي أو التهنئة
  const openKhatma = useCallback(() => {
    setSideMenuOpen(false);
    setChromeOpen(false);
    setKhatmaOpen(true);
    try {
      window.history.pushState({ hqKhatma: true }, '');
    } catch {
      // بلا سجل: تُغلق بزر الرجوع فيها
    }
  }, []);
  const khatmaOpenRef = useRef(false);
  khatmaOpenRef.current = khatmaOpen;
  const afterKhatma = useCallback(() => {
    setKhatmaOpen(false);
    setSideMenuOpen(true);
  }, []);
  const closeKhatma = useCallback(() => {
    if (window.history.state?.hqKhatma) window.history.back();
    else afterKhatma();
  }, [afterKhatma]);
  useEffect(() => {
    if (window.history.state?.hqKhatma) window.history.replaceState(null, '');
    const onPop = () => {
      if (!window.history.state?.hqKhatma && khatmaOpenRef.current) afterKhatma();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [afterKhatma]);
  const finishWird = () => {
    const result = completeWird();
    if (result === 'next') showToast(t('أحسنت، تم تسجيل الورد'));
    else if (result === 'finished') showToast(t('أتممت الختمة، تقبل الله منك'));
    closeKhatma();
  };

  // صفحة ختمة الحفظ: كصفحة الورد، فتحها يغلق القائمة ويضيف خطوة إلى السجل، وإغلاقها يعيد القائمة.
  // ويُوقَف الاستماع الجاري عند فتحها، فلا يختلط بتشغيل الورد فيها
  const openHifz = useCallback(
    (kind) => {
      setSideMenuOpen(false);
      setChromeOpen(false);
      if (player.status !== 'idle') stop();
      setHifzOpen(kind);
      try {
        window.history.pushState({ hqHifz: true }, '');
      } catch {
        // بلا سجل: تُغلق بزر الرجوع فيها
      }
    },
    [player.status]
  );
  const afterHifz = useCallback(() => {
    setHifzOpen(null);
    setSideMenuOpen(true);
  }, []);
  // وقد تكون للصفحة خطوتان في السجل (الحفظ ثم التسميع، HifzPage)، فتُرجَع كلتاهما
  const closeHifz = useCallback(() => {
    const depth = window.history.state?.hqHifz;
    if (depth) window.history.go(-depth);
    else afterHifz();
  }, [afterHifz]);
  useEffect(() => {
    if (window.history.state?.hqHifz) window.history.replaceState(null, '');
    const onPop = () => {
      if (!window.history.state?.hqHifz && hifzOpenRef.current) afterHifz();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [afterHifz]);
  const htPart = (kind) => (kind?.startsWith('ht-') ? kind.slice(3) : null);
  const completeHifzStep = () => {
    if (htPart(hifzOpen)) finishHifzTadabburPart(hafs, htPart(hifzOpen), showToast);
    else if (hifzOpen === 'learn') finishHifz(hafs, showToast);
    else if (hifzOpen === 'review') finishReviewDay(hafs, showToast);
    else finishReview(hafs, hifzOpen, showToast);
    closeHifz();
  };
  const hifzSegments = !hifzOpen
    ? null
    : htPart(hifzOpen)
      ? !ht
        ? null
        : htPart(hifzOpen) === 'near'
          ? ht.near
          : htPart(hifzOpen) === 'far'
            ? ht.far?.ranges
            : ht.segments
      : hifzOpen === 'review'
      ? (review?.current?.ranges ?? null)
      : !hifz
        ? null
        : hifzOpen === 'learn'
          ? [hifz.current]
          : hifzOpen === 'near'
            ? hifz.near
            : hifz.far?.ranges;
  const hifzTitle = htPart(hifzOpen) ? ht?.far?.name : hifzOpen === 'review' ? review?.current?.unit : hifz?.far?.name;

  // صفحة يوم ختمة التدبر: كصفحة الورد، فتحها يغلق القائمة ويضيف خطوة إلى السجل، وإغلاقها يعيد القائمة على تبويب الختمة
  const tadabburOpenRef = useRef(null);
  tadabburOpenRef.current = tadabburOpen;
  const openTadabbur = useCallback((kind) => {
    setSideMenuOpen(false);
    setChromeOpen(false);
    setTadabburOpen(kind);
    try {
      window.history.pushState({ hqTadabbur: true }, '');
    } catch {
      // بلا سجل: تُغلق بزر الرجوع فيها
    }
  }, []);
  const afterTadabbur = useCallback(() => {
    setTadabburOpen(null);
    setSideMenuOpen(true);
  }, []);
  const closeTadabbur = useCallback(() => {
    if (window.history.state?.hqTadabbur) window.history.back();
    else afterTadabbur();
  }, [afterTadabbur]);
  useEffect(() => {
    if (window.history.state?.hqTadabbur) window.history.replaceState(null, '');
    const onPop = () => {
      if (!window.history.state?.hqTadabbur && tadabburOpenRef.current) afterTadabbur();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [afterTadabbur]);
  const completeTadabburDay = () => {
    if (htPart(tadabburOpen)) finishHifzTadabburPart(hafs, htPart(tadabburOpen), showToast);
    else finishTadabburPart(hafs, tadabburOpen, showToast);
    closeTadabbur();
  };
  const tadabburRanges = htPart(tadabburOpen) ? ht?.ranges : tadabbur?.ranges;
  // مهمة من ختمة «الحفظ والتدبر»: في صفحة الحفظ أو في صفحة يوم التدبر
  const openHifzTadabbur = useCallback(
    (part) => (HT_PAGE[part] ? openHifz(`ht-${part}`) : openTadabbur(`ht-${part}`)),
    [openHifz, openTadabbur]
  );

  const openSideMenu = useCallback(() => {
    if (window.history.state?.hqSettings) window.history.go(-window.history.state.hqSettings);
    setSettingsOpen(false);
    setSettingsPage('main');
    setSideMenuOpen(true);
  }, []);

  // تذكير الختمة اليومي (تطبيق أندرويد، الجلسة ٣ أ — src/lib/reminders.js): تُرسل إشعارات الأيام القادمة إلى
  // أندرويد كلما تغيرت الختمتان، وكلما رجع المستخدم إلى التطبيق (فقد يكون اليوم تغير). والضغط على الإشعار
  // يفتح صفحة مهمة يوم ختمته، أو تبويب «الختمة» إن أتمها (الجلسة ٦، openTarget أدناه)
  const [sideTabRequest, setSideTabRequest] = useState(null);
  // والضغط على ويدجت «آية اليوم» (الجلسة ٣ ج ٢ — src/lib/ayahOfDay.js): { h: آية حفص، n } حتى تُفتح صفحتها
  const [ayahOpen, setAyahOpen] = useState(null);
  // والضغط على إشعار ختمة أو سطرها في ويدجت «ختمتي اليوم» (الجلسة ٦): { type, n } حتى يُحمل المصحف
  const [khatmaOpenReq, setKhatmaOpenReq] = useState(null);
  const remindRef = useRef(null);
  remindRef.current = { wird: khatma.wird, hifz: khatma.hifz, review: khatma.review, tadabbur: khatma.tadabbur, hifzTadabbur: khatma.hifzTadabbur, hafs, khatmaOpen, hifzOpen, tadabburOpen, riwayah };
  useEffect(() => {
    syncReminders({ wird: khatma.wird, hifz: khatma.hifz, review: khatma.review, tadabbur: khatma.tadabbur, hifzTadabbur: khatma.hifzTadabbur, hafs });
    // وويدجت «ختمتي اليوم» (الجلسة ٣ ج ١ — src/lib/widgets.js) بالطريقة نفسها
    syncWidgets({ wird: khatma.wird, hifz: khatma.hifz, review: khatma.review, tadabbur: khatma.tadabbur, hifzTadabbur: khatma.hifzTadabbur, hafs });
    // ونصوص الإشعارات والويدجت بلغة الواجهة، فتُعاد عند تغييرها («اللغات» ١ج)
  }, [khatma.wird, khatma.hifz, khatma.review, khatma.tadabbur, khatma.hifzTadabbur, hafs, lang]);
  // وويدجت «آية اليوم» (الجلسة ٣ ج ٢) يتبع رواية التطبيق ولغته
  useEffect(() => {
    syncAyahWidget({ riwayah });
  }, [riwayah, lang]);
  // وتغيير المظهر (الخلفية أو لون التطبيق) يتبعه الويدجتان
  useEffect(() => {
    const onAppearance = () => {
      syncWidgets(remindRef.current);
      syncAyahWidget(remindRef.current);
    };
    window.addEventListener('hq:appearance', onAppearance);
    return () => window.removeEventListener('hq:appearance', onAppearance);
  }, []);
  useEffect(() => {
    if (!remindersAvailable()) return undefined;
    let handle = null;
    let cancelled = false;
    import('@capacitor/app')
      .then(({ App: NativeApp }) =>
        NativeApp.addListener('resume', () => {
          syncReminders(remindRef.current);
          syncWidgets(remindRef.current);
          syncAyahWidget(remindRef.current);
        }),
      )
      .then((h) => {
        if (cancelled) h?.remove?.();
        else handle = h;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      handle?.remove?.();
    };
  }, []);
  // الضغط على إشعار أو ويدجت (وفي الموقع: حدث 'hq:open' لاختبارات المتصفح، src/lib/reminders.js)
  useEffect(
    () =>
      listenReminderOpen((type) => {
        const h = parseAyahOpen(type);
        if (h != null) setAyahOpen({ h, n: Date.now() });
        else setKhatmaOpenReq({ type, n: Date.now() });
      }),
    []
  );
  useEffect(() => {
    if (window.history.state?.hqSettings) window.history.replaceState(null, '');
    const onPop = () => {
      const depth = window.history.state?.hqSettings;
      if (depth) setSettingsPage(window.history.state.hqPage ?? 'main');
      else {
        setSettingsOpen(false);
        setSettingsPage('main');
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // ---------- الفأرة ولوحة المفاتيح ----------
  // تحريك الفأرة يُظهر الأزرار العائمة (وسهمي التقليب)، وتختفي بعد توقفها — إلا والمؤشر فوقها
  // أو التركيز فيها. ولمس الشاشة يبقى كما كان: لمسة تُظهرها وأخرى تخفيها، بلا مؤقت.
  const [mouseUi, setMouseUi] = useState(false);
  const hideTimer = useRef(0);
  const quiet = useRef(null); // موضع نقرة أخفت الأزرار: لا تعود بحركة يسيرة بعدها
  const overChrome = useRef(false);
  const readingRef = useRef(false);
  // وفي التسميع كوضع القراءة: لا تظهر الأزرار العائمة بالفأرة ولا بلوحة المفاتيح
  readingRef.current = reading || reciting;
  const scheduleHide = useCallback(() => {
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      if (overChrome.current || document.activeElement?.closest?.('.topbar, .dock, .reader__arrow')) return;
      setChromeOpen(false);
    }, MOUSE_IDLE_MS);
  }, []);
  useEffect(() => {
    const onMove = (e) => {
      if (e.pointerType !== 'mouse' || e.buttons || readingRef.current || hasOpenLayer()) return;
      if (quiet.current) {
        if (Math.hypot(e.clientX - quiet.current.x, e.clientY - quiet.current.y) < 24) return;
        quiet.current = null;
      }
      overChrome.current = !!e.target.closest?.('.topbar__icon, .topbar__search, .dock__slot, .dock__clear, .reader__arrow');
      setMouseUi(true);
      setChromeOpen(true);
      scheduleHide();
    };
    const onDown = (e) => {
      if (e.pointerType !== 'mouse') setMouseUi(false);
    };
    // لوحة المفاتيح وحدها: أول Tab يُظهر الأزرار العائمة ويركز أولها
    const onKey = (e) => {
      if (e.key !== 'Tab' || readingRef.current || hasOpenLayer()) return;
      if (document.activeElement?.closest?.('.topbar, .dock')) return;
      e.preventDefault();
      setChromeOpen(true);
      requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector('.topbar button:not(:disabled)')?.focus()));
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(hideTimer.current);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [scheduleHide]);
  // لمسة على الصفحة: تُظهر الأزرار أو تخفيها. وبالفأرة إن أُظهرت اختفت بعد توقفها كالحركة
  const onReaderTap = useCallback(
    (type, x, y) => {
      setChromeOpen((open) => {
        if (type !== 'mouse') return !open;
        if (open) {
          quiet.current = { x, y };
          clearTimeout(hideTimer.current);
          return false;
        }
        scheduleHide();
        return true;
      });
    },
    [scheduleHide]
  );
  // التطبيق الأصلي (أندرويد، ٢٠٢٦-١١-١٨): زر الرجوع يغلق المفتوح أولًا (src/lib/native.js)، ولون أيقونات
  // شريطي النظام يتبع خلفية القراءة. وفي الموقع لا يعمل منهما شيء
  const chromeOpenRef = useRef(false);
  chromeOpenRef.current = chromeOpen;
  useEffect(() => {
    const onBack = createBackHandler({
      closeLayer: closeTopLayer,
      leaveMode: leaveBackMode,
      hideChrome: () => {
        if (!chromeOpenRef.current) return false;
        setChromeOpen(false);
        return true;
      },
      hint: () => showToast(t('اضغط مرة أخرى للخروج')),
      exit: () => exitApp().catch(() => {}),
    });
    const unlisten = listenBackButton(onBack);
    // والآيفون بلا زر رجوع: السحب من الحافة اليمنى يغلق الطبقة المفتوحة (src/lib/edgeBack.js). ويعمل في متصفح
    // الاختبار بمفتاح qs.edgeBack (tests/e2e/edge-back.spec.js)
    const unedge = installEdgeBack({ force: localStorage.getItem('qs.edgeBack') === '1' });
    const unbars = followSystemBars();
    return () => {
      unlisten();
      unedge();
      unbars();
    };
  }, [showToast]);
  // Esc يخفي الأزرار العائمة إن لم تكن فوق المصحف طبقة مفتوحة
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !hasOpenLayer()) setChromeOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  // عرض عمود أسطر المصحف: يُحاذى به الشريط العلوي، فتقع أيقونتاه عند حافتي الآيات
  const [column, setColumn] = useState(null);

  useEffect(() => {
    let alive = true;
    const minDelay = new Promise((r) => setTimeout(r, SPLASH_MIN_MS));
    // يُنتظر خط الصفحة التي يُفتح عليها المصحف، وخطا إطار السورة والبسملة، لتظهر الصفحة
    // كاملة من أول إطار. وإن تعذر خط الصفحة (لا اتصال في أول فتح لها) لا يُعطل الافتتاح.
    // ومعه خط الصفحة المقابلة لها، فإن فُتح المصحف صفحتين ظهرتا معًا
    const last = readLastPage();
    // ومن اختار ورش يُفتح على مصحف ورش: بياناته وخطا صفحتيه وخط بسملته. فإن تعذر (لا اتصال ولم يُحمل من
    // قبل) فُتح على حفص، ويُنبه بعد الافتتاح (أدناه)
    const r = readRiwayah() === 'warsh' ? 'warsh' : undefined;
    const fonts = Promise.all([
      loadPageFont(last, r),
      loadPageFont(last % 2 ? last + 1 : last - 1, r),
      document.fonts.load('32px "SurahHeader"'),
      document.fonts.load(r ? '32px "WarshBasmala"' : '32px "QCF4Basmala"'),
    ]).catch(() => {});
    const warshLoad = r ? loadWarsh().catch(() => null) : Promise.resolve(null);
    Promise.all([loadQuran(), warshLoad, fonts, minDelay])
      .then(([data, w]) => {
        if (!alive) return;
        setHafs(data);
        if (w) setWarshData(w);
      })
      .catch(() => {
        if (alive) setFailed(true);
      })
      .finally(() => {
        if (!alive) return;
        setSplashLeaving(true);
        setTimeout(() => alive && setSplashDone(true), SPLASH_FADE_MS);
      });
    return () => {
      alive = false;
    };
  }, []);

  // اختيار ورش (من الإعدادات أو شاشة الاختيار): يُحمل مصحفه أول مرة، ويبقى حفص معروضًا حتى يكتمل. وإن تعذر
  // رجعت الرواية إلى حفص برسالة. وعند التبديل يُوقف الصوت، وتُغلق ما كان مفتوحًا على آية بترقيم الرواية الأخرى
  useEffect(() => {
    if (riwayah !== 'warsh' || warshData || !hafs) return undefined;
    let alive = true;
    loadWarsh().then(
      (w) => alive && setWarshData(w),
      () => {
        if (!alive) return;
        setRiwayah('hafs');
        showToast(t('تعذر تحميل مصحف ورش؛ تحقق من الاتصال ثم أعد المحاولة'));
      }
    );
    return () => {
      alive = false;
    };
  }, [riwayah, warshData, hafs, showToast]);
  // خط نص الآيات خارج صفحات المصحف بحسب المصحف المعروض (global.css: نص ورش بخط ورش العام)
  useEffect(() => {
    document.documentElement.dataset.riwayah = warsh ? 'warsh' : 'hafs';
  }, [warsh]);
  const shownRiwayah = useRef(null);
  useEffect(() => {
    if (!quran) return;
    const now = warsh ? 'warsh' : 'hafs';
    if (shownRiwayah.current && shownRiwayah.current !== now) {
      if (player.status !== 'idle') stop();
      setPressed(null);
      setFlash(null);
      setPicking(null);
      setListenOpen(false);
      if (studyOpen) closeStudy();
    }
    shownRiwayah.current = now;
  }, [quran, warsh]); // eslint-disable-line react-hooks/exhaustive-deps

  // الانتقال إلى صفحة من القائمة الجانبية أو البحث؛ ومن نتيجة آية في البحث تُميز الآية تمييزًا مؤقتًا
  const gotoPageNumber = useCallback((p, verse) => {
    setGotoPage({ page: p, n: Date.now() });
    setFlash(verse == null ? null : { v: verse, n: Date.now() });
  }, []);

  // الضغط على ويدجت «آية اليوم»: صفحة الآية في المصحف المعروض وتمييزها المؤقت، بعد أن يُحمل مصحف الرواية،
  // وتُغلق قبلها اللوحات والصفحات المفتوحة؛ إلا صفحة الورد أو الحفظ فيبقى فيها (كالضغط على إشعار التذكير)
  useEffect(() => {
    if (!ayahOpen || !quran || (riwayah === 'warsh' && !warsh)) return;
    setAyahOpen(null);
    if (khatmaOpen || hifzOpen || tadabburOpen) return;
    const v = shownOf(quran, ayahOpen.h)[0];
    if (v == null || !quran.verses[v]) return;
    if (settingsOpen) closeSettings();
    setSideMenuOpen(false);
    setSearchOpen(false);
    if (studyOpen) closeStudy();
    setPressed(null);
    if (reading) setReading(false);
    if (recite) exitRecite();
    gotoPageNumber(quran.verses[v].p, v);
  }, [ayahOpen, quran, riwayah, warsh]); // eslint-disable-line react-hooks/exhaustive-deps

  // الضغط على إشعار ختمة أو سطرها في ويدجت «ختمتي اليوم» (الجلسة ٦، src/lib/reminders.js ← openTarget): صفحة
  // مهمة يومها بحسب حالها، أو تبويب «الختمة» إن أتم ما عليه أو خُتمت؛ بعد أن يُحمل المصحف. ومن كان في صفحة
  // ورد أو حفظ أو تدبر يبقى فيها
  useEffect(() => {
    if (!khatmaOpenReq || !quran || !hafs) return;
    setKhatmaOpenReq(null);
    if (khatmaOpen || hifzOpen || tadabburOpen) return;
    const t = openTarget(khatmaOpenReq.type, khatma, hafs);
    if (t?.page === 'wird') openKhatma();
    else if (t?.page === 'hifz') openHifz(t.kind);
    else if (t?.page === 'tadabbur') openTadabbur(t.kind);
    else if (t?.page === 'ht') openHifzTadabbur(t.part);
    else {
      setSideTabRequest({ tab: 'khatma', at: Date.now() });
      openSideMenu();
    }
  }, [khatmaOpenReq, quran, hafs]); // eslint-disable-line react-hooks/exhaustive-deps

  // التمييز المؤقت (٢٠٢٦-١١-١٢): يبدأ حين تُرسم الآية في صفحتها (ولو تأخر خط الصفحة)، ويتلاشى
  // بعد نحو ٣ ثوانٍ (MushafPage.css)، فيزول بنهاية تلاشيه، وإلا بعد مهلة احتياطية إن لم تُرسم
  useEffect(() => {
    if (!flash) return;
    const end = () => setFlash((f) => (f === flash ? null : f));
    const onEnd = (e) => e.animationName === 'verse-flash' && end();
    document.addEventListener('animationend', onEnd);
    const timer = setTimeout(end, FLASH_FALLBACK_MS);
    return () => {
      document.removeEventListener('animationend', onEnd);
      clearTimeout(timer);
    };
  }, [flash]);

  // ما دامت فوق المصحف صفحة أو قائمة أو بطاقة، فهو خارج التركيز ولوحة المفاتيح (inert)
  // الشاشة الترحيبية بعد الافتتاح، ثم اختيار الرواية عند أول فتح (وما لم تُختر رواية)
  const pickingLang = splashDone && !!hafs && langPending;
  // الدليل التلقائي لأول فتح بالعربية وحدها حتى تُترجم شرائحه ولقطاته (الجلسة ٥ من «اللغات»)؛
  // ويبقى «hq.welcome» على حاله فيظهر إن صارت الواجهة عربية
  const guiding = splashDone && !!hafs && guideOpen && !pickingLang && (guideManual || lang === 'ar');
  const finishGuide = useCallback(() => {
    markWelcomeSeen();
    setGuideOpen(false);
  }, []);
  const openGuide = useCallback(() => {
    closeSettings();
    setGuideManual(true);
    setGuideOpen(true);
  }, [closeSettings]);
  const choosing = splashDone && !!hafs && riwayah === null && !guiding && !pickingLang;
  // نافذة تقييم جوجل بلاي التلقائية (التطبيق الأصلي وحده): مرة واحدة، بعد إتمام مهمة ختمة أو بعد ٧ أيام من أول
  // استعمال؛ لا أثناء التلاوة ولا وضع القراءة أو التسميع — src/lib/feedback.js
  useRatePrompt({
    ready: splashDone && !!quran && !choosing && !guiding && !pickingLang,
    busy: player.status === 'playing' || player.status === 'loading' || reading || reciting,
  });
  // تنبيه التحديث (src/lib/appUpdate.js): نافذة جوجل إن نُشرت نسخة أحدث، ثم شريط «التحديث جاهز»؛ وفي الآيفون
  // شريط «يتوفر تحديث جديد» يفتح آب ستور
  const update = useAppUpdate({
    ready: splashDone && !!quran && !choosing && !guiding && !pickingLang,
    busy: player.status === 'playing' || player.status === 'loading' || reading || reciting,
  });
  // تحديث المحتوى من الموقع (src/lib/contentUpdate.js): صامت، ويُعرض الجديد في الفتح التالي
  useContentUpdates(splashDone && !!quran);
  const covered =
    studyOpen || settingsOpen || sideMenuOpen || searchOpen || !!pressed || !!picking || listenOpen || khatmaOpen || !!hifzOpen || !!tadabburOpen || choosing || guiding || pickingLang || mistakesOpen;
  const chromeShown = chromeOpen && !covered;

  return (
    <>
      {!splashDone && <SplashScreen leaving={splashLeaving} />}

      <div
        className={`app${spread ? ' app--spread' : ''}${reciting ? ' app--recite' : ''}`}
        style={column ? { '--col-w': `${column}px` } : undefined}
        inert={covered ? '' : undefined}
      >
        {/* الشريط العلوي عائم فوق أعلى الصفحة كالخانتين السفليتين: القائمة يمينًا، والبحث
            في الوسط، والإعدادات يسارًا — بعرض عمود الآيات */}
        <header
          className={`topbar${chromeShown ? ' topbar--open' : ''}`}
          aria-hidden={!chromeShown}
          inert={chromeShown ? undefined : ''}
        >
          {/* أيقونة القائمة الجانبية أعلى اليمين (الفصل ٧): فهرس السور، الملاحظات، العلامات */}
          <button className="topbar__icon" type="button" onClick={openSideMenu} disabled={!quran} aria-label={t('القائمة')}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          </button>

          {/* خانة البحث الثابتة أعلى منتصف الصفحة (الفصل ٨) */}
          <button className="topbar__search" type="button" onClick={() => setSearchOpen(true)} disabled={!quran}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="11" cy="11" r="6.4" stroke="currentColor" strokeWidth="1.7" />
              <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
            <span>{t('ابحث في المصحف بالكلمات والأرقام')}</span>
          </button>

          {/* الإعدادات أعلى اليسار مقابل القائمة: لوحة جانبية من اليسار، وفيها تبديل الوضع الفاتح والداكن */}
          <button className="topbar__icon" type="button" onClick={openSettings} aria-label={t('الإعدادات')}>
            <SettingsIcon />
          </button>
        </header>

        <main className="app__main">
          {quran && reading && (
            <ReadingMode
              key={warsh ? 'warsh' : 'hafs'}
              quran={quran}
              startPage={page}
              marks={readingMarks}
              cardOpen={!!pressed}
              onLongPress={onLongPress}
              onExit={exitReading}
            />
          )}
          {quran && !reading && (
            <Reader
              key={warsh ? 'warsh' : 'hafs'}
              quran={quran}
              onTap={reciting ? undefined : onReaderTap}
              onWordTap={reciting ? onWordTap : undefined}
              onColumn={setColumn}
              onPage={setPage}
              onSpread={setSpread}
              arrows={reciting ? hasMouse() : chromeShown && mouseUi}
              onLongPress={reciting ? undefined : onLongPress}
              goto={gotoPage}
              marks={reciting ? reciteMarks : marks}
            />
          )}
          {failed && <LoadError />}
        </main>

        {/* الزران السفليان (٢٠٢٦-١١-١٠): «الاستماع للآيات» يمينًا و«صفحات المحتوى» يسارًا —
            في التخطيط من اليمين لليسار يقع أول عنصر يمينًا. ولا زر لتحديد المقدار هنا: لكلٍ
            من الاستماع وصفحات المحتوى تحديده داخله.
            وهما مخفيتان أصلًا (بطلب صاحب المشروع)، تنزلقان من الأسفل فوق الصفحة عند اللمس أو
            تحريك الفأرة، فلا يتغير حجم خط المصحف بظهورهما. وفي عرض الصفحتين يقع كل زر تحت
            صفحته بعرض سطرها كاملًا (App.css) */}
        {reciting && quran && (
          <ReciteBar
            onWord={(hold) => revealNext(1, hold)}
            onVerse={() => revealNext(Infinity)}
            onMistakes={() => setMistakesOpen(true)}
            onExit={exitRecite}
          />
        )}
        {!reading && !reciting && (
          <footer
            className={`dock${chromeShown ? ' dock--open' : ''}`}
            aria-hidden={!chromeShown}
            inert={chromeShown ? undefined : ''}
          >
            {/* الاستماع: قبل التشغيل تفتح إعداداته، وأثناءه تصير الخانة أزرار التحكم كلها
                (إيقاف مؤقت/استئناف، والإعدادات، والإيقاف التام) — بلا شريط صوت منفصل */}
            {player.status === 'idle' || !quran ? (
              <button className="dock__slot" type="button" disabled={!quran} onClick={() => setListenOpen(true)}>
                {player.download?.active ? (
                  <span className="dock__label dock__label--row">
                    <span className="dock__spin" />
                    {t('جارٍ تحميل الصوت')}
                    {player.download.pct != null ? ` — ${toArabicDigits(player.download.pct)}${t('٪')}` : ''}
                  </span>
                ) : (
                  <span className="dock__label">{t('الاستماع للآيات')}</span>
                )}
              </button>
            ) : (
              <div className="dock__slot dock__slot--player">
                <button
                  type="button"
                  className="dock__ctl dock__ctl--main"
                  onClick={player.status === 'paused' ? resume : pause}
                  aria-label={player.status === 'paused' ? t('استئناف') : t('إيقاف مؤقت')}
                >
                  {player.status === 'paused' ? <PlayIcon /> : player.status === 'loading' ? <span className="dock__spin" /> : <PauseIcon />}
                </button>
                <ListenSettingsButton onClick={() => setListenOpen(true)} />
                <button type="button" className="dock__ctl" onClick={stop} aria-label={t('إيقاف')}>
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M7 7l10 10M17 7 7 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            )}
            {/* صفحات المحتوى، وفيها ✕ صغير ما دام لها مقدار (٢٠٢٦-١١-١٢): يلغيه فورًا ويزيل الإخفات دون أن
                يفتحها. وهو زر مستقل فوق طرف الخانة (لا داخل زرها)، بمساحة لمس كاملة الارتفاع لا تتداخل مع
                مساحة فتحها، ويُفسح له الزر مكانه فيبقى اسمه في وسط ما بقي */}
            <div className={`dock__study${user.contentRange?.length ? ' dock__study--range' : ''}`}>
              <button className="dock__slot" type="button" disabled={!quran} onClick={openStudy}>
                <span className="dock__label">{t('التدبر')}</span>
              </button>
              {quran && user.contentRange?.length > 0 && (
                <button type="button" className="dock__clear" onClick={() => saveContentRange(null)} aria-label={t('إلغاء مقدار المحتوى')} title={t('إلغاء المقدار')}>
                  <span>
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M7 7l10 10M17 7 7 17" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                    </svg>
                  </span>
                </button>
              )}
            </div>
          </footer>
        )}
      </div>

      <SettingsSheet
        open={settingsOpen}
        panel={spread}
        page={settingsPage}
        onPage={showSettingsPage}
        onClose={closeSettings}
        onStartReading={startReading}
        onStartRecite={startRecite}
        onToast={showToast}
        onGuide={openGuide}
      />
      {pickingLang && <LanguageChooser onDone={() => setLangPending(false)} />}
      {choosing && <RiwayahChooser />}
      {guiding && <Welcome laptop={spread} onDone={finishGuide} />}
      {quran && (
        <SideMenu
          quran={quran}
          hafs={hafs}
          onHifz={openHifz}
          onTadabbur={openTadabbur}
          onHifzTadabbur={openHifzTadabbur}
          open={sideMenuOpen}
          onGoto={gotoPageNumber}
          onClose={() => setSideMenuOpen(false)}
          onReadWird={openKhatma}
          tabRequest={sideTabRequest}
          onEditNote={editNote}
          onToast={showToast}
        />
      )}
      {quran && khatmaOpen && wird?.current && (
        <KhatmaPage
          key={wird.current[0]}
          quran={quran}
          wird={wird.current}
          next={wird.doneToday}
          onClose={closeKhatma}
          onComplete={finishWird}
          onLongPress={onLongPress}
          onToast={showToast}
          marks={khatmaMarks}
        />
      )}
      {quran && hifzOpen && hifzSegments?.length > 0 && (
        <HifzPage
          key={hifzOpen}
          quran={quran}
          kind={htPart(hifzOpen) ? HT_PAGE[htPart(hifzOpen)] : hifzOpen}
          segments={hifzSegments}
          title={hifzTitle}
          onClose={closeHifz}
          onComplete={completeHifzStep}
          onToast={showToast}
          marks={khatmaMarks}
        />
      )}
      {quran && tadabburOpen && tadabburRanges?.length > 0 && (
        <TadabburPage
          key={tadabburOpen}
          quran={quran}
          kind={htPart(tadabburOpen) ?? tadabburOpen}
          ranges={tadabburRanges}
          onClose={closeTadabbur}
          onComplete={completeTadabburDay}
          onToast={showToast}
        />
      )}
      {quran && searchOpen && <SearchOverlay quran={quran} onGoto={gotoPageNumber} onClose={() => setSearchOpen(false)} />}
      <div
        className={`study-backdrop${studyOpen && spread ? ' study-backdrop--open' : ''}`}
        onClick={closeStudy}
        aria-hidden="true"
      />
      {quran && (
        <StudySheet
          ref={studyRef}
          open={studyOpen}
          panel={spread}
          onClose={closeStudy}
          onToast={showToast}
          quran={quran}
          verses={contentVerses}
          pages={contentPages}
          range={contentRange}
          onPickStart={() => setPicking({ target: 'content', mode: 'start' })}
          onPickEnd={() => setPicking({ target: 'content', mode: 'end' })}
          onClearRange={() => saveContentRange(null)}
        />
      )}
      {quran && pressed && <VerseMenu quran={quran} pressed={pressed} onClose={() => setPressed(null)} onToast={showToast} onPlay={playFromVerse} onPlayAlone={playVerseAlone} noPlay={khatmaOpen} />}
      {quran && listenOpen && (
        <ListenSheet
          quran={quran}
          verses={listenVerses}
          continuous={!selection}
          label={listenLabel}
          suras={listenSuras}
          range={listenRange}
          onPickStart={() => setPicking({ target: 'listen', mode: 'start' })}
          onPickEnd={() => setPicking({ target: 'listen', mode: 'end' })}
          onClearRange={() => saveRange(null)}
          onPlay={startListening}
          onClose={closeListen}
          onToast={showToast}
        />
      )}
      {/* منتقي الآيات فوق صاحبه (صفحات المحتوى أو نافذة الاستماع)، يُرجع إليه بعد الاختيار */}
      {quran && picking && (
        <RangePicker
          quran={quran}
          mode={picking.mode}
          start={(picking.target === 'content' ? contentRange : listenRange)?.[0]}
          near={shownVerses[0]}
          onPick={pickVerse}
          onClose={() => setPicking(null)}
        />
      )}
      {quran && reciting && mistakesOpen && (
        <MistakesPicker quran={quran} pages={shownPages} state={recite} onClose={() => setMistakesOpen(false)} onToast={showToast} />
      )}
      {update.ready && (
        <div className="toast toast--action update-bar" role="status">
          <span>{t('التحديث جاهز')}</span>
          <button type="button" className="toast__action" onClick={update.install}>
            {t('تحديث الآن')}
          </button>
          <button type="button" className="update-bar__close" aria-label={t('إغلاق')} onClick={update.dismiss}>
            ✕
          </button>
        </div>
      )}
      {update.offer && (
        <div className="toast toast--action update-bar" role="status">
          <span>{t('يتوفر تحديث جديد')}</span>
          <button type="button" className="toast__action" onClick={update.open}>
            {t('تحديث')}
          </button>
          <button type="button" className="update-bar__close" aria-label={t('إغلاق')} onClick={update.decline}>
            ✕
          </button>
        </div>
      )}
      {toast && (
        <div key={toast.n} className={`toast${toast.action ? ' toast--action' : ''}`} role="status">
          <span>{toast.text}</span>
          {toast.action && (
            <button
              type="button"
              className="toast__action"
              onClick={() => {
                setToast(null);
                toast.action.run();
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </>
  );
}

// يظهر إن تعذر تحميل المصحف في أول فتح (قبل أن يُخزن على الجهاز)
function LoadError() {
  return (
    <div className="load-error" role="alert">
      <p className="load-error__title">{t('تعذر تحميل المصحف')}</p>
      <p className="load-error__hint">
        {t('يُحمل المصحف مرة واحدة عند أول فتح، ثم يعمل بلا إنترنت. تحقق من الاتصال ثم أعد المحاولة.')}
      </p>
      <button className="load-error__retry" type="button" onClick={() => window.location.reload()}>
        {t('إعادة المحاولة')}
      </button>
    </div>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5.5v13l10.5-6.5Z" fill="currentColor" />
    </svg>
  );
}

// زر إعدادات الاستماع أثناء التشغيل، وما دام مؤقت التلاوة مضبوطًا يصير الزر نفسه ما بقي منه
// («٢٨ د» بأيقونة ساعة)، فيفتح النافذة كما هو لتغييره أو إلغائه (٢٠٢٦-١١-١٦). مكون مستقل يُعاد رسمه
// كل ثانية وحده لا التطبيق كله
function ListenSettingsButton({ onClick }) {
  const left = useTimerTick();
  if (left == null) {
    return (
      <button type="button" className="dock__ctl" onClick={onClick} aria-label={t('إعدادات الاستماع')}>
        <SettingsIcon />
      </button>
    );
  }
  const spoken =
    left > 0
      ? t('يتبقى {time}', { time: countText(Math.ceil(left / 60000), MINUTES, toArabicDigits, true) })
      : t('تقف التلاوة بعد الآية الجارية');
  return (
    <button type="button" className="dock__ctl dock__ctl--timer" onClick={onClick} aria-label={t('إعدادات الاستماع، مؤقت التلاوة: {s}', { s: spoken })}>
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="13" r="7.5" stroke="currentColor" strokeWidth="1.7" />
        <path d="M12 9.5V13l2.3 1.6M10 3h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>{timerShort(left)}</span>
    </button>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="6.5" y="5.5" width="4" height="13" rx="1.2" fill="currentColor" />
      <rect x="13.5" y="5.5" width="4" height="13" rx="1.2" fill="currentColor" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.5-2-3.5-2.4 1a7.5 7.5 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7.5 7.5 0 0 0 7 6.5l-2.4-1-2 3.5 2 1.5a7.6 7.6 0 0 0 0 3l-2 1.5 2 3.5 2.4-1A7.5 7.5 0 0 0 9.6 19l.4 2.5h4l.4-2.5a7.5 7.5 0 0 0 2.6-1.5l2.4 1 2-3.5-2-1.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}
