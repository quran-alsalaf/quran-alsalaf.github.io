// يولّد أيقونات التطبيق: خلفية ملوّنة تملأ المربع بالكامل، وعليها
// الكتاب المفتوح مستخرجًا من الشعار نفسه ومثخَّنًا ليُقرأ ككتاب.
//
// لماذا لا يُستعمل الشعار كاملًا أيقونةً: نصّه سطران، ويستحيل قراءتهما
// بحجم ٦٠ بكسل على شاشة الجوال، فتبدو الأيقونة باهتة بين غيرها.
// أما الشعار كاملًا فيبقى في شاشة الافتتاح حيث المساحة تكفي لقراءته.
//
// ولماذا يُثخَّن الكتاب: شكله في الشعار نسبته ٤٫٦:١، أي عريض قصير
// بصفحتين رفيعتين، فيُقرأ من بعيد كعلامة أو سهم لا ككتاب. والتثخين
// يردّ نسبته إلى ٢٫٧:١ تقريبًا فتظهر الصفحتان منفصلتين ويعمق الانفراج.
import pkg from 'jimp';
import { access, mkdir, writeFile } from 'node:fs/promises';

const Jimp = pkg.default ?? pkg;
const PARTS = 'public/icons/parts';
const OUT = 'public/icons';

const VARIANTS = {
  navy: { bg: [0x1a, 0x01, 0x65], ink: [0xfe, 0x7d, 0x1b], mark: 'book-orange.png' },
  blue: { bg: [0x00, 0x96, 0xe3], ink: [0xff, 0xff, 0xff], mark: 'book-white.png' },
};

const ACTIVE = process.env.ICON_VARIANT || 'navy';

// درجة التثخين المعتمدة (الدرجة «هـ»)
const STRETCH = 1.6;
const DILATE = 9;

/*
  مقاس الكتاب داخل الأيقونة:
   ٠٫٨٢ للأيقونات العادية
   ٠٫٧٠ للنسخة القابلة للقص — بعد التثخين صار الكتاب أطول، فلو بقي
        على مقاسه السابق لاقترب ركناه من حدّ دائرة الأمان (٨٠٪ من العرض)
        التي يقصّ أندرويد خارجها
*/
const SIZES = [
  { name: 'icon-192.png', size: 192, mark: 0.82 },
  { name: 'icon-512.png', size: 512, mark: 0.82 },
  { name: 'apple-touch-icon.png', size: 180, mark: 0.82 },
  { name: 'icon-maskable-512.png', size: 512, mark: 0.7 },
  { name: 'favicon-64.png', size: 64, mark: 0.84 },
];

// يوسّع الشكل رأسيًّا: شفافية كل بكسل تصير أعلى شفافية في عمود حوله
function dilateVertical(img, radius, ink) {
  if (radius <= 0) return img;
  const { width: w, height: h, data } = img.bitmap;
  const out = img.clone();
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      let best = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        const a = data[(yy * w + x) * 4 + 3];
        if (a > best) best = a;
      }
      const o = (y * w + x) * 4;
      out.bitmap.data[o] = ink[0];
      out.bitmap.data[o + 1] = ink[1];
      out.bitmap.data[o + 2] = ink[2];
      out.bitmap.data[o + 3] = best;
    }
  }
  return out;
}

async function thickenedBook(variant) {
  const v = VARIANTS[variant];
  let book = await Jimp.read(`${PARTS}/${v.mark}`);

  // هامش قبل المطّ لئلا تُقصّ الحواف بعد التوسيع
  const padded = new Jimp(book.bitmap.width, Math.round(book.bitmap.height * 1.9), 0x00000000);
  padded.composite(book, 0, Math.round((padded.bitmap.height - book.bitmap.height) / 2));
  book = padded;
  book.resize(book.bitmap.width, Math.round(book.bitmap.height * STRETCH), Jimp.RESIZE_BICUBIC);

  book = dilateVertical(book, DILATE, v.ink);
  book.autocrop({ cropOnlyFrames: false, tolerance: 0.002 });
  return book;
}

async function buildIcon(book, variant, size, markRatio, outPath) {
  const v = VARIANTS[variant];
  const canvas = new Jimp(size, size, Jimp.rgbaToInt(v.bg[0], v.bg[1], v.bg[2], 255));

  const w = Math.round(size * markRatio);
  const h = Math.round((w * book.bitmap.height) / book.bitmap.width);
  const fitted = book.clone().resize(w, h, Jimp.RESIZE_BICUBIC);

  canvas.composite(fitted, Math.round((size - w) / 2), Math.round((size - h) / 2));
  await canvas.writeAsync(outPath);
  return { w, h };
}

await mkdir(OUT, { recursive: true });

const book = await thickenedBook(ACTIVE);
const ratio = (book.bitmap.width / book.bitmap.height).toFixed(2);
console.log(`الكتاب بعد التثخين: ${book.bitmap.width}×${book.bitmap.height} — نسبته ${ratio}:1`);

for (const { name, size, mark } of SIZES) {
  const { w, h } = await buildIcon(book, ACTIVE, size, mark, `${OUT}/${name}`);
  console.log(`  ✓ ${name} (${size}×${size}) — الكتاب ${w}×${h}`);
}

console.log(`\nالتصميم المعتمد: ${ACTIVE}`);

