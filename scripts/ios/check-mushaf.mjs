// يفحص لقطات صفحة المصحف من محاكي الآيفون والآيباد: لا فراغ في وسط الأسطر، أي لا كلمات ناقصة من الآيات.
// (٢٠٢٦-١٢-٣٠: كانت كلمات لا تظهر في محرك الآيفون وحده، ولا يكشفها اختبار بمتصفح كروم — scripts/data/colr-strip.mjs)
// الصفحتان ٣ و٤٢ أسطرهما كلها ممتلئة، فأي مستطيل فارغ بعرض ربع الشاشة وبارتفاع سطر تقريبًا كلمات ناقصة.
//   node scripts/ios/check-mushaf.mjs صورة.png …
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { inflateSync } from 'node:zlib';

export function readPng(buf) {
  const parts = [];
  let w, h, depth, type;
  for (let at = 8; at < buf.length; ) {
    const len = buf.readUInt32BE(at);
    const name = buf.toString('latin1', at + 4, at + 8);
    const body = buf.subarray(at + 8, at + 8 + len);
    if (name === 'IHDR') [w, h, depth, type] = [body.readUInt32BE(0), body.readUInt32BE(4), body[8], body[9]];
    if (name === 'IHDR' && body[12]) throw new Error('PNG متداخل');
    if (name === 'IDAT') parts.push(body);
    at += len + 12;
  }
  const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[type];
  if (!channels || (depth !== 8 && depth !== 16)) throw new Error(`نوع PNG غير متوقع: ${type}/${depth}`);
  const bpp = (channels * depth) / 8;
  const row = w * bpp;
  const raw = inflateSync(Buffer.concat(parts));
  const px = Buffer.alloc(row * h);
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (row + 1)];
    for (let i = 0; i < row; i++) {
      const a = i >= bpp ? px[y * row + i - bpp] : 0;
      const b = y ? px[(y - 1) * row + i] : 0;
      const c = i >= bpp && y ? px[(y - 1) * row + i - bpp] : 0;
      let add = 0;
      if (filter === 1) add = a;
      else if (filter === 2) add = b;
      else if (filter === 3) add = (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
        add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      px[y * row + i] = raw[y * (row + 1) + 1 + i] + add;
    }
  }
  // درجة السطوع من القناة الثانية (الأخضر)، أو الوحيدة
  const g = channels >= 3 ? depth / 8 : 0;
  return { w, h, at: (x, y) => px[y * row + x * bpp + g] };
}

// أول مستطيل فارغ داخل نص الصفحة، بنسبة موضعه من الشاشة، أو null
export function findGap(img, { width = 0.25, height = 0.046, top = 0.12, bottom = 0.94 } = {}) {
  const step = 3;
  const cols = Math.floor(img.w / step);
  const rows = Math.floor(img.h / step);
  // لون الخلفية: أكثر لون في وسط الصفحة
  const seen = new Map();
  for (let y = Math.floor(rows * top); y < rows * bottom; y += 3) for (let x = 0; x < cols; x += 5) {
    const v = img.at(x * step, y * step);
    seen.set(v, (seen.get(v) ?? 0) + 1);
  }
  const bg = [...seen].sort((a, b) => b[1] - a[1])[0][0];
  const sum = new Uint32Array((cols + 1) * (rows + 1));
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    let ink = 0;
    for (let d = 0; d < step && !ink; d++) ink = Math.abs(img.at(x * step + d, y * step + d) - bg) > 50 ? 1 : 0;
    sum[(y + 1) * (cols + 1) + x + 1] = ink + sum[y * (cols + 1) + x + 1] + sum[(y + 1) * (cols + 1) + x] - sum[y * (cols + 1) + x];
  }
  const rw = Math.round(cols * width);
  const rh = Math.round(rows * height);
  for (let y = Math.floor(rows * top); y + rh <= rows * bottom; y++) for (let x = 0; x + rw <= cols; x++) {
    const n = sum[(y + rh) * (cols + 1) + x + rw] - sum[y * (cols + 1) + x + rw] - sum[(y + rh) * (cols + 1) + x] + sum[y * (cols + 1) + x];
    if (!n) return { x: +(x / cols).toFixed(2), y: +(y / rows).toFixed(2) };
  }
  return null;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let bad = 0;
  for (const file of process.argv.slice(2)) {
    const gap = findGap(readPng(readFileSync(file)));
    console.log(gap ? `✘ كلمات ناقصة من المصحف: ${file} (عند ${gap.x} عرضًا و${gap.y} طولًا)` : `✓ الأسطر كاملة: ${file}`);
    if (gap) bad++;
  }
  process.exit(bad ? 1 : 0);
}
