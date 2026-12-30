// خطوط صفحات المصحف والآيفون (٢٠٢٦-١٢-٣٠): كانت كلمات من الآيات لا تظهر في محرك الآيفون والآيباد بعد رمز ينتهي بطبقة
// شفافة (المربعات المخفية، الخانة ١٤)، فحُذفت الطبقة من الخطوط كلها (scripts/data/colr-strip.mjs)
import { readFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { HIDDEN_SLOT, layerSlots, stripLayer } from '../../scripts/data/colr-strip.mjs';
import { findGap, readPng } from '../../scripts/ios/check-mushaf.mjs';
import { hafsRevision } from '../../src/lib/qcfFonts.js';

const fontOf = (p) => readFileSync(`public/fonts/qcf4/p${p}.woff2`);

describe('خطوط صفحات المصحف في الآيفون', () => {
  it('لا رمز في الخطوط الـ٦٠٤ فيه الطبقة المخفية', () => {
    const bad = [];
    let glyphs = 0;
    for (let p = 1; p <= 604; p++) {
      const slots = layerSlots(fontOf(p));
      glyphs += slots.length;
      if (slots.some((s) => s.includes(HIDDEN_SLOT))) bad.push(p);
    }
    expect(bad).toEqual([]);
    expect(glyphs).toBeGreaterThan(80000);
  }, 60000);

  it('حذف طبقة لا يمس غيرها ولا ترتيبها', () => {
    const before = layerSlots(fontOf(3));
    const after = layerSlots(stripLayer(fontOf(3), 2));
    expect(before.some((s) => s.includes(2))).toBe(true);
    expect(after).toEqual(before.map((s) => s.filter((n) => n !== 2)));
  });

  it('من فتح الموقع من آيفون أو آيباد تُطلب له الخطوط الجديدة، ولا يُعاد تنزيلها لغيره ولا في التطبيق', () => {
    expect(hafsRevision(false, { ios: '18.2', ipad: false })).toBe('?v=2');
    expect(hafsRevision(false, { ios: undefined, ipad: true })).toBe('?v=2');
    expect(hafsRevision(false, { ios: undefined, ipad: false })).toBe('');
    expect(hafsRevision(true, { ios: '18.2', ipad: false })).toBe('');
    // ويحفظها عامل الخدمة بلا إنترنت بهذا الرابط أيضًا
    const rule = /urlPattern: \/(.*qcf4\\\/p.*)\/,/.exec(readFileSync('vite.config.js', 'utf8'))[1];
    for (const u of ['fonts/qcf4/p3.woff2', 'fonts/qcf4/p3.woff2?v=2']) expect(new RegExp(rule).test(`https://x/${u}`)).toBe(true);
  });
});

describe('فاحص لقطات الآيفون', () => {
  // صورة رمادية فيها ١٥ سطرًا من «حبر»، ومعها سطر ناقص إن طُلب
  function page(gapLine) {
    const [w, h] = [400, 870];
    const raw = Buffer.alloc((w + 1) * h, 240);
    for (let y = 0; y < h; y++) raw[y * (w + 1)] = 0;
    for (let l = 0; l < 15; l++) for (let y = 100 + l * 50; y < 135 + l * 50; y++) for (let x = 5; x < 395; x++) {
      if (x % 12 > 3 || (l === gapLine && x > 150)) continue; // أعمدة كالحروف، والخلفية أكثر منها
      raw[y * (w + 1) + 1 + x] = 30;
    }
    const chunk = (name, body) => {
      const len = Buffer.alloc(4);
      len.writeUInt32BE(body.length);
      return Buffer.concat([len, Buffer.from(name), body, Buffer.alloc(4)]);
    };
    const head = Buffer.alloc(13);
    head.writeUInt32BE(w, 0);
    head.writeUInt32BE(h, 4);
    head[8] = 8;
    return Buffer.concat([Buffer.alloc(8), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  }

  it('يكشف السطر الناقص، ولا يشكو من الصفحة الكاملة', () => {
    expect(findGap(readPng(page(null)))).toBeNull();
    expect(findGap(readPng(page(6)))).not.toBeNull();
  });

  it('يُشغَّل على لقطات المصحف في فحص الآيفون', () => {
    expect(readFileSync('scripts/ios/shots.sh', 'utf8')).toMatch(/check-mushaf\.mjs.*iphone-mushaf-light.*iphone-mushaf-dark.*ipad-portrait/);
  });
});
