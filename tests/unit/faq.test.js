// الأسئلة الشائعة في «المساعدة والتواصل» (٢٠٢٦-١١-٢٤): النصوص المعتمدة، وأن كل اسم مكان مذكور في الأجوبة
// موجود في واجهة التطبيق حرفًا بحرف، وأن سؤال التذكير في التطبيق الأصلي وحده — src/lib/faq.js
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FAQ, faqFor } from '../../src/lib/faq.js';

const all = FAQ.flatMap((s) => s.items);

// نصوص الواجهة كلها: المكوّنات وApp.jsx والمكتبات
const dir = join(process.cwd(), 'src');
const ui = [
  ...readdirSync(join(dir, 'components')).filter((f) => f.endsWith('.jsx')).map((f) => join(dir, 'components', f)),
  ...readdirSync(join(dir, 'lib')).filter((f) => f.endsWith('.js') && f !== 'faq.js').map((f) => join(dir, 'lib', f)),
  join(dir, 'App.jsx'),
]
  .map((f) => readFileSync(f, 'utf8'))
  .join('\n');

// أسماء الأماكن في الجواب: ما بين «» وأجزاء المسارات بـ«←»
function places(a) {
  const quoted = [...a.matchAll(/«([^»]+)»/g)].map((m) => m[1]);
  const path = a.includes('←')
    ? a
        .split(/[.:،]/)
        .filter((p) => p.includes('←'))
        .flatMap((p) => p.split('←'))
        .map((p) => p.trim().replace(/^(?:بعدها من|تجده في|من) /, ''))
        .filter((p) => p && !p.includes('«'))
    : [];
  return [...quoted, ...path];
}

describe('الأسئلة الشائعة', () => {
  // ٢٠٢٦-١٢-٠٧ (بطلب صاحب المشروع): حُدّثت لتشمل كل ما في التطبيق، بلا ذكر مصادر المعاني ولا العمل بالآيات
  it('خمسة أقسام بالترتيب المعتمد و٢٣ سؤالًا، بلا سؤال مصادر المحتوى', () => {
    expect(FAQ.map((s) => s.title)).toEqual(['القراءة والمصحف', 'الاستماع', 'الختمة والحفظ', 'بياناتي', 'عامة']);
    expect(all).toHaveLength(23);
    expect(all.map((i) => i.a).join(' ')).not.toMatch(/الميسّر في غريب|مصدر/);
    expect(all.some((i) => i.q.includes('من أين المحتوى'))).toBe(false);
    expect(new Set(all.map((i) => i.q)).size).toBe(all.length);
    for (const i of all) {
      expect(i.q.endsWith('؟')).toBe(true);
      expect(i.a.length).toBeGreaterThan(10);
    }
  });

  it('سؤال المحتوى الجديد: يصل تلقائيًّا بلا تحديث التطبيق، بلا عدد', () => {
    const i = all.find((x) => x.q === 'هل يُضاف إلى التطبيق محتوى جديد؟');
    expect(i.a).not.toMatch(/[0-9٠-٩]/);
    expect(all.some((x) => x.q.includes('يُضاف شيئًا فشيئًا'))).toBe(false);
  });

  it('كل اسم مكان في الأجوبة موجود في واجهة التطبيق حرفًا بحرف', () => {
    const names = all.flatMap((i) => places(i.a));
    expect(names).toEqual(expect.arrayContaining(['الإعدادات التخصيصية', 'الرواية', 'النسخ الاحتياطي', 'دليل التطبيق', 'تعديل الخطة']));
    for (const n of names) expect(ui, n).toContain(n);
  });

  it('أسئلة التذكير والويدجت وقفل الشاشة في التطبيق الأصلي وحده', () => {
    const qs = (native) => faqFor(native).flatMap((s) => s.items.map((i) => i.q));
    for (const q of [
      'كيف أضبط تذكيرًا يوميًّا بالورد؟',
      'هل تستمر التلاوة إذا أقفلت الشاشة؟',
      'كيف أضع ويدجت «ختمتي اليوم» أو «آية اليوم» على الشاشة الرئيسية؟',
    ]) {
      expect(qs(true)).toContain(q);
      expect(qs(false)).not.toContain(q);
    }
    expect(qs(true)).toHaveLength(23);
    expect(qs(false)).toHaveLength(20);
  });
});