// ===== أيقونات تطبيق أندرويد (Capacitor، ٢٠٢٦-١١-١٨) — إن وُجد مشروعه (android/) =====
// بالتصميم نفسه، في مجلدات كثافات الشاشة:
//   • ic_launcher و ic_launcher_round: لأندرويد ٧ وما قبله (مربعة، ومستديرة مقصوصة دائرةً)
//   • ic_launcher_foreground: الطبقة الأمامية للأيقونة المتكيّفة (أندرويد ٨ فأحدث)، شفافة وعليها الكتاب،
//     وخلفيتها لون ic_launcher_background (android/app/src/main/res/values/ic_launcher_background.xml).
//     يقصّ النظام منها دائرة أو مربعًا مستديرًا قطره ثلثا عرضها (٧٢ من ١٠٨). والكتاب فيها ٠٫٥٧ من عرضها،
//     أي ٠٫٨٦ مما يظهر (الخيار «أ١ — أكبر»، بقرار صاحب المشروع ٢٠٢٦-١١-١٨؛ كان ٠٫٥٠)، وركناه داخل الدائرة
const RES = 'android/app/src/main/res';
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const hasAndroid = await access(RES).then(() => true, () => false);
if (hasAndroid) {
  const v = VARIANTS[ACTIVE];
  for (const [d, k] of Object.entries(DENSITIES)) {
    const dir = `${RES}/mipmap-${d}`;
    await mkdir(dir, { recursive: true });
    const legacy = Math.round(48 * k);
    await buildIcon(book, ACTIVE, legacy, 0.86, `${dir}/ic_launcher.png`);
    const round = new Jimp(legacy, legacy, Jimp.rgbaToInt(v.bg[0], v.bg[1], v.bg[2], 255));
    const rw = Math.round(legacy * 0.84);
    const rh = Math.round((rw * book.bitmap.height) / book.bitmap.width);
    round.composite(book.clone().resize(rw, rh, Jimp.RESIZE_BICUBIC), Math.round((legacy - rw) / 2), Math.round((legacy - rh) / 2));
    round.circle();
    await round.writeAsync(`${dir}/ic_launcher_round.png`);
    const fg = Math.round(108 * k);
    const front = new Jimp(fg, fg, 0x00000000);
    const fw = Math.round(fg * 0.573);
    const fh = Math.round((fw * book.bitmap.height) / book.bitmap.width);
    front.composite(book.clone().resize(fw, fh, Jimp.RESIZE_BICUBIC), Math.round((fg - fw) / 2), Math.round((fg - fh) / 2));
    await front.writeAsync(`${dir}/ic_launcher_foreground.png`);
    console.log(`  ✓ أندرويد ${d}: ${legacy}×${legacy} · الأمامية ${fg}×${fg}`);
  }
}

// ===== أيقونة تطبيق الآيفون والآيباد وشاشة إقلاعه (الآيفون ١، ٢٠٢٦-١٢-١٦) — إن وُجد مشروعه (ios/) =====
//   • الأيقونة: مقاس واحد ١٠٢٤ يصغّره النظام لكل مكان، بالتصميم نفسه (الكتاب ٠٫٨٢ من العرض كأيقونة الموقع على
//     الآيفون)، وبلا شفافية (rgba(false)): آب ستور يرفض أيقونة فيها قناة شفافية. والنظام يستدير زواياها بنفسه
//   • شاشة الإقلاع (ios/App/App/Base.lproj/LaunchScreen.storyboard): خلفية كحلية وفي وسطها الكتاب بعرض ثابت
//     SPLASH_BOOK_PT نقطة على كل جهاز، كشاشة إقلاع أندرويد. هنا صوره الثلاث (١× و٢× و٣×) شفافة الخلفية
const IOS = 'ios/App/App/Assets.xcassets';
export const SPLASH_BOOK_PT = 140;
const hasIOS = await access(IOS).then(() => true, () => false);
if (hasIOS) {
  const icon = `${IOS}/AppIcon.appiconset/AppIcon-512@2x.png`;
  const v = VARIANTS[ACTIVE];
  const canvas = new Jimp(1024, 1024, Jimp.rgbaToInt(v.bg[0], v.bg[1], v.bg[2], 255));
  const w = Math.round(1024 * 0.82);
  const h = Math.round((w * book.bitmap.height) / book.bitmap.width);
  canvas.composite(book.clone().resize(w, h, Jimp.RESIZE_BICUBIC), Math.round((1024 - w) / 2), Math.round((1024 - h) / 2));
  // بلا قناة الشفافية: pngjs نفسه (الذي يكتب به jimp) بنوع ألوان RGB
  const { PNG } = await import('pngjs');
  const png = new PNG({ width: 1024, height: 1024 });
  canvas.bitmap.data.copy(png.data);
  await writeFile(icon, PNG.sync.write(png, { colorType: 2, inputColorType: 6, inputHasAlpha: true }));
  console.log('  ✓ الآيفون: الأيقونة 1024×1024 بلا شفافية');
  const dir = `${IOS}/SplashBook.imageset`;
  await mkdir(dir, { recursive: true });
  for (const k of [1, 2, 3]) {
    const bw = SPLASH_BOOK_PT * k;
    const bh = Math.round((bw * book.bitmap.height) / book.bitmap.width);
    await book.clone().resize(bw, bh, Jimp.RESIZE_BICUBIC).writeAsync(`${dir}/splash-book@${k}x.png`);
  }
  console.log(`  ✓ الآيفون: كتاب شاشة الإقلاع بعرض ${SPLASH_BOOK_PT} نقطة (١× و٢× و٣×)`);
}
