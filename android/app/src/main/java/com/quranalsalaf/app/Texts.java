package com.quranalsalaf.app;

/**
 * نصوص أندرويد بلغة التطبيق («اللغات» الجلسة ١ج، ٢٠٢٦-١٢-١٠) — بلا أندرويد، فتُختبر وحدها (TextsTest).
 * اللغة نفسها تحفظها AppLang مما ترسله الصفحة (src/lib/widgets.js ← lang).
 *   • العربية بأرقام عربية (٠١٢)، والإنجليزية بأرقام غربية (012)، كالتطبيق (num في src/lib/i18n.js).
 */
public final class Texts {

    private Texts() {}

    /** النص بلغة التطبيق: en إنجليزية، وإلا العربية. */
    public static String pick(boolean en, String ar, String english) {
        return en ? english : ar;
    }

    /** الأرقام بخط اللغة: عربية في العربية، وكما هي في الإنجليزية. */
    public static String digits(boolean en, String s) {
        return en ? s : arabicDigits(s);
    }

    /** «٢ من ٣» · «2 of 3». */
    public static String ofTotal(boolean en, int done, int total) {
        return en ? done + " of " + total : arabicDigits(done + " من " + total);
    }

    /** الأرقام الغربية في s بأرقام عربية. */
    public static String arabicDigits(String s) {
        StringBuilder b = new StringBuilder(s.length());
        for (char ch : s.toCharArray()) b.append(ch >= '0' && ch <= '9' ? (char) ('٠' + (ch - '0')) : ch);
        return b.toString();
    }
}
