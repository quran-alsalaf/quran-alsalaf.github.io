// سجل العمل بالآيات (٢٠٢٦-١٢-٠٩، الجلسة ٤ب من الختمات، بقرار صاحب المشروع): أمام كل توجيه من «العمل بالآيات»
// زرّ «عملت به»، ومعه «كيف عملت به؟» اختياريًّا، ويُحفظ تاريخه. ولكل توجيه أي عدد من التسجيلات (يعود إليه
// في ختمة تالية فيرى ما سجّله ويضيف جديدًا)، ويُعدَّل التسجيل ويُحذف.
//
// • التسجيلات مرتبطة بالتوجيه لا بالختمة: تظهر في اليوم الثالث من ختمة التدبر، وفي «التدبُّر» ← «العمل بالآيات»،
//   وفي صفحة «سجل العمل»؛ ولا تُحذف بحذف الختمة. وتدخل النسخة الاحتياطية (BACKUP_KEYS في backup.js).
// • هوية التوجيه نصّه (amalKey: بصمة النص بلا تشكيل ولا علامات)، لا ترتيبه في الملف: فلو أُضيفت توجيهات
//   بتحديث المحتوى لم ينتقل تسجيل إلى توجيه غيره. ونص التوجيه واحد في الروايتين.
// • ويُحفظ مع التسجيل نص التوجيه وآياته بترقيم حفص، فيبقى في السجل كما هو ولو تغيّر نص التوجيه بعدُ.
//
// الشكل المحفوظ في 'hq.amal': [{ id, key, at: 'YYYY-MM-DD', how: نص أو '', t: نص التوجيه, v: [آيات حفص] }]
// بترتيب الإضافة.
import { useEffect, useState } from 'react';
import { dayKey } from './khatma.js';
import { hafsKey, hafsOf, shownOf } from './verseMap.js';

export const AMAL_KEY = 'hq.amal';
const EVENT = 'hq-amal';
export const MAX_HOW = 2000;

export const AMAL = { one: 'عمل واحد', two: ['عملان', 'عملين'], plural: 'أعمال', acc: 'عملا', en: ['action', 'actions'] };

// ---------- هوية التوجيه ----------
// النص بلا تشكيل ولا تطويل ولا علامات ولا مسافات، ثم بصمة FNV-1a بطوله: فلا يفرّق بين التوجيه ونفسه تصحيحُ
// تشكيل أو علامة ترقيم
export function normalizeText(text) {
  return String(text)
    .normalize('NFC')
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ​-‏﻿]/g, '')
    .replace(/[\s\p{P}\p{S}\d٠-٩]/gu, '');
}

export function amalKey(text) {
  const s = normalizeText(text);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${h.toString(36)}.${s.length.toString(36)}`;
}

// مصدر التسجيل من توجيه المحتوى ({ t, v } بترقيم المصحف المعروض): نصه وآياته بترقيم حفص، من «أصلية» أول آياته
// (فأول الفاتحة في ورش لا يجرّ بسملة حفص معه)
export function amalSource(quran, action) {
  const from = hafsKey(quran, action.v[0]);
  const v = [...new Set(action.v.flatMap((x) => hafsOf(quran, x)))].filter((h) => h >= from).sort((a, b) => a - b);
  return { key: amalKey(action.t), t: action.t, v };
}

// ---------- التخزين ----------
const isRecord = (r) =>
  r !== null &&
  typeof r === 'object' &&
  typeof r.id === 'string' &&
  typeof r.key === 'string' &&
  typeof r.at === 'string' &&
  typeof r.how === 'string' &&
  typeof r.t === 'string' &&
  Array.isArray(r.v) &&
  r.v.length > 0 &&
  r.v.every(Number.isInteger);

export function readAmal() {
  try {
    const raw = localStorage.getItem(AMAL_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter(isRecord) : [];
  } catch {
    return [];
  }
}

function write(list) {
  try {
    if (list.length) localStorage.setItem(AMAL_KEY, JSON.stringify(list));
    else localStorage.removeItem(AMAL_KEY);
  } catch {
    // التخزين غير متاح (تصفح خاص): يبقى في هذه الجلسة وحدها
  }
  window.dispatchEvent(new Event(EVENT));
}

const cleanHow = (how) => String(how ?? '').trim().slice(0, MAX_HOW);
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

// تسجيل جديد لتوجيه (source من amalSource)، ويُرجع التسجيل
export function addAmal(source, how = '', at = dayKey()) {
  const record = { id: newId(), key: source.key, at, how: cleanHow(how), t: source.t, v: source.v };
  write([...readAmal(), record]);
  return record;
}

export function updateAmal(id, how) {
  write(readAmal().map((r) => (r.id === id ? { ...r, how: cleanHow(how) } : r)));
}

export function removeAmal(id) {
  write(readAmal().filter((r) => r.id !== id));
}

// لـ«تراجع»: يعيد القائمة كما كانت
export const restoreAmal = (list) => write(list);

// تسجيلات توجيه، الأقدم أولًا
export const amalOf = (list, key) => list.filter((r) => r.key === key);

// أفيه تسجيل بتاريخ اليوم لأحد هذه التوجيهات؟
export function doneTodayFor(list, keys, today = dayKey()) {
  const set = new Set(keys);
  return list.some((r) => r.at === today && set.has(r.key));
}

/*
  السجل مرتبًا بالسور: [{ sura, items: [{ key, t, v, shown, records }] }]
  التوجيه بآخر نص سُجّل له وآياته، والتوجيهات بترتيب المصحف (أول آية، ثم أول تسجيل)، والسورة سورة أول آياته
  في المصحف المعروض (shown: آياته بترقيمه).
*/
export function amalLog(quran, list) {
  const byKey = new Map();
  list.forEach((r, order) => {
    let item = byKey.get(r.key);
    if (!item) byKey.set(r.key, (item = { key: r.key, t: r.t, v: r.v, order, records: [] }));
    item.t = r.t;
    item.v = r.v;
    item.records.push(r);
  });
  const items = [...byKey.values()]
    .map((item) => ({ ...item, shown: [...new Set(item.v.flatMap((h) => shownOf(quran, h)))].sort((a, b) => a - b) }))
    .filter((item) => item.shown.length > 0)
    .sort((a, b) => a.shown[0] - b.shown[0] || a.order - b.order);
  const out = [];
  for (const item of items) {
    const sura = quran.verses[item.shown[0]].s;
    if (out.at(-1)?.sura !== sura) out.push({ sura, items: [] });
    out.at(-1).items.push(item);
  }
  return out;
}

export function useAmal() {
  const [list, setList] = useState(readAmal);
  useEffect(() => {
    const update = () => setList(readAmal());
    window.addEventListener(EVENT, update);
    return () => window.removeEventListener(EVENT, update);
  }, []);
  return list;
}
