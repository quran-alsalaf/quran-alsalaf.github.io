// لقطات المتجرين من التطبيق المبني نفسه: جوجل بلاي (٢٠٢٦-١٢-١٣) جوال 1080×1920 في store/screenshots،
// وآب ستور («آيفون ٥ أ»، ٢٠٢٦-١٢-٢٠) آيفون ٦٫٩ بوصة 1320×2868 وآيباد ١٣ بوصة 2064×2752 في store/screenshots/app-store.
// التشغيل: npm run build ثم npm run store:shots — وليست من الاختبارات (لا تعمل مع npm test)
import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import base from '../playwright.config.js';

export default defineConfig({
  ...base,
  testDir: '.',
  testMatch: 'shots.spec.js',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  outputDir: '../test-results/store',
  // الخادم من جذر المستودع (لا من مجلد هذا الملف)
  webServer: { ...base.webServer, cwd: fileURLToPath(new URL('..', import.meta.url)) },
  // جوال 360×640 بكثافة ٣ ⇐ 1080×1920 (نسبة 9:16، وجوجل تقبل حتى 2:1)
  projects: [
    { name: 'phone', use: { viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, hasTouch: true } },
    // آيفون ٦٫٩ بوصة (مقاس آيفون 16 Pro Max): 440×956 بكثافة ٣ ⇐ 1320×2868، وآبل تأخذ منه لكل الآيفونات الأصغر
    { name: 'iphone', use: { viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true } },
    // آيباد ١٣ بوصة بالطول: 1032×1376 بكثافة ٢ ⇐ 2064×2752، وآبل تأخذ منه لكل الآيبادات
    { name: 'ipad', use: { viewport: { width: 1032, height: 1376 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } },
  ],
});
