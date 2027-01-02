// الآية المُدرجة في الملاحظة: يُحذف منها كلمات كاملة ولا يُكتب فيها
import { describe, expect, it } from 'vitest';
import { trimQuote } from '../../src/lib/noteQuote.js';

const Q = 'ألف باء جيم دال';

describe('الحذف من الآية المُدرجة', () => {
  it('حذف حرف من كلمة يحذفها كلها', () => {
    expect(trimQuote(Q, 'ألف با جيم دال', 6)).toEqual({ text: 'ألف جيم دال', caret: 3 });
  });

  it('تحديد يمتد على كلمتين يحذفهما، وحذف الكل يفرغها', () => {
    expect(trimQuote(Q, 'ألدال', 2).text).toBe('دال');
    expect(trimQuote(Q, 'ألف دال', 4).text).toBe('ألف دال');
    expect(trimQuote(Q, '', 0).text).toBe('');
  });

  it('الكتابة واللصق والاستبدال وحذف المسافة وحدها لا تغيرها', () => {
    for (const next of [`${Q} هاء`, 'ألف باء جيم دالx', 'x', 'ألفباء جيم دال']) expect(trimQuote(Q, next, 3).text).toBe(Q);
  });
});
