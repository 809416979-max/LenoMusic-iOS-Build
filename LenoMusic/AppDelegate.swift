import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let w = UIWindow(frame: UIScreen.main.bounds)
        w.rootViewController = LenoViewController()
        w.makeKeyAndVisible()
        window = w
        return true
    }
}

final class LenoViewController: UIViewController, WKScriptMessageHandler {

    private var webView: WKWebView!
    private var bridge: LenoBridge!

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.06, green: 0.06, blue: 0.09, alpha: 1.0)

        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        let uc = WKUserContentController()

        // 注入适配层与 JS 核心（前端 app.js / index.html / style.css 完全不改动）
        for name in ["bridge-adapter", "lenocore"] {
            if let url = Bundle.main.url(forResource: name, withExtension: "js", subdirectory: "www"),
               let src = try? String(contentsOf: url, encoding: .utf8) {
                uc.addUserScript(WKUserScript(source: src, injectionTime: .atDocumentStart, forMainFrameOnly: true))
            }
        }
        uc.add(self, name: "lenomusic")  // 前端所有 action
        uc.add(self, name: "lenohttp")   // JS 核心的通用 HTTP 请求
        uc.add(self, name: "lenolog")
        config.userContentController = uc

        let wv = WKWebView(frame: view.bounds, configuration: config)
        wv.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        wv.scrollView.bounces = false
        wv.scrollView.contentInsetAdjustmentBehavior = .never
        wv.isOpaque = false
        wv.backgroundColor = view.backgroundColor
        view.addSubview(wv)
        webView = wv

        bridge = LenoBridge(webView: wv, viewController: self)

        if let url = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "www") {
            wv.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let d = message.body as? [String: Any] else { return }
        switch message.name {
        case "lenomusic":
            let action = d["action"] as? String ?? ""
            let payload = d["payload"] as? String ?? "{}"
            let cbId = d["cbId"] as? String ?? ""
            bridge.handle(action: action, payload: payload, cbId: cbId)
        case "lenohttp":
            LenoHttp.shared.handle(d, webView: webView)
        case "lenolog":
            print("[LenoJS]", message.body)
        default:
            break
        }
    }
}
