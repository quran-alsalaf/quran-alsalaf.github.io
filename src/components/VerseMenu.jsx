import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { suraName, toArabicDigits } from '../data/quran.js';
import { t as tr } from '../lib/i18n.js';
import { FOREVER } from '../lib/player.js';
import {
  copyVerse,
  loadTafsir,
  memoIndex,
  noteShareText,
  paragraphs,
  tafsirInfo,
  shownTafsirText,
  useTafsirSource,
  verseLabel,
  verseText,
  versePlain,
} from '../lib/study.js';
import { trimQuote } from '../lib/noteQuote.js';
import {
  bookmarkName,
  bookmarksAt,
  copyText,
  createBookmark,
  defaultBookmarkColor,
  defaultBookmarkName,
  placeBookmark,
  noteOf,
  readNotes,
  setNote,
  shareText,
  unplaceBookmark,
  useUserData,
} from '../lib/userdata.js';
import BookmarkForm, { bookmarkMeta, typeName } from './BookmarkForm.jsx';
import { CopyIcon, FaidaBody, NO_ACTIONS, ShareIcon, NO_MEANINGS, QuotedText, TafsirBody, UNAVAILABLE, useFawaid } from './StudySheet.jsx';
import { NO_FAWAID_VERSE, faidaPlain, fawaidIn } from '../lib/fawaid.js';
import TafsirPicker from './TafsirPicker.jsx';
import Translation from './Translation.jsx';
import { useTranslation } from '../lib/translation.js';
import ShareImages from './ShareImages.jsx';
import MeaningsRecite, { ReciteIcon } from './MeaningsRecite.jsx';
import { actionUnits, cardSpec, fawaidUnits, meaningUnits, tafsirUnits, verseSpec } from '../lib/shareContent.js';
import { isWarsh } from '../lib/riwayah.js';
import './VerseMenu.css';
import { useLayer } from '../lib/layers.js';
import { hafsKey, hafsOf, shownBookmarks } from '../lib/verseMap.js';

