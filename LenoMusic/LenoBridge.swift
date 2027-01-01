import Foundation
import UIKit
import WebKit

/// Action 分发：播放/预加载/偏好/分享走原生，搜索/取链/歌词/榜单转交注入的 JS 核心。
final class LenoBridge {

    private let webView: WKWebView
    private weak var vc: LenoViewController?
    private let player = LenoPlayer()
    private let prefsKey = "leno_prefs_ios"

    private var stageCbId: String?
    private var stageUrl: String?
    private var stageTimer: DispatchWorkItem?

    init(webView: WKWebView, viewController: LenoViewController) {
        self.webView = webView
        self.vc = viewController
        player.onEvent = { [weak self] state, pos, dur, msg in
            guard let self = self else { return }
            self.push("player", "", true, ["state": state, "pos": pos, "dur": dur, "msg": msg])
        }
        player.onStage = { [weak self] ok, msg in
            guard let self = self, let cb = self.stageCbId else { return }
            self.clearStage()   // 只清回调，已 ready 的预加载播放器留给 play 提交
            if ok { self.reply(cb, true, ["ok": true]) }
            else { self.replyError(cb, msg.isEmpty ? "该歌曲无法播放，已保持当前播放" : msg) }
        }
    }

    // MARK: - 分发
    func handle(action: String, payload: String, cbId: String) {
        let p = LenoBridge.parse(payload)
        switch action {
        case "init":
            var prefs: Any = [:]
            if let s = UserDefaults.standard.string(forKey: prefsKey),
               let d = s.data(using: .utf8),
               let o = try? JSONSerialization.jsonObject(with: d) { prefs = o }
            reply(cbId, true, [
                "version": "1.0.18-ios",
                "api": UIDevice.current.systemVersion,
                "model": UIDevice.current.model,
                "prefs": prefs,
                "saveDir": "文件 App → 我的 iPhone → LenoMusic",
                "saveHint": "iOS 版第一阶段仅支持在线播放，下载/本地文件将在后续版本补齐。"
            ])

        case "setPrefs":
            UserDefaults.standard.set(payload, forKey: prefsKey)
            reply(cbId, true, parse(payload))

        // ---- 交给 JS 核心（lenocore.js） ----
        case "search", "resolve", "lyric", "charts":
            let js = "if (window.__coreDispatch) { window.__coreDispatch(" + LenoHttp.q(action) + ","
                + LenoHttp.q(payload) + "," + LenoHttp.q(cbId) + "); }"
                + " else { window.__nativeEvent && window.__nativeEvent('cb'," + LenoHttp.q(cbId)
                + ",false," + LenoHttp.q("{\"error\":\"iOS 核心未加载\"}") + "); }"
            DispatchQueue.main.async { self.webView.evaluateJavaScript(js, completionHandler: nil) }

        // ---- 播放：先预加载确认可播，再原子提交 ----
        case "preparePlay":
            let url = p["url"] as? String ?? ""
            if url.isEmpty { replyError(cbId, "无效的播放地址"); return }
            if let old = stageCbId {
                clearStage()
                replyError(old, "已切换到其它歌曲")
            }
            stageCbId = cbId
            stageUrl = url
            let work = DispatchWorkItem { [weak self] in
                guard let self = self, self.stageCbId == cbId else { return }
                self.clearStage()
                self.player.discardStage()
                self.replyError(cbId, "播放准备超时，已自动放弃（当前播放不受影响）")
            }
            stageTimer = work
            DispatchQueue.main.asyncAfter(deadline: .now() + 10, execute: work)
            player.stage(url)

        case "play":
            let url = p["url"] as? String ?? ""
            if url.isEmpty { replyError(cbId, "无效的播放地址"); return }
            if player.commitStaged(url) {
                clearStage()
                reply(cbId, true, ["ok": true])
            } else {
                clearStage()
                player.discardStage()
                player.play(url)
                reply(cbId, true, ["ok": true])
            }

        case "toggle": player.toggle(); reply(cbId, true, ["ok": true])
        case "pause": player.pause(); reply(cbId, true, ["ok": true])
        case "resume": player.resume(); reply(cbId, true, ["ok": true])
        case "seek": player.seek(p["ms"] as? Int ?? 0); reply(cbId, true, ["ok": true])
        case "stop": player.stop(); reply(cbId, true, ["ok": true])

        // ---- 第一阶段：下载/本地分享暂未迁移（不影响在线播放闭环） ----
        case "downloads": reply(cbId, true, [])
        case "download": replyError(cbId, "iOS 版下载功能待补，当前可正常在线播放")
        case "shareFile": replyError(cbId, "iOS 版本地文件分享待补")

        // ---- 系统能力 ----
        case "share":
            let text = p["text"] as? String ?? (p["text"] != nil ? "\(p["text"]!)" : "")
            DispatchQueue.main.async {
                guard let vc = self.vc else { return }
                let a = UIActivityViewController(activityItems: [text], applicationActivities: nil)
                a.popoverPresentationController?.sourceView = vc.view
                vc.present(a, animated: true)
            }
            reply(cbId, true, ["ok": true])
        case "openUrl":
            if let s = p["url"] as? String, let u = URL(string: s), UIApplication.shared.canOpenURL(u) {
                DispatchQueue.main.async { UIApplication.shared.open(u, options: [:], completionHandler: nil) }
            }
            reply(cbId, true, ["ok": true])
        case "toast", "exit":
            // 前端自带 toast；iOS 不允许应用自行退出
            reply(cbId, true, ["ok": true])
        default:
            replyError(cbId, "iOS 桥不支持的 action: " + action)
        }
    }

    // MARK: - 工具
    private func clearStage() {
        stageTimer?.cancel()
        stageTimer = nil
        stageCbId = nil
        stageUrl = nil
    }

    static func parse(_ s: String) -> [String: Any] {
        guard let d = s.data(using: .utf8),
              let o = try? JSONSerialization.jsonObject(with: d) as? [String: Any] else { return [:] }
        return o
    }

    private func reply(_ cbId: String, _ ok: Bool, _ obj: Any) {
        var s = "{}"
        if let d = try? JSONSerialization.data(withJSONObject: obj, options: []),
           let t = String(data: d, encoding: .utf8) { s = t }
        push("cb", cbId, ok, s)
    }
    private func replyError(_ cbId: String, _ msg: String) {
        reply(cbId, false, ["error": msg])
    }
    private func push(_ type: String, _ cbId: String, _ ok: Bool, _ obj: Any) {
        var json = "{}"
        if let d = try? JSONSerialization.data(withJSONObject: obj, options: []),
           let t = String(data: d, encoding: .utf8) { json = t }
        push(type, cbId, ok, json)
    }
    private func push(_ type: String, _ cbId: String, _ ok: Bool, _ json: String) {
        let js = "window.__nativeEvent && window.__nativeEvent(" + LenoHttp.q(type) + ","
            + LenoHttp.q(cbId) + "," + (ok ? "true" : "false") + "," + LenoHttp.q(json) + ")"
        DispatchQueue.main.async { self.webView.evaluateJavaScript(js, completionHandler: nil) }
    }
}
