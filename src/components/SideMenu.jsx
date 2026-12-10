import { useEffect, useMemo, useRef, useState } from 'react';
import { juzName, suraMeaning, suraTitle, toArabicDigits } from '../data/quran.js';
import { t } from '../lib/i18n.js';
import { AYAT, countNoun } from '../lib/count.js';
import { noteShareText, verseLabel } from '../lib/study.js';
import { bookmarkName, noteOf, removeBookmark, setNote, shareText, unplaceBookmark, updateBookmark, useUserData } from '../lib/userdata.js';
import BookmarkForm, { bookmarkMeta } from './BookmarkForm.jsx';
import KhatmaTab from './KhatmaTab.jsx';
import { ShareIcon } from './StudySheet.jsx';
import './SideMenu.css';
import { useLayer } from '../lib/layers.js';
import { divisionName, divisions, juzStarts, perHizb, rubOpening } from '../lib/rubs.js';
import { isWarsh } from '../lib/riwayah.js';
import { hafsOf, shownBookmarks, shownOf } from '../lib/verseMap.js';

/*
  القائمة الجانبية (الفصل ٧): صفحة كاملة تنزلق من اليمين (أيقونتها في الشريط العلوي هناك)،
  بأربعة تبويبات في شريط أسفلها (٢٠٢٦-١١-١٢، كان أعلاها): الختمة، السور (فهرس)، العلامات المرجعية،
  الملاحظات (بترتيب ورودها في المصحف). وتُفتح على آخر تبويب استعمله المستخدم.
  الضغط على سورة أو علامة ينقل مباشرة إلى موضعها ويُغلق القائمة.
  وفي أعلى تبويب السور (٢٠٢٦-١١-١٣) شريط «السور · الأجزاء · الأرباع»، يُفتح دائمًا على السور. وفي ورش
  (٢٠٢٦-١١-١٦) «الأثمان» بدل «الأرباع»: مطبوعه مقسوم أثمانًا (src/lib/rubs.js).
*/
const indexesOf = (warsh) => [
  { id: 'suras', name: 'السور' },
  { id: 'juz', name: 'الأجزاء' },
  { id: 'rubs', name: warsh ? 'الأثمان' : 'الأرباع' },
];
// رمز القسم في دائرته: رقم الحزب لأوله، ثم ¼ ½ ¾ للأرباع، أو ⅛ ¼ ⅜ … للأثمان
const RUB_SIGNS = ['', '¼', '½', '¾'];
const THUMN_SIGNS = ['', '⅛', '¼', '⅜', '½', '⅝', '¾', '⅞'];
const TAB_KEY = 'hq.sideTab';
const TABS = [
  { id: 'khatma', name: 'الختمة', icon: 'M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5M12 6.5c2-1.5 5-2 8-1.5v13c-3-.5-6 0-8 1.5M12 6.5v13' },
  { id: 'suras', name: 'السور', icon: 'M5 6.5h14M5 12h14M5 17.5h14' },
  { id: 'bookmarks', name: 'العلامات', icon: 'M7 4.5h10v15l-5-3.6-5 3.6v-15Z' },
  { id: 'notes', name: 'الملاحظات', icon: 'M5 19h3.5L18.5 9a2.1 2.1 0 0 0-3-3L5.5 16v3ZM13.5 8l3 3' },
];
const readTab = () => {
  try {
    const t = localStorage.getItem(TAB_KEY);
    return TABS.some((x) => x.id === t) ? t : 'suras';
  } catch {
    return 'suras';
  }
};

