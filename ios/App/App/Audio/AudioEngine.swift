import AVFoundation
import MediaPlayer
import UIKit

/// مشغّل التلاوة في الآيفون («آيفون ٢ أ»، ٢٠٢٦-١٢-١٧) — مقابل AudioEngine.java في أندرويد، بالأوامر والحالة نفسها.
///
/// يأمره التطبيق عبر QuranAudioPlugin (src/lib/nativeAudio.js). الترتيب كله هنا (Sequencer)، لا في كود الصفحة، فلا
/// تتأثر التلاوة إذا أوقف الآيفون الصفحة في الخلفية: البسملة، وتكرار الآية والمقدار، والسابق والتالي، ومؤقّت التلاوة.
///
///   • قائمة المشغّل (AVQueuePlayer) دائمًا: الملف الجاري ثم الذي بعده، فيحمّل التالي مسبقًا وتتصل التلاوة بلا فراغ.
///   • الخلفية والشاشة المقفلة: جلسة صوت «playback» وإذن UIBackgroundModes = audio في Info.plist.
///   • شاشة القفل ومركز التحكم: السورة والآية والقارئ وأيقونة التطبيق، وتشغيل/إيقاف والسابق والتالي آيةً آية.
///     ولا زرّ «إنهاء» (الآيفون لا يقبل أزرارًا مخصصة)، ولا سحب للتقديم داخل الآية.
///   • احترام الأصوات الأخرى: المكالمة توقفها ثم تكمل بعدها، وتطبيق صوت آخر يوقفها وتبقى موقوفة،
///     وفصل السمّاعة يوقفها.
///   • سحب التطبيق من قائمة التطبيقات المفتوحة يوقفها (الآيفون يغلق التطبيق وصوته معًا) — بخلاف أندرويد.
///
/// مؤقّت التلاوة: يعدّ ما دامت التلاوة تعمل (أو تتحمّل)، ويتجمّد في الإيقاف. وإذا انتهى الوقت أكملت الآية الجارية
/// ثم وقفت (لا يُضاف بعدها شيء، فتنتهي القائمة) — كما في الموقع وأندرويد.
///
/// كل ما هنا على الخيط الرئيسي.
final class AudioEngine: NSObject {

    static let shared = AudioEngine()

    /// بيانات المقطع للعرض: عنوانه في شاشة القفل، وأول آياته، وما يُظلَّل منها (أرقامها في المصحف).
    struct Meta {
        let title: String
        let v: Int
        let shown: [Int]
    }

    /// أمر تحميل مقدار من التطبيق (loadRange في src/lib/nativeAudio.js).
    struct Load {
        /// start: من أول المقدار بعدّادات جديدة · continue: يكمل الجاري بمقدار جديد · restart: يعيد المقطع pos (تغيير القارئ).
        var mode = "start"
        var items: [Sequencer.Item] = []
        var metas: [Meta] = []
        var pos = 0
        var verseRepeat = 1
        var rangeRepeat = 1
        var continuous = false
        var withBasmala = true
        /// ما بقي من مؤقّت التلاوة بالملي ثانية عند start (أقل من ٠: بلا مؤقّت).
        var timerLeft: Double = -1
        var artist = ""
    }

    /// ما يُبلَّغ به التطبيق عند كل تغيّر (QuranAudioPlugin ← حدث «state»).
    var listener: (([String: Any]) -> Void)?

    private let player = AVQueuePlayer()
    private var seq: Sequencer?
    private var metas: [Meta] = []
    private var artist = ""
    /// الجاري الآن، أو nil والمشغّل متوقف.
    private var cur: Sequencer.Cursor?
    /// عنصر القائمة الذي يقابل cur: به يُعرف انتقال المشغّل وحده إلى ما بعده.
    private var curItem: AVPlayerItem?
    /// موضع كل عنصر في القائمة.
    private var cursors: [ObjectIdentifier: Sequencer.Cursor] = [:]
    /// يُزاد عند بدء كل ملف (آية أو بسملة أو إعادتها): به يعرف التطبيق بدء الآية التالية ولو كانت هي نفسها.
    private var segment = 0
    /// رقم آخر أمر من التطبيق، يُعاد في كل حالة: فيُهمل التطبيق ما سبق أوامره الأخيرة.
    private var cmd = 0
    /// طلب التشغيل (playWhenReady في أندرويد): يُلغى بالإيقاف وحده.
    private var wantPlay = false
    /// أوقفها الآيفون (مكالمة أو تطبيق صوت آخر) وطلبُ التشغيل قائم.
    private var interrupted = false

