// صيغ النسخ والتسميات (src/lib/study.js)، والنسخ إلى الحافظة وبديله (src/lib/userdata.js)،
// وتناوب مقررات الأسابيع (src/lib/weeks.js)، والقرّاء (src/lib/reciters.js)
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  copyContent,
  tafsirBlocks,
  TAFSIR_SOURCES,
  copyVerse,
  copyVerses,
  muyassarPlain,
  pageVerses,
  paragraphs,
  tafsirInfo,
  tafsirText,
  verseLabel,
  versePlain,
  actionsInRange,
  memoIndex,
  noteShareText,
  APP_SIGNATURE,
} from '../../src/lib/study.js';
import { copyText, shareText } from '../../src/lib/userdata.js';
import { weekMap } from '../../src/lib/weeks.js';
import { RECITERS, ayahUrl, groupReciters, reciterById, reciterTitle, covers } from '../../src/lib/reciters.js';

const quran = {
  ...JSON.parse(readFileSync('public/data/quran.json', 'utf8')),
  memos: JSON.parse(readFileSync('public/data/memos.json', 'utf8')),
};
const v = (s, a) => quran.verses.findIndex((x) => x.s === s && x.a === a);

describe('صيغ النسخ', () => {
  it('الآية بلا علامتها الخاصة بخط المصحف', () => {
    const t = quran.verses[v(1, 2)].t;
    expect(versePlain(quran, v(1, 2))).toBe(t.slice(0, -1).join(' '));
    expect(versePlain(quran, v(1, 2))).not.toContain(t.at(-1));
  });

  it('آية واحدة: ﴿…﴾ [السورة: رقم]', () => {
    expect(copyVerse(quran, v(2, 255))).toBe(`﴿${versePlain(quran, v(2, 255))}﴾ [البقرة: ٢٥٥]`);
  });

  it('مقدار: أرقام الآيات بين قوسين، ومرجع لكل سورة، وسطر فارغ بين السورتين', () => {
    const text = copyVerses(quran, [v(1, 6), v(1, 7), v(2, 1)]);
    const [a, b] = text.split('\n\n');
    expect(a).toMatch(/^﴿.+ \(٦\) .+ \(٧\)﴾ \[الفاتحة: ٦–٧\]$/);
    expect(b).toMatch(/^﴿الٓمٓ \(١\)﴾ \[البقرة: ١\]$/);
  });

  it('نسخ المحتوى: العنوان، ثم كل آية ومحتواها بالتناوب', () => {
    const text = copyContent(quran, 'التفسير الميسّر', [
      { verses: [v(1, 2)], text: 'تفسير ٢' },
      { verses: [v(1, 3)], text: 'تفسير ٣' },
    ]);
    expect(text).toBe(`التفسير الميسّر\n\n${copyVerse(quran, v(1, 2))}\nتفسير ٢\n\n${copyVerse(quran, v(1, 3))}\nتفسير ٣`);
  });

  it('نسخ المحتوى: الكتل المتتالية بالآيات نفسها تُجمع تحتها، وأكثر من آية بصيغة المقدار', () => {
    const vs = [v(1, 6), v(1, 7)];
    const text = copyContent(quran, 'العمل بالآيات', [
      { verses: vs, text: '• أ' },
      { verses: vs, text: '• ب' },
      { verses: [v(1, 7)], text: '• ج' },
    ]);
    expect(text).toBe(`العمل بالآيات\n\n${copyVerses(quran, vs)}\n• أ\n• ب\n\n${copyVerse(quran, v(1, 7))}\n• ج`);
  });

  it('كتل التفسير: الآيات المتتالية ذات التفسير الواحد تُجمع، ولا يتكرر التفسير', () => {
    const texts = { 1: 'أ', 2: 'ب', 3: 'ب', 4: 'ج', 5: 'ب' };
    expect(tafsirBlocks([1, 2, 3, 4, 5], (x) => texts[x])).toEqual([
      { verses: [1], text: 'أ' },
      { verses: [2, 3], text: 'ب' },
      { verses: [4], text: 'ج' },
      { verses: [5], text: 'ب' },
    ]);
  });

  it('كتل التفسير: الآية بلا كلام خاص (السعدي) مع التي قبلها، أو التي بعدها إن كانت أول المقدار', () => {
    const texts = { 1: '', 2: 'أ', 3: '', 4: 'ب' };
    expect(tafsirBlocks([1, 2, 3, 4], (x) => texts[x])).toEqual([
      { verses: [1, 2, 3], text: 'أ' },
      { verses: [4], text: 'ب' },
    ]);
  });

  it('تسمية المقدار', () => {
    expect(verseLabel(quran, [v(2, 3)])).toBe('البقرة ٣');
    expect(verseLabel(quran, [v(2, 3), v(2, 5)])).toBe('البقرة ٣–٥');
    // آية واحدة بدايةً ونهاية: بلا «–»
    expect(verseLabel(quran, [v(2, 3), v(2, 3)])).toBe('البقرة ٣');
    expect(verseLabel(quran, [v(1, 7), v(2, 2)])).toBe('الفاتحة ٧ – البقرة ٢');
  });

  it('نص تفسير الآية بحسب مصدره، وآية السعدي التي لا كلام لها نص فارغ', () => {
    const my = { quote: ['A', 'B'], verses: ['قال Aالحمد للهB هنا'] };
    expect(tafsirText('muyassar', my, 0)).toBe('قال ﴿الحمد لله﴾ هنا');
    expect(tafsirText('mukhtasar', { verses: ['نص'] }, 0)).toBe('نص');
    expect(tafsirText('saadi', { verses: ['أ\nب', ''] }, 0)).toBe('أ\nب');
    expect(tafsirText('saadi', { verses: ['أ\nب', ''] }, 1)).toBe('');
  });

  it('فقرات التفسير: سطر جديد عند نهاية جملة بعد نحو ٢٦٠ حرفًا، وعند البنود المرقّمة، والنص نفسه لا يتغير', () => {
    const s = (n, end = '.') => 'كلمة '.repeat(n).trim() + end;
    // قصير: فقرة واحدة
    expect(paragraphs(`${s(10)} ${s(10)}`)).toEqual([`${s(10)} ${s(10)}`]);
    // طويل: يُقطع عند أول نهاية جملة بعد الحد، لا قبله
    const long = `${s(60)} ${s(30)} ${s(30)}`;
    const ps = paragraphs(long);
    expect(ps).toEqual([`${s(60)}`, `${s(30)} ${s(30)}`]);
    expect(ps.join(' ')).toBe(long);
    // لا قطع داخل اقتباس الآية، ولا عند «...»
    const quoted = `${s(60, '')} ﴿آية. آية﴾ وبعدها... ثم ${s(5)}`;
    expect(paragraphs(quoted)).toEqual([quoted]);
    // البنود المرقّمة (المختصر)، وفقرات الأصل
    expect(paragraphs('وهي: 1 - (الله)؛ أي: المعبود. 2 - (الرحمن)؛ أي: ذو الرحمة.')).toEqual([
      'وهي:',
      '1 - (الله)؛ أي: المعبود.',
      '2 - (الرحمن)؛ أي: ذو الرحمة.',
    ]);
    expect(paragraphs('أ.\nب.')).toEqual(['أ.', 'ب.']);
    // الذيل القصير جدًّا يُضمّ إلى ما قبله
    expect(paragraphs(`${s(60)} ${s(3)}`)).toEqual([`${s(60)} ${s(3)}`]);
  });

  it('فقرات التفسير: سطر جديد عند انتقال المفسّر إلى جزء آخر من الآية (كتطبيق «آية»)، لا عند عزو بين معقوفين', () => {
    // السعدي في البقرة ٤ ثلاث فقرات كما في «آية»
    expect(paragraphs('ثم قال: ﴿والذين يؤمنون﴾ وهو القرآن. وقوله: ﴿وما أنزل من قبلك﴾ يشمل الكتب. ثم قال: ﴿وبالآخرة هم يوقنون﴾ والآخرة اسم.')).toEqual([
      'ثم قال: ﴿والذين يؤمنون﴾ وهو القرآن.',
      'وقوله: ﴿وما أنزل من قبلك﴾ يشمل الكتب.',
      'ثم قال: ﴿وبالآخرة هم يوقنون﴾ والآخرة اسم.',
    ]);
    // البغوي: «قوله تعالى (…)»، و«قوله عز وجل»
    expect(paragraphs('أي أصله. قوله تعالى (هن أم الكتاب) أي أصله. قوله عز وجل: ﴿وأخر﴾ أي.')).toEqual(['أي أصله.', 'قوله تعالى (هن أم الكتاب) أي أصله.', 'قوله عز وجل: ﴿وأخر﴾ أي.']);
    // لا يُقطع وسط جملة («كما قال ﴿…﴾»)، ولا عند «قوله» بلا آية بعده
    expect(paragraphs('كما قال: ﴿آية﴾ وقوله: ﴿آية﴾ معا. وقوله هذا حسن.')).toEqual(['كما قال: ﴿آية﴾ وقوله: ﴿آية﴾ معا. وقوله هذا حسن.']);
    // «[الأعلى: 1 - 5]» عزو آيات، لا بند مرقّم
    expect(paragraphs('كما قال ﴿سبح اسم ربك﴾ [الأعلى: 1 - 5] وكما قال الشاعر.')).toEqual(['كما قال ﴿سبح اسم ربك﴾ [الأعلى: 1 - 5] وكما قال الشاعر.']);
  });

  it('فقرات السعدي: لا فقرة تتجاوز نحو ١٣٠٠ حرف، ولا يضيع شيء من النص', () => {
    const SA = Array.from({ length: 114 }, (_, i) => JSON.parse(readFileSync(`public/data/tafsir/saadi/${i + 1}.json`, 'utf8')).verses).flat();
    for (const t of SA.filter(Boolean)) {
      const ps = paragraphs(t);
      expect(ps.join(' ').replace(/\s+/g, '')).toBe(t.replace(/\s+/g, ''));
      for (const p of ps) expect(p.length).toBeLessThan(1300);
    }
  });

  it('التفاسير بترتيب القائمة، ولكلٍّ اسم واسم كتاب', () => {
    expect(TAFSIR_SOURCES.map((s) => s.id)).toEqual(['mukhtasar-en', 'muyassar', 'mukhtasar', 'saadi', 'baghawy', 'katheer', 'tabary']);
    expect(tafsirInfo('saadi').name).toBe('السعدي');
    expect(tafsirInfo('baghawy').name).toBe('البغوي');
    expect(tafsirInfo('katheer').name).toBe('ابن كثير');
    expect(tafsirInfo('tabary').name).toBe('الطبري');
    expect(tafsirInfo('tabary').title).toBe('جامع البيان عن تأويل آي القرآن (تفسير الطبري)');
    for (const s of TAFSIR_SOURCES) expect(s.title.length).toBeGreaterThan(s.name.length);
  });

  it('علامتا الاقتباس في الميسّر تصيران ﴿﴾', () => {
    expect(muyassarPlain('قال Aالحمد للهB هنا', ['A', 'B'])).toBe('قال ﴿الحمد لله﴾ هنا');
  });

  it('آيات الصفحة بترتيبها بلا تكرار', () => {
    expect(pageVerses(quran, 1)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(pageVerses(quran, 604).at(-1)).toBe(quran.verses.length - 1);
  });

  it('التوجيه العملي يظهر مرة واحدة ولو مسّ أكثر من آية في المقدار', () => {
    const list = actionsInRange(quran, [v(1, 2), v(1, 3), v(1, 4)]);
    expect(new Set(list).size).toBe(list.length);
    expect(memoIndex(quran).actions[list[0]].t).toMatch(/^داوِم على حمد الله/);
  });
});

describe('النسخ إلى الحافظة', () => {
  it('بواجهة الحافظة', async () => {
    const writeText = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    expect(await copyText('نص')).toBe(true);
    expect(writeText).toHaveBeenCalledWith('نص');
  });

  it('وبالبديل إن رُفضت، ويُبلَّغ بالفشل إن تعذّر البديل', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('x')) }, configurable: true });
    document.execCommand = vi.fn().mockReturnValue(true);
    expect(await copyText('نص')).toBe(true);
    expect(document.execCommand).toHaveBeenCalledWith('copy');
    expect(document.querySelector('textarea')).toBeNull(); // لا يبقى أثر
    document.execCommand = vi.fn().mockReturnValue(false);
    expect(await copyText('نص')).toBe(false);
  });

  it('مشاركة الملاحظة: الآية إن أُدرجت، ثم التعليق، ثم اسم التطبيق ورابطه، بسطر فارغ بينها', () => {
    const x = v(2, 255);
    expect(APP_SIGNATURE).toBe('تطبيق قرآن السلف\nhttps://quran-alsalaf.github.io/');
    expect(noteShareText(quran, x, { text: '  تأمل  ', verse: true })).toBe(`${copyVerse(quran, x)}\n\nتأمل\n\n${APP_SIGNATURE}`);
    expect(noteShareText(quran, x, { text: 'تأمل', verse: false })).toBe(`تأمل\n\n${APP_SIGNATURE}`);
    expect(noteShareText(quran, x, { text: '', verse: true })).toBe(`${copyVerse(quran, x)}\n\n${APP_SIGNATURE}`);
  });

  it('المشاركة: بقائمة الجهاز إن وُجدت، ولا شيء إن أغلقها المستخدم، وإلا فالنسخ', async () => {
    const share = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    expect(await shareText('نص')).toBe('shared');
    expect(share).toHaveBeenCalledWith({ text: 'نص' });
    Object.defineProperty(navigator, 'share', { value: () => Promise.reject(new DOMException('x', 'AbortError')), configurable: true });
    expect(await shareText('نص')).toBe('cancelled');

    const writeText = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    Object.defineProperty(navigator, 'share', { value: () => Promise.reject(new DOMException('x', 'NotAllowedError')), configurable: true });
    expect(await shareText('نص')).toBe('copied');
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    expect(await shareText('نص ٢')).toBe('copied');
    expect(writeText).toHaveBeenLastCalledWith('نص ٢');
  });
});

