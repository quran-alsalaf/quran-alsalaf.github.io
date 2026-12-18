import Capacitor
import UIKit

/// واجهة التطبيق (Main.storyboard): صفحة Capacitor نفسها، وتُسجَّل فيها إضافات التطبيق المكتوبة له
/// (لا من حزم npm): مشغّل التلاوة QuranAudio («آيفون ٢ أ»)، وحفظ الصوت على الجهاز QuranDownloads («آيفون ٢ ب»).
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(QuranAudioPlugin())
        bridge?.registerPluginInstance(QuranDownloadsPlugin())
    }
}
