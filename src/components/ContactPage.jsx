import { useEffect, useState } from 'react';
import { CONTACT_NOTE, WHATSAPP_SHOWN, contactMessage, deviceInfo, openExternal, whatsappUrl } from '../lib/feedback.js';
import { faqFor } from '../lib/faq.js';
import { hasNative, isIOS, isNative } from '../lib/native.js';
import { supported as canDownload } from '../lib/offline.js';
import { t } from '../lib/i18n.js';
import './ContactPage.css';

/*
  «المساعدة والتواصل» (كان «للشكاوى والاقتراحات»، وقبله «تواصل معنا») (٢٠٢٦-١١-٢٠، الجلسة ٣ ب): صفحة فرعية في الإعدادات، نصها بقرار صاحب المشروع: رسالة تنبه إلى أن
  التطبيق بُرمج بمساعدة الذكاء الاصطناعي، ورقم الواتساب ظاهرًا، وزر يفتح المحادثة برسالة جاهزة «السلام عليكم،»
  (وكان في آخرها حتى ٢٠٢٦-١٢-١٨ سطر بنسخة التطبيق والجهاز والرواية) — src/lib/feedback.js
  وفي أولها الأسئلة الشائعة (٢٠٢٦-١١-٢٤، بقرار صاحب المشروع) — src/lib/faq.js: أقسام، وكل سؤال يُفتح ويُطوى
  وحده (<details>)، ثم «لم تجد جوابك؟ راسلنا» فالواتساب.
  والنصوص كلها بلغة الواجهة («اللغات» ١ج، ٢٠٢٦-١٢-١٠): الأسئلة وأجوبتها، والرسالة الجاهزة، والرقم نفسه.
*/
export default function ContactPage() {
  const [device, setDevice] = useState({ native: isNative() });
  useEffect(() => {
    let live = true;
    deviceInfo().then((d) => live && setDevice(d));
    return () => {
      live = false;
    };
  }, []);
  const url = whatsappUrl(contactMessage());

  // في أندرويد يُفتح واتساب بأندرويد نفسه، وفي الموقع والآيفون بالرابط (والآيفون يفتح ما خرج عن التطبيق في
  // واتساب أو سفاري)
  const onClick = (e) => {
    if (!hasNative('feedback')) return;
    e.preventDefault();
    openExternal(url);
  };

  return (
    <div className="contact">
      <Faq has={device.native && hasNative} />
      <h3 className="contact__title">{t('لم تجد جوابك؟ راسلنا')}</h3>
      <p className="contact__note">{t(CONTACT_NOTE)}</p>
      <div className="contact__number">
        <WhatsAppIcon />
        <span dir="ltr">{WHATSAPP_SHOWN}</span>
      </div>
      <a className="contact__button" href={url} target="_blank" rel="noopener noreferrer" onClick={onClick}>
        {t('مراسلة على واتساب')}
      </a>
    </div>
  );
}

// الأسئلة الشائعة: أقسام بعناوين، وتحت كل قسم أسئلته مطوية
function Faq({ has }) {
  return (
    <div className="faq">
      <h3 className="contact__title">{t('الأسئلة الشائعة')}</h3>
      {faqFor(has, { offline: canDownload(), ios: isIOS() }).map((s) => (
        <section className="faq__section" key={s.title}>
          <h4 className="faq__sectionTitle">{t(s.title)}</h4>
          <div className="faq__group">
            {s.items.map((i) => (
              <details className="faq__item" key={i.q}>
                <summary className="faq__q">
                  <span>{t(i.q)}</span>
                  <svg className="faq__chev" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </summary>
                <p className="faq__a">{t(i.a)}</p>
              </details>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="contact__icon">
      <path
        d="M4.2 19.8 5.3 16A8.2 8.2 0 1 1 8 18.7l-3.8 1.1Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M9.2 8.6c.2-.4.6-.5.9-.4l.5.1c.2 0 .3.2.4.4l.6 1.4c.1.2 0 .4-.1.6l-.5.6c.6 1.2 1.5 2.1 2.7 2.7l.6-.5c.2-.1.4-.2.6-.1l1.4.6c.2.1.4.2.4.4v.5c.1.4-.1.7-.4.9-.7.5-1.6.6-2.4.3a8.6 8.6 0 0 1-4.6-4.6c-.3-.8-.2-1.7.3-2.4Z"
        fill="currentColor"
      />
    </svg>
  );
}