describe('مقررات الأسابيع', () => {
  it('مقرر مظلَّل والذي بعده بلا تظليل بترتيب المصحف، وما خارج المقررات بلا تظليل', () => {
    const { shaded } = weekMap(quran);
    const weeks = quran.memos.weeks;
    // كل آيات المقرر الواحد على حال واحدة: الأول والثالث مظلَّلان، والثاني والرابع لا
    for (let i = 0; i < 4; i++) {
      const [from, to] = weeks[i];
      for (let x = from; x <= to; x++) expect(shaded(x)).toBe(i % 2 === 0);
    }
    // الحدّ بين مقررين: آخر آية في الأول مظلَّلة وأول آية في الثاني لا
    expect(shaded(weeks[0][1])).toBe(true);
    expect(shaded(weeks[1][0])).toBe(false);
    // الكهف ١٠ كان خارج المقررات، وصار في مقرر الكهف ١–١٢ (٢٠٢٦-١٢-٠٨: المقررات للمصحف كله)
    const k = weeks.findIndex(([a, b]) => v(18, 10) >= a && v(18, 10) <= b);
    expect(weeks[k]).toEqual([v(18, 1), v(18, 12)]);
    expect(shaded(v(18, 10))).toBe(k % 2 === 0);
    expect(shaded(-1)).toBe(false);
  });
});

