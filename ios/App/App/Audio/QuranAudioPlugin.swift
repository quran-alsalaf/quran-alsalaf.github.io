import Capacitor
import Foundation

/// صلة الصفحة بمشغّل التلاوة في الآيفون (src/lib/nativeAudio.js ← registerPlugin('QuranAudio')) — «آيفون ٢ أ».
///
/// الأوامر والحدث كما في QuranAudioPlugin.java بأندرويد: loadRange · pause · resume · stop · skip · setOptions ·
/// setTimer · getState، ولكلٍّ رقم cmd يُعاد في الحالة؛ والحدث «state» عند كل تغيّر (AudioEngine.state).
/// تُسجَّل في MainViewController.
@objc(QuranAudioPlugin)
public class QuranAudioPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "QuranAudioPlugin"
    public let jsName = "QuranAudio"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "loadRange", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pause", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "resume", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "skip", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setOptions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setTimer", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getState", returnType: CAPPluginReturnPromise),
    ]

    override public func load() {
        AudioEngine.shared.listener = { [weak self] state in
            self?.notifyListeners("state", data: state)
        }
    }

    /// رقم من أمر الصفحة (الأرقام تصل NSNumber)، أو nil إن غاب أو كان null.
    private static func number(_ v: Any?) -> NSNumber? { v as? NSNumber }

    private func run(_ call: CAPPluginCall, _ task: @escaping (AudioEngine) -> Void) {
        let cmd = QuranAudioPlugin.number(call.options["cmd"])?.intValue ?? 0
        DispatchQueue.main.async {
            let e = AudioEngine.shared
            e.setCmd(cmd)
            task(e)
            call.resolve()
        }
    }

    /// يحمّل مقدارًا. items: [{ f: روابط ملفات المقطع، b: رابط البسملة أو null، t: عنوانه، v: أول آياته، s: ما يُظلَّل }]
    @objc func loadRange(_ call: CAPPluginCall) {
        let o = call.options ?? [:]
        var a = AudioEngine.Load()
        a.mode = o["mode"] as? String ?? "start"
        a.pos = QuranAudioPlugin.number(o["pos"])?.intValue ?? 0
        a.verseRepeat = QuranAudioPlugin.number(o["verseRepeat"])?.intValue ?? 1
        a.rangeRepeat = QuranAudioPlugin.number(o["rangeRepeat"])?.intValue ?? 1
        a.continuous = QuranAudioPlugin.number(o["continuous"])?.boolValue ?? false
        a.withBasmala = QuranAudioPlugin.number(o["withBasmala"])?.boolValue ?? true
        a.timerLeft = QuranAudioPlugin.number(o["timerLeft"])?.doubleValue ?? -1
        a.artist = o["artist"] as? String ?? ""
        guard let items = o["items"] as? [Any] else {
            call.reject("bad load")
            return
        }
        for raw in items {
            guard let it = raw as? [String: Any], let f = it["f"] as? [Any] else {
                call.reject("bad load")
                return
            }
            let files = f.compactMap { $0 as? String }
            a.items.append(Sequencer.Item(files: files, basmala: it["b"] as? String))
            let shown = (it["s"] as? [Any] ?? []).compactMap { QuranAudioPlugin.number($0)?.intValue }
            let v = QuranAudioPlugin.number(it["v"])?.intValue ?? 0
            a.metas.append(AudioEngine.Meta(title: it["t"] as? String ?? "", v: v, shown: shown))
        }
        run(call) { $0.load(a) }
    }

    @objc func pause(_ call: CAPPluginCall) {
        run(call) { $0.pause() }
    }

    @objc func resume(_ call: CAPPluginCall) {
        run(call) { $0.resume() }
    }

    @objc func stop(_ call: CAPPluginCall) {
        run(call) { e in
            if e.active { e.end("stopped") }
        }
    }

    @objc func skip(_ call: CAPPluginCall) {
        let d = QuranAudioPlugin.number(call.options["d"])?.intValue ?? 1
        run(call) { $0.skip(d) }
    }

    @objc func setOptions(_ call: CAPPluginCall) {
        let verseRepeat = QuranAudioPlugin.number(call.options["verseRepeat"])?.intValue ?? 1
        let rangeRepeat = QuranAudioPlugin.number(call.options["rangeRepeat"])?.intValue ?? 1
        run(call) { $0.setOptions(verseRepeat: verseRepeat, rangeRepeat: rangeRepeat) }
    }

    @objc func setTimer(_ call: CAPPluginCall) {
        let left = QuranAudioPlugin.number(call.options["left"])?.doubleValue ?? -1
        run(call) { $0.setTimer(left) }
    }

    @objc func getState(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            var o = AudioEngine.shared.state(nil)
            o["detail"] = AudioEngine.shared.detail()
            call.resolve(o)
        }
    }
}
