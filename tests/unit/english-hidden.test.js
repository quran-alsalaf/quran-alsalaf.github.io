// الإنجليزية مخفية حتى ما بعد النشر (٢٠٢٦-١٢-١٣، بقرار صاحب المشروع؛ src/data/languages.js)
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { ENGLISH_DATA, ENGLISH_ON, LANG_PREVIEW_KEY } from '../../src/data/languages.js';
import { englishAvailable } from '../../src/lib/i18n.js';
import { keepInNative } from '../../scripts/native-web.mjs';

describe('إخفاء الإنجليزية', () => {
  it('مخفية الآن، ومفتاح المعاينة للاختبارات وحدها', () => {
    expect(ENGLISH_ON).toBe(false);
    expect(LANG_PREVIEW_KEY).toBe('qs.langPreview');
  });

  it('متاحة: بالتشغيل، أو في اختبارات الوحدات، أو بمفتاح المعاينة؛ وإلا فلا', () => {
    expect(englishAvailable({ on: false, test: false, preview: false })).toBe(false);
    expect(englishAvailable({ on: false, test: false, preview: true })).toBe(true);
    expect(englishAvailable({ on: true, test: false, preview: false })).toBe(true);
    expect(englishAvailable({ on: false, test: true, preview: false })).toBe(true);
    // بلا تحديد: من مفتاح المعاينة المحفوظ
    localStorage.removeItem(LANG_PREVIEW_KEY);
    expect(englishAvailable({ on: false, test: false })).toBe(false);
    localStorage.setItem(LANG_PREVIEW_KEY, '1');
    expect(englishAvailable({ on: false, test: false })).toBe(true);
    localStorage.removeItem(LANG_PREVIEW_KEY);
  });

  it('ملفا المحتوى الإنجليزي لا يدخلان في أندرويد وهي مخفية، ويدخلان إذا أُعيدت', () => {
    expect(ENGLISH_DATA).toEqual(['data/translation-en.json', 'data/tafsir-mukhtasar-en.json']);
    for (const f of ENGLISH_DATA) {
      expect(existsSync(`public/${f}`)).toBe(true);
      expect(keepInNative(f)).toBe(false);
      expect(keepInNative(f, true)).toBe(true);
    }
    expect(keepInNative('data/quran.json')).toBe(true);
  });

  // بعد البناء (npm test يبني أولًا): لا يُخزَّنان مسبقًا، وسكربت index.html يقرأ القيمة المحقونة
  // (المسارات من جذر المستودع: URL في بيئة jsdom ليس URL الذي يقبله node:fs)
  const SW = 'dist/sw.js';
  it.runIf(existsSync(SW))('البناء: عامل الخدمة لا يخزّنهما مسبقًا، وindex.html بلا __ENGLISH_ON__', () => {
    const sw = readFileSync(SW, 'utf8');
    expect(sw).not.toMatch(/translation-en\.json|tafsir-mukhtasar-en\.json/);
    expect(sw).toMatch(/data\/quran\.json/);
    const html = readFileSync('dist/index.html', 'utf8');
    expect(html).not.toContain('__ENGLISH_ON__');
    expect(html).toContain(`var on = ${ENGLISH_ON} || localStorage.getItem('qs.langPreview') === '1';`);
  });
});
