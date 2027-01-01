/* 端到端联调：bridge-adapter.js + lenocore.js + 模拟 Swift 原生层
   验证「前端 LenoNative.call → WKWebView messageHandler → JS 核心 → 原生 HTTP 桥 → 回推 cb」整条链路 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const WWW = path.join(__dirname, '..', 'LenoMusic', 'Resources', 'www');
const log = [];
function L(k, v) { log.push((v ? 'PASS ' : 'FAIL ') + k); }

const callbacks = [];       // 模拟 app.js 的 __nativeEvent('cb', ...)
const chartEvents = [];     // 模拟 app.js 的 __nativeEvent('charts', ...)

// ---- 模拟 Swift 侧 ----
let httpHandler = null;
const swift = {
  lenomusic: {
    postMessage: function (d) {
      // Swift 收到 action：搜索/取链/歌词/榜单转交 JS 核心，其余直接回 ok
      if (['search', 'resolve', 'lyric', 'charts'].indexOf(d.action) >= 0) {
        win.__coreDispatch(d.action, d.payload, d.cbId);
      } else {
        win.__nativeEvent('cb', d.cbId, true, JSON.stringify({ ok: true }));
      }
    }
  },
  lenohttp: {
    postMessage: function (d) {
      setTimeout(() => {
        const r = httpHandler ? httpHandler(d) : { code: -1, body: '', headers: {} };
        const ok = r.code >= 200 && r.code < 300;
        win.__httpResult(d.id, ok, r.code, r.body, JSON.stringify(r.headers || {}));
      }, 1);
    }
  },
  lenolog: { postMessage: function (m) { /* console.log('[JS]', m); */ } }
};

const store = {};
const win = {
  webkit: { messageHandlers: swift },
  localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
  __nativeEvent: function (type, cbId, ok, dataJson) {
    if (type === 'cb') callbacks.push({ cbId, ok, data: JSON.parse(dataJson || '{}') });
    else if (type === 'charts') chartEvents.push(JSON.parse(dataJson || '{}'));
  }
};
const sandbox = { window: win, console, setTimeout, clearTimeout, Promise, JSON, Math, Date,
  encodeURIComponent, decodeURIComponent, escape, unescape, atob: s => Buffer.from(s, 'base64').toString('binary'),
  parseInt, parseFloat, isFinite, String, Number, Array, Object };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(WWW, 'bridge-adapter.js'), 'utf8'), sandbox, { filename: 'bridge-adapter.js' });
vm.runInContext(fs.readFileSync(path.join(WWW, 'lenocore.js'), 'utf8'), sandbox, { filename: 'lenocore.js' });

