package com.quranalsalaf.app;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

/** نصوص أندرويد بلغة التطبيق («اللغات» ١ج): الاختيار، والأرقام، و«٢ من ٣». */
public class TextsTest {

    @Test
    public void pickByLanguage() {
        assertEquals("ختمة الورد", Texts.pick(false, "ختمة الورد", "Daily Reading Khatma"));
        assertEquals("Daily Reading Khatma", Texts.pick(true, "ختمة الورد", "Daily Reading Khatma"));
    }

    @Test
    public void digitsByLanguage() {
        assertEquals("٤٥٪", Texts.digits(false, "45٪"));
        assertEquals("45%", Texts.digits(true, "45%"));
        assertEquals("٠١٢٣٤٥٦٧٨٩", Texts.arabicDigits("0123456789"));
    }

    @Test
    public void ofTotal() {
        assertEquals("٢ من ٣", Texts.ofTotal(false, 2, 3));
        assertEquals("2 of 3", Texts.ofTotal(true, 2, 3));
    }
}