/*
  الضغط المطول على آية (الفصل ٤): مربع عائم كبير وسط الشاشة (٢٠٢٦-١١-١٢، بدل البطاقة الصغيرة فوق
  الآية)، في أعلاه اسم الآية ثم مربعات كبيرة، ثلاثة في كل صف من اليمين، بترتيب ثابت (٢٠٢٦-١١-١٤):
  تشغيل · علامة · ملاحظة / تفسير · معاني · عمل / فوائد · نسخ · مشاركة (٢٠٢٧-٠١-٠٢).
  والمربعات من ACTIONS وحدها، فيُضاف مربع جديد بسطر فيها (وبحالته في choose).
  • تشغيل ⇐ تختفي المربعات ويظهر في المربع نفسه (بزر رجوع) خياران:
      – «تشغيل الآية وحدها» ⇐ يظهر تحته عدد المرات (مرة · ٥ · ١٠ · ٢٠ · ٥٠ · بلا نهاية)، والضغط على
        أحدها يشغل فورًا ويغلق المربع (playVerseAlone في App.jsx).
      – «بدء التشغيل من هذه الآية» ⇐ يبدأ فورًا متتابعًا بلا نهاية ولا تكرار (playFromVerse في App.jsx).
  • في أول كل بطاقة (تفسير/معاني/عمل/فوائد/ملاحظة) زر رجوع إلى المربعات (٢٠٢٦-١١-١٤).
  • تفسير/معاني/عمل ⇐ بطاقة عائمة أعلى الشاشة بمحتوى هذه الآية وحدها بلا نص الآية (٢٠٢٦-١١-١٤)،
    فيها زرا نسخ وإغلاق، ونسخ المعاني والعمل للمحتوى وحده.
    والتفسير (٢٠٢٦-١١-١٤) تفسير واحد هو المختار، وفي أعلاه قائمة التبديل (TafsirPicker) وأزرار نسخه ومشاركته.
  • ملاحظة ⇐ كتابة ملاحظة الآية أو تعديلها (واحدة لكل آية)، و«إدراج الآية» فيها، ومشاركتها (NoteCard).
    والمُدرجة (٢٠٢٧-٠١-٠٢) أول خانة الكتابة بخط المصحف: يُحذف منها كلمات وتُحدد وتُنسخ، ولا يُكتب فيها.
  • فوائد ⇐ (٢٠٢٦-١١-٢٢) فوائد الآية (ومنها ما كُتب على آيتين معها)، بلا الفوائد العامة عن السورة، وزر نسخها (src/lib/fawaid.js).
  • في البطاقات الأربع (تفسير/معاني/عمل/فوائد) زر «مشاركة» بجانب النسخ (٢٠٢٦-١١-٢٢، «المشاركة» الجلسة ١): صور فيها
    الآية ومحتوى البطاقة (src/lib/shareContent.js ← shareImage.js)، بمعاينة قبل المشاركة والحفظ (ShareImages.jsx).
    والنسخ كما كان: المحتوى وحده.
  • نسخ ⇐ ينسخ الآية فورًا ﴿…﴾ [السورة: رقم] ويغلق المربع.
  • مشاركة ⇐ صورة الآية وحدها بمعاينة قبل المشاركة والحفظ (ShareImages.jsx).
  • علامة ⇐ (٢٠٢٦-١١-١٤) تختفي المربعات ويظهر في المربع نفسه (بزر رجوع): «علامة جديدة» (اسم ولون
    ونوع، فتُنشأ وتوضع على الآية)، ثم العلامات التي على الآية ولكلٍ زر إزالة، ثم بقية العلامات:
    الضغط على إحداها يضعها على الآية (والمتنقلة تنتقل إليها) ويغلق المربع.
*/
const ACTIONS = [
  { id: 'play', name: 'تشغيل', icon: 'M8 5.5v13l10.5-6.5L8 5.5Z' },
  { id: 'bookmark', name: 'علامة', icon: 'M7 4.5h10v15l-5-3.6-5 3.6v-15Z' },
  { id: 'note', name: 'ملاحظة', icon: 'M5 19h3.5L18.5 9a2.1 2.1 0 0 0-3-3L5.5 16v3ZM13.5 8l3 3' },
  { id: 'tafsir', name: 'تفسير', icon: 'M5 4.5h9.5a2.5 2.5 0 0 1 2.5 2.5v12.5H7.5A2.5 2.5 0 0 1 5 17V4.5ZM5 17a2.5 2.5 0 0 1 2.5-2.5H17M8.5 8h5M8.5 11h5' },
  { id: 'meanings', name: 'معاني', icon: 'M4 6.5h16M4 12h10M4 17.5h13' },
  { id: 'actions', name: 'عمل', icon: 'M5 12.5l4 4 10-10' },
  {
    id: 'fawaid',
    name: 'فوائد',
    icon: 'M9.5 17.5h5M10.5 20.5h3M12 3.5a5.5 5.5 0 0 0-3.2 10c.5.4.7.9.7 1.5v.5h5V15c0-.6.2-1.1.7-1.5a5.5 5.5 0 0 0-3.2-10Z',
  },
  {
    id: 'copy',
    name: 'نسخ',
    icon: 'M10 8h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2',
  },
  { id: 'share', name: 'مشاركة', icon: 'M12 15V4M8 7.5 12 3.5l4 4M7 11H5.5v9h13v-9H17' },
];

// عدد مرات قراءة «الآية وحدها» (بطلب صاحب المشروع)
export const ALONE_REPEATS = [1, 5, 10, 20, 50, FOREVER];
const repeatName = (n) => (n === 1 ? tr('مرة') : n === FOREVER ? tr('بلا نهاية ∞') : toArabicDigits(n));

