// ختمة التدبر (٢٠٢٦-١٢-٠٩، الجلسة ٤أ من الختمات، بقرار صاحب المشروع): دورتها ثلاثة أيام على مقررات الأسابيع —
// التفسير ومعاني الكلمات، ثم الفوائد، ثم العمل بالآيات — ويُتخطّى يوم الفوائد في دورة لا فوائد في مقرراتها.
// فتحتاج الختمة أن تعرف بلا تحميل الفوائد (ملف كبير يُحمَّل عند فتحها) أيّ المقررات لا فوائد فيه، لتحسب أيام
// الدورات ويوم الختم والتذكير. هذه الخطوة (آخر خطوات npm run data، بعد بناء الفوائد) تكتب في public/data/memos.json:
//   weeksNoFawaid: [أرقام المقررات في weeks التي لا فوائد فيها]
// والمقرر فيه فوائد إن مسّت آياتِه فائدةٌ على آية، أو بدأت فيه فائدة عامة عن السورة أو مقطع منها (all): العامة
// تُعرض في المقرر الذي فيه أول آياتها وحده، فلا تتكرر في كل مقررات السورة (src/lib/tadabbur.js ← cycleFawaid).
// والمقررات والفوائد بترقيم حفص، والختمة بترقيمه.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const MEMOS = new URL('../../public/data/memos.json', import.meta.url);
const FAWAID = new URL('../../public/data/fawaid.json', import.meta.url);

// المقررات التي لا فوائد فيها
export function weeksWithoutFawaid(weeks, items) {
  return weeks.flatMap(([a, b], i) => {
    const has = items.some((f) => (f.all ? f.v[0] >= a && f.v[0] <= b : f.v[0] <= b && f.v[1] >= a));
    return has ? [] : [i];
  });
}

async function main() {
  const memos = JSON.parse(await readFile(MEMOS, 'utf8'));
  const { items } = JSON.parse(await readFile(FAWAID, 'utf8'));
  memos.weeksNoFawaid = weeksWithoutFawaid(memos.weeks, items);
  await writeFile(MEMOS, JSON.stringify(memos));
  console.log(`مقررات بلا فوائد: ${memos.weeksNoFawaid.length} من ${memos.weeks.length}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
