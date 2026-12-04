// بصمات ملفات المحتوى (٢٠٢٦-١٢-٠٤): data/content.json في كل بناء — يقارن بها تطبيقُ أندرويد ما عنده بما في
// الموقع، فينزّل ما تغيّر وحده (src/lib/contentUpdate.js). يستدعيه vite.config.js وقت البناء، ويُشغَّل وحده للفحص:
//   node scripts/content-manifest.mjs
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONTENT_FILES, CONTENT_FORMAT } from '../src/data/contentFiles.js';

export const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

// dataDir: مسار مجلد ملفات البيانات (public/data). يرجع { format, files: { [المسار]: { hash, bytes } } }
export function contentManifest(dataDir) {
  const files = {};
  for (const name of CONTENT_FILES) {
    const buf = readFileSync(join(dataDir, name));
    files[name] = { hash: sha256(buf), bytes: buf.length };
  }
  return { format: CONTENT_FORMAT, files };
}

if (import.meta.url.startsWith('file:') && process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log(JSON.stringify(contentManifest(fileURLToPath(new URL('../public/data/', import.meta.url))), null, 2));
}
