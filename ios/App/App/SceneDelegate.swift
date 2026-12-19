import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        // واجهة التطبيق: صفحة Capacitor ومعها إضافات التطبيق المكتوبة له (MainViewController ← مشغّل التلاوة QuranAudio).
        // لا تُقرأ Main.storyboard هنا، فيُنشأ الصنف نفسه (كان CAPBridgeViewController فلم تُسجَّل الإضافة، آيفون ٢ أ)
        window?.rootViewController = MainViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
        // فُتح التطبيق من الإغلاق بالضغط على الويدجت («آيفون ٤ أ»): يُحفظ نوع الفتح حتى تستمع الصفحة (WidgetLink)
        for context in connectionOptions.urlContexts {
            WidgetLink.handle(context.url)
        }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        // الضغط على الويدجت والتطبيق مفتوح أو في الخلفية: رابطه لا يُمرَّر إلى غيره
        let others = URLContexts.filter { !WidgetLink.handle($0.url) }
        if !others.isEmpty {
            SceneDelegateProxy.shared.scene(scene, openURLContexts: others)
        }
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
