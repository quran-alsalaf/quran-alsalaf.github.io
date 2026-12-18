// تسميع معاني الكلمات (٢٠٢٦-١٢-٠٩، «ختمة التدبر والحفظ والتدبر» الجلسة ٣، بتصميم صاحب المشروع):
// يُفتح من زرّ «تسميع المعاني» فوق جدول معاني الكلمات (بطاقة «معاني» في مربع الآية، وتبويب «معاني الكلمات»
// في «التدبُّر»)، وتستعمله ختمة التدبر وختمة «الحفظ والتدبر» عند بنائهما.
// • كلمات المقدار مجموعات من نحو ١٠ كلمات بترتيب المصحف، موزَّعة بالتساوي (٢٣ ⇐ ٨ و٨ و٧ لا ١٠ و١٠ و٣).
// • لكل مجموعة ثلاث مراحل: (١) التعرّف: الترتيب الأصلي والمعاني مخفية، (٢) الضبط: ترتيب عشوائي يتجدّد
//   بـ«إعادة» والمعاني مخفية، (٣) الاختبار: ترتيب عشوائي ومزيج — في صفوف المعنى مخفي وفي صفوف الكلمة —
//   ويقيّم المستخدم نفسه (عرفتها / لم أعرفها)، ثم يُعاد ما لم يعرفه وحده حتى يكتمل أو يتخطاه.
// • المجموعة ذات الكلمة الواحدة بلا مرحلة ضبط (لا يتغيّر ترتيبها).

export const GROUP_SIZE = 10;

export const STAGES = [
  { id: 1, name: 'التعرّف' },
  { id: 2, name: 'الضبط' },
  { id: 3, name: 'الاختبار' },
];

// المراحل المتاحة لمجموعة فيها n كلمة
export const stagesFor = (n) => (n > 1 ? STAGES : STAGES.filter((s) => s.id !== 2));

// كلمات المقدار بترتيب المصحف: كل آية ثم كلماتها. meaningsOf: Map من رقم الآية إلى كلماتها
export function collectWords(verses, meaningsOf) {
  const out = [];
  for (const v of verses) {
    for (const w of meaningsOf.get(v) ?? []) out.push({ v, word: w.mushaf ?? w.word, meaning: w.meaning });
  }
  return out;
}

// تقسيم القائمة مجموعات متساوية قدر الإمكان، لا تزيد واحدة منها على size
export function splitGroups(items, size = GROUP_SIZE) {
  const n = items.length;
  if (!n) return [];
  const k = Math.ceil(n / size);
  const base = Math.floor(n / k);
  const extra = n % k;
  const groups = [];
  let at = 0;
  for (let g = 0; g < k; g++) {
    const len = base + (g < extra ? 1 : 0);
    groups.push(items.slice(at, at + len));
    at += len;
  }
  return groups;
}

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// خلط عشوائي (Fisher–Yates) لقائمة، لا يساوي ترتيب avoid (الترتيب السابق) متى أمكن
export function shuffle(list, rng = Math.random, avoid = null) {
  const out = list.slice();
  for (let tries = 0; tries < 20; tries++) {
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    if (out.length < 2 || !avoid || !same(out, avoid)) return out;
  }
  // مولّد لا يغيّر الترتيب (نادر جدًّا): تدوير بخطوة واحدة يضمن الاختلاف
  return [...out.slice(1), out[0]];
}

// ما يُخفى في كل صفّ من الاختبار: 'meaning' (الكلمة ظاهرة والمعنى مخفي) أو 'word' (المعنى ظاهر والكلمة
// مخفية) — نصفان تقريبًا موزّعان عشوائيًّا، وفي كل اختبار من صفّين فأكثر النوعان معًا
export function testMask(n, rng = Math.random) {
  if (n < 1) return [];
  if (n === 1) return [rng() < 0.5 ? 'meaning' : 'word'];
  const words = Math.floor(n / 2) + (n % 2 && rng() < 0.5 ? 1 : 0);
  const mask = Array.from({ length: n }, (_, i) => (i < words ? 'word' : 'meaning'));
  return shuffle(mask, rng);
}

// جولة اختبار على صفوف بعينها (أرقامها في المجموعة): ترتيب جديد وإخفاء جديد
export function testRound(rows, rng = Math.random, avoid = null) {
  const order = shuffle(rows, rng, avoid);
  const mask = testMask(order.length, rng);
  return { order, hide: Object.fromEntries(order.map((r, i) => [r, mask[i]])) };
}

// نتيجة جولة: ratings كائن من رقم الصف إلى true (عرفها) أو false. تكتمل إذا قُيِّمت صفوفها كلها
export function roundResult(order, ratings) {
  const done = order.every((r) => r in ratings);
  const missed = order.filter((r) => ratings[r] === false);
  return { done, known: order.length - missed.length, total: order.length, missed };
}
