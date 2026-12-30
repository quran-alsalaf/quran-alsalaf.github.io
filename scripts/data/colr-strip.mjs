// حذف طبقة لون من خط ملون (COLR الإصدار صفر) بصيغة woff2، بلا مكتبة: يُفك الملف ويُعدَّل جدول COLR في مكانه
// (تُزاح طبقات كل رمز ويُنقص عددها، فلا يتغير طول الجدول) ثم يُضغط. ولا يُمس رسم الحروف ولا عرضها.
//
// لماذا (٢٠٢٦-١٢-٣٠): في خطوط صفحات المجمع مربعات صغيرة زائدة حول بعض علامات الوقف (الخانة ١٤ من لوحة الألوان)،
// وكان التطبيق يخفيها بلون شفاف. ومحرك الآيفون والآيباد إذا انتهى الرمز بطبقة شفافة أبقى الشفاف لما بعده، فكانت
// كلمات من الآيات لا تظهر حتى رقم الآية التالي. فتُحذف الطبقة من الخط نفسه، فلا يُرسم في المصحف شيء شفاف.
import { brotliCompressSync, brotliDecompressSync, constants } from 'node:zlib';

export const HIDDEN_SLOT = 14;
const COLR = 34; // رقمه في قائمة الجداول المعروفة في woff2
const GLYF = 10;
const LOCA = 11;

function base128(buf, at) {
  let n = 0;
  for (let i = 0; i < 5; i++) {
    const b = buf[at + i];
    n = n * 128 + (b & 127);
    if (!(b & 128)) return [n, at + i + 1];
  }
  throw new Error('عدد غير صحيح في دليل woff2');
}

function open(woff2) {
  if (woff2.toString('latin1', 0, 4) !== 'wOF2') throw new Error('ليس ملف woff2');
  const tables = woff2.readUInt16BE(12);
  const packed = woff2.readUInt32BE(20);
  let at = 48;
  let offset = 0;
  let colr = null;
  for (let i = 0; i < tables; i++) {
    const flags = woff2[at++];
    const id = flags & 63;
    let tag = null;
    if (id === 63) {
      tag = woff2.toString('latin1', at, at + 4);
      at += 4;
    }
    let size;
    [size, at] = base128(woff2, at);
    const version = flags >> 6;
    // glyf وloca محوّلان في الإصدار صفر، وغيرهما في غيره
    if (id === GLYF || id === LOCA ? version === 0 : version !== 0) [size, at] = base128(woff2, at);
    if (id === COLR || tag === 'COLR') colr = offset;
    offset += size;
  }
  return { head: woff2.subarray(0, at), data: brotliDecompressSync(woff2.subarray(at, at + packed)), colr };
}

// طبقات كل رمز: [[خانة اللون، …]، …]
export function layerSlots(woff2) {
  const { data, colr } = open(woff2);
  if (colr === null) return [];
  const layers = colr + data.readUInt32BE(colr + 8);
  const base = colr + data.readUInt32BE(colr + 4);
  return Array.from({ length: data.readUInt16BE(colr + 2) }, (_, i) => {
    const first = data.readUInt16BE(base + i * 6 + 2);
    const count = data.readUInt16BE(base + i * 6 + 4);
    return Array.from({ length: count }, (_, k) => data.readUInt16BE(layers + (first + k) * 4 + 2));
  });
}

export function stripLayer(woff2, slot = HIDDEN_SLOT) {
  if (!layerSlots(woff2).some((s) => s.includes(slot))) return woff2;
  const { head, data, colr } = open(woff2);
  if (data.readUInt16BE(colr) !== 0) throw new Error('COLR ليس بالإصدار صفر');
  const base = colr + data.readUInt32BE(colr + 4);
  const layers = colr + data.readUInt32BE(colr + 8);
  for (let i = 0; i < data.readUInt16BE(colr + 2); i++) {
    const rec = base + i * 6;
    const from = layers + data.readUInt16BE(rec + 2) * 4;
    const count = data.readUInt16BE(rec + 4);
    let kept = 0;
    for (let k = 0; k < count; k++) {
      if (data.readUInt16BE(from + k * 4 + 2) === slot) continue;
      if (kept !== k) data.copy(data, from + kept * 4, from + k * 4, from + k * 4 + 4);
      kept++;
    }
    // رمز كله من هذه الطبقة يبقى بلا طبقات (٧ رموز في الخطوط كلها، لا يصل إليها حرف)
    data.writeUInt16BE(kept, rec + 4);
  }
  const packed = brotliCompressSync(data, {
    params: {
      [constants.BROTLI_PARAM_QUALITY]: 11,
      [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_FONT,
      [constants.BROTLI_PARAM_LGWIN]: 22,
      [constants.BROTLI_PARAM_SIZE_HINT]: data.length,
    },
  });
  const pad = (4 - ((head.length + packed.length) % 4)) % 4;
  const out = Buffer.concat([head, packed, Buffer.alloc(pad)]);
  out.writeUInt32BE(out.length, 8);
  out.writeUInt32BE(packed.length, 20);
  return out;
}
