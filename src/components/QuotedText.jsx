// نص بين علامتين (كالآية بين ﴿ ﴾ في توجيهات «العمل بالآيات») بتنسيق مميز. في ملف مستقل (٢٠٢٦-١٢-٠٩) ليستعمله
// «سجل العمل» (AmalLog.jsx) دون تحميل صفحات المحتوى كلها؛ ويُصدَّر من StudySheet.jsx أيضًا كما كان
export function QuotedText({ text, open, close, keepMarks, className = 'study__quote' }) {
  const parts = [];
  let rest = text;
  let key = 0;
  while (rest) {
    const a = rest.indexOf(open);
    const b = a >= 0 ? rest.indexOf(close, a + 1) : -1;
    if (a < 0 || b < 0) {
      parts.push(rest);
      break;
    }
    if (a > 0) parts.push(rest.slice(0, a));
    const inner = rest.slice(a + open.length, b);
    parts.push(
      <span key={key++} className={className}>
        {keepMarks ? `${open}${inner}${close}` : inner}
      </span>
    );
    rest = rest.slice(b + close.length);
  }
  return parts;
}
