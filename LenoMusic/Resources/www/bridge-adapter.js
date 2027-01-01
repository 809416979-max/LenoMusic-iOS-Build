/* ============================================================
   LenoMusic iOS — WKWebView 桥适配层（WKUserScript，atDocumentStart 注入）
   让安卓版前端（app.js / index.html / style.css）零改动复用：
     window.LenoNative.call(action, payloadJson, cbId)
       -> window.webkit.messageHandlers.lenomusic.postMessage(...)
   另提供通用 HTTP / 日志桥给 lenocore.js 使用。
   ============================================================ */
(function () {
  'use strict';
  var H = window.webkit && window.webkit.messageHandlers;
  if (!H || !H.lenomusic) return;

  // 前端 app.js 里已实现 window.__nativeEvent，Swift 侧直接调用它即可
  window.LenoNative = {
    call: function (action, payloadJson, cbId) {
      H.lenomusic.postMessage({
        action: action || '',
        payload: payloadJson || '{}',
        cbId: cbId || ''
      });
    },
    log: function (msg) {
      if (H.lenolog) H.lenolog.postMessage(String(msg));
    }
  };

  // ---- 通用 HTTP 桥：JS 核心的所有网络请求都经原生 URLSession 发出 ----
  var httpSeq = 0;
  var httpPending = {};
  window.__httpResult = function (id, ok, code, body, headers) {
    var p = httpPending[id];
    if (!p) return;
    delete httpPending[id];
    if (typeof headers === 'string') { try { headers = JSON.parse(headers); } catch (e) { headers = {}; } }
    if (ok) p.resolve({ code: code, body: body || '', headers: headers || {} });
    else p.reject(new Error(body || 'network error'));
  };
  window.LenoHttp = {
    request: function (opt) {
      return new Promise(function (resolve, reject) {
        if (!H.lenohttp) { reject(new Error('HTTP 桥未就绪')); return; }
        var id = 'h' + (++httpSeq);
        httpPending[id] = { resolve: resolve, reject: reject };
        var o = opt || {};
        H.lenohttp.postMessage({
          id: id,
          method: o.method || 'GET',
          url: o.url || '',
          headers: o.headers || {},
          body: o.body || '',
          timeout: o.timeout || 15000,
          ua: o.ua || '',
          gzip: o.gzip !== false
        });
        // 原生侧有超时，这里再加一道保险
        setTimeout(function () {
          if (!httpPending[id]) return;
          delete httpPending[id];
          reject(new Error('http timeout'));
        }, (o.timeout || 15000) + 3000);
      });
    },
    get: function (url, headers, opt) {
      var o = {};
      if (opt) for (var k in opt) if (opt.hasOwnProperty(k)) o[k] = opt[k];
      o.method = 'GET'; o.url = url; o.headers = headers || {};
      return window.LenoHttp.request(o);
    },
    post: function (url, body, headers, opt) {
      var o = {};
      if (opt) for (var k in opt) if (opt.hasOwnProperty(k)) o[k] = opt[k];
      o.method = 'POST'; o.url = url; o.body = body || ''; o.headers = headers || {};
      return window.LenoHttp.request(o);
    },
    head: function (url, headers, opt) {
      var o = {};
      if (opt) for (var k in opt) if (opt.hasOwnProperty(k)) o[k] = opt[k];
      o.method = 'HEAD'; o.url = url; o.headers = headers || {};
      return window.LenoHttp.request(o);
    }
  };

  // 供 Swift 侧向页面推 JS core 的调度（search / resolve / lyric / charts）
  window.__coreDispatch = null; // 由 lenocore.js 覆盖
})();
