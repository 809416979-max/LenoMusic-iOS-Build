/* lenocore.js 单测：Node 里 mock 掉原生 HTTP 桥与 __nativeEvent，验证解析/竞速/榜单逻辑 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const CORE = path.join(__dirname, '..', 'LenoMusic', 'Resources', 'www', 'lenocore.js');
const ADAPTER = path.join(__dirname, '..', 'LenoMusic', 'Resources', 'www', 'bridge-adapter.js');

let log = [];
function L(k, v) { log.push((v ? 'PASS ' : 'FAIL ') + k); }

// ---- mock ----
let httpHandler = null;
const store = {};
const pendingHttp = {};
let httpSeq = 0;
const nativeCalls = [];

const win = {
  localStorage: {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; }
  },
  __nativeEvent: function (type, cbId, ok, dataJson) { nativeCalls.push({ type, cbId, ok, data: JSON.parse(dataJson || '{}') }); },
  LenoHttp: {
    request: function (opt) {
      return new Promise((resolve, reject) => {
        const id = 't' + (++httpSeq);
        pendingHttp[id] = { resolve, reject, opt };
        setTimeout(() => {
          if (!pendingHttp[id]) return;
          delete pendingHttp[id];
          try {
            const r = httpHandler ? httpHandler(opt) : { code: -1, body: '', headers: {} };
            if (r && r.code >= 200 && r.code < 300) resolve(r);
            else reject(new Error('http ' + (r ? r.code : -1)));
          } catch (e) {
            // 让 JS core 通过 GET/POST 的 catch 拿到 {code:-1}
            resolve({ code: -1, body: '', headers: {} });
          }
        }, 1);
      });
    },
    get: function (url, headers, opt) { return this.request(Object.assign({ method: 'GET', url, headers: headers || {} }, opt || {})); },
    post: function (url, body, headers, opt) { return this.request(Object.assign({ method: 'POST', url, body: body || '', headers: headers || {} }, opt || {})); },
    head: function (url, headers, opt) { return this.request(Object.assign({ method: 'HEAD', url, headers: headers || {} }, opt || {})); }
  }
};
const sandbox = { window: win, console, setTimeout, clearTimeout, Promise, JSON, Math, Date,
  encodeURIComponent, decodeURIComponent, escape, unescape, atob: s => Buffer.from(s, 'base64').toString('binary'),
  parseInt, parseFloat, isFinite, String, Number, Array, Object };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(CORE, 'utf8'), sandbox, { filename: 'lenocore.js' });

const Core = win.LenoCore;
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async function () {
  // 1. 工具函数
  L('md5-abc', Core.md5('abc') === '900150983cd24fb0d6963f7d28e17f72');
  L('md5-kugou-key', Core.md5('ABCDEFG' + 'kgcloudv2').length === 32);
  L('ext-from-url', Core.extFromUrl('http://x/a.flac?token=1') === 'flac' && Core.extFromUrl('http://x/a') === '');
  L('fmt-size', Core.fmtSize(1048576) === '1.00 MB' && Core.fmtSize(0) === '');
  L('size-text', Core.sizeTextToBytes('43.64Mb') === Math.floor(43.64 * 1048576));

  // 2. 酷我解析
  const kw = Core.kwParse({ MUSICRID: 'MUSIC_123', SONGNAME: '歌名', ARTIST: '歌手', ALBUM: '专辑', DURATION: 200,
    MINFO: 'format:mp3,size:3.5Mb;format:flac,size:43.64Mb;', web_albumpic_short: '120/abc.jpg' });
  L('kuwo-parse', kw.id === '123' && kw.name === '歌名' && kw.duration === 200 && kw.cover.indexOf('500/abc.jpg') > 0 && kw.sizeBytes > 0);

  // 3. 酷狗档位判定
  L('kugou-tier-ok', Core.kgTierOk({ hash: 'h', filesize: 1000, pay_type: 0, price: 0, privilege: 0 },
    'hash', 'filesize', 'pay_type', 'price', 'privilege'));
  L('kugou-tier-vip-reject', !Core.kgTierOk({ hash: 'h', filesize: 1000, pay_type: 1, price: 0, privilege: 0 },
    'hash', 'filesize', 'pay_type', 'price', 'privilege'));

  // 4. dispatch('search') 酷我
  httpHandler = opt => ({ code: 200, body: JSON.stringify({ abslist: [
    { MUSICRID: 'MUSIC_1', SONGNAME: 'A', ARTIST: 'B', DURATION: 180, MINFO: 'format:mp3,size:3Mb;' },
    { MUSICRID: '', SONGNAME: '脏数据' }
  ] }), headers: {} });
  win.__coreDispatch('search', JSON.stringify({ source: 'kuwo', keyword: '测试', limit: 20 }), 'cb1');
  await sleep(30);
  const cb1 = nativeCalls.filter(x => x.cbId === 'cb1').pop();
  L('dispatch-search-kuwo', cb1 && cb1.ok && cb1.data.songs.length === 1 && cb1.data.songs[0].id === '1' && cb1.data.ms >= 0);

  // 5. dispatch('search') 酷狗
  httpHandler = opt => ({ code: 200, body: JSON.stringify({ data: { info: [
    { hash: 'H1', songname: 'G1', singername: 'S1', duration: 200, filesize: 3000000, pay_type: 0, price: 0, privilege: 0 },
    { hash: 'H2', songname: 'VIP', duration: 200, filesize: 3000000, pay_type: 1, price: 0, privilege: 0 }
  ] } }), headers: {} });
  win.__coreDispatch('search', JSON.stringify({ source: 'kugou', keyword: '测试', limit: 20 }), 'cb2');
  await sleep(30);
  const cb2 = nativeCalls.filter(x => x.cbId === 'cb2').pop();
  L('dispatch-search-kugou', cb2 && cb2.ok && cb2.data.songs.length === 2 &&
    cb2.data.songs[0].id === 'H1' && cb2.data.songs[0].ext === 'mp3' && cb2.data.songs[1].ext === '');

  // 6. dispatch('resolve') 酷狗：official 失败、mobile playInfo 成功
  httpHandler = opt => {
    if (opt.url.indexOf('trackercdn.kugou.com') >= 0) return { code: 200, body: '{"status":2}', headers: {} };
    if (opt.url.indexOf('getSongInfo.php') >= 0) return { code: 200, body: JSON.stringify({
      status: 1, url: 'http://cdn.kugou.com/a.mp3', extName: 'mp3', fileSize: 3200000, timeLength: 200 }), headers: {} };
    return { code: -1, body: '', headers: {} };
  };
  const s0 = Core.song({ source: 'kugou', id: 'H1', name: 'G1' });
  const resolved = await Core.resolve(s0, 3000);
  L('resolve-fallback-to-mobile', resolved && resolved.url === 'http://cdn.kugou.com/a.mp3' && resolved.ext === 'mp3' && resolved.sizeBytes === 3200000);
  win.__coreDispatch('resolve', JSON.stringify({ source: 'kugou', id: 'H2' }), 'cb3');
  await sleep(30);
  const cb3 = nativeCalls.filter(x => x.cbId === 'cb3').pop();
  L('dispatch-resolve-replies', cb3 && cb3.ok && cb3.data.url === 'http://cdn.kugou.com/a.mp3');

  // 7. 取链全失败 -> 明确报错（前端据此保持当前播放）
  httpHandler = () => ({ code: -1, body: '', headers: {} });
  const bad = await Core.resolve(Core.song({ source: 'kuwo', id: 'nope' }), 500);
  L('resolve-all-fail-null', bad === null);
  win.__coreDispatch('resolve', JSON.stringify({ source: 'kuwo', id: 'nope' }), 'cb4');
  await sleep(600);
  const cb4 = nativeCalls.filter(x => x.cbId === 'cb4').pop();
  L('dispatch-resolve-error', cb4 && cb4.ok === false && !!cb4.data.error);

  // 8. 榜单：缓存 + 并发刷新 + 24h TTL + 失败保留旧缓存
  store['leno_charts_ios_v2'] = '';
  const snap0 = Core.snapshot(false);
  L('charts-empty-snapshot', snap0.charts.length === 0 && snap0.ttl === 86400000 && snap0.nextUpdateAt === 86400000);
  httpHandler = opt => {
    if (opt.url.indexOf('search/searchMusicBykeyWord') >= 0) return { code: 200, body: '{"abslist":[]}', headers: {} };
    if (opt.url.indexOf('kbangserver.kuwo.cn') >= 0) return { code: 200, body: JSON.stringify({ musiclist: [
      { id: '9', name: '榜1', artist: '歌手', song_duration: 200 } ] }), headers: {} };
    if (opt.url.indexOf('playlist/detail') >= 0) return { code: 200, body: JSON.stringify({ playlist: { trackIds: [{ id: 1 }] } }), headers: {} };
    if (opt.url.indexOf('v3/song/detail') >= 0) return { code: 200, body: JSON.stringify({ songs: [
      { id: 1, name: '网易榜1', artists: [{ name: '歌手A' }], album: { name: '专辑' }, duration: 200000 } ] }), headers: {} };
    if (opt.url.indexOf('/api/v3/rank/song') >= 0) return { code: 200, body: JSON.stringify({ data: { info: [
      { hash: 'KH', songname: '酷狗榜1', singername: '歌手', duration: 200 } ] } }), headers: {} };
    if (opt.url.indexOf('getSongInfo.php') >= 0) return { code: 200, body: JSON.stringify({ status: 1, url: 'http://x/1.mp3', extName: 'mp3' }), headers: {} };
    if (opt.url.indexOf('musicu.fcg') >= 0) return { code: 200, body: JSON.stringify({
      'music.musicToplist.Toplist.GetDetail': { data: { songInfoList: [{ mid: 'QM', name: 'QQ榜1', singerName: '歌手', interval: 200 }] } } }), headers: {} };
    return { code: -1, body: '', headers: {} };
  };
  await Core.refreshCharts(false);
  const snap1 = Core.snapshot(false);
  L('charts-refresh-4-platforms', snap1.charts.length === 4 && snap1.charts.every(c => c.songs.length > 0) && snap1.nextUpdateAt > Date.now());
  const pushSnap = nativeCalls.filter(x => x.type === 'charts').pop();
  L('charts-push-event', pushSnap && pushSnap.data.charts.length === 4 && pushSnap.data.refreshing === false);
  // 未过期不重复刷新
  const callsBefore = nativeCalls.filter(x => x.type === 'charts').length;
  await Core.refreshCharts(false);
  L('charts-ttl-no-refresh', nativeCalls.filter(x => x.type === 'charts').length === callsBefore);
  // 全部失败时保留旧缓存
  httpHandler = () => ({ code: -1, body: '', headers: {} });
  await Core.refreshCharts(true);
  const snap2 = Core.snapshot(false);
  L('charts-fail-keeps-cache', snap2.charts.length === 4 && snap2.charts.every(c => c.songs.length > 0));

  // 9. 歌词 QQ（base64）
  const b64 = Buffer.from('[00:00.00]测试歌词', 'utf8').toString('base64');
  httpHandler = opt => ({ code: 200, body: JSON.stringify({ retcode: 0, lyric: b64 }), headers: {} });
  const lrc = await Core.lyric(Core.song({ source: 'qq', id: 'QM#M800' }));
  L('lyric-qq-base64', lrc === '[00:00.00]测试歌词');

  // 10. dispatch 未知 action
  win.__coreDispatch('unknown', '{}', 'cb5');
  const cb5 = nativeCalls.filter(x => x.cbId === 'cb5').pop();
  L('dispatch-unknown-action', cb5 && cb5.ok === false);

  console.log(log.join('\n'));
  const fails = log.filter(l => l.startsWith('FAIL')).length;
  console.log('TOTAL ' + log.length + ' FAIL ' + fails);
  process.exitCode = fails ? 1 : 0;
})();
