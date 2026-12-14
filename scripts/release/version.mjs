// رقم نسخة التطبيق (٢٠٢٦-١٢-١٤): مكانه الوحيد "version" في package.json، وتأخذه أندرويد (android/app/build.gradle)
// والآيفون. وعلامة النشر في GitHub هي الرقم نفسه مسبوقًا بـv (v1.0.0)، وسير العمل release.yml يفحصها بهذا الملف.
//   node scripts/release/version.mjs              ← يطبع الرقم (1.0.0)
//   node scripts/release/version.mjs code         ← يطبع الرقم الداخلي لأندرويد (10000)
//   node scripts/release/version.mjs check v1.0.0 ← يتوقف بخطأ إن لم تطابق العلامةُ الرقم
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// package.json في جذر المستودع، أيًّا كان مجلد التشغيل (سير العمل يشغّله من android/)
const PACKAGE_JSON = resolve(dirname(fileURLToPath(import.meta.url)), '../../package.json');

const PATTERN = /^(\d+)\.(\d+)\.(\d+)$/;

/** يفكّ الرقم إلى أجزائه الثلاثة، ويرفض ما لا يقبله الرقم الداخلي (جزء فوق ٩٩) */
export function parseVersion(version) {
  const m = PATTERN.exec(String(version));
  if (!m) throw new Error(`رقم النسخة «${version}» ليس بصيغة 1.2.3`);
  const [major, minor, patch] = m.slice(1).map(Number);
  if (minor > 99 || patch > 99) throw new Error(`رقم النسخة «${version}»: الجزء الثاني والثالث لا يتجاوزان ٩٩`);
  if (major < 1) throw new Error(`رقم النسخة «${version}»: أول نسخة منشورة 1.0.0`);
  return { major, minor, patch };
}

/** الرقم الداخلي (versionCode) في أندرويد: يكبر مع كل نسخة كما تشترط جوجل. 1.0.0 ← 10000، 1.2.3 ← 10203.
 *  والمعادلة نفسها في android/app/build.gradle، وrelease.yml يتأكد أنهما متطابقتان */
export function versionCode(version) {
  const { major, minor, patch } = parseVersion(version);
  return major * 10000 + minor * 100 + patch;
}

/** علامة النشر لهذا الرقم */
export const tagFor = (version) => `v${version}`;

/** يتأكد أن العلامة هي علامة الرقم نفسه */
export function checkTag(tag, version) {
  parseVersion(version);
  if (tag !== tagFor(version)) {
    throw new Error(`العلامة «${tag}» لا تطابق رقم النسخة في package.json (${version}): المتوقع ${tagFor(version)}`);
  }
}

export const readVersion = (file = PACKAGE_JSON) => JSON.parse(readFileSync(file, 'utf8')).version;

if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, arg] = process.argv.slice(2);
  try {
    const v = readVersion();
    if (!cmd) console.log(parseVersion(v) && v);
    else if (cmd === 'code') console.log(versionCode(v));
    else if (cmd === 'check') { checkTag(arg, v); console.log(`العلامة ${arg} تطابق رقم النسخة ${v}`); }
    else throw new Error(`أمر غير معروف: ${cmd}`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
