// مقررات الأسابيع من الأعراف إلى التحريم (٢٠٢٦-١٢-٠٨): مع «تمييز مقررات الأسابيع» تظهر صفحاتها مظلّلة بالتناوب،
// في حفص وورش، كما كانت البقرة…الأنعام وجزءا تبارك وعمّ
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openApp } from './helpers.js';

const read = (p) => JSON.parse(readFileSync(new URL(`../../public/data/${p}`, import.meta.url), 'utf8'));

for (const riwayah of ['hafs', 'warsh']) {
  test(`الكهف ٢٠–٢١ (حدّ مقررين) مظلّلة بالتناوب في ${riwayah === 'hafs' ? 'حفص' : 'ورش'}`, async ({ page }) => {
    const dir = riwayah === 'hafs' ? '' : 'warsh/';
    const quran = read(`${dir}quran.json`);
    const { weeks } = read(`${dir}memos.json`);
    const at = (a) => quran.verses.findIndex((v) => v.s === 18 && v.a === a);
    const week = (v) => weeks.findIndex(([a, b]) => v >= a && v <= b);
    const [v20, v21] = [at(20), at(21)];
    // حدّ بين مقررين: أحدهما مظلَّل والآخر لا
    expect(week(v21)).toBe(week(v20) + 1);

    await openApp(page, { 'hq.riwayah': riwayah, 'hq.weeks': 'on', 'hq.page': String(quran.verses[v21].p) });
    const word = (v) => page.locator(`.mushaf-page:not(.mushaf-page--pending) .w[data-v="${v}"]`).first();
    for (const v of [v20, v21]) {
      if (week(v) % 2 === 0) await expect(word(v)).toHaveClass(/w--week/);
      else await expect(word(v)).not.toHaveClass(/w--week/);
    }
  });
}
