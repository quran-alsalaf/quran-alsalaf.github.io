// سياسة الخصوصية (public/privacy.html، ٢٠٢٦-١٢-١٣): تذكر كل خادم يتصل به التطبيق ورقم التواصل نفسه،
// فإن أُضيف مصدر صوت أو تغير الرقم أو الموقع فشل هذا الاختبار حتى تُحدَّث الصفحة
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import reciters from '../../src/data/reciters.json';
import { WHATSAPP_SHOWN } from '../../src/lib/feedback.js';
import { SITE_URL } from '../../src/lib/native.js';

const html = readFileSync('public/privacy.html', 'utf8');
const host = (url) => new globalThis.URL(url.replace(/\{[^}]+\}/g, 'x')).host;

describe('سياسة الخصوصية', () => {
  it('عربية من اليمين، بعنوانها وتاريخ آخر تحديث', () => {
    expect(html).toMatch(/<html lang="ar" dir="rtl">/);
    expect(html).toContain('<h1>سياسة الخصوصية</h1>');
    expect(html).toMatch(/آخر تحديث: .+ ٢٠٢٦/);
  });

  it('تذكر كل خوادم التلاوات', () => {
    const hosts = Object.values(reciters.sources).map(host);
    expect(hosts.length).toBeGreaterThan(0);
    for (const h of hosts) expect(html).toContain(h);
  });

  it('تذكر موقع التطبيق ورقم التواصل نفسه الذي في التطبيق', () => {
    expect(html).toContain(host(SITE_URL));
    expect(html).toContain(WHATSAPP_SHOWN);
  });

  it('تذكر خادم آب ستور الذي يسأله تنبيه التحديث في الآيفون (آيفون ٣ ب)', () => {
    const swift = readFileSync('ios/App/App/Update/StoreLookup.swift', 'utf8');
    const endpoint = /static let endpoint = "([^"]+)"/.exec(swift)[1];
    expect(html).toContain(host(endpoint));
    expect(html).toContain('<h2>خدمات جوجل بلاي وآب ستور</h2>');
  });

  it('رابطها في بيانات المتجر', () => {
    expect(readFileSync('store/google-play.md', 'utf8')).toContain(`${SITE_URL.replace(/\/$/, '')}/privacy.html`);
  });
});