export default function SideMenu({ quran, hafs, open, onGoto, onClose, onReadWird, onHifz, onTadabbur, onHifzTadabbur, onEditNote, onToast, tabRequest }) {
  const [tab, setTabState] = useState(readTab);
  const setTab = (t) => {
    setTabState(t);
    try {
      localStorage.setItem(TAB_KEY, t);
    } catch {
      // بلا تخزين: يبقى في هذه الجلسة
    }
  };
  // فتح تبويب بعينه من خارج القائمة (الضغط على إشعار تذكير ختمة الحفظ): { tab, at }
  useEffect(() => {
    if (tabRequest) setTab(tabRequest.tab);
  }, [tabRequest]);
  useLayer(onClose, open);
  // فهرس تبويب السور: السور أو الأجزاء أو الأرباع، ويرجع إلى السور كلما فُتحت القائمة
  const [index, setIndex] = useState('suras');
  const bodyRef = useRef(null);
  useEffect(() => {
    if (open) setIndex('suras');
  }, [open]);
  const pickIndex = (id) => {
    setIndex(id);
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  };
  const juzs = useMemo(() => (quran ? juzStarts(quran) : []), [quran]);
  const user = useUserData();
  // الملاحظات مرتبة بترتيب الآيات في المصحف لا بوقت إضافتها. وهي محفوظة بترقيم حفص (key)، وتُعرض بآيات
  // المصحف المعروض المقابلة لها (vs؛ في ورش قد تقابل آيةُ حفص آيتين)
  const noteEntries = useMemo(
    () =>
      Object.keys(user.notes ?? {})
        .map((h) => ({ key: Number(h), vs: shownOf(quran, Number(h)), note: noteOf(user.notes, h) }))
        .filter((x) => x.note && x.vs.length)
        .map((x) => ({ ...x, v: x.vs[0] }))
        .sort((a, b) => a.v - b.v || a.key - b.key),
    [user.notes, quran]
  );
  // العلامات بترتيب إنشائها؛ والضغط على إحداها يدخل فيها: آياتها وإعداداتها (٢٠٢٦-١١-١٤). وآياتها بترقيم المصحف المعروض
  const bookmarks = useMemo(() => shownBookmarks(quran, user.bookmarks ?? []), [quran, user.bookmarks]);
  const [openMark, setOpenMark] = useState(null);
  const opened = bookmarks.find((b) => b.id === openMark);
  useEffect(() => {
    if (!open) setOpenMark(null);
  }, [open]);

  // مصحف ورش: فهرسه الأثمان (٢٠٢٦-١١-١٦)، ١٦ في كل جزء
  const warsh = isWarsh(quran);
  const per = perHizb(quran);
  const signs = per === 8 ? THUMN_SIGNS : RUB_SIGNS;

  const goto = (v) => {
    onGoto(quran.verses[v].p);
    onClose();
  };

  return (
    <div className={`sidemenu${open ? ' sidemenu--open' : ''}`} aria-hidden={!open} inert={open ? undefined : ''}>
      <div className="sidemenu__backdrop" onClick={onClose} />
      <section className="sidemenu__card" role="dialog" aria-modal="true" aria-label={t('القائمة')}>
        <header className="sidemenu__head">
          <h2>{t('القائمة')}</h2>
          <button className="sidemenu__close" type="button" onClick={onClose} aria-label={t('إغلاق')}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <div className="sidemenu__body" ref={bodyRef}>
          {tab === 'khatma' && <KhatmaTab quran={quran} hafs={hafs ?? quran} onRead={onReadWird} onHifz={onHifz} onTadabbur={onTadabbur} onHifzTadabbur={onHifzTadabbur} onToast={onToast} />}

          {tab === 'suras' && (
            <>
              <div className="sidemenu__index" role="radiogroup" aria-label={t('الفهرس')}>
                {indexesOf(warsh).map((x) => (
                  <button key={x.id} type="button" role="radio" aria-checked={index === x.id} onClick={() => pickIndex(x.id)}>
                    {t(x.name)}
                  </button>
                ))}
              </div>

              {index === 'suras' && (
                <ul className="sidemenu__suras">
                  {quran.suras.map((s) => (
                    <li key={s.n}>
                      <button type="button" onClick={() => goto(quran.verses.findIndex((v) => v.s === s.n))}>
                        <span className="sidemenu__suraNum">{toArabicDigits(s.n)}</span>
                        <span className="sidemenu__suraName">
                          {suraTitle(quran, s.n)}
                          {suraMeaning(s.n) && <small>{suraMeaning(s.n)}</small>}
                        </span>
                        <span className="sidemenu__suraMeta">{toArabicDigits(s.count)} {countNoun(s.count, AYAT)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {index === 'juz' && (
                <ul className="sidemenu__suras sidemenu__juzs">
                  {juzs.map((v, i) => (
                    <li key={i}>
                      <button type="button" onClick={() => goto(v)}>
                        <span className="sidemenu__suraNum">{toArabicDigits(i + 1)}</span>
                        <span className="sidemenu__suraName">
                          {juzName(i + 1)}
                          <small>{verseLabel(quran, [v])}</small>
                        </span>
                        <span className="sidemenu__suraMeta">{t('صفحة {n}', { n: toArabicDigits(quran.verses[v].p) })}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {index === 'rubs' &&
                juzs.map((_, j) => (
                  <section key={j} className="sidemenu__rubGroup" aria-label={juzName(j + 1)}>
                    <h3 className="sidemenu__rubJuz">{juzName(j + 1)}</h3>
                    <ul className="sidemenu__suras sidemenu__rubs">
                      {divisions(quran).slice(j * per * 2, (j + 1) * per * 2).map((v, k) => {
                        const i = j * per * 2 + k;
                        return (
                          <li key={i}>
                            <button type="button" onClick={() => goto(v)}>
                              <span className={`sidemenu__suraNum${i % per ? ' sidemenu__rubSign' : ''}`}>
                                {i % per ? signs[i % per] : toArabicDigits(i / per + 1)}
                              </span>
                              <span className="sidemenu__suraName">
                                {divisionName(quran, i)}
                                <small>{rubOpening(quran, i)}</small>
                              </span>
                              <span className="sidemenu__suraMeta">{t('صفحة {n}', { n: toArabicDigits(quran.verses[v].p) })}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
            </>
          )}

          {tab === 'notes' &&
            (noteEntries.length ? (
              <ul className="sidemenu__list">
                {noteEntries.map(({ key, vs, v, note }) => (
                  <NoteRow
                    key={key}
                    quran={quran}
                    vs={vs}
                    noteKey={key}
                    note={note}
                    onGoto={() => goto(v)}
                    onEdit={() => {
                      onClose();
                      onEditNote(v, key);
                    }}
                    onToast={onToast}
                  />
                ))}
              </ul>
            ) : (
              <p className="sidemenu__empty">{t('لا توجد ملاحظات بعد. اضغط ضغطًا مطوّلًا على أي آية لإضافة واحدة.')}</p>
            ))}

          {tab === 'bookmarks' &&
            (opened ? (
              <BookmarkDetail quran={quran} b={opened} onBack={() => setOpenMark(null)} onGoto={goto} />
            ) : bookmarks.length ? (
              <ul className="sidemenu__list">
                {bookmarks.map((b) => (
                  <li key={b.id} className="sidemenu__row">
                    <button type="button" className="sidemenu__rowMain" onClick={() => setOpenMark(b.id)}>
                      <span className="sidemenu__dot" style={{ background: b.color }} />
                      <span className="sidemenu__rowLabel">{bookmarkName(b)}</span>
                      <span className="sidemenu__rowText">{bookmarkMeta(quran, b)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="sidemenu__empty">{t('لا توجد علامات مرجعية بعد. اضغط ضغطًا مطوّلًا على آية ثم «علامة».')}</p>
            ))}
        </div>

        {/* شريط التبويبات أسفل القائمة (بطلب صاحب المشروع)، فيُبدَّل بينها بالإبهام */}
        <nav className="sidemenu__tabs" role="tablist" aria-label={t('أقسام القائمة')}>
          {TABS.map((x) => (
            <button key={x.id} type="button" role="tab" aria-selected={tab === x.id} onClick={() => setTab(x.id)}>
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d={x.icon} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>{t(x.name)}</span>
            </button>
          ))}
        </nav>
      </section>
    </div>
  );
}

// صفّ ملاحظة: يُنقل بالضغط على نصّها، وتُعدَّل بزرّ القلم وتُحذف بزرّ السلة
// سطر الملاحظة (٢٠٢٦-١١-١٥، «تطوير الملاحظات»): اسم الآية وبداية التعليق، وعلامة «الآية مُدرجة» إن
// أُدرجت، ثم مشاركة وتعديل وحذف. والتعديل يفتح بطاقة الملاحظة نفسها (بدل خانة داخل القائمة)
// vs: آيات المصحف المعروض المقابلة لآية الملاحظة (واحدة، أو اثنتان في ورش حيث تنقسم آية حفص)، noteKey: آية حفص
function NoteRow({ quran, vs, noteKey, note, onGoto, onEdit, onToast }) {
  const share = async () => {
    const result = await shareText(noteShareText(quran, vs, note));
    if (result === 'copied') onToast(t('نُسخت الملاحظة'));
    else if (result === 'failed') onToast(t('تعذّرت المشاركة'));
  };
  return (
    <li className="sidemenu__row">
      <button type="button" className="sidemenu__rowMain" onClick={onGoto}>
        <span className="sidemenu__rowLabel">
          {verseLabel(quran, vs)}
          {note.verse && <span className="sidemenu__withVerse">{t('الآية مُدرجة')}</span>}
        </span>
        {note.text.trim() && <span className="sidemenu__rowText">{note.text}</span>}
      </button>
      <div className="sidemenu__rowActions">
        <button type="button" aria-label={t('مشاركة الملاحظة')} onClick={share}>
          <ShareIcon />
        </button>
        <button type="button" aria-label={t('تعديل الملاحظة')} onClick={onEdit}>
          <PencilIcon />
        </button>
        <button type="button" aria-label={t('حذف الملاحظة')} onClick={() => setNote(noteKey, '')}>
          <TrashIcon />
        </button>
      </div>
    </li>
  );
}

// داخل العلامة (٢٠٢٦-١١-١٤): اسمها ولونها، وزرّ إعداداتها (الاسم واللون والنوع والحذف)، ثم آياتها
// بترتيب المصحف: الضغط على الآية ينقل إليها، وزرّ ✕ يزيلها من العلامة بعد تأكيد (بطلب صاحب المشروع)
function BookmarkDetail({ quran, b, onBack, onGoto }) {
  const [settings, setSettings] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [unplacing, setUnplacing] = useState(null);
  const verses = useMemo(() => b.verses.map((x) => x.v).sort((x, y) => x - y), [b.verses]);

  const save = (values) => {
    // تحويل المتعددة إلى متنقّلة وفيها أكثر من آية: تأكيد، ثم تبقى آخر آية وُضعت وحدها
    if (!values.multi && b.multi && b.verses.length > 1 && confirm?.kind !== 'single') {
      setConfirm({ kind: 'single', values });
      return;
    }
    updateBookmark(b.id, values);
    setConfirm(null);
    setSettings(false);
  };
  // حذف العلامة كلها بتأكيد دائمًا، ولو كانت بلا آيات
  const remove = () => {
    if (confirm?.kind !== 'delete') {
      setConfirm({ kind: 'delete' });
      return;
    }
    removeBookmark(b.id);
    onBack();
  };

  return (
    <div className="bmdetail">
      <header className="bmdetail__head">
        <button type="button" className="bmdetail__icon" aria-label={t('رجوع إلى العلامات')} onClick={onBack}>
          <svg className="flip-ltr" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <span className="sidemenu__dot" style={{ background: b.color }} />
        <h3 className="bmdetail__name">
          {bookmarkName(b)}
          <small>{bookmarkMeta(quran, b)}</small>
        </h3>
        <button
          type="button"
          className="bmdetail__icon"
          aria-label={t('إعدادات العلامة')}
          aria-expanded={settings}
          onClick={() => (setSettings((x) => !x), setConfirm(null))}
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            <circle cx="16" cy="7" r="2" stroke="currentColor" strokeWidth="1.7" />
            <circle cx="10" cy="17" r="2" stroke="currentColor" strokeWidth="1.7" />
          </svg>
        </button>
      </header>

      {settings && (
        <section className="bmdetail__settings" aria-label={t('إعدادات العلامة')}>
          <BookmarkForm key={b.id} initial={b} submitLabel={t('حفظ')} onSubmit={save} onCancel={() => (setSettings(false), setConfirm(null))}>
            {confirm?.kind === 'single' && (
              <p className="bmdetail__confirm" role="alert">
                {t('ستصير العلامة متنقّلة، فتبقى آخر آية وُضعت عليها وحدها وتُزال {n} من آياتها. اضغط «حفظ» مرة أخرى للتأكيد.', {
                  n: toArabicDigits(b.verses.length - 1),
                })}
              </p>
            )}
          </BookmarkForm>
          <div className="bmdetail__danger">
            {confirm?.kind === 'delete' ? (
              <>
                <span>{b.verses.length ? t('حذف العلامة وكل آياتها؟') : t('حذف العلامة؟')}</span>
                <button type="button" className="bmdetail__link bmdetail__link--danger" onClick={remove}>
                  {t('نعم، احذفها')}
                </button>
                <button type="button" className="bmdetail__link" onClick={() => setConfirm(null)}>
                  {t('لا')}
                </button>
              </>
            ) : (
              <button type="button" className="bmdetail__link bmdetail__link--danger" onClick={remove}>
                {t('حذف العلامة')}
              </button>
            )}
          </div>
        </section>
      )}

      {verses.length ? (
        <ul className="sidemenu__list">
          {verses.map((v) => (
            <li key={v} className={`sidemenu__row${unplacing === v ? ' sidemenu__row--ask' : ''}`}>
              <button type="button" className="sidemenu__rowMain" onClick={() => onGoto(v)}>
                <span className="sidemenu__rowLabel">{verseLabel(quran, [v])}</span>
                <span className="sidemenu__rowText" lang="ar" dir="rtl">{quran.verses[v].t}</span>
              </button>
              <div className="sidemenu__rowActions">
                <button type="button" aria-label={t('إزالة {v} من العلامة', { v: verseLabel(quran, [v]) })} onClick={() => setUnplacing(v)}>
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
              {unplacing === v && (
                <div className="bmdetail__ask" role="alert">
                  <span>{t('إزالة {v} من العلامة؟', { v: verseLabel(quran, [v]) })}</span>
                  <button
                    type="button"
                    className="bmdetail__link bmdetail__link--danger"
                    onClick={() => {
                      // العلامة محفوظة بترقيم حفص: تُزال عن كل ما يقابل الآية
                      for (const h of hafsOf(quran, v)) unplaceBookmark(b.id, h);
                      setUnplacing(null);
                    }}
                  >
                    {t('نعم، أزلها')}
                  </button>
                  <button type="button" className="bmdetail__link" onClick={() => setUnplacing(null)}>
                    {t('لا')}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="sidemenu__empty">{t('لا آيات في هذه العلامة. اضغط ضغطًا مطوّلًا على آية ثم «علامة» لتضعها عليها.')}</p>
      )}
    </div>
  );
}

function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 19h3.5L18.5 9a2.1 2.1 0 0 0-3-3L5.5 16v3ZM13.5 8l3 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
