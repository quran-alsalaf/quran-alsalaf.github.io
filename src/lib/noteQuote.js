// الآية المُدرجة في خانة الملاحظة (٢٠٢٧-٠١-٠٢، بقرار صاحب المشروع): يُحذف منها ويُحدَّد ويُنسخ، ولا يُكتب فيها.
// والحذف كلمات كاملة: ما مسّ الحذف من كلمة أزالها كلها، لئلا يبقى من القرآن كلمة ناقصة الحروف أو الحركات.
//   prev: الباقي من الآية · next: ما صار إليه بعد تغيير المتصفح · caret: موضع المؤشر بعده
// ⇐ { text: الباقي الجديد، caret: موضع المؤشر }، وما ليس حذفًا خالصًا (كتابة أو لصق) يُرد فيبقى prev
export function trimQuote(prev, next, caret) {
  const same = { text: prev, caret: Math.max(0, Math.min(caret, prev.length)) };
  const removed = prev.length - next.length;
  if (removed <= 0) return same;
  const cut = (at) => prev.slice(0, at) + prev.slice(at + removed) === next;
  let start = caret;
  if (start < 0 || !cut(start)) {
    start = 0;
    while (start < next.length && prev[start] === next[start]) start++;
    if (!cut(start)) return same;
  }
  const kept = [];
  let from = 0;
  let at = null; // موضع أول كلمة أُزيلت
  for (const word of prev.split(' ')) {
    const to = from + word.length;
    if (from < start + removed && to > start) at ??= kept.join(' ').length;
    else kept.push(word);
    from = to + 1;
  }
  if (at == null) return same;
  return { text: kept.join(' '), caret: at };
}