    // مؤقّت التلاوة: timerLeft ما بقي عند آخر تجميد بالملي ثانية (أقل من ٠: بلا مؤقّت)، وtimerEndsAt موعد انتهائه ما دام يعدّ
    private var timerLeft: Double = -1
    private var timerEndsAt: Double = -1
    private var timerWork: DispatchWorkItem?

    private var observations: [NSKeyValueObservation] = []
    private var commandsReady = false
    private lazy var artwork: MPMediaItemArtwork? = {
        guard let path = Bundle.main.path(forResource: "icon-512", ofType: "png", inDirectory: "public/icons"),
              let image = UIImage(contentsOfFile: path) else { return nil }
        return MPMediaItemArtwork(boundsSize: image.size) { _ in image }
    }()

    private override init() {
        super.init()
        player.actionAtItemEnd = .advance
        observations.append(player.observe(\.currentItem, options: [.new]) { [weak self] _, _ in
            DispatchQueue.main.async { self?.onCurrentItem() }
        })
        observations.append(player.observe(\.timeControlStatus, options: [.new]) { [weak self] _, _ in
            DispatchQueue.main.async { self?.onStatus() }
        })
        observations.append(player.observe(\.currentItem?.status, options: [.new]) { [weak self] _, _ in
            DispatchQueue.main.async { self?.onItemStatus() }
        })
        let nc = NotificationCenter.default
        let session = AVAudioSession.sharedInstance()
        nc.addObserver(self, selector: #selector(onInterruption(_:)), name: AVAudioSession.interruptionNotification, object: session)
        nc.addObserver(self, selector: #selector(onRouteChange(_:)), name: AVAudioSession.routeChangeNotification, object: session)
        nc.addObserver(self, selector: #selector(onFailedToEnd(_:)), name: .AVPlayerItemFailedToPlayToEndTime, object: nil)
    }

    func setCmd(_ c: Int) {
        if c > cmd { cmd = c }
    }

    var active: Bool { cur != nil }

    // ---------- أوامر التطبيق ----------
    func load(_ a: Load) {
        let next = Sequencer(items: a.items, verseRepeat: max(1, a.verseRepeat), rangeRepeat: a.rangeRepeat, continuous: a.continuous)
        if a.items.isEmpty || a.pos < 0 || a.pos >= a.items.count || a.metas.count != a.items.count {
            emit(nil)
            return
        }
        if a.mode == "continue" || a.mode == "restart" {
            guard let was = cur else {
                emit(nil)
                return
            }
            seq = next
            metas = a.metas
            artist = a.artist
            if a.mode == "restart" {
                playFrom(next.start(a.pos, verseRep: was.verseRep, rangeRep: was.rangeRep, withBasmala: a.withBasmala))
                return
            }
            // يكمل الملف الجاري كما هو، ويُحسب ما بعده من المقدار الجديد
            let files = a.items[a.pos].files.count
            let part = was.isBasmala ? Sequencer.basmalaPart : min(was.part, files - 1)
            let c = Sequencer.Cursor(pos: a.pos, part: part, verseRep: was.verseRep, rangeRep: was.rangeRep)
            cur = c
            if let item = curItem { cursors[ObjectIdentifier(item)] = c }
            refreshNext()
            emit(nil)
            return
        }
        seq = next
        metas = a.metas
        artist = a.artist
        clearTimer()
        if a.timerLeft >= 0 { timerLeft = a.timerLeft }
        playFrom(next.start(a.pos, verseRep: 0, rangeRep: 0, withBasmala: true))
    }

    func pause() {
        if cur != nil {
            wantPlay = false
            interrupted = false
            player.pause()
        }
        syncTimer()
        emit(nil)
    }

    func resume() {
        if cur != nil {
            wantPlay = true
            interrupted = false
            activateSession()
            player.play()
        }
        syncTimer()
        emit(nil)
    }

    /// السابق (-1) أو التالي (1): من شاشة القفل.
    func skip(_ d: Int) {
        guard let c = cur, let seq else { return }
        playFrom(seq.skip(c, d))
    }

    /// تغيّر تكرار الآية أو المقدار أثناء التلاوة: يسري من نهاية الجاري.
    func setOptions(verseRepeat: Int, rangeRepeat: Int) {
        guard let seq else { return }
        seq.verseRepeat = max(1, verseRepeat)
        seq.rangeRepeat = rangeRepeat
        if cur != nil { refreshNext() }
        emit(nil)
    }

    /// يضبط مؤقّت التلاوة بما بقي منه بالملي ثانية، أو يلغيه (أقل من ٠).
    func setTimer(_ left: Double) {
        clearTimer()
        if left >= 0 { timerLeft = left }
        syncTimer()
        if cur != nil { refreshNext() }
        emit(nil)
    }

    /// إيقاف التلاوة كلها. reason: stopped (التطبيق) · ended (انتهى المقدار) · timer · error
    func end(_ reason: String) {
        cur = nil
        curItem = nil
        wantPlay = false
        interrupted = false
        clearTimer()
        cursors.removeAll()
        player.pause()
        player.removeAllItems()
        emit(reason)
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    // ---------- القائمة ----------
    private func playFrom(_ c: Sequencer.Cursor) {
        guard let first = item(c) else {
            end("error")
            return
        }
        setupCommands()
        activateSession()
        cur = c
        curItem = first
        segment += 1
        cursors.removeAll()
        cursors[ObjectIdentifier(first)] = c
        player.removeAllItems()
        player.insert(first, after: nil)
        if let after = upcoming(), let next = item(after) {
            cursors[ObjectIdentifier(next)] = after
            player.insert(next, after: first)
        }
        wantPlay = true
        interrupted = false
        player.play()
        syncTimer()
        emit(nil)
    }

    /// ما يُقرأ بعد الجاري، أو nil: انتهى المقدار، أو انتهى المؤقّت والجاري آخر الآية.
    private func upcoming() -> Sequencer.Cursor? {
        guard let c = cur, let seq else { return nil }
        if timerExpired() && seq.endsVerse(c) { return nil }
        return seq.advance(c)
    }

    /// يعيد حساب ما بعد الجاري في قائمة المشغّل.
    private func refreshNext() {
        guard let current = player.currentItem else { return }
        for it in player.items() where it !== current {
            cursors.removeValue(forKey: ObjectIdentifier(it))
            player.remove(it)
        }
        if let after = upcoming(), let next = item(after) {
            cursors[ObjectIdentifier(next)] = after
            player.insert(next, after: current)
        }
    }

    private func item(_ c: Sequencer.Cursor) -> AVPlayerItem? {
        guard let seq, let url = AudioEngine.url(seq.file(c)) else { return nil }
        return AVPlayerItem(url: url)
    }

    /// رابط الملف للمشغّل. ما في التطبيق نفسه (مقاطع ورش المقطوعة، public/audio/warsh) رابطه في الصفحة على
    /// capacitor://localhost (خادم Capacitor الداخلي)، والمشغّل يقرؤه من ملفات التطبيق مباشرة؛ وما حُفظ على الجهاز
    /// (تحميل القارئ أو «تنزيل» مقدار، AudioFiles — «آيفون ٢ ب») يُقرأ منه ولو كان التحميل ناقصًا؛ وغيره يُبثّ من رابطه.
    static func url(_ s: String) -> URL? {
        guard let u = URL(string: s) else { return nil }
        if u.host == "localhost" {
            guard let base = Bundle.main.resourceURL else { return nil }
            let local = base.appendingPathComponent("public").appendingPathComponent(u.path)
            return FileManager.default.fileExists(atPath: local.path) ? local : nil
        }
        if let saved = AudioFiles.saved(QuranDownloads.root, s) { return saved }
        return u
    }

    // ---------- أحداث المشغّل ----------
    /// انتقل المشغّل وحده إلى الملف التالي، أو انتهت القائمة.
    private func onCurrentItem() {
        guard let c = cur, let seq else { return }
        let now = player.currentItem
        if now === curItem { return }
        guard let item = now else {
            end(timerExpired() ? "timer" : "ended")
            return
        }
        guard let next = cursors[ObjectIdentifier(item)] else { return }
        // انتهى المؤقّت قبيل نهاية الآية فبدأ ما بعدها: يقف الآن
        if timerExpired() && seq.endsVerse(c) {
            end("timer")
            return
        }
        cur = next
        curItem = item
        segment += 1
        cursors = [ObjectIdentifier(item): next]
        refreshNext()
        emit(nil)
    }

    private func onStatus() {
        syncTimer()
        emit(nil)
    }

    private func onItemStatus() {
        if cur != nil, let item = player.currentItem, item === curItem, item.status == .failed {
            NSLog("QuranAudio: تعذّر تشغيل الملف: \(String(describing: item.error))")
            end("error")
        }
    }

    @objc private func onFailedToEnd(_ n: Notification) {
        DispatchQueue.main.async {
            guard self.cur != nil, let item = n.object as? AVPlayerItem, item === self.curItem else { return }
            self.end("error")
        }
    }

    /// مكالمة أو تطبيق صوت آخر: يوقفها الآيفون. وإذا انتهت المكالمة وسمح بالإكمال أكملت، وإلا بقيت موقوفة.
    @objc private func onInterruption(_ n: Notification) {
        guard let info = n.userInfo,
              let raw = info[AVAudioSessionInterruptionTypeKey] as? UInt,
              let type = AVAudioSession.InterruptionType(rawValue: raw) else { return }
        let options = AVAudioSession.InterruptionOptions(rawValue: info[AVAudioSessionInterruptionOptionKey] as? UInt ?? 0)
        let wasSuspended = info[AVAudioSessionInterruptionWasSuspendedKey] as? Bool ?? false
        DispatchQueue.main.async {
            guard self.cur != nil else { return }
            if type == .began {
                if wasSuspended { return }
                if self.wantPlay { self.interrupted = true }
            } else if self.interrupted {
                self.interrupted = false
                if options.contains(.shouldResume) && self.wantPlay {
                    self.activateSession()
                    self.player.play()
                } else {
                    self.wantPlay = false
                    self.player.pause()
                }
            }
            self.syncTimer()
            self.emit(nil)
        }
    }

    /// فصل السمّاعة أو انقطاع البلوتوث: تقف التلاوة.
    @objc private func onRouteChange(_ n: Notification) {
        guard let raw = n.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt,
              AVAudioSession.RouteChangeReason(rawValue: raw) == .oldDeviceUnavailable else { return }
        DispatchQueue.main.async {
            if self.cur != nil && self.wantPlay { self.pause() }
        }
    }

    private func activateSession() {
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.playback, mode: .spokenAudio, options: [])
        try? session.setActive(true)
    }

    // ---------- شاشة القفل ومركز التحكم ----------
    private func setupCommands() {
        if commandsReady { return }
        commandsReady = true
        let c = MPRemoteCommandCenter.shared()
        c.playCommand.addTarget { [weak self] _ in
            guard let self, self.active else { return .noActionableNowPlayingItem }
            self.resume()
            return .success
        }
        c.pauseCommand.addTarget { [weak self] _ in
            guard let self, self.active else { return .noActionableNowPlayingItem }
            self.pause()
            return .success
        }
        c.togglePlayPauseCommand.addTarget { [weak self] _ in
            guard let self, self.active else { return .noActionableNowPlayingItem }
            if self.wantPlay && !self.interrupted { self.pause() } else { self.resume() }
            return .success
        }
        c.nextTrackCommand.addTarget { [weak self] _ in
            guard let self, self.active else { return .noActionableNowPlayingItem }
            self.skip(1)
            return .success
        }
        c.previousTrackCommand.addTarget { [weak self] _ in
            guard let self, self.active else { return .noActionableNowPlayingItem }
            self.skip(-1)
            return .success
        }
        let disabled: [MPRemoteCommand] = [c.changePlaybackPositionCommand, c.skipForwardCommand, c.skipBackwardCommand,
                                           c.seekForwardCommand, c.seekBackwardCommand]
        for off in disabled { off.isEnabled = false }
    }

    private func updateNowPlaying() {
        let center = MPNowPlayingInfoCenter.default()
        guard let c = cur, c.pos < metas.count else {
            center.nowPlayingInfo = nil
            return
        }
        var info: [String: Any] = [
            MPMediaItemPropertyTitle: metas[c.pos].title,
            MPMediaItemPropertyArtist: artist,
            MPNowPlayingInfoPropertyMediaType: MPNowPlayingInfoMediaType.audio.rawValue,
            MPNowPlayingInfoPropertyPlaybackRate: status() == "playing" ? 1.0 : 0.0,
        ]
        if let artwork { info[MPMediaItemPropertyArtwork] = artwork }
        if let item = player.currentItem {
            let d = item.duration
            if d.isNumeric && d.seconds.isFinite { info[MPMediaItemPropertyPlaybackDuration] = d.seconds }
            let t = item.currentTime().seconds
            if t.isFinite { info[MPNowPlayingInfoPropertyElapsedPlaybackTime] = t }
        }
        center.nowPlayingInfo = info
    }

    // ---------- مؤقّت التلاوة ----------
    private static func nowMs() -> Double { ProcessInfo.processInfo.systemUptime * 1000 }

    private func counting() -> Bool { cur != nil && wantPlay && !interrupted }

    private func hasTimer() -> Bool { timerLeft >= 0 || timerEndsAt >= 0 }

    private func timerRemaining() -> Double {
        if timerEndsAt >= 0 { return max(0, timerEndsAt - AudioEngine.nowMs()) }
        return timerLeft
    }

    private func timerExpired() -> Bool { hasTimer() && timerRemaining() <= 0 }

    private func syncTimer() {
        if !hasTimer() { return }
        let now = AudioEngine.nowMs()
        if counting() && timerEndsAt < 0 {
            timerEndsAt = now + timerLeft
            timerLeft = -1
            timerWork?.cancel()
            let work = DispatchWorkItem { [weak self] in self?.onTimerCheck() }
            timerWork = work
            DispatchQueue.main.asyncAfter(deadline: .now() + max(0, (timerEndsAt - now) / 1000), execute: work)
        } else if !counting() && timerEndsAt >= 0 {
            timerLeft = max(0, timerEndsAt - now)
            timerEndsAt = -1
            timerWork?.cancel()
            timerWork = nil
        }
    }

    private func clearTimer() {
        timerWork?.cancel()
        timerWork = nil
        timerLeft = -1
        timerEndsAt = -1
    }

    // انتهى الوقت: لا يُقرأ بعد الآية الجارية شيء (وإن كانت البسملة الجارية قُرئت آيتها ثم وقفت)
    private func onTimerCheck() {
        guard cur != nil, timerExpired() else { return }
        refreshNext()
        emit(nil)
    }

    // ---------- الحالة للتطبيق ----------
    private func status() -> String {
        guard cur != nil else { return "idle" }
        if !wantPlay || interrupted { return "paused" }
        return player.timeControlStatus == .playing ? "playing" : "loading"
    }

    func state(_ reason: String?) -> [String: Any] {
        var o: [String: Any] = ["status": status(), "cmd": cmd, "segment": segment]
        if let reason { o["reason"] = reason }
        if let c = cur, c.pos < metas.count {
            let m = metas[c.pos]
            o["pos"] = c.pos
            o["v"] = m.v
            o["shown"] = m.shown
            o["basmala"] = c.isBasmala
        }
        if hasTimer() {
            o["timerLeft"] = timerRemaining()
            o["counting"] = timerEndsAt >= 0
        }
        return o
    }

    /// تفاصيل المشغّل لتشخيص ما يعطّل التلاوة (getState وحده؛ تطبعها جولة لقطات المحاكي في سجل الفحص).
    func detail() -> [String: Any] {
        var o: [String: Any] = ["timeControl": player.timeControlStatus.rawValue, "items": player.items().count]
        if let r = player.reasonForWaitingToPlay { o["waiting"] = r.rawValue }
        if let item = player.currentItem {
            o["itemStatus"] = item.status.rawValue
            if let e = item.error { o["itemError"] = String(describing: e) }
            if let u = (item.asset as? AVURLAsset)?.url { o["url"] = u.absoluteString }
            o["likelyToKeepUp"] = item.isPlaybackLikelyToKeepUp
            o["bufferEmpty"] = item.isPlaybackBufferEmpty
            if let ev = item.errorLog()?.events.last { o["errorLog"] = "\(ev.errorStatusCode) \(ev.errorComment ?? "")" }
        }
        let session = AVAudioSession.sharedInstance()
        o["category"] = session.category.rawValue
        o["outputs"] = session.currentRoute.outputs.map { $0.portType.rawValue }
        return o
    }

    private func emit(_ reason: String?) {
        updateNowPlaying()
        listener?(state(reason))
    }
}
