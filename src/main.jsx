import React from 'react';
import { createRoot } from 'react-dom/client';

// خطا واجهة التطبيق (٢٠٢٦-١٢-٣٠، بقرار صاحب المشروع بعد مقارنة أربعة أزواج بصور؛ كانا «أميري» وحده):
//   Noto Kufi Arabic للعناوين والأسماء والأزرار، وNoto Naskh Arabic للعناوين الصغيرة والشرح والأرقام كلها
//   (src/styles/tokens.css). يُحزمان مع التطبيق ليعمل بلا إنترنت. ولا يمس هذا خط آيات المصحف نفسها
import '@fontsource/noto-kufi-arabic/400.css';
import '@fontsource/noto-kufi-arabic/500.css';
import '@fontsource/noto-kufi-arabic/600.css';
import '@fontsource/noto-kufi-arabic/700.css';
import '@fontsource/noto-kufi-arabic/800.css';
import '@fontsource/noto-naskh-arabic/400.css';
import '@fontsource/noto-naskh-arabic/500.css';
import '@fontsource/noto-naskh-arabic/600.css';
import '@fontsource/noto-naskh-arabic/700.css';
// خط ترويسة صفحة المصحف وحدها (الجزء، اسم السورة، رقم الصفحة) — أميري، بطلب صاحب المشروع ٢٠٢٦-٠٩-٢٣.
// وزن عادي لا غامق (بطلب صاحب المشروع ٢٠٢٦-٠٩-٢٥) لوضوح القراءة
import '@fontsource/amiri/400.css';
// خط محتوى التفسير والمعاني والعمل والفوائد (Scheherazade New، بطلب صاحب المشروع ٢٠٢٦-١١-١٦ بعد مقارنة
// خمسة خطوط نسخ تشبه خط تطبيق «آية»؛ كان Rubik)
import '@fontsource/scheherazade-new/400.css';
import '@fontsource/scheherazade-new/600.css';
import '@fontsource/scheherazade-new/700.css';

import './styles/tokens.css';
import './styles/global.css';
import App from './App.jsx';
import { applyWeeksTint } from './lib/settings.js';
import { applyLang } from './lib/i18n.js';
import { isNative, platform } from './lib/native.js';

// المظهر (الخلفية واللون) طُبق قبل الرسم في سكربت index.html — src/lib/appearance.js
applyLang(); // اتجاه الصفحة ولغتها (بدأها سكربت index.html قبل الرسم) — src/lib/i18n.js
applyWeeksTint(); // تمييز مقررات الأسابيع كما اختاره المستخدم في الإعدادات (ملغى افتراضيًا)
// التطبيق الأصلي: data-native على <html> كتبها scripts/native-web.mjs بـ«android» (للأنماط قبل أول رسم)، وهنا
// تصير المنصة نفسها («ios» في الآيفون والآيباد) — والأنماط تعامل المنصتين معاملة واحدة (حواف الشاشة)
if (isNative()) document.documentElement.dataset.native = platform();
// جولة لقطات الآيفون في فحص GitHub وحده (src/lib/iosShots.js، vite.config.js ← __IOS_SHOTS__)
// وتبدأ من حال ثابتة في أول فتح (قبل رسم التطبيق: بلا الدليل الترحيبي، الصفحة ٣، لون أزرق)، ويطبق سكربت
// index.html خلفيتها ولونها من الفتح الثاني (يعيد فتحه scripts/ios/shots.sh)
// eslint-disable-next-line no-undef
if (__IOS_SHOTS__) {
  if (!localStorage.getItem('qs.shots')) {
    localStorage.clear();
    const seed = { 'qs.shots': '1', 'hq.page': '3', 'hq.bg': 'beige', 'hq.accent': 'blue', 'hq.riwayah': 'hafs', 'hq.welcome': 'seen' };
    for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
  }
  import('./lib/iosShots.js').then((m) => m.start());
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
