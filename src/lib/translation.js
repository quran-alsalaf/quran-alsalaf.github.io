// ترجمة معاني القرآن بالإنجليزية («اللغات» الجلسة ٢، ٢٠٢٦-١٢-١٠): ترجمة مركز رواد للترجمة (english_rwwad) من
// «موسوعة القرآن الكريم» QuranEnc، بلا أي تعديل في نصها. تبنيها الخطوة ٢٢ (scripts/data/22-translation-en.mjs) في
// public/data/translation-en.json: { key, version, title, verses: [نص كل آية حفص], notes: { آية: [حواشيها] } }.
//
// تظهر في الإنجليزية وحدها (بقرار صاحب المشروع): تحت الآية في مربعها، وتحت كل آية في تبويب «Tafsir» في «التدبُّر».
// تُحمَّل عند أول حاجة إليها، ويحفظها عامل الخدمة مسبقًا فتعمل بلا إنترنت.
// والترجمة بترقيم حفص كسائر المحتوى، فآية ورش تأخذ ترجمة ما يقابلها (src/lib/verseMap.js).
import { useEffect, useState } from 'react';
import { hafsOf } from './verseMap.js';
import { useLang } from './i18n.js';

const BASE = import.meta.env?.BASE_URL ?? '/';
export const TRANSLATION_FILE = 'translation-en.json';

let loading = null;
export function loadTranslation() {
  loading ??= fetch(`${BASE}data/${TRANSLATION_FILE}`)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .catch((err) => {
      loading = null; // تُتاح إعادة المحاولة
      throw err;
    });
  return loading;
}

// الترجمة في الإنجليزية (null في العربية، وحتى تُحمَّل)
export function useTranslation() {
  const lang = useLang();
  const [data, setData] = useState(null);
  useEffect(() => {
    if (lang !== 'en' || data) return undefined;
    let alive = true;
    loadTranslation().then(
      (d) => alive && setData(d),
      () => {}
    );
    return () => {
      alive = false;
    };
  }, [lang, data]);
  return lang === 'en' ? data : null;
}

// نص الترجمة مقسّمًا: [{ text }، { note: n }، …] — «[n]» رقم حاشية، وما سواه نص (ومنه «[O Prophet]»)
export function translationParts(text) {
  const out = [];
  let from = 0;
  for (const m of text.matchAll(/\[(\d+)\]/g)) {
    if (m.index > from) out.push({ text: text.slice(from, m.index) });
    out.push({ note: Number(m[1]) });
    from = m.index + m[0].length;
  }
  if (from < text.length) out.push({ text: text.slice(from) });
  return out;
}

// ترجمة آية المصحف المعروض v: لكل آية حفص تقابلها { h, text, notes } (في حفص واحدة، وفي ورش واحدة أو أكثر)
export function verseTranslation(data, quran, v) {
  if (!data) return [];
  return hafsOf(quran, v).map((h) => ({ h, text: data.verses[h] ?? '', notes: data.notes[h] ?? [] }));
}

// النص بلا أرقام الحواشي (ويدجت «آية اليوم»: لا مكان للحواشي فيه)
export const plainTranslation = (text) => text.replace(/\[\d+\]/g, '').replace(/ {2,}/g, ' ').trim();