describe('القرّاء', () => {
  it('رابط ملف الآية بثلاث خانات للسورة والآية', () => {
    expect(ayahUrl(reciterById('shuraym'), 2, 7)).toBe('https://everyayah.com/data/Saood_ash-Shuraym_128kbps/002007.mp3');
  });
  it('قارئ غير معروف يعود إلى الأول، والمجموعات بترتيبها بلا فارغة', () => {
    expect(reciterById('nobody')).toBe(RECITERS[0]);
    const groups = groupReciters(RECITERS);
    expect(groups.map((g) => g.title)).toEqual(['مجوّد', 'معلّم', 'مرتّل']);
    expect(groups.reduce((n, g) => n + g.reciters.length, 0)).toBe(RECITERS.length);
    expect(groupReciters(RECITERS.filter((r) => r.group === 'murattal')).map((g) => g.id)).toEqual(['murattal']);
  });
  it('الإلحاق بجانب الاسم للمجوّد والمعلّم وحدهما', () => {
    const mj = RECITERS.find((r) => r.group === 'mujawwad');
    const mt = RECITERS.find((r) => r.group === 'murattal');
    expect(reciterTitle(mj)).toBe(`${mj.name} (مجوّد)`);
    expect(reciterTitle(mt)).toBe(mt.name);
  });
  it('كل القرّاء الحاليين كاملون، ومعرّفاتهم فريدة', () => {
    expect(RECITERS.every((r) => covers(r, [1, 2, 114]))).toBe(true);
    expect(covers({ missing: [5] }, [4, 5])).toBe(false);
    expect(new Set(RECITERS.map((r) => r.id)).size).toBe(RECITERS.length);
  });
  it('القرّاء الثلاثة المضافون (٢٠٢٦-١١-١٤): العلاقمي وسهل ياسين وعزيز عليلي، مرتّلون من everyayah بحجم تحميلهم', () => {
    expect(RECITERS).toHaveLength(37);
    const added = [
      ['alaqmi', 'أكرم العلاقمي', 'Akram_AlAlaqimy_128kbps', 1617],
      ['yassin', 'سهل ياسين', 'Sahl_Yassin_128kbps', 1405],
      ['alili', 'عزيز عليلي', 'aziz_alili_128kbps', 1476],
    ];
    for (const [id, name, folder, mb] of added) {
      const r = reciterById(id);
      expect(r).toMatchObject({ id, name, source: 'everyayah', folder, group: 'murattal', mb });
      expect(reciterTitle(r)).toBe(name);
      expect(ayahUrl(r, 114, 6)).toBe(`https://everyayah.com/data/${folder}/114006.mp3`);
    }
    // في مجموعة «مرتّل» آخرَها، بعد ياسر سلامة
    const murattal = groupReciters(RECITERS).find((g) => g.id === 'murattal').reciters.map((r) => r.id);
    expect(murattal.slice(-4)).toEqual(['salamah', 'alaqmi', 'yassin', 'alili']);
  });
});
