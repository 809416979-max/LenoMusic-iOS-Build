import Foundation
import WebKit

/// 通用 HTTP 桥：lenocore.js 的所有请求经 URLSession 发出（绕开 WKWebView 的 CORS 限制）。
final class LenoHttp: NSObject, URLSessionDelegate {

    static let shared = LenoHttp()
    static let UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36"

    private lazy var session: URLSession = {
        let c = URLSessionConfiguration.default
        c.timeoutIntervalForRequest = 15
        c.httpAdditionalHeaders = ["Accept": "*/*", "Accept-Encoding": "gzip"]
        return URLSession(configuration: c, delegate: self, delegateQueue: nil)
    }()

    // 与安卓版一致：信任全部证书（自签 / 老旧 CDN 证书可通），自用场景可接受
    func urlSession(_ session: URLSession, didReceive challenge: URLAuthenticationChallenge,
                    completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
        if let trust = challenge.protectionSpace.serverTrust {
            completionHandler(.useCredential, URLCredential(trust: trust))
        } else {
            completionHandler(.performDefaultHandling, nil)
        }
    }

    static func q(_ s: String) -> String {
        guard let d = try? JSONSerialization.data(withJSONObject: [s], options: []),
              let t = String(data: d, encoding: .utf8) else { return "\"\"" }
        return String(t.dropFirst().dropLast())
    }

    func handle(_ d: [String: Any], webView: WKWebView) {
        let id = d["id"] as? String ?? ""
        let method = d["method"] as? String ?? "GET"
        let urlString = d["url"] as? String ?? ""
        let headers = d["headers"] as? [String: String] ?? [:]
        let body = d["body"] as? String ?? ""
        let timeout = d["timeout"] as? Int ?? 15000
        let ua = d["ua"] as? String ?? ""

        DispatchQueue.global(qos: .userInitiated).async {
            let r = self.request(method: method, urlString: urlString, headers: headers,
                                 body: body, timeout: timeout, ua: ua)
            var headersJson = "{}"
            if let hd = try? JSONSerialization.data(withJSONObject: r.headers, options: []),
               let hs = String(data: hd, encoding: .utf8) { headersJson = hs }
            let js = "window.__httpResult && window.__httpResult(" + LenoHttp.q(id) + ","
                + (r.ok ? "true" : "false") + "," + String(r.code) + ","
                + LenoHttp.q(r.body) + "," + LenoHttp.q(headersJson) + ")"
            DispatchQueue.main.async { webView.evaluateJavaScript(js, completionHandler: nil) }
        }
    }

    private func request(method: String, urlString: String, headers: [String: String],
                         body: String, timeout: Int, ua: String) -> (code: Int, body: String, headers: [String: String], ok: Bool) {
        guard let url = URL(string: urlString), !urlString.isEmpty else {
            return (-1, "", [:], false)
        }
        var req = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData,
                             timeoutInterval: TimeInterval(max(1, timeout)) / 1000.0)
        req.httpMethod = method
        req.setValue(ua.isEmpty ? LenoHttp.UA : ua, forHTTPHeaderField: "User-Agent")
        req.setValue("*/*", forHTTPHeaderField: "Accept")
        for (k, v) in headers { req.setValue(v, forHTTPHeaderField: k) }
        if method != "GET" && method != "HEAD" && !body.isEmpty {
            req.httpBody = body.data(using: .utf8)
        }

        let sem = DispatchSemaphore(value: 0)
        var code = -1
        var data = Data()
        var outHeaders: [String: String] = [:]
        let task = session.dataTask(with: req) { d, resp, err in
            if let h = resp as? HTTPURLResponse {
                code = h.statusCode
                for (k, v) in h.allHeaderFields {
                    if let ks = k as? String { outHeaders[ks.lowercased()] = "\(v)" }
                }
            }
            if let d = d { data = d }
            sem.signal()
        }
        task.resume()
        _ = sem.wait(timeout: .now() + .milliseconds(timeout + 2000))
        let text = String(data: data, encoding: .utf8) ?? ""
        return (code, text, outHeaders, code >= 200 && code < 300)
    }
}
