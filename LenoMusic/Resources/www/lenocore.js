/* ============================================================
   LenoMusic iOS — JS 核心（WKUserScript，atDocumentStart 注入）
   从安卓版 core/*.java 翻译：搜索 / 取链竞速 / 歌词 / 热歌榜。
   所有网络请求经 window.LenoHttp（原生 URLSession）发出，避免 WKWebView 的 CORS 限制。
   Swift 侧收到 search/resolve/lyric/charts 时调用 window.__coreDispatch(...)。
   ============================================================ */
(function () {
  'use strict';

  var UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36';
  var MOBILE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 13_2_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.0.3 Mobile/15E148 Safari/604.1';
  var SOURCES = ['kuwo', 'netease', 'kugou', 'qq'];
  var CHART_TITLE = { netease: '网易云热歌榜', qq: 'QQ 巅峰热歌榜', kuwo: '酷我热歌榜', kugou: '酷狗 TOP500' };

  // ---------------- 通用工具 ----------------
  function enc(s) { return encodeURIComponent(s == null ? '' : String(s)).replace(/\+/g, '%20'); }
  function q() { var a = [], i; for (i = 0; i + 1 < arguments.length; i += 2) a.push(arguments[i] + '=' + enc(arguments[i + 1])); return a.join('&'); }
  function parse(s) { try { return JSON.parse(s); } catch (e) { return null; } }
  function obj(x, key) {
    if (key !== undefined) return obj(x && x[key]);
    return (x && typeof x === 'object' && !Array.isArray(x)) ? x : null;
  }
  function arr(d, k) { var v = d && d[k]; return Array.isArray(v) ? v : null; }
  function str(d, k, dft) { var v = d && d[k]; if (v === undefined || v === null) return dft === undefined ? '' : dft; return String(v); }
  function num(d, k, dft) { var v = d && d[k]; var n = Number(v); return isFinite(n) ? n : (dft || 0); }
  function integer(d, k, dft) { return Math.round(num(d, k, dft || 0)); }
  function extFromUrl(link) {
    if (!link) return '';
    var low = String(link).toLowerCase(), p = low.indexOf('?');
    if (p >= 0) low = low.substring(0, p);
    var ex = ['flac', 'mp3', 'm4a', 'ogg', 'wav', 'ape'];
    for (var i = 0; i < ex.length; i++) if (low.substring(low.length - ex[i].length - 1) === '.' + ex[i]) return ex[i];
    return '';
  }
  function pad2(v) { return v < 10 ? '0' + v : String(v); }
  function fmtSize(b) {
    if (!(b > 0)) return '';
    if (b >= 1073741824) { var h = Math.floor(b * 100 / 1073741824); return Math.floor(h / 100) + '.' + pad2(h % 100) + ' GB'; }
    if (b >= 1048576) { var m = Math.floor(b * 100 / 1048576); return Math.floor(m / 100) + '.' + pad2(m % 100) + ' MB'; }
    return Math.floor(b / 1024) + ' KB';
  }
  function sizeTextToBytes(s) {
    if (!s) return 0;
    var t = String(s).trim().toLowerCase(), f = 1;
    if (t.indexOf('gb') >= 0) f = 1073741824;
    else if (t.indexOf('mb') >= 0) f = 1048576;
    else if (t.indexOf('kb') >= 0) f = 1024;
    var n = t.replace(/gb|mb|kb|\s/g, ''), digits = '';
    for (var i = 0; i < n.length; i++) { var c = n.charAt(i); if ((c >= '0' && c <= '9') || c === '.') digits += c; }
    var v = parseFloat(digits);
    return isFinite(v) ? Math.floor(v * f) : 0;
  }
  function song(d) {
    d = d || {};
    return { source: str(d, 'source'), id: str(d, 'id'), name: str(d, 'name'), artist: str(d, 'artist'),
      album: str(d, 'album'), duration: integer(d, 'duration', 0), ext: str(d, 'ext'),
      sizeBytes: num(d, 'sizeBytes', 0), sizeText: str(d, 'sizeText'), cover: str(d, 'cover'),
      url: str(d, 'url'), downloadable: !!d.downloadable };
  }
  function req(method, url, headers, body, opt) {
    var o = {}; if (opt) for (var k in opt) if (opt.hasOwnProperty(k)) o[k] = opt[k];
    o.method = method; o.url = url; o.headers = headers || {}; o.body = body || '';
    return window.LenoHttp.request(o).catch(function () { return { code: -1, body: '', headers: {} }; });
  }
  function GET(url, headers, opt) { return req('GET', url, headers, '', opt); }
  function POST(url, body, headers, opt) { return req('POST', url, headers, body, opt); }
  function ok(r) { return r && r.code >= 200 && r.code < 300; }
  function bodyJson(r) { return ok(r) ? parse(r.body) : null; }
  function header(r, name) {
    var h = (r && r.headers) || {}, k = String(name).toLowerCase();
    return h[k] === undefined ? '' : String(h[k]);
  }
  function remoteLen(link) {
    return window.LenoHttp.head(link, { 'User-Agent': UA }).then(function (r) {
      var cl = header(r, 'content-length'); var n = parseInt(cl, 10);
      if (isFinite(n) && n > 0) return n;
      var cr = header(r, 'content-range'); var p = cr.indexOf('/');
      if (p >= 0) { var t = parseInt(cr.substring(p + 1), 10); if (isFinite(t) && t > 0) return t; }
      return 0;
    }).catch(function () { return 0; });
  }

  // ---------------- MD5（纯 JS，酷狗签名用） ----------------
  function md5(input) {
    var s = unescape(encodeURIComponent(String(input))), bytes = [];
    for (var i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i));
    var len = bytes.length;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    var bitLen = len * 8;
    for (var j = 0; j < 8; j++) bytes.push(Math.floor(bitLen / Math.pow(256, j)) & 0xff);
    var S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,
             5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,
             4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,
             6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
    var K = [];
    for (var m = 0; m < 64; m++) K.push(Math.floor(Math.abs(Math.sin(m + 1)) * 4294967296));
    var a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    function rot(x, c) { return ((x << c) | (x >>> (32 - c))) >>> 0; }
    for (var off = 0; off < bytes.length; off += 64) {
      var M = [];
      for (var t = 0; t < 16; t++) {
        M.push((bytes[off + t * 4] | (bytes[off + t * 4 + 1] << 8) | (bytes[off + t * 4 + 2] << 16) | (bytes[off + t * 4 + 3] << 24)) >>> 0);
      }
      var A = a0, B = b0, C = c0, D = d0;
      for (var n = 0; n < 64; n++) {
        var F, g;
        if (n < 16) { F = (B & C) | (~B & D); g = n; }
        else if (n < 32) { F = (D & B) | (~D & C); g = (5 * n + 1) % 16; }
        else if (n < 48) { F = B ^ C ^ D; g = (3 * n + 5) % 16; }
        else { F = C ^ (B | ~D); g = (7 * n) % 16; }
        F = (F + A + K[n] + M[g]) >>> 0;
        A = D; D = C; C = B; B = (B + rot(F, S[n])) >>> 0;
      }
      a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
    }
    function hex(v) { var h = ''; for (var u = 0; u < 4; u++) { var b = (v >>> (u * 8)) & 0xff; h += (b < 16 ? '0' : '') + b.toString(16); } return h; }
    return hex(a0) + hex(b0) + hex(c0) + hex(d0);
  }

  // ---------------- 酷我 ----------------
  var KW_SEARCH = 'http://www.kuwo.cn/search/searchMusicBykeyWord';
  var KW_SIGNED = 'http://nmobi.kuwo.cn/mobi.s?f=web&type=convert_url_with_sign';
  var KW_SOURCES = ['kwplayerhd_ar_4.3.0.8_tianbao_T1A_qirui.apk', 'kwplayercar_ar_6.0.0.9_B_jiakong_vh.apk',
    'kwplayercar_ar_6.0.1.0_apk_keluze.apk', 'kwplayer_ar_4.4.2.7_B_nuoweida_vh.apk'];
  function kwField(text, key) {
    var needle = key + ':', p = String(text).indexOf(needle);
    if (p < 0) return '';
    var start = p + needle.length, s = String(text).substring(start);
    var c = s.indexOf(','), e = s.indexOf(';'), end = s.length;
    if (c >= 0 && c < end) end = c;
    if (e >= 0 && e < end) end = e;
    return s.substring(0, end).trim();
  }
  function kwBest(minfo, key) {
    var best = '', size = -1, parts = String(minfo || '').split(';');
    for (var i = 0; i < parts.length; i++) {
      var v = kwField(parts[i] + ',', key);
      if (!v) continue;
      var sz = kwField(parts[i] + ',', 'size');
      var b = /^[\d.]+$/.test(sz) ? parseFloat(sz) : 0;
      if (b > size) { size = b; best = v; }
    }
    return best;
  }
  function kwParse(d) {
    var minfo = str(d, 'MINFO');
    var id = str(d, 'MUSICRID').replace('MUSIC_', '');
    var ext = kwBest(minfo, 'format').toLowerCase();
    var s = song({ source: 'kuwo', id: id, name: str(d, 'SONGNAME'), artist: str(d, 'ARTIST'),
      album: str(d, 'ALBUM'), duration: integer(d, 'DURATION', 0), ext: ext,
      sizeBytes: sizeTextToBytes(kwBest(minfo, 'size')), sizeText: '', cover: '', downloadable: !!id });
    s.sizeText = fmtSize(s.sizeBytes);
    var shot = str(d, 'web_albumpic_short');
    if (shot) {
      if (shot.indexOf('120/') === 0) shot = '500/' + shot.substring(4);
      s.cover = /^https?:\/\//i.test(shot) ? shot : 'https://img2.kuwo.cn/star/albumcover/' + shot;
    }
    return s;
  }
  function kwSearch(keyword, limit) {
    var url = KW_SEARCH + '?' + q('vipver','1','client','kt','ft','music','cluster','0','strategy','2012',
      'encoding','utf8','rformat','json','mobi','1','issubtitle','1','show_copyright_off','1',
      'pn','0','rn',String(limit),'all',keyword);
    return GET(url).then(function (r) {
      var root = obj(bodyJson(r)), items = arr(root, 'abslist'), out = [];
      if (!items) return out;
      for (var i = 0; i < items.length; i++) {
        var d = obj(items[i]); if (!d) continue;
        try { var s = kwParse(d); if (s.id) out.push(s); } catch (e) { /* 脏数据跳过 */ }
      }
      return out;
    });
  }
  function kwSignedUrl(id, fmt) {
    var br = (fmt === 'flac' || fmt === '2000kflac') ? '2000kflac' : (fmt === 'mp3128' || fmt === '128kmp3' ? '128kmp3' : '320kmp3');
    var wantFlac = (fmt === 'flac' || fmt === '2000kflac');
    var chain = Promise.resolve('');
    KW_SOURCES.forEach(function (src) {
      chain = chain.then(function (found) {
        if (found) return found;
        var u = KW_SIGNED + '&br=' + br + '&rid=' + id + '&source=' + src + '&user=0';
        return GET(u, { 'Accept': '*/*' }).then(function (r) {
          var root = obj(bodyJson(r));
          if (!root || integer(root, 'code', 0) !== 200) return '';
          var d = obj(root.data); if (!d) return '';
          var link = str(d, 'url'); var rfmt = str(d, 'format').toLowerCase();
          if (link.indexOf('http') !== 0) return '';
          if (wantFlac && rfmt !== 'flac') return '';
          if (['mp3','flac','m4a','ogg','wav','ape'].indexOf(rfmt) < 0) return '';
          if (!extFromUrl(link) || num(d, 'bitrate', 0) <= 1) return '';
          return link;
        }).catch(function () { return ''; });
      });
    });
    return chain;
  }
  function kwThirdParty(id) {
    var apis = ['http://music.nxinxz.com/kw.php?id=' + id + '&level=lossless&type=json',
      'https://musicapi.haitangw.net/music/kw.php?id=' + id + '&level=lossless&type=json'];
    var chain = Promise.resolve('');
    apis.forEach(function (api) {
      chain = chain.then(function (found) {
        if (found) return found;
        return GET(api, { 'Accept': '*/*' }).then(function (r) {
          var d = obj(bodyJson(r)); if (!d) return '';
          var link = str(obj(d.data), 'url');
          return (link.indexOf('http') === 0 && extFromUrl(link)) ? link : '';
        }).catch(function () { return ''; });
      });
    });
    return chain;
  }

  // ---------------- 酷狗 ----------------
  var KG_SEARCH = 'https://mobilecdn.kugou.com/api/v3/search/song?';
  var KG_CDN = 'https://trackercdn.kugou.com/i/v2/';
  var KG_MOBILE = 'https://m.kugou.com/app/i/getSongInfo.php?cmd=playInfo&hash=';
  function kgTierOk(s, hk, sk, pk, prk, pvk) {
    return str(s, hk).length > 0 && num(s, sk, 0) > 0 && num(s, pk, 0) === 0 && num(s, prk, 0) === 0 && num(s, pvk, 0) === 0;
  }
  function kgSearch(keyword, limit) {
    var url = KG_SEARCH + q('format','json','keyword',keyword,'page','1','pagesize',String(limit),'showtype','1');
    return GET(url).then(function (r) {
      var root = obj(bodyJson(r)), data = obj(root && root.data), info = arr(data, 'info'), out = [];
      if (!info) return out;
      for (var i = 0; i < info.length; i++) {
        var d = obj(info[i]); if (!d) continue;
        var h128 = str(d, 'hash'); if (!h128) continue;
        var id = h128, ext = '', sizeb = 0;
        if (kgTierOk(d, 'sqhash', 'sqfilesize', 'pay_type_sq', 'price_sq', 'sqprivilege')) { id = str(d, 'sqhash'); ext = 'flac'; sizeb = num(d, 'sqfilesize'); }
        else if (kgTierOk(d, '320hash', '320filesize', 'pay_type_320', 'price_320', '320privilege')) { id = str(d, '320hash'); ext = 'mp3'; sizeb = num(d, '320filesize'); }
        else if (kgTierOk(d, 'hash', 'filesize', 'pay_type', 'price', 'privilege')) { ext = 'mp3'; sizeb = num(d, 'filesize'); }
        out.push(song({ source: 'kugou', id: id, name: str(d, 'songname'), artist: str(d, 'singername'),
          album: str(d, 'album_name'), duration: integer(d, 'duration', 0), ext: ext,
          sizeBytes: sizeb, sizeText: fmtSize(sizeb), downloadable: true }));
      }
      return out;
    });
  }
  function kgOfficial(hash) {
    if (!hash) return Promise.resolve('');
    var url = KG_CDN + '?cdnBackup=1&behavior=download&pid=1&cmd=21&appid=1001&hash=' + hash + '&key=' + md5(hash + 'kgcloudv2');
    return GET(url).then(function (r) {
      var d = obj(bodyJson(r)); if (!d || num(d, 'status', -1) !== 1) return '';
      var urls = arr(d, 'mp3Url');
      if (urls) for (var i = 0; i < urls.length; i++) if (urls[i]) return String(urls[i]);
      return '';
    }).catch(function () { return ''; });
  }
  function kgMobile(hash) {
    if (!hash) return Promise.resolve(null);
    return GET(KG_MOBILE + hash, { 'User-Agent': MOBILE_UA }, { ua: MOBILE_UA }).then(function (r) {
      var d = obj(bodyJson(r)); if (!d || num(d, 'status', 0) !== 1) return null;
      var link = str(d, 'url').trim();
      if (link.indexOf('http') !== 0) {
        link = ''; var bk = arr(d, 'backup_url');
        if (bk) for (var i = 0; i < bk.length; i++) { var u = String(bk[i] || '').trim(); if (u.indexOf('http') === 0) { link = u; break; } }
      }
      if (link.indexOf('http') !== 0) return null;
      var ext = str(d, 'extName').toLowerCase() || extFromUrl(link);
      return { url: link, ext: ext, size: num(d, 'fileSize', 0) };
    }).catch(function () { return null; });
  }
  function kgThird(hash) {
    var apis = ['2000', '999000'].map(function (br) { return 'https://api.baka.plus/meting/?server=kugou&type=url&id=' + enc(hash) + '&br=' + br; });
    apis.push('http://103.79.184.97/api/music/url?source=kg&songId=' + enc(hash) + '&quality=flac&key=6C1F-53W0-GRKI-EVFG');
    var chain = Promise.resolve('');
    apis.forEach(function (api) {
      chain = chain.then(function (found) {
        if (found) return found;
        return GET(api).then(function (r) {
          var loc = header(r, 'location');
          if (loc.indexOf('http') === 0) return loc;
          var d = obj(bodyJson(r));
          var link = str(obj(d && d.data), 'url');
          return link.indexOf('http') === 0 ? link : '';
        }).catch(function () { return ''; });
      });
    });
    return chain;
  }

  // ---------------- QQ ----------------
  var QQ_API = 'https://u.y.qq.com/cgi-bin/musicu.fcg';
  function qqComm(ct) {
    return JSON.stringify({ ct: ct || '11', cv: '13020508', v: '13020508', uid: '3931641530', guid: '1000000000', uin: '0' });
  }
  function qqHeaders() { return { 'Referer': 'https://y.qq.com/', 'Content-Type': 'application/json' }; }
  function qqSongMid(id) { return String(id || '').split('#')[0]; }
  function qqSearch(keyword, limit) {
    var payload = JSON.stringify({ query: keyword, num_per_page: limit, page_num: 1, highlight: 0, grp: 1, nqc_flag: 0 });
    var body = '{"comm":' + qqComm('11') + ',"music.search.SearchCgiService.DoSearchForQQMusicMobile":{'
      + '"module":"music.search.SearchCgiService","method":"DoSearchForQQMusicMobile","param":' + payload + '}}';
    return POST(QQ_API, body, qqHeaders()).then(function (r) {
      var root = obj(bodyJson(r)); if (!root) return [];
      var mod = obj(root['music.search.SearchCgiService.DoSearchForQQMusicMobile']);
      var data = obj(mod && mod.data), body2 = obj(data && data.body), list = arr(body2, 'song') || arr(data, 'song');
      var out = [];
      if (!list) return out;
      for (var i = 0; i < list.length; i++) {
        var d = obj(list[i]); if (!d) continue;
        var mid = str(d, 'mid'); if (!mid) continue;
        var singers = [];
        var sl = arr(d, 'singer');
        if (sl) for (var j = 0; j < sl.length; j++) { var sn = str(obj(sl[j]), 'name'); if (sn) singers.push(sn); }
        out.push(song({ source: 'qq', id: mid + '#M800', name: str(d, 'name') || str(d, 'title'),
          artist: singers.join('/') || str(d, 'singerName'), album: str(obj(d, 'album'), 'name'),
          duration: integer(d, 'interval', 0), ext: 'mp3',
          cover: 'https://y.qq.com/music/photo_new/T002R300x300M000' + str(obj(d, 'album'), 'mid') + '.jpg',
          downloadable: true }));
      }
      return out;
    });
  }
  function qqDirectUrl(id) {
    var mid = qqSongMid(id), prefix = String(id).split('#')[1] || 'M800';
    var body = '{"comm":' + qqComm('11') + ',"music.vkey.GetVkey.UrlGetVkey":{"module":"music.vkey.GetVkey",'
      + '"method":"UrlGetVkey","param":' + JSON.stringify({ guid: '1000000000', songmid: [mid], songtype: [0],
        uin: '0', loginflag: 1, platform: '20' }) + '}}';
    return POST(QQ_API, body, qqHeaders()).then(function (r) {
      var root = obj(bodyJson(r)); if (!root) return '';
      var mod = obj(root['music.vkey.GetVkey.UrlGetVkey']), data = obj(mod && mod.data);
      var sip = (arr(data, 'sip') || [])[0] || 'https://dl.stream.qqmusic.qq.com/';
      var midurl = arr(data, 'midurlinfo'); if (!midurl || !midurl.length) return '';
      var p = str(obj(midurl[0]), 'purl'); if (!p) return '';
      return sip + p;
    }).catch(function () { return ''; });
  }
  function qqThird(mid) {
    var url = 'http://music.xn--q35am7h.site/?api=get_song_with_source&id=' + enc(mid) + '&source=' + enc('QQ音乐');
    return GET(url).then(function (r) {
      var root = obj(bodyJson(r)), list = arr(root, 'data');
      if (list) for (var i = 0; i < list.length; i++) {
        var d = obj(list[i]); if (!d) continue;
        if (str(d, 'type').toLowerCase() !== 'flac') continue;
        var link = str(d, 'url').trim();
        if (link.indexOf('http') === 0) return { url: link, ext: extFromUrl(link) };
      }
      return null;
    }).catch(function () { return null; });
  }

  // ---------------- 网易云（第三方通路，weapi 加密留待第二阶段） ----------------
  function wySearch(keyword, limit) {
    // 无需 weapi 的老接口；不可用则单源失败隔离，不影响其它平台
    return POST('https://music.163.com/api/search/get',
      's=' + enc(keyword) + '&type=1&offset=0&limit=' + limit,
      { 'Referer': 'https://music.163.com/', 'Content-Type': 'application/x-www-form-urlencoded' }).then(function (r) {
      var root = obj(bodyJson(r)), songs = arr(obj(root, 'result'), 'songs'), out = [];
      if (!songs) return out;
      for (var i = 0; i < songs.length; i++) {
        var d = obj(songs[i]); if (!d) continue;
        var arts = []; var al = arr(d, 'artists');
        if (al) for (var j = 0; j < al.length; j++) { var n = str(obj(al[j]), 'name'); if (n) arts.push(n); }
        out.push(song({ source: 'netease', id: String(d.id || ''), name: str(d, 'name'), artist: arts.join('/'),
          album: str(obj(d, 'album'), 'name'), duration: Math.round(num(d, 'duration', 0) / 1000),
          ext: '', downloadable: !!d.id }));
      }
      return out;
    }).catch(function () { return []; });
  }
  function wyThird(id) {
    return POST('https://dm.jfjt.cc/Song_V1', 'url=' + enc(id) + '&level=jymaster&type=json',
      { 'Referer': 'https://dm.jfjt.cc/', 'Content-Type': 'application/x-www-form-urlencoded' }).then(function (r) {
      var root = obj(bodyJson(r));
      if (!root || integer(root, 'status', -1) !== 200) return null;
      var d = obj(root.data), link = str(d, 'url').trim();
      return link.indexOf('http') === 0 ? { url: link, ext: extFromUrl(link) } : null;
    }).catch(function () { return null; }).then(function (got) {
      if (got) return got;
      var levels = ['jymaster', 'hires', 'lossless', 'exhigh', 'standard'];
      var chain = Promise.resolve(null);
      levels.forEach(function (lv) {
        chain = chain.then(function (found) {
          if (found) return found;
          return GET('https://music.qinglvai.top/api/index.php?route=/music/url&id=' + enc(id) + '&level=' + lv + '&use=play&source=netease')
            .then(function (r) {
              var root = obj(bodyJson(r)); if (!root || integer(root, 'code', -1) !== 0) return null;
              var s = obj(obj(obj(root, 'data'), 'song')), link = str(s, 'url');
              return link.indexOf('http') === 0 ? { url: link, ext: extFromUrl(link) } : null;
            }).catch(function () { return null; });
        });
      });
      return chain;
    });
  }

  // ---------------- 歌词 ----------------
  function b64Text(s) {
    try { return decodeURIComponent(escape(atob(String(s).replace(/\s/g, '')))); }
    catch (e) { try { return atob(String(s).replace(/\s/g, '')); } catch (e2) { return ''; } }
  }
  function lyric(s) {
    var src = s.source, id = s.id;
    if (src === 'qq') {
      var mid = qqSongMid(id);
      var url = 'https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?songmid=' + enc(mid)
        + '&format=json&g_tk=5381&loginUin=0&hostUin=0&inCharset=utf8&outCharset=utf-8&notice=0&platform=yqq&needNewCode=0';
      return GET(url, { 'Referer': 'https://y.qq.com/portal/player.html' }).then(function (r) {
        var root = obj(bodyJson(r)); if (!root || integer(root, 'retcode', -1) !== 0) return '';
        var t = b64Text(str(root, 'lyric')); return t && t.charAt(0) === '\ufeff' ? t.substring(1) : t;
      }).catch(function () { return ''; });
    }
    if (src === 'kugou') {
      var qq = q('ver','1','man','yes','client','mobi','keyword',(s.name || '') + ' - ' + (s.artist || ''),
        'duration', String(s.duration || 0), 'hash', id);
      return GET('https://krcs.kugou.com/search?' + qq).then(function (r1) {
        var j1 = obj(bodyJson(r1)), cands = arr(j1, 'candidates');
        if (!cands || !cands.length) return '';
        var cd = obj(cands[0]); var lid = String(num(cd, 'id', 0)), akey = str(cd, 'accesskey');
        if (!lid || !akey) return '';
        return GET('https://lyrics.kugou.com/download?ver=1&client=pc&id=' + lid + '&accesskey=' + akey + '&fmt=lrc&charset=utf8');
      }).then(function (r2) {
        if (!r2 || typeof r2 === 'string') return r2 || '';
        var j2 = obj(bodyJson(r2)); if (!j2 || integer(j2, 'status', -1) !== 200) return '';
        var t = b64Text(str(j2, 'content')); return t.length > 16 ? t : '';
      }).catch(function () { return ''; });
    }
    if (src === 'netease') {
      return GET('https://music.163.com/api/song/lyric?id=' + enc(id) + '&lv=1&kv=1&tv=-1',
        { 'Referer': 'https://music.163.com/' }).then(function (r) {
        var root = obj(bodyJson(r)); if (!root) return '';
        var lrc = str(obj(root, 'lrc'), 'lyric'), tly = str(obj(root, 'tlyric'), 'lyric');
        return lrc || '';
      }).catch(function () { return ''; });
    }
    // 酷我歌词为二进制 + zlib 压缩，JS 侧无法直接解压，返回空由前端显示「暂无歌词」
    return Promise.resolve('');
  }

  // ---------------- 热歌榜 ----------------
  function chart(src, limit) {
    limit = limit || 20;
    if (src === 'netease') {
      return GET('https://music.163.com/api/v6/playlist/detail?id=3778678&n=' + limit,
        { 'Referer': 'https://music.163.com/' }).then(function (r) {
        var root = obj(bodyJson(r)), pl = obj(root, 'playlist'), ids = arr(pl, 'trackIds'), out = [];
        if (!ids) return out;
        for (var i = 0; i < Math.min(limit, ids.length); i++) {
          out.push(song({ source: 'netease', id: String(num(obj(ids[i]), 'id', 0)), downloadable: true }));
        }
        // 拉详情补歌名
        var c = '[' + out.map(function (s) { return '{"id":' + JSON.stringify(s.id) + '}'; }).join(',') + ']';
        return GET('https://music.163.com/api/v3/song/detail?' + q('c', c), { 'Referer': 'https://music.163.com/' }).then(function (r2) {
          var d = obj(bodyJson(r2)), songs = arr(d, 'songs');
          if (songs) for (var k = 0; k < Math.min(songs.length, out.length); k++) {
            var x = obj(songs[k]); if (!x) continue;
            var arts = []; var al = arr(x, 'artists');
            if (al) for (var j = 0; j < al.length; j++) { var n = str(obj(al[j]), 'name'); if (n) arts.push(n); }
            out[k].name = str(x, 'name'); out[k].artist = arts.join('/');
            out[k].album = str(obj(x, 'album'), 'name');
            out[k].duration = Math.round(num(x, 'duration', 0) / 1000);
            out[k].cover = str(obj(obj(x, 'album'), 'picUrl'), '');
          }
          return out;
        }).catch(function () { return out; });
      }).catch(function () { return []; });
    }
    if (src === 'kuwo') {
      // 与安卓 KuwoCore.chart 对齐：kbangserver /ksong.s（旧 /query 接口已失效）
      var kwUrl = 'https://kbangserver.kuwo.cn/ksong.s?' + q('from', 'pc', 'type', 'bang', 'id', '16', 'pn', '0', 'rn', String(limit));
      return GET(kwUrl).then(function (r) {
        var root = obj(bodyJson(r)), list = arr(root, 'musiclist'), out = [];
        if (!list) return out;
        for (var i = 0; i < Math.min(limit, list.length); i++) {
          var d = obj(list[i]); if (!d) continue;
          var id = str(d, 'id'), name = str(d, 'name');
          if (!id || !name) continue;
          out.push(song({ source: 'kuwo', id: id, name: name, artist: str(d, 'artist'), album: str(d, 'album'),
            duration: integer(d, 'song_duration', 0) || integer(d, 'duration', 0), downloadable: true }));
        }
        return out;
      }).catch(function () { return []; });
    }
    if (src === 'kugou') {
      // 与安卓 KugouCore.chart 对齐：mobilecdn /api/v3/rank/song，取 100 首候选再筛出可播的前 limit 首
      var kgUrl = 'http://mobilecdn.kugou.com/api/v3/rank/song?' + q('rankid', '8888', 'page', '1',
        'pagesize', '100', 'format', 'json', 'showtype', '1');
      return GET(kgUrl).then(function (r) {
        var root = obj(bodyJson(r)), data = obj(root && root.data), info = arr(data, 'info'), cands = [];
        if (!info) return [];
        for (var i = 0; i < info.length; i++) {
          var d = obj(info[i]); if (!d) continue;
          var h128 = str(d, 'hash'), name = str(d, 'songname');
          if (!h128 || !name) continue;
          var id = h128, ext = '', sizeb = 0;
          if (kgTierOk(d, 'sqhash', 'sqfilesize', 'pay_type_sq', 'price_sq', 'sqprivilege')) { id = str(d, 'sqhash'); ext = 'flac'; sizeb = num(d, 'sqfilesize'); }
          else if (kgTierOk(d, '320hash', '320filesize', 'pay_type_320', 'price_320', '320privilege')) { id = str(d, '320hash'); ext = 'mp3'; sizeb = num(d, '320filesize'); }
          else if (kgTierOk(d, 'hash', 'filesize', 'pay_type', 'price', 'privilege')) { ext = 'mp3'; sizeb = num(d, 'filesize'); }
          var artist = '', authors = arr(d, 'authors');
          if (authors) for (var j = 0; j < authors.length; j++) { var an = str(obj(authors[j]), 'author_name'); if (an) artist += (artist ? '/' : '') + an; }
          if (!artist) artist = str(d, 'singername');
          if (!artist) { var fn = str(d, 'filename'), dash = fn.indexOf(' - '); if (dash > 0) artist = fn.substring(0, dash).trim(); }
          var cover = str(obj(d, 'trans_param'), 'union_cover') || str(d, 'album_sizable_cover');
          if (cover) cover = cover.replace('{size}', '480');
          cands.push({ s: song({ source: 'kugou', id: id, name: name, artist: artist, album: str(d, 'album_name'),
            duration: integer(d, 'duration', 0), ext: ext, sizeBytes: sizeb, sizeText: fmtSize(sizeb),
            cover: cover, downloadable: true }), hash: h128 });
        }
        if (!cands.length) return [];
        // 并发探测移动端 playInfo：VIP 锁定曲会拒链，跳过；整体预算 8 秒
        var end = Date.now() + 8000, out2 = [], pos = 0, inflight = 0, finished = false;
        return new Promise(function (resolveAll) {
          function finish() { if (!finished) { finished = true; resolveAll(out2); } }
          function pump() {
            if (finished) return;
            if (out2.length >= limit || Date.now() >= end || pos >= cands.length && inflight === 0) return finish();
            while (inflight < 10 && pos < cands.length && out2.length < limit && Date.now() < end) {
              var c = cands[pos++]; inflight++;
              (function (item) {
                kgMobile(item.hash).then(function (got) {
                  inflight--;
                  if (!finished && got && got.url) { out2.push(item.s); if (out2.length >= limit) return finish(); }
                  pump();
                }).catch(function () { inflight--; pump(); });
              })(c);
            }
            if (inflight === 0 && (pos >= cands.length || Date.now() >= end)) finish();
          }
          setTimeout(finish, 8100);
          pump();
        });
      }).catch(function () { return []; });
    }
    if (src === 'qq') {
      var body = '{"comm":' + qqComm('11') + ',"music.musicToplist.Toplist.GetDetail":{"module":"music.musicToplist.Toplist",'
        + '"method":"GetDetail","param":{"topId":4,"offset":0,"num":' + limit + '}}}';
      return POST(QQ_API, body, qqHeaders()).then(function (r) {
        var root = obj(bodyJson(r)); if (!root) return [];
        var mod = obj(root['music.musicToplist.Toplist.GetDetail']), data = obj(mod && mod.data);
        var list = arr(data, 'songInfoList') || arr(data, 'song'), out = [];
        if (!list) return out;
        for (var i = 0; i < list.length; i++) {
          var d = obj(list[i]); if (!d) continue;
          var mid = str(d, 'mid'); if (!mid) continue;
          out.push(song({ source: 'qq', id: mid + '#M800', name: str(d, 'name') || str(d, 'title'),
            artist: str(d, 'singerName'), album: str(obj(d, 'album'), 'name'),
            duration: integer(d, 'interval', 0), ext: 'mp3', downloadable: true }));
        }
        return out;
      }).catch(function () { return []; });
    }
    return Promise.resolve([]);
  }

  // ---------------- 取链竞速（对齐安卓 v1.0.17 策略） ----------------
  function raceFirst(channels, budgetMs) {
    var end = Date.now() + Math.max(100, budgetMs || 9000);
    return new Promise(function (resolve) {
      var done = false, left = channels.length;
      if (!left) { resolve(null); return; }
      function finish(v) { if (!done) { done = true; resolve(v || null); } }
      channels.forEach(function (ch) {
        // 每条通路自带剩余时间约束
        var remain = Math.max(1, end - Date.now());
        var timer = setTimeout(function () { settle(null); }, remain);
        var settled = false;
        function settle(v) {
          if (settled) return; settled = true; clearTimeout(timer);
          if (v && v.url && v.url.indexOf('http') === 0) finish(v);
          else { left--; if (left <= 0) finish(null); }
        }
        Promise.resolve().then(ch).then(settle).catch(function () { settle(null); });
      });
      setTimeout(function () { finish(null); }, Math.max(100, budgetMs || 9000));
    });
  }
  function resolve(s, budgetMs) {
    if (s.url) return Promise.resolve(s);
    var src = s.source, id = s.id;
    var channels = [];
    if (src === 'kuwo') {
      channels.push(function () { return kwSignedUrl(id, 'flac').then(function (u) { return u ? { url: u } : null; }); });
      channels.push(function () { return kwSignedUrl(id, 'mp3').then(function (u) { return u ? { url: u } : null; }); });
      channels.push(function () { return kwThirdParty(id).then(function (u) { return u ? { url: u } : null; }); });
    } else if (src === 'kugou') {
      channels.push(function () { return kgOfficial(id).then(function (u) { return u ? { url: u } : null; }); });
      channels.push(function () { return kgMobile(id); });
      channels.push(function () { return kgThird(id).then(function (u) { return u ? { url: u } : null; }); });
    } else if (src === 'qq') {
      channels.push(function () { return qqThird(qqSongMid(id)); });
      channels.push(function () { return qqDirectUrl(id).then(function (u) { return u ? { url: u } : null; }); });
    } else if (src === 'netease') {
      channels.push(function () { return wyThird(id); });
    }
    return raceFirst(channels, budgetMs || 9000).then(function (got) {
      if (!got) return null;
      var out = song(s);
      out.url = got.url;
      if (got.ext) out.ext = got.ext;
      else { var e = extFromUrl(got.url); if (e) out.ext = e; }
      if (got.size > 0) { out.sizeBytes = got.size; out.sizeText = fmtSize(got.size); }
      return out;
    });
  }

  // ---------------- 榜单缓存（localStorage，24h TTL，失败保留旧缓存） ----------------
  var CHART_KEY = 'leno_charts_ios_v2', CHART_TTL = 86400000, FAIL_COOLDOWN = 300000;
  var chartState = { refreshing: false, lastFail: 0 };
  function loadCache() {
    try {
      var d = parse(window.localStorage.getItem(CHART_KEY) || '');
      return (d && d.version === 2 && d.charts) ? d : { version: 2, charts: [], updatedAt: 0 };
    } catch (e) { return { version: 2, charts: [], updatedAt: 0 }; }
  }
  function saveCache(d) { try { window.localStorage.setItem(CHART_KEY, JSON.stringify(d)); } catch (e) { /* ignore */ } }
  function snapshot(refreshing) {
    var c = loadCache();
    return { now: Date.now(), ttl: CHART_TTL, limit: 20, refreshing: !!refreshing,
      charts: c.charts || [], nextUpdateAt: (c.updatedAt || 0) + CHART_TTL };
  }
  function refreshCharts(force) {
    var c = loadCache();
    var stale = !c.charts.length || !c.updatedAt || (Date.now() - c.updatedAt >= CHART_TTL);
    if (!force && !stale) return Promise.resolve(false);
    if (chartState.refreshing) return Promise.resolve(false);
    if (!force && Date.now() - chartState.lastFail < FAIL_COOLDOWN) return Promise.resolve(false);
    chartState.refreshing = true;
    push('charts', snapshot(true));
    var jobs = SOURCES.map(function (src) {
      return chart(src, 20).then(function (songs) {
        return { source: src, title: CHART_TITLE[src], songs: songs, updatedAt: Date.now(), error: songs.length ? '' : '暂无数据', stale: false };
      }).catch(function () {
        return null; // 单平台失败隔离：保留旧缓存条目
      });
    });
    return Promise.all(jobs).then(function (results) {
      var next = loadCache(), map = {};
      (next.charts || []).forEach(function (x) { map[x.source] = x; });
      var gotAny = false;
      results.forEach(function (r) {
        if (r && r.songs && r.songs.length) { map[r.source] = r; gotAny = true; }
      });
      next.charts = SOURCES.map(function (src) {
        return map[src] || { source: src, title: CHART_TITLE[src], songs: [], updatedAt: 0, error: '暂无数据', stale: true };
      });
      if (gotAny) next.updatedAt = Date.now();
      else chartState.lastFail = Date.now();
      saveCache(next);
      chartState.refreshing = false;
      push('charts', snapshot(false));
      return gotAny;
    });
  }
  function push(type, data) {
    if (window.__nativeEvent) window.__nativeEvent(type, '', true, JSON.stringify(data));
  }

  // ---------------- Swift 调度入口 ----------------
  function reply(cbId, okFlag, data) {
    if (window.__nativeEvent) window.__nativeEvent('cb', cbId, okFlag, JSON.stringify(data || {}));
  }
  window.__coreDispatch = function (action, payloadJson, cbId) {
    var p = parse(payloadJson || '{}') || {};
    var t0 = Date.now();
    function done(okFlag, data) { reply(cbId, okFlag, data); }
    try {
      if (action === 'search') {
        var f = { kuwo: kwSearch, netease: wySearch, kugou: kgSearch, qq: qqSearch }[p.source];
        if (!f) return done(true, { source: p.source, songs: [], ms: 0 });
        return Promise.resolve(f(p.keyword || '', p.limit || 20)).then(function (songs) {
          done(true, { source: p.source, songs: songs || [], ms: Date.now() - t0 });
        }).catch(function () { done(true, { source: p.source, songs: [], ms: Date.now() - t0 }); });
      }
      if (action === 'resolve') {
        return Promise.resolve(resolve(song(p), 9000)).then(function (s) {
          if (!s) done(false, { error: '取直链失败，可能是付费 / VIP / 版权受限曲目' });
          else done(true, s);
        }).catch(function () { done(false, { error: '取直链失败' }); });
      }
      if (action === 'lyric') {
        return Promise.resolve(lyric(song(p))).then(function (lrc) { done(true, { lrc: lrc || '' }); })
          .catch(function () { done(true, { lrc: '' }); });
      }
      if (action === 'charts') {
        done(true, snapshot(chartState.refreshing));
        refreshCharts(!!(p.force === true || p.force === 'true' || p.force === 1 || p.force === '1'));
        return;
      }
      done(false, { error: 'iOS 核心不支持的 action: ' + action });
    } catch (e) { done(false, { error: String(e && e.message || e) }); }
  };

  // 供 Node 侧单测使用
  window.LenoCore = { md5: md5, extFromUrl: extFromUrl, fmtSize: fmtSize, sizeTextToBytes: sizeTextToBytes,
    kwParse: kwParse, kgTierOk: kgTierOk, song: song, dispatch: window.__coreDispatch,
    chart: chart, resolve: resolve, kwSearch: kwSearch, kgSearch: kgSearch, wySearch: wySearch,
    qqSearch: qqSearch, lyric: lyric, snapshot: snapshot, refreshCharts: refreshCharts };
})();