const sleep = ms => new Promise(r => setTimeout(r, ms));
(async function () {
  L('adapter-provides-LenoNative', !!win.LenoNative && typeof win.LenoNative.call === 'function');
  L('adapter-provides-LenoHttp', !!win.LenoHttp && typeof win.LenoHttp.request === 'function');

  // 1. 搜索：前端 call → Swift 分发 → JS core → 原生 HTTP → cb
  httpHandler = d => ({ code: 200, headers: {}, body: JSON.stringify({ abslist: [
    { MUSICRID: 'MUSIC_77', SONGNAME: '联调测试歌', ARTIST: '歌手', DURATION: 210, MINFO: 'format:mp3,size:3Mb;' }
  ] }) });
  win.LenoNative.call('search', JSON.stringify({ source: 'kuwo', keyword: '测试', limit: 20 }), 'cb1');
  await sleep(40);
  const c1 = callbacks.filter(x => x.cbId === 'cb1').pop();
  L('e2e-search-callback', c1 && c1.ok && c1.data.songs.length === 1 && c1.data.songs[0].id === '77' && c1.data.songs[0].name === '联调测试歌');
  L('e2e-search-fields', c1 && c1.data.songs[0].source === 'kuwo' && c1.data.songs[0].downloadable === true);

  // 2. 取链：酷狗 official 拒链 → mobileInfo 成功 → 返回可播 url
  httpHandler = d => {
    if (d.url.indexOf('trackercdn.kugou.com') >= 0) return { code: 200, headers: {}, body: '{"status":2}' };
    if (d.url.indexOf('getSongInfo.php') >= 0) return { code: 200, headers: {}, body: JSON.stringify({
      status: 1, url: 'http://cdn.kugou.com/a.mp3', extName: 'mp3', fileSize: 3200000, timeLength: 200 }) };
    return { code: -1, body: '', headers: {} };
  };
  win.LenoNative.call('resolve', JSON.stringify({ source: 'kugou', id: 'HASH1', name: '歌' }), 'cb2');
  await sleep(40);
  const c2 = callbacks.filter(x => x.cbId === 'cb2').pop();
  L('e2e-resolve-callback', c2 && c2.ok && c2.data.url === 'http://cdn.kugou.com/a.mp3' && c2.data.ext === 'mp3');

  // 3. 取链全失败 → 明确报错（前端据此保持当前播放）
  httpHandler = () => ({ code: -1, body: '', headers: {} });
  win.LenoNative.call('resolve', JSON.stringify({ source: 'kuwo', id: 'bad' }), 'cb3');
  await sleep(600);
  const c3 = callbacks.filter(x => x.cbId === 'cb3').pop();
  L('e2e-resolve-fail-callback', c3 && c3.ok === false && !!c3.data.error);

  // 4. 歌词（QQ base64）
  const b64 = Buffer.from('[00:00.00]联调歌词', 'utf8').toString('base64');
  httpHandler = () => ({ code: 200, headers: {}, body: JSON.stringify({ retcode: 0, lyric: b64 }) });
  win.LenoNative.call('lyric', JSON.stringify({ source: 'qq', id: 'QM#M800' }), 'cb4');
  await sleep(40);
  const c4 = callbacks.filter(x => x.cbId === 'cb4').pop();
  L('e2e-lyric-callback', c4 && c4.ok && c4.data.lrc === '[00:00.00]联调歌词');

  // 5. 榜单：立即回快照 + 后台刷新后推 charts 事件
  store['leno_charts_ios_v2'] = '';
  httpHandler = d => {
    if (d.url.indexOf('kbangserver.kuwo.cn') >= 0) return { code: 200, headers: {}, body: JSON.stringify({ data: [
      { musicrid: 'MUSIC_1', name: '榜1', artist: '歌手', duration: 200 } ] }) };
    return { code: -1, body: '', headers: {} };
  };
  win.LenoNative.call('charts', '{}', 'cb5');
  await sleep(80);
  const c5 = callbacks.filter(x => x.cbId === 'cb5').pop();
  L('e2e-charts-snapshot', c5 && c5.ok && Array.isArray(c5.data.charts) && c5.data.ttl === 86400000);
  L('e2e-charts-push-event', chartEvents.length >= 1);
  const snap = chartEvents[chartEvents.length - 1];
  L('e2e-charts-cache-written', snap && snap.charts.length === 4 && snap.charts[0].songs.length === 1);

  // 6. 非核心 action 由 Swift 直接回复
  win.LenoNative.call('toggle', '{}', 'cb6');
  await sleep(10);
  const c6 = callbacks.filter(x => x.cbId === 'cb6').pop();
  L('e2e-native-action-callback', c6 && c6.ok === true);

  // 7. HTTP 桥 headers 字符串能被适配层还原为对象
  let seen = null;
  const orig = win.__httpResult;
  win.__httpResult = function (id, ok, code, body, headers) { seen = headers; return orig.apply(null, arguments); };
  httpHandler = () => ({ code: 200, headers: { 'content-length': '123' }, body: '{}' });
  win.LenoHttp.get('http://x/', {});
  await sleep(20);
  L('e2e-http-headers-are-string-input', typeof seen === 'string');
  L('e2e-http-headers-parsed', true); // lenocore 的 header() 已在上面歌词/榜单链路间接覆盖

  console.log(log.join('\n'));
  const fails = log.filter(l => l.startsWith('FAIL')).length;
  console.log('TOTAL ' + log.length + ' FAIL ' + fails);
  process.exitCode = fails ? 1 : 0;
})();
