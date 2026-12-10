package com.quranalsalaf.app;

import android.content.Context;
import android.content.SharedPreferences;

/**
 * لغة التطبيق في أندرويد («اللغات» الجلسة ١ج، ٢٠٢٦-١٢-١٠): بها تُكتب الإشعارات والويدجتات والتطبيق مغلق.
 *   • تحفظها الصفحة كلما أرسلت حال الويدجتين (src/lib/widgets.js ← lang، وQuranWidgetsPlugin)، وذاك عند فتح
 *     التطبيق وعند الرجوع إليه وعند تغيير اللغة من الإعدادات.
 *   • وما لم تُرسل بعدُ: العربية.
 *   • أما اسم التطبيق تحت أيقونته واسمه في قائمة الويدجتات فيحددهما أندرويد بلغة الجوال نفسه (res/values-en).
 */
public final class AppLang {

    private static final String PREFS = "quran_lang";
    private static final String KEY = "lang";

    private AppLang() {}

    private static SharedPreferences prefs(Context c) {
        return c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** يحفظ اللغة ('ar' | 'en')، وغيرهما لا يغيّر شيئًا. */
    public static void save(Context c, String lang) {
        if (!"ar".equals(lang) && !"en".equals(lang)) return;
        prefs(c).edit().putString(KEY, lang).apply();
    }

    /** هل لغة التطبيق الإنجليزية؟ */
    public static boolean en(Context c) {
        return "en".equals(prefs(c).getString(KEY, "ar"));
    }

    /** النص بلغة التطبيق. */
    public static String pick(Context c, String ar, String english) {
        return Texts.pick(en(c), ar, english);
    }

    /** الأرقام بخط لغة التطبيق. */
    public static String digits(Context c, String s) {
        return Texts.digits(en(c), s);
    }
}
