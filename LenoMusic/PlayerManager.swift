import Foundation
import AVFoundation

/// 流式播放：与安卓 v1.0.18 行为一致——先用独立 AVPlayer 预加载确认「能播」，
/// 前端确认后才原子切换；预加载失败时当前播放器完全不受影响。
final class LenoPlayer {

    var onEvent: ((_ state: String, _ posMs: Int, _ durMs: Int, _ msg: String) -> Void)?
    var onStage: ((_ ok: Bool, _ msg: String) -> Void)?

    private var player: AVPlayer?
    private var item: AVPlayerItem?
    private var stagedPlayer: AVPlayer?
    private var stagedItem: AVPlayerItem?
    private var stagedUrl = ""
    private var stageObservation: NSKeyValueObservation?
    private var endObserver: NSObjectProtocol?
    private var timer: Timer?
    private var durationMs = 0

    // MARK: - 预加载（不动当前播放器）
    func stage(_ urlString: String) {
        discardStage()
        guard let url = URL(string: urlString), !urlString.isEmpty else {
            onStage?(false, "无效的播放地址")
            return
        }
        let it = AVPlayerItem(url: url)
        let p = AVPlayer(playerItem: it)
        stagedItem = it
        stagedPlayer = p
        stagedUrl = urlString
        // 不调用 play()，AVPlayerItem 仍会缓冲，status=.readyToPlay 即可确认可播
        stageObservation = it.observe(\.status, options: [.initial, .new]) { [weak self] observed, _ in
            guard let self = self, self.stagedItem === observed else { return }
            DispatchQueue.main.async {
                guard self.stagedItem === observed else { return }
                if observed.status == .readyToPlay {
                    self.onStage?(true, "")
                } else if observed.status == .failed {
                    let msg = observed.error?.localizedDescription ?? "未知错误"
                    self.discardStage()
                    self.onStage?(false, "播放失败：" + msg)
                }
            }
        }
    }

    func discardStage() {
        stageObservation?.invalidate()
        stageObservation = nil
        stagedPlayer?.pause()
        stagedPlayer = nil
        stagedItem = nil
        stagedUrl = ""
    }

    /// 把已确认可播的预加载播放器提升为当前播放器并立即开始；旧播放器到这一刻才释放。
    func commitStaged(_ urlString: String) -> Bool {
        guard let sp = stagedPlayer, let si = stagedItem,
              stagedUrl == urlString, si.status == .readyToPlay else { return false }
        stopInternal()
        stageObservation?.invalidate()
        stageObservation = nil
        stagedPlayer = nil
        stagedItem = nil
        stagedUrl = ""
        player = sp
        item = si
        durationMs = durationOf(si)
        endObserver = NotificationCenter.default.addObserver(forName: .AVPlayerItemDidPlayToEndTime,
                                                            object: si, queue: .main) { [weak self] _ in
            guard let self = self else { return }
            self.onEvent?("ended", self.durationMs, self.durationMs, "")
        }
        sp.play()
        startTimer()
        onEvent?("started", 0, durationMs, "")
        return true
    }

    /// 兼容旧路径（重播当前 / 本地失效回退）：直接播放，不做预加载。
    func play(_ urlString: String) {
        discardStage()
        stopInternal()
        guard let url = URL(string: urlString), !urlString.isEmpty else { return }
        let it = AVPlayerItem(url: url)
        let p = AVPlayer(playerItem: it)
        item = it
        player = p
        endObserver = NotificationCenter.default.addObserver(forName: .AVPlayerItemDidPlayToEndTime,
                                                            object: it, queue: .main) { [weak self] _ in
            guard let self = self else { return }
            self.onEvent?("ended", self.durationMs, self.durationMs, "")
        }
        p.play()
        startTimer()
        onEvent?("started", 0, durationMs, "")
    }

    // MARK: - 常规控制
    func toggle() {
        guard let p = player else { return }
        if p.timeControlStatus == .playing { pause() }
        else { p.play(); startTimer(); onEvent?("started", positionMs(), durationMs, "") }
    }
    func pause() {
        player?.pause()
        onEvent?("paused", positionMs(), durationMs, "")
    }
    func resume() {
        guard let p = player, p.timeControlStatus != .playing else { return }
        p.play(); startTimer(); onEvent?("started", positionMs(), durationMs, "")
    }
    func seek(_ ms: Int) {
        guard let p = player else { return }
        let t = CMTime(value: CMTimeValue(ms), timescale: 1000)
        p.seek(to: t) { [weak self] _ in
            guard let self = self else { return }
            self.onEvent?("started", self.positionMs(), self.durationMs, "")
        }
    }
    func stop() {
        stopInternal()
        onEvent?("stopped", 0, 0, "")
    }

    private func stopInternal() {
        timer?.invalidate()
        timer = nil
        if let o = endObserver { NotificationCenter.default.removeObserver(o); endObserver = nil }
        player?.pause()
        player = nil
        item = nil
        durationMs = 0
    }

    private func startTimer() {
        timer?.invalidate()
        timer = Timer.scheduledTimer(withTimeInterval: 0.4, repeats: true) { [weak self] _ in
            guard let self = self, let p = self.player, p.timeControlStatus == .playing else { return }
            let d = self.durationOf(p.currentItem)
            if d > 0 { self.durationMs = d }
            self.onEvent?("started", self.positionMs(), self.durationMs, "")
        }
    }

    private func positionMs() -> Int {
        guard let p = player else { return 0 }
        let s = CMTimeGetSeconds(p.currentTime())
        return s.isFinite && s > 0 ? Int(s * 1000) : 0
    }
    private func durationOf(_ it: AVPlayerItem?) -> Int {
        guard let it = it else { return 0 }
        let s = CMTimeGetSeconds(it.duration)
        return s.isFinite && s > 0 ? Int(s * 1000) : 0
    }
}