// noPlay: بلا مربع «تشغيل» (في صفحة ورد الختمة: الاستماع من المصحف نفسه)
export default function VerseMenu({ quran, pressed, onClose, onToast, onPlay, onPlayAlone, noPlay }) {
  // pressed.view: يُفتح المربع على بطاقة بعينها (تعديل الملاحظة من القائمة اليمنى يفتحه على 'note')
  const [view, setView] = useState(pressed.view ?? 'menu');
  const { v } = pressed;
  // Esc يغلق المربع؛ وفي خيارات التشغيل يرجع إلى المربعات؛ وفي الملاحظة يحفظها أولًا كزر ✕ فيها
  const saveNote = useRef(null);
  useLayer(() =>
    view === 'note' && saveNote.current ? saveNote.current() : view === 'play' || view === 'bookmark' ? setView('menu') : onClose()
  );

  // في مصحف ورش (٢٠٢٦-١١-١٥، «الروايات» الجلستان ٢ و٣) تعمل المربعات كلها: المحتوى بربط ترقيمه بحفص
  // (src/lib/verseMap.js)، و«تشغيل» بقراء ورش (src/lib/player.js)
  // «نسخ» ينسخ الآية فورًا ويغلق المربع، وما سواه يفتح ما خلفه
  const [sharingVerse, setSharingVerse] = useState(false);
  const choose = async (id) => {
    if (id === 'share') return setSharingVerse(true);
    if (id !== 'copy') return setView(id);
    onClose();
    onToast((await copyText(copyVerse(quran, v))) ? tr('نُسخت الآية') : tr('تعذر النسخ'));
  };

  const translation = useTranslation();
  const boxed = view === 'menu' || view === 'play' || view === 'bookmark';
  const sub = view === 'play' ? tr('تشغيل الآية') : view === 'bookmark' ? tr('علامة') : null;

  return (
    <div className="vmenu">
      <div className="vmenu__backdrop" onClick={onClose} />
      {boxed && (
        <VerseBox quran={quran} v={v} sub={sub} onBack={() => setView('menu')} onClose={onClose}>
          {view === 'menu' ? (
            <>
              {/* ترجمة معاني الآية في الإنجليزية وحدها («اللغات» الجلسة ٢) */}
              <Translation data={translation} quran={quran} v={v} className="trans--box" />
              <Tiles onChoose={choose} noPlay={noPlay} />
            </>
          ) : view === 'bookmark' ? (
            <BookmarkChoices quran={quran} v={v} onToast={onToast} onDone={onClose} />
          ) : (
            <PlayChoices
              onAlone={(n) => {
                onClose();
                onPlayAlone(v, n);
              }}
              onFrom={() => {
                onClose();
                onPlay(v);
              }}
            />
          )}
        </VerseBox>
      )}
      {(view === 'tafsir' || view === 'meanings' || view === 'actions' || view === 'fawaid') && (
        <DetailCard quran={quran} v={v} kind={view} onClose={onClose} onBack={() => setView('menu')} onToast={onToast} />
      )}
      {view === 'note' && (
        <NoteCard quran={quran} v={v} noteKey={pressed.key} onClose={onClose} onBack={() => setView('menu')} onToast={onToast} saveRef={saveNote} />
      )}
      {sharingVerse && (
        <ShareImages
          build={() => buildImages(verseSpec(quran, v), isWarsh(quran))}
          name={`quran-alsalaf-ayah-${quran.verses[v].s}-${quran.verses[v].a}`}
          onClose={() => setSharingVerse(false)}
          onToast={onToast}
        />
      )}
    </div>
  );
}

