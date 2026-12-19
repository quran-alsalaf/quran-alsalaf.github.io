import Capacitor
import UIKit

/// واجهة التطبيق (Main.storyboard): صفحة Capacitor نفسها، وتُسجَّل فيها إضافات التطبيق المكتوبة له
/// (لا من حزم npm): مشغّل التلاوة QuranAudio («آيفون ٢ أ»)، وحفظ الصوت على الجهاز QuranDownloads («آيفون ٢ ب»)،
/// وتذكير الختمة QuranReminders («آيفون ٣ أ»)، والحفظ في الصور QuranGallery ونافذة التقييم وروابط آب ستور QuranFeedback
/// وتنبيه التحديث QuranUpdate («آيفون ٣ ب»)، وويدجت «ختمتي اليوم» QuranWidgets («آيفون ٤ أ»).
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(QuranAudioPlugin())
        bridge?.registerPluginInstance(QuranDownloadsPlugin())
        bridge?.registerPluginInstance(QuranRemindersPlugin())
        bridge?.registerPluginInstance(QuranGalleryPlugin())
        bridge?.registerPluginInstance(QuranFeedbackPlugin())
        bridge?.registerPluginInstance(QuranUpdatePlugin())
        bridge?.registerPluginInstance(QuranWidgetsPlugin())
    }
}
