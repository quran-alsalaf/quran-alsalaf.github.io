// لقطات متجر جوجل بلاي (٢٠٢٦-١٢-١٣): لقطات جوال 1080×1920 من التطبيق المبني نفسه، في store/screenshots.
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
  projects: [{ name: 'phone', use: { viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, hasTouch: true } }],
});