const Icon = ({ d, className }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
    <path d={d} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// المربع العائم الكبير وسط الشاشة: اسم الآية وزر إغلاق، وفي خيارات التشغيل والعلامة (sub) عنوانها
// وزر رجوع إلى المربعات
function VerseBox({ quran, v, sub, onBack, onClose, children }) {
  const verse = quran.verses[v];
  const name = `${suraName(quran, verse.s)}: ${toArabicDigits(verse.a)}`;
  return (
    <section className="vbox" role="dialog" aria-label={sub ? `${sub.split(' ')[0]} ${name}` : name}>
      <header className="vbox__head">
        {sub && (
          <button type="button" className="vcard__btn" onClick={onBack} aria-label={tr('رجوع')}>
            <Icon d="M9 6l6 6-6 6" className="flip-ltr" />
          </button>
        )}
        <div className="vbox__title">
          <h2>{sub ?? name}</h2>
          {sub && <span>{name}</span>}
        </div>
        <button type="button" className="vcard__btn" onClick={onClose} aria-label={tr('إغلاق')}>
          <Icon d="M6 6l12 12M18 6 6 18" />
        </button>
      </header>
      {children}
    </section>
  );
}

// المربعات الكبيرة: لكلٍ أيقونة وتسمية تحتها
function Tiles({ onChoose, noPlay }) {
  return (
    <div className="vmenu__picker" role="menu">
      {ACTIONS.filter((a) => !(noPlay && a.id === 'play')).map((a) => (
        <button
          key={a.id}
          type="button"
          role="menuitem"
          onClick={() => onChoose(a.id)}
          className="vmenu__action"
        >
          <Icon d={a.icon} />
          <span className="vmenu__label">{tr(a.name)}</span>
        </button>
      ))}
    </div>
  );
}

// اختيار العلامة للآية (٢٠٢٦-١١-١٤): علامة جديدة، ثم ما على الآية (بزر إزالة)، ثم بقية العلامات.
// والعلامات محفوظة بترقيم حفص (في ورش: تُعرض بترقيمه، وتوضع على آية حفص «الأصلية» للآية، وتُزال عن كل ما يقابلها)
function BookmarkChoices({ quran, v, onToast, onDone }) {
  const { bookmarks: saved = [] } = useUserData();
  const bookmarks = shownBookmarks(quran, saved);
  const [creating, setCreating] = useState(false);
  // إزالة علامة عن الآية بعد تأكيد (بطلب صاحب المشروع): رقم العلامة المسؤول عن إزالتها
  const [unplacing, setUnplacing] = useState(null);
  const here = bookmarksAt(bookmarks, v);
  const others = bookmarks.filter((b) => !here.includes(b));

  const place = (b) => {
    const result = placeBookmark(b.id, hafsKey(quran, v));
    onToast(result === 'moved' ? tr('نُقلت علامة «{name}» إلى هذه الآية', { name: bookmarkName(b) }) : tr('وُضعت علامة «{name}»', { name: bookmarkName(b) }));
    onDone();
  };

  if (creating) {
    return (
      <div className="vmark">
        <BookmarkForm
          initial={{ name: defaultBookmarkName(bookmarks), color: defaultBookmarkColor(bookmarks), multi: false }}
          submitLabel={tr('إنشاء العلامة ووضعها على الآية')}
          onCancel={() => setCreating(false)}
          onSubmit={(values) => {
            createBookmark(values, hafsKey(quran, v));
            onToast(tr('وُضعت علامة «{name}»', { name: values.name }));
            onDone();
          }}
        />
      </div>
    );
  }

  return (
    <div className="vmark">
      <button type="button" className="vmark__new" onClick={() => setCreating(true)}>
        <Icon d="M12 5v14M5 12h14" />
        {tr('علامة جديدة')}
      </button>

      {here.length > 0 && (
        <section className="vmark__group" aria-label={tr('على هذه الآية')}>
          <h3>{tr('على هذه الآية')}</h3>
          <ul>
            {here.map((b) => (
              <li key={b.id} className={`vmark__row${unplacing === b.id ? ' vmark__row--ask' : ''}`}>
                <span className="vmark__dot" style={{ background: b.color }} />
                <span className="vmark__name">
                  {bookmarkName(b)}
                  <small>{typeName(b.multi)}</small>
                </span>
                <button type="button" className="vmark__remove" aria-label={tr('إزالة «{name}» عن الآية', { name: bookmarkName(b) })} onClick={() => setUnplacing(b.id)}>
                  <Icon d="M6 6l12 12M18 6 6 18" />
                </button>
                {unplacing === b.id && (
                  <div className="vmark__ask" role="alert">
                    <span>{tr('إزالة «{name}» عن الآية؟', { name: bookmarkName(b) })}</span>
                    <button
                      type="button"
                      className="vmark__yes"
                      onClick={() => {
                        for (const h of hafsOf(quran, v)) unplaceBookmark(b.id, h);
                        setUnplacing(null);
                        onToast(tr('أُزيلت علامة «{name}» عن الآية', { name: bookmarkName(b) }));
                      }}
                    >
                      {tr('نعم، أزلها')}
                    </button>
                    <button type="button" className="vmark__no" onClick={() => setUnplacing(null)}>
                      {tr('لا')}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {others.length > 0 && (
        <section className="vmark__group" aria-label={tr('علاماتك')}>
          <h3>{here.length ? tr('علاماتك الأخرى') : tr('علاماتك')}</h3>
          <ul>
            {others.map((b) => (
              <li key={b.id}>
                <button type="button" className="vmark__row vmark__pick" onClick={() => place(b)}>
                  <span className="vmark__dot" style={{ background: b.color }} />
                  <span className="vmark__name">
                    {bookmarkName(b)}
                    <small>{bookmarkMeta(quran, b)}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

// خيارا التشغيل: الآية وحدها (ويظهر تحته عدد المرات، والضغط على أحدها يشغل)، أو من هذه الآية متتابعًا
function PlayChoices({ onAlone, onFrom }) {
  const [alone, setAlone] = useState(false);
  return (
    <div className="vplay">
      <button type="button" className="vplay__opt" aria-expanded={alone} onClick={() => setAlone((x) => !x)}>
        <Icon d="M8 5.5v13l10.5-6.5L8 5.5Z" />
        <span>
          {tr('تشغيل الآية وحدها')}
          <small>{tr('اختر عدد المرات')}</small>
        </span>
      </button>
      {alone && (
        <div className="vplay__repeats" role="group" aria-label={tr('عدد المرات')}>
          {ALONE_REPEATS.map((n) => (
            <button key={n} type="button" className="vplay__repeat" onClick={() => onAlone(n)}>
              {repeatName(n)}
            </button>
          ))}
        </div>
      )}
      <button type="button" className="vplay__opt" onClick={onFrom}>
        <Icon d="M5 5.5v13M9.5 5.5v13l9.5-6.5-9.5-6.5Z" />
        <span>
          {tr('بدء التشغيل من هذه الآية')}
          <small>{tr('متتابعًا إلى آخر المصحف')}</small>
        </span>
      </button>
    </div>
  );
}

// رأس البطاقة: زر رجوع إلى المربعات في أوله (٢٠٢٦-١١-١٤، بطلب صاحب المشروع)، ثم العنوان واسم الآية،
// ثم أزرار البطاقة وزر الإغلاق
function CardHead({ quran, v, title, children, onClose, onBack }) {
  const verse = quran.verses[v];
  return (
    <header className="vcard__head">
      {onBack && (
        <button type="button" className="vcard__btn" onClick={onBack} aria-label={tr('رجوع')}>
          <Icon d="M9 6l6 6-6 6" className="flip-ltr" />
        </button>
      )}
      <div className="vcard__title">
        <h2>{title}</h2>
        <span>
          {suraName(quran, verse.s)}: {toArabicDigits(verse.a)}
        </span>
      </div>
      <div className="vcard__buttons">
        {children}
        <button type="button" className="vcard__btn" onClick={onClose} aria-label={tr('إغلاق')}>
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </header>
  );
}

function CopyButton({ onCopy }) {
  return (
    <button type="button" className="vcard__btn" onClick={onCopy} aria-label={tr('نسخ')}>
      <CopyIcon />
    </button>
  );
}

// «مشاركة» (٢٠٢٦-١١-٢٢، «المشاركة» الجلسة ١): صور فيها الآية ومحتوى البطاقة، بمعاينة قبل المشاركة
function ShareButton({ onShare }) {
  return (
    <button type="button" className="vcard__btn" onClick={onShare} aria-label={tr('مشاركة')}>
      <ShareIcon />
    </button>
  );
}

// يُحمل الرسم عند أول مشاركة وحدها
const buildImages = (spec, warsh) => import('../lib/shareImage.js').then((m) => m.buildShareImages(spec, { warsh }));

// بطاقة التفسير/المعاني/العمل للآية وحدها، أعلى الشاشة
function DetailCard({ quran, v, kind, onClose, onBack, onToast }) {
  const idx = memoIndex(quran);
  // التفسير (٢٠٢٦-١١-١٤، كان المختصر ثم الميسر معًا): تفسير واحد هو المختار في صفحات المحتوى،
  // يُبدل من القائمة أعلى البطاقة، والاختيار نفسه يتبعه الموضعان
  const [source, setSource] = useTafsirSource();
  const [tafsirs, setTafsirs] = useState({});
  const [failed, setFailed] = useState(false);
  const [fawaid, fawaidFailed] = useFawaid();

  useEffect(() => {
    if (kind !== 'tafsir' || tafsirs[source]) return undefined;
    let alive = true;
    setFailed(false);
    loadTafsir(source).then(
      (t) => alive && setTafsirs((d) => ({ ...d, [source]: t })),
      () => alive && setFailed(true)
    );
    return () => {
      alive = false;
    };
  }, [kind, source, tafsirs]);

  let title;
  let body;
  let plain = '';
  // محتوى صور المشاركة (shareContent.js): مع كل محتوى يُنسخ
  let share = null;
  const [sharing, setSharing] = useState(false);
  // «تسميع المعاني» (٢٠٢٦-١٢-٠٩): وضع تسميع معاني كلمات هذه الآية، فوق البطاقة
  const [reciting, setReciting] = useState(false);

  if (kind === 'tafsir') {
    title = tr('التفسير');
    const t = tafsirs[source];
    const text = t ? shownTafsirText(source, t, quran, v) : '';
    const name = tafsirInfo(source).title;
    // نسخ التفسير وحده بفقراته، بلا الآية ولا اسم كتابه (٢٠٢٦-١١-١٤، بطلب صاحب المشروع: للآية مربع
    // «نسخ» خاص بها، والمشاركة مؤجلة إلى الملاحظات) — بزر النسخ في رأس البطاقة كالمعاني والعمل
    plain = text ? paragraphs(text).join('\n') : '';
    // صور المشاركة عربية، فلا تُتاح للتفسير المترجم (المختصر الإنجليزي) بعدُ
    if (text && !tafsirInfo(source).lang) share = { units: tafsirUnits(text), credit: name };
    let content;
    if (failed) content = <p className="study__note">{tr('تعذر تحميل التفسير. يُحمل مرة واحدة، ويحتاج لذلك اتصالًا بالإنترنت.')}</p>;
    else if (!t) content = <p className="study__note">{tr('جارٍ تحميل التفسير…')}</p>;
    // فقرات بخط فاصل والآيات المقتبسة بلون التطبيق كصفحات المحتوى (٢٠٢٦-١١-١٦، بطلب صاحب المشروع)
    else content = <TafsirBody text={text} source={source} />;
    body = (
      <>
        <div className="vcard__source">
          <TafsirPicker value={source} onChange={setSource} align="start" onToast={onToast} />
        </div>
        {/* التفسير المترجم آليًا يُوسم بذلك («اللغات» الجلسة ٣أ) */}
        {tafsirInfo(source).mt && <p className="study__mt">{tr('ترجمة آلية')}</p>}
        <div className="vcard__tafsir" lang={tafsirInfo(source).lang ?? 'ar'}>{content}</div>
        <p className="vcard__credit">{tr(name)}</p>
      </>
    );
  } else if (kind === 'meanings') {
    title = tr('معاني الكلمات');
    const words = idx.meaningsOf.get(v) ?? [];
    if (!idx.meaningsCovered[v]) body = <p className="vcard__empty">{tr(UNAVAILABLE)}</p>;
    else if (!words.length) body = <p className="vcard__empty">{tr(NO_MEANINGS)}</p>;
    else {
      body = (
        <>
          <button type="button" className="vcard__recite" onClick={() => setReciting(true)}>
            <ReciteIcon />
            {tr('تسميع المعاني')}
          </button>
          <table className="study__words" lang="ar">
            <tbody>
              {words.map((w, i) => (
                <tr key={i}>
                  <th scope="row">{w.mushaf ?? w.word}</th>
                  <td>{w.meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      );
      plain = words.map((w) => `${w.mushaf ?? w.word}: ${w.meaning}`).join('\n');
      share = { units: meaningUnits(words) };
    }
  } else if (kind === 'fawaid') {
    // فوائد الآية وحدها بلا نص الآية، ونسخها كلها بزر النسخ في رأس البطاقة
    title = tr('الفوائد');
    // ما يخص الآية وحده، بلا الفوائد العامة عن السورة (بطلب صاحب المشروع ٢٠٢٦-١١-٢٢)
    const list = fawaid ? fawaidIn(quran, fawaid, [v], { own: true }) : [];
    if (fawaidFailed) body = <p className="vcard__empty">{tr('تعذر تحميل الفوائد.')}</p>;
    else if (!fawaid) body = <p className="study__note">{tr('جارٍ تحميل الفوائد…')}</p>;
    else if (!list.length) body = <p className="vcard__empty">{tr(NO_FAWAID_VERSE)}</p>;
    else {
      body = (
        <div className="vcard__fawaid" lang="ar">
          {list.map((f) => (
            <FaidaBody key={f.id} f={f} />
          ))}
        </div>
      );
      plain = list.map(faidaPlain).join('\n\n');
      share = { units: fawaidUnits(list) };
    }
  } else {
    title = tr('العمل بالآيات');
    const list = idx.actionsOf.get(v) ?? [];
    if (idx.sectionOf.a[v] < 0) body = <p className="vcard__empty">{tr(UNAVAILABLE)}</p>;
    else if (!list.length) body = <p className="vcard__empty">{tr(NO_ACTIONS)}</p>;
    else {
      body = list.map((i) => (
        <div key={i} className="vcard__action" lang="ar">
          <p>
            <QuotedText text={idx.actions[i].t} open="﴿" close="﴾" keepMarks />
          </p>
          <span className="study__ref">{verseLabel(quran, idx.actions[i].v)}</span>
        </div>
      ));
      plain = list.map((i) => `• ${idx.actions[i].t}`).join('\n');
      share = { units: actionUnits(quran, list.map((i) => idx.actions[i])) };
    }
  }

  // المعاني والعمل: المحتوى وحده بلا الآية (٢٠٢٦-١١-١٤)، وللآية مربع «نسخ» خاص بها
  const copy = async () => onToast((await copyText(plain)) ? tr('نُسخ النص') : tr('تعذر النسخ'));

  return (
    <>
    <section className="vcard" role="dialog" aria-label={title}>
      <CardHead quran={quran} v={v} title={title} onClose={onClose} onBack={onBack}>
        {plain && share && <ShareButton onShare={() => setSharing(true)} />}
        {plain && <CopyButton onCopy={copy} />}
      </CardHead>
      <div className="vcard__body">
        <div className="vcard__content">{body}</div>
      </div>
    </section>
      {/* خارج البطاقة: حركة ظهورها (transform) تجعل الموضع الثابت نسبةً إليها */}
      {sharing && share && (
        <ShareImages
          build={() => buildImages(cardSpec(quran, v, kind, share), isWarsh(quran))}
          name={`quran-alsalaf-${kind}-${quran.verses[v].s}-${quran.verses[v].a}`}
          onClose={() => setSharing(false)}
          onToast={onToast}
        />
      )}
      {reciting && <MeaningsRecite quran={quran} verses={[v]} onClose={() => setReciting(false)} />}
    </>
  );
}

// ملاحظة الآية: تُكتب وتُعدل، وتُحفظ عند الحفظ أو الإغلاق؛ وتُحذف بزرها أو بتفريغها
// والرجوع إلى المربعات يحفظها أولًا كالإغلاق
// بطاقة الملاحظة (٢٠٢٦-١١-١٥، «تطوير الملاحظات»): زر «إدراج الآية» يُظهر الآية بخط المصحف وتشكيله في
// مستطيل منفصل في أول الملاحظة (لا يُكتب قبله ولا بعده، وزر ✕ في زاويته يزيله)، وتحته خانة التعليق.
// وزر «مشاركة» بدل النسخ: الآية إن أُدرجت ثم التعليق ثم اسم التطبيق ورابطه؛ والنسخ بتحديد النص يدويًا.
// وحذف الملاحظة بزر الحذف وحده يزيل التعليق والآية معًا.
// والملاحظة محفوظة بترقيم حفص (٢٠٢٦-١١-١٥): key آية حفص التي تُكتب بها (في ورش «الأصلية» لآيته، أو ما اختير من
// القائمة اليمنى)، وما على آيات حفص الأخرى المقابلة لآية ورش من ملاحظات يظهر تحتها للقراءة
function NoteCard({ quran, v, noteKey, onClose, onBack, onToast, saveRef }) {
  const key = noteKey ?? hafsKey(quran, v);
  const others = hafsOf(quran, v)
    .filter((h) => h !== key)
    .map((h) => ({ h, note: noteOf(readNotes(), h) }))
    .filter((x) => x.note);
  const initial = noteOf(readNotes(), key);
  const [text, setText] = useState(() => initial?.text ?? '');
  const [withVerse, setWithVerse] = useState(() => initial?.verse ?? false);
  // الباقي من الآية المُدرجة؛ null: أُدرجت قبل ٢٠٢٧-٠١-٠٢ فتُعرض كاملة بالمصحف المعروض حتى يُحذف منها
  const [quote, setQuote] = useState(() => (initial?.quote != null ? { text: initial.quote, warsh: Boolean(initial.warsh) } : null));
  const shownQuote = quote ?? { text: versePlain(quran, v), warsh: isWarsh(quran) };
  const noteNow = () => ({ text, verse: withVerse, ...(withVerse && quote && { quote: quote.text }) });
  const existed = useRef(Boolean(initial));
  const area = useRef(null);
  const quoteArea = useRef(null);
  const keep = () => {
    const before = noteOf(readNotes(), key);
    const next = noteNow();
    if (text !== (before?.text ?? '') || withVerse !== (before?.verse ?? false) || next.quote !== before?.quote)
      setNote(key, text, withVerse, next.quote, quote?.warsh);
  };
  // خانة الآية بطول نصها (وبعد وصول خط المصحف)
  useLayoutEffect(() => {
    const fit = () => {
      const el = quoteArea.current;
      if (!el) return;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    };
    fit();
    document.fonts?.ready.then(fit);
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [withVerse, shownQuote.text]);
  const editQuote = (e) => {
    const el = e.target;
    // القوسان ﴿ ﴾ حول الآية ليسا من نصها، فلا يُحذفان وحدهما
    const next = trimQuote(shownQuote.text, el.value.replace(/[﴿﴾]/g, ''), el.selectionStart - (el.value.startsWith('﴿') ? 1 : 0));
    if (!next.text) {
      setWithVerse(false);
      setQuote(null);
      area.current?.focus();
      return;
    }
    if (next.text !== shownQuote.text) setQuote({ ...shownQuote, text: next.text });
    requestAnimationFrame(() => el.setSelectionRange(next.caret + 1, next.caret + 1));
  };
  const save = () => {
    keep();
    onClose();
  };
  if (saveRef) saveRef.current = save;
  const remove = () => {
    setNote(key, '');
    onToast(tr('حُذفت الملاحظة'));
    onClose();
  };
  const share = async () => {
    keep();
    const result = await shareText(noteShareText(quran, v, noteNow()));
    if (result === 'copied') onToast(tr('نُسخت الملاحظة'));
    else if (result === 'failed') onToast(tr('تعذرت المشاركة'));
  };
  const insertVerse = () => {
    setQuote({ text: versePlain(quran, v), warsh: isWarsh(quran) });
    setWithVerse(true);
    area.current?.focus();
  };
  return (
    <section className="vcard vcard--note" role="dialog" aria-label={tr('ملاحظة')}>
      <CardHead
        quran={quran}
        v={v}
        title={tr('ملاحظة')}
        onClose={save}
        onBack={() => {
          keep();
          onBack();
        }}
      >
        {(withVerse || text.trim()) && (
          <button type="button" className="vcard__btn" onClick={share} aria-label={tr('مشاركة')}>
            <ShareIcon />
          </button>
        )}
        {existed.current && (
          <button type="button" className="vcard__btn" onClick={remove} aria-label={tr('حذف الملاحظة')}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </CardHead>
      <div className="vnote">
        {!withVerse && (
          <button type="button" className="vnote__insert" onClick={insertVerse}>
            <Icon d="M12 5v14M5 12h14" />
            {tr('إدراج الآية')}
          </button>
        )}
        <div className="vnote__editor">
          {withVerse && (
            <textarea
              ref={quoteArea}
              className={`vnote__quote${shownQuote.warsh ? ' vnote__quote--warsh' : ''}`}
              value={`﴿${shownQuote.text}﴾`}
              onChange={editQuote}
              aria-label={tr('الآية المُدرجة')}
              lang="ar"
              dir="rtl"
              rows={1}
              spellCheck={false}
              autoCorrect="off"
            />
          )}
          <textarea
            ref={area}
            className="vcard__textarea"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={withVerse ? tr('اكتب تعليقك على الآية…') : tr('اكتب ملاحظتك على هذه الآية…')}
            aria-label={tr('نص الملاحظة')}
            autoFocus
          />
        </div>
        {others.map(({ h, note }) => (
          <div key={h} className="vnote__other">
            <span>{tr('ملاحظة أخرى على هذه الآية')}</span>
            {note.text.trim() ? <p>{note.text}</p> : <p className="vnote__otherVerse">{tr('الآية مُدرجة')}</p>}
          </div>
        ))}
      </div>
      <button type="button" className="vcard__save" onClick={save}>
        {tr('حفظ')}
      </button>
    </section>
  );
}

