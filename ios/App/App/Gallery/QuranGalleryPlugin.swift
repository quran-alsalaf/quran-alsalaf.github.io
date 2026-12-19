import Capacitor
import Foundation
import Photos
import UIKit

/// «حفظ في الصور» في الآيفون (src/lib/shareFiles.js ← registerPlugin('QuranGallery')) — «آيفون ٣ ب».
///
/// بإذن «الإضافة فقط» (بقرار صاحب المشروع ٢٠٢٦-١٢-١٨): يضيف الصور إلى «الصور» ولا يرى صور المستخدم، وبلا ألبوم
/// (صنع الألبوم يحتاج الإذن الكامل بالصور). ونص سؤال الإذن في Info.plist (NSPhotoLibraryAddUsageDescription).
///   save({ images: [{ name, data }] }) ← { result: 'saved' | 'denied' } — data صورة PNG بترميز base64، كأندرويد
///     (QuranGalleryPlugin.java)؛ ويُسأل عن الإذن أول مرة وحدها (الآيفون لا يسأل مرتين)
///   openSettings(): صفحة التطبيق في إعدادات الجوال (فيها «الصور») لمن رفض الإذن
/// تُسجَّل في MainViewController.
@objc(QuranGalleryPlugin)
public class QuranGalleryPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "QuranGalleryPlugin"
    public let jsName = "QuranGallery"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise),
    ]

    @objc func save(_ call: CAPPluginCall) {
        let items = call.options["images"] as? [Any] ?? []
        let images: [(name: String, data: Data)] = items.compactMap { item in
            guard let o = item as? [String: Any], let b64 = o["data"] as? String,
                  let data = Data(base64Encoded: b64) else { return nil }
            return (o["name"] as? String ?? "quran-alsalaf.png", data)
        }
        guard !images.isEmpty else {
            call.reject("no images")
            return
        }
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
            guard status == .authorized || status == .limited else {
                call.resolve(["result": "denied"])
                return
            }
            PHPhotoLibrary.shared().performChanges({
                for image in images {
                    let options = PHAssetResourceCreationOptions()
                    options.originalFilename = image.name
                    PHAssetCreationRequest.forAsset().addResource(with: .photo, data: image.data, options: options)
                }
            }) { ok, error in
                if ok {
                    call.resolve(["result": "saved"])
                } else {
                    call.reject(error?.localizedDescription ?? "save failed")
                }
            }
        }
    }

    @objc func openSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
            call.resolve()
        }
    }
}
