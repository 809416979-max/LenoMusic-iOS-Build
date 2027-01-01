/* ============================================================
   LenoMusic Mobile — 前端逻辑（重设计版）
   与原生层的契约：
     LenoNative.call(action, payloadJson, cbId)
     window.__nativeEvent(type, cbId, ok, dataJson)
   ============================================================ */
(function () {
  'use strict';

  var SOURCES = ['kuwo', 'netease', 'kugou', 'qq'];
  var SRC_NAME = { kuwo: '酷我', netease: '网易云', kugou: '酷狗', qq: 'QQ' };
  var CHART_SHORT = { netease: '网易', qq: 'QQ', kuwo: '酷我', kugou: '酷狗' };

  var ICON_PLAY = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M8 5.2v13.6c0 .9 1 1.4 1.7.9l10.2-6.8c.6-.4.6-1.4 0-1.8L9.7 4.3C9 3.8 8 4.3 8 5.2z"/></svg>';
  var ICON_PAUSE = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><rect x="6.2" y="5" width="4.2" height="14" rx="1.6"/><rect x="13.6" y="5" width="4.2" height="14" rx="1.6"/></svg>';
  var ICON_DOWNLOAD = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none"><path d="M12 4v10.5M7.5 10.5L12 15l4.5-4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 19.5h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var ICON_CHECK = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_CLOSE = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var ICON_RETRY = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M5.5 12a6.5 6.5 0 1 1 1.9 4.6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M5 19v-4.5h4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_LYRIC = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none"><path d="M4 6.5h10M4 11.5h8M4 16.5h5.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M18 14.5V7l2.6-.9v7.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="15.6" r="2.1" stroke="currentColor" stroke-width="1.8"/></svg>';
  var ICON_COVER = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none"><rect x="4" y="4" width="16" height="16" rx="4" stroke="currentColor" stroke-width="1.9"/><circle cx="12" cy="12" r="3.2" stroke="currentColor" stroke-width="1.9"/><circle cx="17.2" cy="6.8" r="1" fill="currentColor"/></svg>';
  var ICON_HEART = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M12 20.1l-1.25-1.15C6.05 14.75 3.4 12.32 3.4 9.3 3.4 6.85 5.32 5 7.75 5c1.4 0 2.75.66 3.6 1.7L12 7.55l.65-.85C13.5 5.66 14.85 5 16.25 5 18.68 5 20.6 6.85 20.6 9.3c0 3.02-2.65 5.45-7.35 9.65L12 20.1z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>';
  var ICON_HEART_FILL = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 20.4l-1.35-1.25C5.9 14.9 3.2 12.45 3.2 9.35 3.2 6.8 5.2 4.9 7.7 4.9c1.45 0 2.85.68 3.75 1.76L12 7.4l.55-.74C13.45 5.58 14.85 4.9 16.3 4.9c2.5 0 4.5 1.9 4.5 4.45 0 3.1-2.7 5.55-7.45 9.8L12 20.4z"/></svg>';
  var ICON_SHARE = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none"><path d="M12 15V4.2M8.2 8L12 4.2 15.8 8" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.5 12.3v5.9c0 .8.6 1.4 1.4 1.4h10.2c.8 0 1.4-.6 1.4-1.4v-5.9" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>';
  var ICON_MODE_LIST = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2.5l3.5 3.5L17 9.5"/><path d="M3.5 11V9.5A3.5 3.5 0 0 1 7 6h13"/><path d="M7 21.5L3.5 18 7 14.5"/><path d="M20.5 13v1.5A3.5 3.5 0 0 1 17 18H4"/></svg>';
  var ICON_MODE_ORDER = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none"><path d="M4 6.5h14M4 12h10M4 17.5h7" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M16 14.6l4.3 2.6-4.3 2.6v-5.2z" fill="currentColor"/></svg>';
  var ICON_MODE_ONE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2.5l3.5 3.5L17 9.5"/><path d="M3.5 11V9.5A3.5 3.5 0 0 1 7 6h13"/><path d="M7 21.5L3.5 18 7 14.5"/><path d="M20.5 13v1.5A3.5 3.5 0 0 1 17 18H4"/><path d="M11.4 10.6l1.6-1v5"/></svg>';
  var MODE_ORDER = ['list', 'order', 'one'];
  var MODE_NAME = { list: '列表循环', order: '顺序播放', one: '单曲循环' };
  var MODE_ICON = { list: ICON_MODE_LIST, order: ICON_MODE_ORDER, one: ICON_MODE_ONE };
  var ICON_PLAY_SM = '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M8 5.2v13.6c0 .9 1 1.4 1.7.9l10.2-6.8c.6-.4.6-1.4 0-1.8L9.7 4.3C9 3.8 8 4.3 8 5.2z"/></svg>';
  var ICON_PLAY_MD = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M8 5.2v13.6c0 .9 1 1.4 1.7.9l10.2-6.8c.6-.4.6-1.4 0-1.8L9.7 4.3C9 3.8 8 4.3 8 5.2z"/></svg>';
  var ICON_TRASH = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none"><path d="M4.5 7h15M9.5 7V5.2c0-.7.5-1.2 1.2-1.2h2.6c.7 0 1.2.5 1.2 1.2V7M7 7l.8 11.2c.1 1 .9 1.8 1.9 1.8h4.6c1 0 1.8-.8 1.9-1.8L17 7M10 11v5M14 11v5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_CHEVRON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none"><path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_QUEUE_ADD = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M4 6.5h11M4 12h8M4 17.5h6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M17.5 11v7M14 14.5h7" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>';

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function keyOf(song) { return song.source + '|' + song.id; }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function fmtTime(sec) {
    sec = Math.floor(sec || 0);
    if (sec < 0) sec = 0;
    return pad2(Math.floor(sec / 60)) + ':' + pad2(sec % 60);
  }
  function fmtBytes(n) {
    n = Number(n) || 0;
    if (n >= 1073741824) return (n / 1073741824).toFixed(2) + ' GB';
    if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB';
    if (n >= 1024) return Math.round(n / 1024) + ' KB';
    return n + ' B';
  }
  function fmtDate(ms) {
    if (!ms) return '';
    var d = new Date(ms);
    return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function fmtRelTime(ms) {
    if (!ms) return '';
    var now = Date.now();
    var diff = now - ms;
    var d = new Date(ms);
    if (diff < 0) diff = 0;
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return Math.floor(diff / 60000) + ' 分钟前';
    var today = new Date(); today.setHours(0, 0, 0, 0);
    if (ms >= today.getTime()) return '今天 ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    if (ms >= today.getTime() - 86400000) return '昨天 ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  // ==================== 状态 ====================
  var prefs = { searchLimit: 20, defaultSource: 'all', accent: 'violet', searchHistory: [], playHistory: [], playMode: 'list', favorites: [], autoDownload: true };
  var state = {
    page: 'search',
    searchActive: false,
    source: 'all',
    keyword: '',
    searchSeq: 0,
    searching: false,
    searched: false,
    srcStatus: {},
    bySource: { kuwo: [], netease: [], kugou: [], qq: [] },
    results: [],
    resolving: {},
    downloads: [],
    queue: [],
    qIndex: -1,
    current: null,
    player: { loading: false, playing: false, pos: 0, dur: 0 },
    lyricText: '',
    lrcLines: [],
    lyricLoading: false,
    sheetOpen: false,
    stage: 'cover', // cover | lyric
    lastPlayingKey: '',
    lastLyricIdx: -2,
    lyricUserScrollAt: 0,
    lyricUserAway: false,
    sheetDrag: false,
    chartData: null,       // 原生 charts 快照：{charts, refreshing, nextUpdateAt, ttl, ...}
    chartLoaded: false,
    chartsRefreshing: false,
    chartExpanded: {},     // source -> true 展开全部
    chartError: '',
    chartNotify: false     // 手动刷新后，等原生完成事件再弹「已更新」提示
  };
  var SEARCH_HISTORY_MAX = 10; // 搜索历史固定保留最近 10 条
  var LIST_ORDER = 'asc';       // 试听/收藏列表：旧数据在前，最新添加的在最下面
  var chartTimer = null;
  var lyricCache = {};
  var lyricPending = {};
  var lastBack = 0;
  var pendingShare = {}; // 待分享：key → true（下载完成后自动弹出分享面板）

  // ==================== 原生桥 ====================
  var pending = {};
  var cbSeq = 0;
  var RESOLVE_TIMEOUT_MS = 11000; // 比原生取链预算（9s + 1.5s 兜底）略长，作为最后一道保险

  function nativeCall(action, payload, timeoutMs) {
    return new Promise(function (resolve, reject) {
      if (!window.LenoNative) { reject(new Error('原生环境未就绪')); return; }
      var id = 'cb' + (++cbSeq);
      var timer = null, done = false;
      function finish(ok, v) {
        if (done) return;
        done = true;
        if (timer) clearTimeout(timer);
        if (ok) resolve(v); else reject(v);
      }
      pending[id] = {
        resolve: function (d) { finish(true, d); },
        reject: function (e) { finish(false, e); }
      };
      if (timeoutMs > 0) {
        timer = setTimeout(function () {
          if (pending[id]) delete pending[id]; // 晚到的原生回调直接丢弃
          finish(false, new Error(action === 'preparePlay' ? '播放准备超时，已自动放弃' : '取链超时，已自动放弃'));
        }, timeoutMs);
      }
      try {
        window.LenoNative.call(action, JSON.stringify(payload || {}), id);
      } catch (e) {
        delete pending[id];
        finish(false, e);
      }
    });
  }

  window.__nativeEvent = function (type, cbId, ok, dataStr) {
    var data;
    try { data = JSON.parse(dataStr || '{}'); } catch (e) { data = {}; }
    if (type === 'cb') {
      var p = pending[cbId];
      if (!p) return;
      delete pending[cbId];
      if (ok) p.resolve(data);
      else p.reject(new Error((data && data.error) || '操作失败'));
      return;
    }
    if (type === 'player') { onPlayerEvent(data); return; }
    if (type === 'downloads') { onDownloadsEvent(data || []); return; }
    if (type === 'charts') { applyCharts(data || {}); return; }
  };

  window.__onBack = function () {
    if (dlOpen) { closeDownloads(); return 'true'; }
    if (state.sheetOpen) { closeSheet(); return 'true'; }
    if (state.page !== 'search') { switchPage('search'); return 'true'; }
    if (state.searchActive) { exitSearch(); return 'true'; }
    var now = Date.now();
    if (now - lastBack < 2200) {
      nativeCall('exit').catch(function () { });
    } else {
      lastBack = now;
      toast('再按一次退出 LenoMusic');
    }
    return 'true';
  };

  // ==================== Toast ====================
  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  // ==================== 偏好 ====================
  function applyPrefs() {
    document.body.setAttribute('data-accent', prefs.accent || 'violet');
    // 设置页 UI 同步
    var limBtns = $('segLimit').querySelectorAll('button');
    for (var i = 0; i < limBtns.length; i++) limBtns[i].classList.toggle('on', Number(limBtns[i].getAttribute('data-v')) === Number(prefs.searchLimit));
    var srcBtns = $('segSource').querySelectorAll('button');
    for (var j = 0; j < srcBtns.length; j++) srcBtns[j].classList.toggle('on', srcBtns[j].getAttribute('data-v') === (prefs.defaultSource || 'all'));
    var sws = $('swatches').querySelectorAll('.swatch');
    for (var k = 0; k < sws.length; k++) sws[k].classList.toggle('on', sws[k].getAttribute('data-v') === (prefs.accent || 'violet'));
    syncPlayModeUI();
    var chk = $('chkAutoDownload');
    if (chk) {
      var ad = autoDownloadOn();
      chk.classList.toggle('on', ad);
      chk.setAttribute('aria-checked', ad ? 'true' : 'false');
    }
  }
  function savePrefs(patch) {
    for (var k in patch) if (patch.hasOwnProperty(k)) prefs[k] = patch[k];
    applyPrefs();
    nativeCall('setPrefs', patch).catch(function () { });
  }

  // ==================== 搜索 ====================
  function normalizeHistory(list) {
    var h = [], seen = {};
    var arr = Array.isArray(list) ? list : [];
    for (var i = 0; i < arr.length; i++) {
      var x = String(arr[i] == null ? '' : arr[i]).trim();
      if (!x || seen[x]) continue;
      seen[x] = true;
      h.push(x);
      if (h.length >= SEARCH_HISTORY_MAX) break;
    }
    return h;
  }

  function addHistory(kw) {
    var h = normalizeHistory(prefs.searchHistory);
    h = h.filter(function (x) { return x !== kw; });
    h.unshift(kw);
    if (h.length > SEARCH_HISTORY_MAX) h = h.slice(0, SEARCH_HISTORY_MAX);
    savePrefs({ searchHistory: h });
    renderRecent();
  }

  function startSearch(kw) {
    kw = String(kw || '').trim();
    if (!kw) { toast('请输入歌曲、歌手或专辑名'); return; }
    try { $('kw').blur(); } catch (e) { }
    addHistory(kw);
    state.searchActive = true;
    var pg = $('page-search');
    if (pg) pg.classList.add('search-mode');
    var sc = $('resultsScroll');
    if (sc) sc.scrollTop = 0;
    var seq = ++state.searchSeq;
    state.keyword = kw;
    state.searched = false;
    state.searching = true;
    state.bySource = { kuwo: [], netease: [], kugou: [], qq: [] };
    state.srcStatus = {};
    state.results = [];
    var targets = state.source === 'all' ? SOURCES.slice() : [state.source];
    for (var i = 0; i < targets.length; i++) state.srcStatus[targets[i]] = 'loading';
    renderChips();
    renderStatus();
    renderResults();
    targets.forEach(function (src) {
      nativeCall('search', { source: src, keyword: kw, limit: Number(prefs.searchLimit) || 20 }).then(function (res) {
        if (seq !== state.searchSeq) return;
        var songs = (res && res.songs) || [];
        state.bySource[src] = songs;
        state.srcStatus[src] = songs.length > 0 ? 'ok' : 'empty';
        rebuildResults();
        renderChips();
        renderStatus();
        renderResults();
      }).catch(function () {
        if (seq !== state.searchSeq) return;
        state.srcStatus[src] = 'fail';
        rebuildResults();
        renderChips();
        renderStatus();
        renderResults();
      });
    });
  }

  function rebuildResults() {
    var lists = [], max = 0;
    SOURCES.forEach(function (s) {
      if (state.srcStatus[s]) {
        var l = state.bySource[s] || [];
        lists.push(l);
        if (l.length > max) max = l.length;
      }
    });
    var out = [];
    for (var i = 0; i < max; i++) {
      for (var j = 0; j < lists.length; j++) {
        if (i < lists[j].length) out.push(lists[j][i]);
      }
    }
    state.results = out;
    var anyLoading = false;
    for (var key in state.srcStatus) if (state.srcStatus[key] === 'loading') anyLoading = true;
    state.searching = anyLoading;
    if (!anyLoading) state.searched = true;
  }

  function renderStatus() {
    var el = $('statusLine');
    if (state.searching) {
      var total = 0, done = 0;
      for (var k in state.srcStatus) { total++; if (state.srcStatus[k] !== 'loading') done++; }
      el.innerHTML = '<span class="spinner"></span>正在搜索「' + esc(state.keyword) + '」 · 已完成 ' + done + '/' + total + ' 个音源';
      return;
    }
    if (state.searched && state.results.length > 0) {
      var dl = 0;
      state.results.forEach(function (s) { if (s.downloadable) dl++; });
      var html = '共 <b>' + state.results.length + '</b> 首 · 可下载 <b>' + dl + '</b> 首';
      var fails = [];
      for (var src in state.srcStatus) if (state.srcStatus[src] === 'fail') fails.push(SRC_NAME[src]);
      if (fails.length) html += ' <span class="fail">· ' + fails.join('/') + ' 请求超时</span>';
      el.innerHTML = html;
      return;
    }
    el.innerHTML = '';
  }

  function chipHtml(src, label) {
    var cnt = '';
    var st = state.srcStatus[src];
    if (src !== 'all' && st) {
      if (st === 'loading') cnt = '<span class="chip-count">…</span>';
      else if (st === 'ok') cnt = '<span class="chip-count">' + state.bySource[src].length + '</span>';
      else if (st === 'empty') cnt = '<span class="chip-count">0</span>';
      else if (st === 'fail') cnt = '<span class="chip-count">×</span>';
    }
    return '<button class="chip' + (state.source === src ? ' active' : '') + (st === 'loading' ? ' loading' : '') + '" data-src="' + src + '">'
      + (src === 'all' ? '' : '<i class="dot ' + src + '"></i>') + label + cnt + '</button>';
  }
  function renderChips() {
    var html = chipHtml('all', '全部');
    SOURCES.forEach(function (s) { html += chipHtml(s, SRC_NAME[s]); });
    $('chips').innerHTML = html;
  }

  // ==================== 结果列表 ====================
  function findTask(key) {
    var list = state.downloads || [];
    for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i];
    return null;
  }
  function findSong(key) {
    for (var i = 0; i < state.results.length; i++) if (keyOf(state.results[i]) === key) return state.results[i];
    if (state.current && keyOf(state.current) === key) return state.current;
    for (var j = 0; j < state.queue.length; j++) if (keyOf(state.queue[j]) === key) return state.queue[j];
    return chartSongByKey(key);
  }

  function dlBtnState(task) {
    if (!task) return { cls: '', inner: ICON_DOWNLOAD, pct: -1 };
    if (task.status === 'done') return { cls: ' state-done', inner: ICON_CHECK, pct: -1 };
    if (task.status === 'error') return { cls: ' state-error', inner: ICON_RETRY, pct: -1 };
    if (task.status === 'downloading') {
      var pct = task.total > 0 ? Math.min(99, Math.floor(task.bytes * 100 / task.total)) : 0;
      return { cls: ' state-active', inner: '<span class="dl-inner">' + (pct > 0 ? pct + '%' : '') + '</span>', pct: pct };
    }
    return { cls: ' state-active', inner: '<span class="dl-inner"><span class="spin-ring"></span></span>', pct: -1 };
  }

  function cardHtml(song) {
    var key = keyOf(song);
    var playing = state.current && keyOf(state.current) === key && (state.player.playing || state.player.loading);
    var resolving = !!state.resolving[key];
    var task = findTask(key);
    var ds = dlBtnState(task);
    var ext = (song.ext || '').toLowerCase();
    var extCls = (ext === 'flac' || ext === 'ape') ? 'q-flac' : (ext === 'ogg' ? 'q-ogg' : (ext ? 'q-mp3' : 'q-none'));
    var tags = '<span class="tag src-' + song.source + '">' + SRC_NAME[song.source] + '</span>';
    if (ext) tags += '<span class="tag ' + extCls + '">' + esc(ext.toUpperCase()) + '</span>';
    else tags += '<span class="tag q-none">暂无音源</span>';
    if (song.sizeText) tags += '<span class="tag size">' + esc(song.sizeText) + '</span>';
    if (song.duration > 0) tags += '<span class="tag dur">' + fmtTime(song.duration) + '</span>';
    var sub = esc(song.artist || '未知歌手') + (song.album ? ' · ' + esc(song.album) : '');
    var cover = song.cover ? '<img src="' + esc(song.cover) + '" loading="lazy" onload="this.className=\'ok\'" onerror="this.style.display=\'none\'">' : '';
    var inList = isInListen(key);
    return '<div class="song-card' + (playing ? ' playing' : '') + '" data-key="' + esc(key) + '">'
      + '<div class="cover">' + cover + '<span class="cover-fb">♪</span></div>'
      + '<div class="song-main">'
      + '<div class="song-title"><span class="eq"><i></i><i></i><i></i></span>' + esc(song.name || '未知歌曲') + '</div>'
      + '<div class="song-sub">' + sub + '</div>'
      + '<div class="song-tags">' + tags + '</div>'
      + '</div>'
      + '<button class="listen-btn' + (inList ? ' on' : '') + '" data-key="' + esc(key) + '" aria-label="' + (inList ? '已在试听列表' : '加入试听列表') + '" title="' + (inList ? '已在试听列表' : '加入试听列表') + '">' + (inList ? ICON_CHECK : ICON_QUEUE_ADD) + '</button>'
      + '<button class="dl-btn' + ds.cls + '" data-key="' + esc(key) + '"' + (ds.pct >= 0 ? ' style="--p:' + ds.pct + '%"' : '') + ' aria-label="下载">' + ds.inner + '</button>'
      + '</div>';
  }

  function skeletons() {
    var h = '';
    for (var i = 0; i < 5; i++) h += '<div class="sk-card"><div class="sk sk-cover"></div><div class="sk-lines"><div class="sk sk-l1"></div><div class="sk sk-l2"></div><div class="sk sk-l3"></div></div></div>';
    return h;
  }

  function renderEmpty() {
    var box = $('emptyState');
    // 空状态卡片只属于搜索结果视图；首页由热歌榜与最近搜索占据
    if (!state.searchActive) { box.innerHTML = ''; return; }
    if (state.searching && state.results.length === 0) { box.innerHTML = ''; return; }
    if (state.results.length > 0) { box.innerHTML = ''; return; }
    if (state.searched) {
      box.innerHTML = '<div class="empty-art">🔍</div><h3>没有找到「' + esc(state.keyword) + '」</h3>'
        + '<p>试试换个关键词，或切换到单个音源再搜一次</p>';
      return;
    }
    box.innerHTML = '';
  }

  function renderResults() {
    var box = $('results');
    if (state.results.length === 0) {
      box.innerHTML = state.searching ? skeletons() : '';
    } else {
      var html = '';
      for (var i = 0; i < state.results.length; i++) html += cardHtml(state.results[i]);
      box.innerHTML = html;
    }
    renderEmpty();
    state.lastPlayingKey = (state.current && (state.player.playing || state.player.loading)) ? keyOf(state.current) : '';
  }

  // ==================== 首页：平台热歌榜 ====================
  function chartBySource(source) {
    var d = state.chartData;
    if (!d || !d.charts) return null;
    for (var i = 0; i < d.charts.length; i++) if (d.charts[i].source === source) return d.charts[i];
    return null;
  }

  function chartSongByKey(key) {
    var d = state.chartData;
    if (!d || !d.charts) return null;
    for (var i = 0; i < d.charts.length; i++) {
      var songs = d.charts[i].songs || [];
      for (var j = 0; j < songs.length; j++) if (keyOf(songs[j]) === key) return songs[j];
    }
    return null;
  }

  function newestUpdatedAt() {
    var d = state.chartData, max = 0;
    if (d && d.charts) {
      for (var i = 0; i < d.charts.length; i++) {
        var t = Number(d.charts[i].updatedAt) || 0;
        if (t > max) max = t;
      }
    }
    return max;
  }

  function syncChartRefreshUi() {
    var btn = $('btnChartRefresh');
    if (btn) {
      btn.classList.toggle('spinning', !!state.chartsRefreshing);
      btn.disabled = !!state.chartsRefreshing;
    }
    var el = $('chartUpdatedAt');
    if (el) {
      if (state.chartsRefreshing) {
        el.textContent = '每 24 小时自动更新 · 正在更新…';
      } else {
        var t = newestUpdatedAt();
        el.textContent = t ? ('每 24 小时自动更新 · 上次更新 ' + fmtDate(t)) : '每 24 小时自动更新';
      }
    }
  }

  function chartSkelHtml() {
    var h = '';
    for (var i = 0; i < 5; i++) {
      h += '<div class="chart-skel-row"><div class="chart-rank">' + (i + 1) + '</div>'
        + '<div class="sk sk-cover"></div>'
        + '<div class="sk-lines"><div class="sk sk-l1"></div><div class="sk sk-l2"></div></div></div>';
    }
    return h;
  }

  function chartSkeletonCard() {
    return '<section class="chart-card"><div class="chart-head">'
      + '<div class="sk" style="width:44px;height:44px;border-radius:14px;flex-shrink:0"></div>'
      + '<div class="chart-title-wrap"><div class="sk" style="width:52%;height:13px;margin-bottom:9px"></div>'
      + '<div class="sk" style="width:34%;height:10px"></div></div></div>'
      + '<div class="chart-list">' + chartSkelHtml() + '</div></section>';
  }

  function chartRowHtml(song, rank) {
    var key = keyOf(song);
    var playing = state.current && keyOf(state.current) === key && (state.player.playing || state.player.loading);
    var ds = dlBtnState(findTask(key));
    var inList = isInListen(key);
    var rk = rank <= 3 ? ' r' + rank : '';
    var cover = song.cover ? '<img src="' + esc(song.cover) + '" loading="lazy" onload="this.className=\'ok\'" onerror="this.style.display=\'none\'">' : '';
    return '<div class="chart-row' + (playing ? ' playing' : '') + '" data-key="' + esc(key) + '" data-source="' + esc(song.source) + '">'
      + '<div class="chart-rank' + rk + '">' + rank + '</div>'
      + '<div class="chart-cover">' + cover + '<span class="cover-fb">♪</span></div>'
      + '<div class="chart-song-main">'
      + '<div class="chart-song-name"><span class="eq"><i></i><i></i><i></i></span>' + esc(song.name || '未知歌曲') + '</div>'
      + '<div class="chart-song-artist">' + esc(song.artist || '未知歌手') + '</div>'
      + '</div>'
      + (song.duration > 0 ? '<div class="chart-dur">' + fmtTime(song.duration) + '</div>' : '')
      + '<button class="chart-listen' + (inList ? ' on' : '') + '" data-key="' + esc(key) + '" aria-label="' + (inList ? '已在试听列表' : '加入试听列表') + '" title="' + (inList ? '已在试听列表' : '加入试听列表') + '">' + (inList ? ICON_CHECK : ICON_QUEUE_ADD) + '</button>'
      + '<button class="chart-dl' + ds.cls + '" data-key="' + esc(key) + '"' + (ds.pct >= 0 ? ' style="--p:' + ds.pct + '%"' : '') + ' aria-label="下载">' + ds.inner + '</button>'
      + '</div>';
  }

  function chartCardHtml(chart) {
    var src = chart.source;
    var songs = chart.songs || [];
    var err = chart.error || '';
    var expanded = !!state.chartExpanded[src];
    var shown = expanded ? songs : songs.slice(0, 10);
    var meta = songs.length
      ? (songs.length + ' 首'
        + (chart.updatedAt ? '<span class="dotsep">·</span>更新于 ' + esc(fmtDate(chart.updatedAt)) : '')
        + (chart.stale ? '<span class="dotsep">·</span>待更新' : ''))
      : '暂无数据';
    var html = '<section class="chart-card" data-source="' + esc(src) + '">'
      + '<div class="chart-head">'
      + '<div class="chart-badge src-' + esc(src) + '">' + esc(CHART_SHORT[src] || src) + '</div>'
      + '<div class="chart-title-wrap"><div class="chart-title">' + esc(chart.title || ((SRC_NAME[src] || src) + '热歌榜')) + '</div>'
      + '<div class="chart-meta">' + meta + '</div></div>'
      + (songs.length ? '<button class="chart-playall" data-act="playall" data-source="' + esc(src) + '">' + ICON_PLAY_SM + '播放</button>' : '')
      + '</div>';
    if (err) html += '<div class="chart-alert">' + esc(err) + '</div>';
    if (!songs.length) {
      if (state.chartsRefreshing) {
        html += '<div class="chart-list">' + chartSkelHtml() + '</div>';
      } else {
        html += '<div class="chart-empty">暂未获取到榜单数据<br><button class="chart-retry" data-act="retry">重新获取</button></div>';
      }
    } else {
      html += '<div class="chart-list">';
      for (var i = 0; i < shown.length; i++) html += chartRowHtml(shown[i], i + 1);
      html += '</div>';
      if (songs.length > 10) {
        html += '<button class="chart-more' + (expanded ? ' open' : '') + '" data-act="more" data-source="' + esc(src) + '">'
          + (expanded ? '收起' : '展开全部 ' + songs.length + ' 首') + ICON_CHEVRON + '</button>';
      }
    }
    html += '</section>';
    return html;
  }

  function renderCharts() {
    var box = $('chartList');
    if (!box) return;
    syncChartRefreshUi();
    var topAlert = state.chartError
      ? '<div class="chart-alert home-alert"><span>' + esc(state.chartError) + '</span><button class="chart-retry" data-act="retry">重试</button></div>'
      : '';
    var d = state.chartData;
    if (!d || !d.charts || !d.charts.length) {
      if (topAlert) { box.innerHTML = topAlert; return; }
      var h = '';
      for (var i = 0; i < 2; i++) h += chartSkeletonCard();
      box.innerHTML = h;
      return;
    }
    var html = topAlert;
    for (var j = 0; j < d.charts.length; j++) html += chartCardHtml(d.charts[j]);
    box.innerHTML = html;
  }

  function renderRecent() {
    var box = $('recentBox');
    if (!box) return;
    var hist = prefs.searchHistory || [];
    if (!hist.length) { box.innerHTML = ''; return; }
    var chips = '';
    for (var i = 0; i < hist.length; i++) {
      chips += '<button class="hist-chip" data-kw="' + esc(hist[i]) + '">' + esc(hist[i]) + '</button>';
    }
    box.innerHTML = '<div class="recent-head"><span>最近搜索</span><em>最多保留 ' + SEARCH_HISTORY_MAX + ' 条</em></div>'
      + '<div class="hist-chips">' + chips + '</div>';
  }

  function applyCharts(snap) {
    if (!snap || !snap.charts) return;
    var was = state.chartsRefreshing;
    state.chartData = snap;
    state.chartLoaded = true;
    state.chartsRefreshing = !!snap.refreshing;
    state.chartError = '';
    syncChartRefreshUi();
    renderCharts();
    if (was && !state.chartsRefreshing && state.chartNotify) {
      state.chartNotify = false;
      toast('热歌榜已更新');
    }
    scheduleChartRefresh();
  }

  function scheduleChartRefresh() {
    if (chartTimer) { clearTimeout(chartTimer); chartTimer = null; }
    var d = state.chartData;
    if (!d || state.chartsRefreshing) return;
    var next = Number(d.nextUpdateAt) || 0;
    // 有缓存：到点（updatedAt + 24h）自动更新；无缓存/失败过：5 分钟后自动重试（与原生冷却一致）
    var delay = next > 0 ? (next - Date.now()) : (5 * 60 * 1000);
    if (next > 0 && delay < 60000) delay = 60000;
    if (delay > 2147483000) delay = 2147483000;
    chartTimer = setTimeout(function () {
      chartTimer = null;
      loadCharts(false);
    }, delay);
  }

  function loadCharts(force, notify) {
    if (force) {
      if (state.chartsRefreshing) { toast('正在刷新热歌榜…'); return Promise.resolve(); }
      state.chartsRefreshing = true;
      state.chartNotify = !!notify;
      state.chartError = '';
      syncChartRefreshUi();
      renderCharts();
      if (notify) toast('正在刷新热歌榜…');
    }
    return nativeCall('charts', force ? { force: true } : {}).then(function (snap) {
      applyCharts(snap || {});
      if (force && state.chartNotify && !state.chartsRefreshing) {
        state.chartNotify = false;
        toast('热歌榜已更新');
      }
    }).catch(function (err) {
      state.chartsRefreshing = false;
      state.chartNotify = false;
      state.chartLoaded = true;
      state.chartError = (err && err.message) || '热歌榜加载失败，请稍后重试';
      syncChartRefreshUi();
      renderCharts();
      if (force) toast(state.chartError);
    });
  }

  function playChart(source, key) {
    var chart = chartBySource(source);
    if (!chart) return;
    var songs = (chart.songs || []).slice();
    if (!songs.length) return;
    var idx = 0;
    if (key) {
      idx = -1;
      for (var i = 0; i < songs.length; i++) if (keyOf(songs[i]) === key) { idx = i; break; }
      if (idx < 0) idx = 0;
    }
    state.queue = songs;
    playAt(idx);
  }

  function exitSearch() {
    state.searchActive = false;
    state.searchSeq++;
    state.keyword = '';
    state.searched = false;
    state.searching = false;
    state.results = [];
    state.bySource = { kuwo: [], netease: [], kugou: [], qq: [] };
    state.srcStatus = {};
    var pg = $('page-search');
    if (pg) pg.classList.remove('search-mode');
    var kw = $('kw');
    if (kw) { kw.value = ''; try { kw.blur(); } catch (e) { } }
    var clr = $('btnClearKw');
    if (clr) clr.classList.remove('show');
    renderChips();
    renderStatus();
    renderResults();
    renderCharts();
    var sc = $('resultsScroll');
    if (sc) sc.scrollTop = 0;
  }

  // ==================== 播放 ====================
  function ensureResolved(song) {
    if (song.url) return Promise.resolve(song);
    var key = keyOf(song);
    // 已下载到本地 Music/LenoMusic 的歌曲优先播放本地文件（离线可用、秒开）
    if (!song._noLocal) {
      var doneTask = findTask(key);
      if (doneTask && doneTask.status === 'done' && doneTask.uri) {
        song.url = doneTask.uri;
        song._local = true;
        if (!song.ext && doneTask.ext) song.ext = doneTask.ext;
        return Promise.resolve(song);
      }
    }
    if (state.resolving[key]) return state.resolving[key];
    var p = nativeCall('resolve', song, RESOLVE_TIMEOUT_MS).then(function (res) {
      delete state.resolving[key];
      for (var k in res) if (res.hasOwnProperty(k)) song[k] = res[k];
      return song;
    }).catch(function (err) {
      delete state.resolving[key];
      throw err;
    });
    state.resolving[key] = p;
    return p;
  }

  function handlePlay(song) {
    state.queue = state.results.slice();
    var key = keyOf(song);
    var idx = -1;
    for (var i = 0; i < state.queue.length; i++) if (keyOf(state.queue[i]) === key) { idx = i; break; }
    if (idx < 0) { state.queue = [song]; idx = 0; }
    playAt(idx);
  }

  var autoSkipFails = 0; // 自动连播时连续取链失败次数，防止整列都失败时无限转圈
  var switchSeq = 0;      // 切歌请求序号：只有最后一次点播生效

  // 只有「取到链接且原生确认能播放」后才切歌；期间当前歌曲的界面和播放都不受影响
  function playAt(idx, auto) {
    if (idx < 0 || idx >= state.queue.length) return;
    var song = state.queue[idx];
    var key = keyOf(song);
    var token = ++switchSeq;
    var prevQIndex = state.qIndex;
    var isAuto = auto === true;
    var hintTimer = setTimeout(function () {
      if (switchSeq === token) toast('正在获取播放地址…');
    }, 1600);

    function failed(msg) {
      clearTimeout(hintTimer);
      if (switchSeq !== token) return;
      state.qIndex = prevQIndex; // 队列指针也回到原处，自动连播不会跳错
      toast((msg || '取链失败') + (isAuto ? '，已自动跳过' : '，已保持当前播放'));
      if (isAuto && state.queue.length > 1) {
        autoSkipFails++;
        if (autoSkipFails <= state.queue.length) {
          setTimeout(function () {
            if (switchSeq === token) playAt((idx + 1) % state.queue.length, true);
          }, 400);
        }
      }
    }

    // 原生 preparePlay 会在后台用独立播放器预加载并确认 onPrepared；成功才执行 cutover
    function cutover(s) {
      clearTimeout(hintTimer);
      if (switchSeq !== token) return; // 已被后续点播取代
      autoSkipFails = 0;
      var qi = idx;
      for (var i = 0; i < state.queue.length; i++) if (keyOf(state.queue[i]) === key) { qi = i; break; }
      state.qIndex = qi;
      state.current = s;
      recordPlay(s);
      state.player = { loading: false, playing: false, pos: 0, dur: (s.duration || 0) * 1000 };
      state.lyricText = '';
      state.lrcLines = [];
      state.lyricLoading = true;
      state.lastLyricIdx = -2;
      state.lyricUserScrollAt = 0;
      state.lyricUserAway = false;
      updateMini(true);
      updateSheetInfo();
      renderResults();
      renderLyrics();
      hideLyricNow();
      loadLyric(s);
      autoDownloadDuringPlay(s, s);
      // 此时原生已确认可播：提交后原子替换播放器，几乎无加载等待
      nativeCall('play', { url: s.url }).catch(function (e) {
        toast(e.message || '播放失败');
      });
    }

    ensureResolved(song).then(function (s) {
      if (switchSeq !== token) return;
      if (!s.url) { failed('取链失败'); return; }
      nativeCall('preparePlay', { url: s.url, token: String(token) }, 12000).then(function () {
        cutover(s);
      }).catch(function (err) {
        failed((err && err.message) || '无法播放');
      });
    }).catch(function (err) {
      failed((err && err.message) || '取直链失败');
    });
  }

  function autoDownloadOn() {
    return prefs.autoDownload !== false;
  }

  // 边听边下载：开始播放时自动保存一份到本地（本地文件 / 已有任务不重复）
  function autoDownloadDuringPlay(song, resolved) {
    if (!autoDownloadOn()) return;
    if (!song || !song.id || !song.source) return;
    if (resolved && (resolved._local || (resolved.url && resolved.url.indexOf('content://') === 0))) return;
    if (findTask(keyOf(song))) return;
    nativeCall('download', song).catch(function () { });
  }

  function playMode() {
    var m = prefs.playMode;
    return (m === 'order' || m === 'one') ? m : 'list';
  }
  function syncPlayModeUI() {
    var m = playMode();
    if (!$('playModeIcon')) return;
    $('playModeIcon').innerHTML = MODE_ICON[m];
    $('playModeLabel').textContent = MODE_NAME[m];
    $('btnPlayMode').classList.toggle('on', m !== 'list');
  }
  function cyclePlayMode() {
    var next = MODE_ORDER[(MODE_ORDER.indexOf(playMode()) + 1) % MODE_ORDER.length];
    savePrefs({ playMode: next });
    toast('播放模式：' + MODE_NAME[next] + (next === 'list' ? '（播完从头循环）' : (next === 'order' ? '（播完最后一首停止）' : '（当前单曲反复播放）')));
  }

  // 单曲循环：重新播放当前曲目
  function replayCurrent() {
    var cur = state.current;
    if (!cur) return;
    var p = state.player;
    p.pos = 0; p.loading = true; p.playing = false;
    updatePlayerUI();
    updateLyricAt(0);
    scrollActiveLyric(true);
    if (cur.url) {
      nativeCall('play', { url: cur.url }).catch(function (e) {
        p.loading = false; p.playing = false;
        updatePlayerUI();
        toast(e.message || '播放失败');
      });
    } else if (state.qIndex >= 0) {
      playAt(state.qIndex);
    }
  }

  function nextTrack(auto) {
    if (!state.queue.length) return;
    var mode = playMode();
    // 自动切歌（当前曲目播放结束）
    if (auto === true) {
      if (mode === 'one') { replayCurrent(); return; }
      if (mode === 'order' && state.qIndex >= state.queue.length - 1) {
        state.player.playing = false;
        state.player.loading = false;
        if (state.player.dur > 0) state.player.pos = state.player.dur;
        updatePlayerUI();
        updateLyricAt(state.player.pos);
        toast('已播放到列表末尾');
        return;
      }
    }
    playAt((state.qIndex + 1) % state.queue.length, auto === true);
  }
  function prevTrack() {
    if (!state.queue.length) return;
    playAt((state.qIndex - 1 + state.queue.length) % state.queue.length);
  }
  function togglePlay() {
    if (!state.current) return;
    var p = state.player;
    if (p.loading) return;
    if (!p.playing && p.dur > 0 && p.pos >= p.dur - 600 && state.current.url) {
      // 播放结束后再次点击 → 从头重播
      p.pos = 0; p.playing = false;
      nativeCall('play', { url: state.current.url }).catch(function () { });
      return;
    }
    nativeCall('toggle').catch(function () { });
  }

  function onPlayerEvent(ev) {
    var p = state.player;
    var st = ev.state;
    if (st === 'loading') {
      p.loading = true; p.playing = false;
      if (ev.pos > 0) p.pos = ev.pos;
    } else if (st === 'started') {
      p.loading = false; p.playing = true;
      if (typeof ev.pos === 'number') p.pos = ev.pos;
      if (ev.dur > 0) p.dur = ev.dur;
    } else if (st === 'paused') {
      p.playing = false;
      if (typeof ev.pos === 'number') p.pos = ev.pos;
      if (ev.dur > 0) p.dur = ev.dur;
    } else if (st === 'completed') {
      p.playing = false; p.pos = p.dur;
    } else if (st === 'ended') {
      p.playing = false; p.pos = p.dur;
      updatePlayerUI();
      updateLyricAt(p.pos);
      if (state.queue.length > 0) nextTrack(true);
      return;
    } else if (st === 'error') {
      p.loading = false; p.playing = false;
      var cur = state.current;
      if (cur && cur._local && cur.url && cur.url.indexOf('content://') === 0) {
        // 本地文件可能已被删除或失效：清掉标记，回退在线直链再试一次
        cur._local = false;
        cur._noLocal = true;
        cur.url = '';
        p.loading = true;
        var failMsg = ev.msg || '播放失败';
        // 让原生层重新核对下载记录：被删掉的文件会从列表移除，界面恢复为「未下载」
        nativeCall('downloads').then(function (list) { onDownloadsEvent(list || []); }).catch(function () { });
        ensureResolved(cur).then(function (s) {
          if (state.current !== cur) return;
          nativeCall('play', { url: s.url }).catch(function (e2) { toast(e2.message || failMsg); });
        }).catch(function () {
          if (state.current !== cur) return;
          state.player.loading = false;
          updatePlayerUI();
          toast('本地文件已失效，在线直链获取失败');
        });
        updatePlayerUI();
        return;
      }
      toast(ev.msg || '播放失败');
    } else if (st === 'stopped') {
      p.loading = false; p.playing = false; p.pos = 0;
    }
    updatePlayerUI();
    updateLyricAt(p.pos);
  }

  // ==================== 播放 UI ====================
  function setCover(imgEl, url) {
    var fb = imgEl.parentNode.querySelector('.cover-fb');
    if (url) {
      imgEl.onload = function () { imgEl.className = 'ok'; if (fb) fb.style.display = 'none'; };
      imgEl.onerror = function () { imgEl.className = ''; if (fb) fb.style.display = ''; };
      imgEl.src = url;
    } else {
      imgEl.className = '';
      imgEl.removeAttribute('src');
      if (fb) fb.style.display = '';
    }
  }

  function updateMini(force) {
    var song = state.current;
    var mini = $('miniPlayer');
    if (!song) { mini.classList.remove('show'); return; }
    mini.classList.add('show');
    $('miniTitle').textContent = song.name || '未知歌曲';
    $('miniArtist').textContent = (song.artist || '') + (song.ext ? ' · ' + song.ext.toUpperCase() : '');
    setCover($('miniCoverImg'), song.cover || '');
    updatePlayerUI();
  }

  function updateSheetInfo() {
    var song = state.current;
    if (!song) return;
    $('sheetTitle').textContent = song.name || '未知歌曲';
    $('sheetArtist').textContent = (song.artist || '') + (song.album ? ' · ' + song.album : '');
    $('sheetSource').textContent = SRC_NAME[song.source] || song.source;
    setCover($('bigCoverImg'), song.cover || '');
    updateSheetDlBtn();
    updateSheetFavUI();
    updateStage();
  }

  function updateSheetFavUI() {
    var btn = $('btnSheetFav');
    if (!btn) return;
    var on = !!state.current && isFavorite(keyOf(state.current));
    $('sheetFavIcon').innerHTML = on ? ICON_HEART_FILL : ICON_HEART;
    $('sheetFavLabel').textContent = on ? '已收藏' : '收藏';
    btn.classList.toggle('on', on);
  }

  function updateSheetDlBtn() {
    var song = state.current;
    var btn = $('btnSheetDl');
    var txt = $('sheetDlText');
    var icon = $('sheetDlIcon');
    if (!song) { return; }
    var task = findTask(keyOf(song));
    if (task && task.status === 'done') { icon.innerHTML = ICON_CHECK; txt.textContent = '已下载'; btn.classList.remove('accent'); }
    else if (task && (task.status === 'downloading' || task.status === 'resolving' || task.status === 'queued')) {
      var pct = task.total > 0 ? Math.floor(task.bytes * 100 / task.total) : 0;
      icon.innerHTML = ICON_DOWNLOAD; txt.textContent = '下载中 ' + pct + '%'; btn.classList.add('accent');
    } else {
      icon.innerHTML = ICON_DOWNLOAD; txt.textContent = '下载'; btn.classList.add('accent');
    }
  }

  function updateStage() {
    var isLyric = state.stage === 'lyric';
    $('coverView').classList.toggle('on', !isLyric);
    $('lyricView').classList.toggle('on', isLyric);
    $('btnToggleLyric').classList.toggle('accent', isLyric);
    $('sheetLrcText').textContent = isLyric ? '封面' : '歌词';
    $('sheetLrcIcon').innerHTML = isLyric ? ICON_COVER : ICON_LYRIC;
  }

  function setStage(stage) {
    if (state.stage === stage) return;
    state.stage = stage;
    updateStage();
    var isLyric = stage === 'lyric';
    $('btnToggleLyric').setAttribute('aria-pressed', isLyric ? 'true' : 'false');
    if (isLyric) {
      // 切到歌词：立即定位到当前播放行
      state.lyricUserScrollAt = 0;
      state.lyricUserAway = false;
      hideLyricNow();
      updateLyricAt(state.player.pos);
      scrollActiveLyric(false);
      // 等浏览器完成一次布局后再校正一次，避免隐藏时高度为 0 导致定位偏移
      setTimeout(function () { if (state.stage === 'lyric') scrollActiveLyric(false); }, 60);
    }
  }

  function updatePlayerUI() {
    var p = state.player;
    var hasSong = !!state.current;
    $('miniPlayBtn').className = 'mini-btn play' + (p.loading ? ' spin' : '');
    $('miniPlayBtn').innerHTML = p.playing ? ICON_PAUSE : (p.loading ? ICON_PLAY : ICON_PLAY);
    var pct = p.dur > 0 ? Math.min(100, p.pos * 100 / p.dur) : 0;
    $('miniProgress').style.width = pct + '%';
    $('playBigIcon').innerHTML = p.loading ? '<span class="spinner"></span>' : (p.playing ? ICON_PAUSE : ICON_PLAY);
    $('playerSheet').classList.toggle('playing', !!p.playing);
    if (!state.sheetDrag) {
      $('seekBar').value = Math.round(pct * 10);
      $('seekBar').style.setProperty('--p', pct + '%');
    }
    $('curTime').textContent = fmtTime(p.pos / 1000);
    $('durTime').textContent = fmtTime(p.dur / 1000);
    // 列表播放状态（仅当切换时重绘）
    var key = hasSong && (p.playing || p.loading || p.pos > 0) ? keyOf(state.current) : '';
    if (key !== state.lastPlayingKey) {
      state.lastPlayingKey = key;
      refreshPlayingCards();
    }
  }

  function refreshPlayingCards() {
    var cards = document.querySelectorAll('#results .song-card, #historyList .song-card, #favList .song-card, #chartList .chart-row');
    for (var i = 0; i < cards.length; i++) {
      var k = cards[i].getAttribute('data-key');
      var playing = state.current && keyOf(state.current) === k && (state.player.playing || state.player.loading);
      cards[i].classList.toggle('playing', !!playing);
    }
  }

  function openSheet() {
    if (!state.current) return;
    state.sheetOpen = true;
    $('playerSheet').classList.add('open');
    updateSheetInfo();
    if (state.stage === 'lyric') {
      state.lyricUserAway = false;
      hideLyricNow();
      scrollActiveLyric(false);
    }
  }
  function closeSheet() {
    state.sheetOpen = false;
    $('playerSheet').classList.remove('open');
  }

  // ==================== 歌词 ====================
  function parseLrc(text) {
    if (!text) return [];
    var lines = String(text).replace(/\r/g, '').split('\n');
    var out = [];
    var re = /\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i];
      var m, times = [];
      re.lastIndex = 0;
      while ((m = re.exec(raw)) !== null) {
        var frac = m[3] ? parseFloat('0.' + m[3]) : 0;
        times.push(parseInt(m[1], 10) * 60 + parseInt(m[2], 10) + frac);
      }
      if (!times.length) continue;
      var txt = raw.replace(re, '').replace(/<\d+,\d+>/g, '').trim();
      if (!txt) continue;
      for (var j = 0; j < times.length; j++) out.push({ t: times[j], text: txt });
    }
    out.sort(function (a, b) { return a.t - b.t; });
    return out;
  }

  function loadLyric(song) {
    var key = keyOf(song);
    state.lyricLoading = true;
    if (lyricCache[key] !== undefined) {
      state.lyricText = lyricCache[key];
      state.lrcLines = parseLrc(state.lyricText);
      state.lyricLoading = false;
      state.lyricUserScrollAt = 0;
      state.lyricUserAway = false;
      renderLyrics();
      updateLyricAt(state.player.pos);
      return;
    }
    if (lyricPending[key]) return; // 同一首歌的歌词请求已在路上，等回调即可
    lyricPending[key] = true;
    nativeCall('lyric', song).then(function (res) {
      var lrc = (res && res.lrc) || '';
      lyricCache[key] = lrc;
      delete lyricPending[key];
      if (state.current && keyOf(state.current) === key) {
        state.lyricText = lrc;
        state.lrcLines = parseLrc(lrc);
        state.lyricLoading = false;
        state.lastLyricIdx = -2;
        state.lyricUserScrollAt = 0;
        state.lyricUserAway = false;
        renderLyrics();
        updateLyricAt(state.player.pos);
      }
    }).catch(function () {
      lyricCache[key] = '';
      delete lyricPending[key];
      if (state.current && keyOf(state.current) === key) {
        state.lrcLines = [];
        state.lyricLoading = false;
        renderLyrics();
      }
    });
  }

  function renderLyrics() {
    var box = $('lyricBox');
    state.lyricUserScrollAt = 0;
    state.lyricUserAway = false;
    hideLyricNow();
    if (!state.lrcLines.length) {
      box.innerHTML = '<div class="lyric-empty">' + (state.lyricLoading ? '歌词加载中…' : '暂无歌词<br><span>纯音乐或该平台未收录</span>') + '</div>';
      return;
    }
    var html = '';
    for (var i = 0; i < state.lrcLines.length; i++) {
      html += '<div class="lyric-line" data-i="' + i + '">' + esc(state.lrcLines[i].text) + '</div>';
    }
    box.innerHTML = html;
    state.lastLyricIdx = -2;
    scrollActiveLyric(false);
  }

  function activeLyricIndex(sec) {
    var lines = state.lrcLines;
    var lo = 0, hi = lines.length - 1, ans = -1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (lines[mid].t <= sec) { ans = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return ans;
  }

  function showLyricNow() {
    var b = $('btnLyricNow');
    if (b) b.classList.add('show');
  }
  function hideLyricNow() {
    var b = $('btnLyricNow');
    if (b) b.classList.remove('show');
  }
  function markLyricUserScroll() {
    if (state.stage !== 'lyric') return;
    state.lyricUserAway = true;
    state.lyricUserScrollAt = Date.now();
    showLyricNow();
  }
  function backToCurrentLyric() {
    state.lyricUserScrollAt = 0;
    state.lyricUserAway = false;
    hideLyricNow();
    updateLyricAt(state.player.pos);
    scrollActiveLyric(true);
  }

  // 实时跟随进度：高亮当前行并滚动；用户在手动拖动歌词时暂不抢滚动
  function updateLyricAt(posMs) {
    if (!state.lrcLines.length) return;
    var idx = activeLyricIndex(posMs / 1000);
    if (idx < 0) return;
    var box = $('lyricBox');
    var changed = idx !== state.lastLyricIdx;
    if (changed) {
      state.lastLyricIdx = idx;
      var prev = box.querySelector('.lyric-line.active');
      if (prev) prev.classList.remove('active');
      var el = box.querySelector('.lyric-line[data-i="' + idx + '"]');
      if (el) el.classList.add('active');
    }
    if (state.stage !== 'lyric') return;
    // 暂停时或手动滚动后的 4 秒内不自动滚动，显示「回到当前歌词」
    var away = state.lyricUserAway && (Date.now() - state.lyricUserScrollAt < 4000 || !state.player.playing);
    if (away) { showLyricNow(); return; }
    var wasAway = state.lyricUserAway;
    state.lyricUserAway = false;
    hideLyricNow();
    if (changed || wasAway) scrollActiveLyric(true);
  }

  function scrollActiveLyric(smooth) {
    var box = $('lyricBox');
    var el = box.querySelector('.lyric-line.active');
    if (!el) {
      var first = box.querySelector('.lyric-line');
      if (first && state.lrcLines.length) {
        // 还没播到第一句时，默认展示顶部
        box.scrollTop = 0;
      }
      return;
    }
    var top = el.offsetTop - box.clientHeight / 2 + el.offsetHeight / 2;
    if (top < 0) top = 0;
    try {
      if (smooth && box.scrollTo) box.scrollTo({ top: top, behavior: 'smooth' });
      else box.scrollTop = top;
    } catch (e) { box.scrollTop = top; }
  }

  // ==================== 下载 ====================
  function handleDownload(song) {
    var key = keyOf(song);
    var t = findTask(key);
    // 不再仅凭本地缓存判断「已下载」：交给原生核对文件是否还在，
    // 文件已被删除时原生会清掉旧记录并重新下载（返回 existed=false）
    nativeCall('download', song).then(function (res) {
      if (res && res.existed) {
        var d = findTask(key) || t;
        toast('已下载到 ' + ((d && d.path) || '内部存储/Music/LenoMusic'));
        return;
      }
      var wasError = t && t.status === 'error';
      toast((wasError ? '重新下载：' : '已加入下载队列：') + (song.name || '') + '（保存到 内部存储/Music/LenoMusic）');
    }).catch(function (err) {
      toast(err.message || '下载失败');
    });
  }

  function onDownloadsEvent(list) {
    var prevDone = {};
    var old = state.downloads || [];
    for (var i = 0; i < old.length; i++) if (old[i].status === 'done') prevDone[old[i].key] = 1;
    state.downloads = list || [];
    var alive = {};
    for (var j = 0; j < state.downloads.length; j++) alive[state.downloads[j].key] = 1;
    var lost = 0;
    for (var k in prevDone) if (prevDone.hasOwnProperty(k) && !alive[k]) lost++;
    refreshDlButtons();
    updateSheetDlBtn();
    renderDlBadge();
    if (dlOpen) renderDownloads();
    if (state.page === 'history') renderHistoryPage();
    else if (state.page === 'favorites') renderFavoritesPage();
    checkPendingShares();
    // 原生层核对发现这些「已下载」文件已在文件管理里被删掉：记录已移除，列表自动恢复为未下载
    if (lost > 0) toast('检测到 ' + lost + ' 首已下载歌曲的本地文件已被删除，已恢复为未下载');
  }

  function checkPendingShares() {
    var keys = Object.keys(pendingShare);
    if (!keys.length) return;
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      var t = findTask(key);
      if (!t) continue;
      if (t.status === 'done') {
        delete pendingShare[key];
        shareTask(t);
      } else if (t.status === 'error') {
        delete pendingShare[key];
        toast('下载失败，无法分享：' + (t.msg || t.name || ''));
      }
    }
  }

  function shareTask(task) {
    if (!task) return;
    return nativeCall('shareFile', { id: task.id }).then(function (res) {
      if (res && res.ok === false) return; // 原生层已给出具体提示
    }).catch(function (err) {
      if (err && err.message) toast(err.message);
    });
  }

  // 点击分享箭头：已下载直接分享文件；正在下载则完成后分享；未下载先入队下载
  function shareSongByKey(key) {
    var task = findTask(key);
    if (task && task.status === 'done') { shareTask(task); return; }
    if (task && (task.status === 'downloading' || task.status === 'resolving' || task.status === 'queued')) {
      pendingShare[key] = true;
      toast('正在下载，完成后自动分享…');
      return;
    }
    var song = historySongByKey(key);
    if (!song) return;
    pendingShare[key] = true;
    toast(task && task.status === 'error' ? '正在重新下载，完成后自动分享…' : '正在下载文件，完成后自动分享…');
    nativeCall('download', song).catch(function (err) {
      delete pendingShare[key];
      toast((err && err.message) || '下载失败，无法分享');
    });
  }

  function refreshDlButtons() {
    var btns = document.querySelectorAll('.dl-btn');
    for (var i = 0; i < btns.length; i++) {
      var key = btns[i].getAttribute('data-key');
      var ds = dlBtnState(findTask(key));
      btns[i].className = 'dl-btn' + ds.cls;
      if (ds.pct >= 0) btns[i].style.setProperty('--p', ds.pct + '%');
      else btns[i].style.removeProperty('--p');
      btns[i].innerHTML = ds.inner;
    }
    var cbtns = document.querySelectorAll('.chart-dl');
    for (var j = 0; j < cbtns.length; j++) {
      var ckey = cbtns[j].getAttribute('data-key');
      var cds = dlBtnState(findTask(ckey));
      cbtns[j].className = 'chart-dl' + cds.cls;
      if (cds.pct >= 0) cbtns[j].style.setProperty('--p', cds.pct + '%');
      else cbtns[j].style.removeProperty('--p');
      cbtns[j].innerHTML = cds.inner;
    }
  }

  // ==================== 下载管理面板（正在下载 / 已下载 / 下载失败） ====================
  var dlOpen = false;

  function dlGroups() {
    var list = state.downloads || [];
    var active = [], done = [], failed = [];
    for (var i = 0; i < list.length; i++) {
      var t = list[i];
      if (t.status === 'done') done.push(t);
      else if (t.status === 'error' || t.status === 'canceled') failed.push(t);
      else active.push(t); // queued / resolving / downloading
    }
    // 原生记录为「最新在前」，这里反转为正序：最早下载的在上面，最新下载的在最下面
    done.reverse();
    failed.reverse();
    return { active: active, done: done, failed: failed };
  }

  function dlTaskById(id) {
    var list = state.downloads || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  // 角标：有进行中任务时显示其数量（橙红），否则显示已下载数量
  function renderDlBadge() {
    var b = $('dlBadge');
    if (!b) return;
    var g = dlGroups();
    var n = g.active.length, d = g.done.length;
    b.textContent = String(n > 0 ? n : d);
    b.className = 'dl-badge' + ((n > 0 || d > 0) ? ' show' : '') + (n > 0 ? ' active' : '');
  }

  function taskSong(t) {
    return {
      source: t.source, id: t.songId, name: t.name || '', artist: t.artist || '', album: t.album || '',
      cover: t.cover || '', ext: t.ext || '', duration: t.duration || 0,
      sizeBytes: t.total || 0, sizeText: t.total ? fmtBytes(t.total) : ''
    };
  }

  function dlCoverHtml(t) {
    var cover = t.cover ? '<img src="' + esc(t.cover) + '" loading="lazy" onload="this.className=\'ok\'" onerror="this.style.display=\'none\'">' : '';
    return '<div class="dl-cover"><span>♪</span>' + cover + '</div>';
  }

  function dlActiveRow(t) {
    var bytes = t.bytes || 0, total = t.total || 0;
    var pct = total > 0 ? Math.min(99, Math.floor(bytes * 100 / total)) : 0;
    var info;
    if (t.status === 'queued') info = '排队中…';
    else if (t.status === 'resolving') info = '正在解析音源…';
    else info = pct + '%' + (total > 0 ? ' · ' + fmtBytes(bytes) + ' / ' + fmtBytes(total) : '') + (t.speed > 0 ? ' · ' + fmtBytes(t.speed) + '/s' : '');
    var bar = (t.status === 'downloading' && total > 0)
      ? '<div class="dl-bar"><i style="width:' + pct + '%"></i></div>'
      : '<div class="dl-bar indet"><i></i></div>';
    var artist = t.artist ? esc(t.artist) + ' · ' : '';
    return '<div class="dl-row" data-id="' + t.id + '">' + dlCoverHtml(t)
      + '<div class="dl-main"><div class="dl-name">' + esc(t.name || '未知歌曲') + '</div>'
      + '<div class="dl-info">' + artist + info + '</div>' + bar + '</div>'
      + '<div class="dl-ops"><button class="dl-op danger" data-act="cancel" aria-label="取消下载" title="取消下载">' + ICON_CLOSE + '</button></div>'
      + '</div>';
  }

  function dlDoneRow(t) {
    var key = t.source + '|' + t.songId;
    var playing = state.current && keyOf(state.current) === key && (state.player.playing || state.player.loading);
    var info = (t.artist || '') + (t.artist && (t.ext || t.total) ? ' · ' : '')
      + (t.ext ? t.ext.toUpperCase() : '') + (t.ext && t.total ? ' · ' : '') + (t.total ? fmtBytes(t.total) : '');
    return '<div class="dl-row tap' + (playing ? ' playing' : '') + '" data-id="' + t.id + '" data-key="' + esc(key) + '">' + dlCoverHtml(t)
      + '<div class="dl-main"><div class="dl-name">' + esc(t.name || '未知歌曲') + '</div>'
      + '<div class="dl-info"><span class="dl-ok">已下载</span>' + (info ? ' · ' + esc(info) : '') + '</div></div>'
      + '<div class="dl-ops">'
      + '<button class="dl-op primary" data-act="play" aria-label="播放" title="播放">' + ICON_PLAY_MD + '</button>'
      + '<button class="dl-op" data-act="share" aria-label="分享" title="分享">' + ICON_SHARE + '</button>'
      + '</div></div>';
  }

  function dlFailedRow(t) {
    var msg = t.msg || '下载失败';
    var artist = t.artist ? esc(t.artist) + ' · ' : '';
    return '<div class="dl-row" data-id="' + t.id + '">' + dlCoverHtml(t)
      + '<div class="dl-main"><div class="dl-name">' + esc(t.name || '未知歌曲') + '</div>'
      + '<div class="dl-info">' + artist + '<span class="dl-err">下载失败</span>' + (msg ? ' · ' + esc(msg) : '') + '</div></div>'
      + '<div class="dl-ops">'
      + '<button class="dl-op primary" data-act="retry" aria-label="重新下载" title="重新下载">' + ICON_RETRY + '</button>'
      + '<button class="dl-op danger" data-act="remove" aria-label="移除记录" title="移除记录">' + ICON_TRASH + '</button>'
      + '</div></div>';
  }

  function renderDownloads() {
    var g = dlGroups();
    var html = '';
    if (!g.active.length && !g.done.length && !g.failed.length) {
      html = '<div class="dl-empty"><div class="empty-art">↓</div>还没有下载任务<br>在首页、搜索结果或试听列表点下载按钮<br>歌曲会保存到 内部存储/Music/LenoMusic</div>';
    } else {
      if (g.active.length) {
        html += '<div class="dl-sec">正在下载<b>' + g.active.length + '</b></div>';
        for (var i = 0; i < g.active.length; i++) html += dlActiveRow(g.active[i]);
      }
      if (g.done.length) {
        html += '<div class="dl-sec">已下载<b>' + g.done.length + '</b></div>';
        for (var j = 0; j < g.done.length; j++) html += dlDoneRow(g.done[j]);
      }
      if (g.failed.length) {
        html += '<div class="dl-sec">下载失败<b>' + g.failed.length + '</b></div>';
        for (var k = 0; k < g.failed.length; k++) html += dlFailedRow(g.failed[k]);
      }
    }
    $('dlBody').innerHTML = html;
    var sub = $('dlSub');
    var parts = [];
    if (g.active.length) parts.push('正在下载 ' + g.active.length + ' 首');
    if (g.done.length) parts.push('已下载 ' + g.done.length + ' 首');
    if (g.failed.length) parts.push('失败 ' + g.failed.length + ' 首');
    sub.textContent = parts.join(' · ') + (g.done.length ? ' · 保存在 内部存储/Music/LenoMusic' : '');
  }

  function openDownloads() {
    dlOpen = true;
    renderDownloads();
    $('dlSheet').classList.add('open');
    $('dlSheet').setAttribute('aria-hidden', 'false');
    $('dlMask').classList.add('show');
    // 打开时向原生重新拉一次最新进度
    nativeCall('downloads').then(function (list) { onDownloadsEvent(list || []); }).catch(function () { });
  }

  function closeDownloads() {
    if (!dlOpen) return;
    dlOpen = false;
    $('dlSheet').classList.remove('open');
    $('dlSheet').setAttribute('aria-hidden', 'true');
    $('dlMask').classList.remove('show');
  }

  // 播放一首已下载歌曲：以面板里的「已下载」列表（正序）为队列，播完自动下一首；本地文件优先
  function playDownloaded(id) {
    var list = dlGroups().done;
    var queue = [], qi = -1;
    for (var i = 0; i < list.length; i++) {
      queue.push(taskSong(list[i]));
      if (list[i].id === id) qi = i;
    }
    if (qi < 0) return false;
    state.queue = queue;
    playAt(qi);
    return true;
  }

  function retryDownload(t) {
    if (!t) return;
    var song = taskSong(t);
    // 先移除失败记录，再重新入队
    nativeCall('removeDownload', { id: t.id }).catch(function () { });
    handleDownload(song);
  }

  function removeDownloadRecord(t) {
    if (!t) return;
    nativeCall('removeDownload', { id: t.id }).then(function () {
      toast('已移除下载记录：' + (t.name || ''));
    }).catch(function (err) {
      toast((err && err.message) || '移除失败');
    });
  }

  // ==================== 试听列表（播放历史 + 手动加入） ====================
  function historyEntry(song) {
    return {
      source: song.source, id: song.id, name: song.name || '', artist: song.artist || '',
      album: song.album || '', duration: song.duration || 0, ext: song.ext || '',
      cover: song.cover || '', sizeBytes: song.sizeBytes || 0, sizeText: song.sizeText || '',
      playedAt: Date.now()
    };
  }

  function isInListen(key) {
    var list = prefs.playHistory || [];
    for (var i = 0; i < list.length; i++) if ((list[i].source + '|' + list[i].id) === key) return true;
    return false;
  }

  function listenSong(x) {
    return {
      source: x.source, id: x.id, name: x.name, artist: x.artist, album: x.album,
      duration: x.duration, ext: x.ext, cover: x.cover, sizeBytes: x.sizeBytes, sizeText: x.sizeText, url: ''
    };
  }

  function queueHasKey(key) {
    for (var i = 0; i < state.queue.length; i++) if (keyOf(state.queue[i]) === key) return true;
    return false;
  }

  // 刷新首页/搜索结果里的「加入试听列表」按钮状态（已加入显示对勾）
  function syncListenButtons() {
    var btns = document.querySelectorAll('.listen-btn, .chart-listen');
    for (var i = 0; i < btns.length; i++) {
      var on = isInListen(btns[i].getAttribute('data-key'));
      btns[i].classList.toggle('on', on);
      btns[i].innerHTML = on ? ICON_CHECK : ICON_QUEUE_ADD;
      btns[i].setAttribute('aria-label', on ? '已在试听列表' : '加入试听列表');
      btns[i].setAttribute('title', on ? '已在试听列表' : '加入试听列表');
    }
  }

  // 手动加入试听列表：去重、正序追加到最下面；正在播放时也接到当前队列末尾，播完自动播到它
  function addToListen(song) {
    if (!song || !song.id || !song.source) return false;
    var key = keyOf(song);
    if (isInListen(key)) {
      toast('已在试听列表中');
      return false;
    }
    var h = (prefs.playHistory || []).slice();
    h.push(historyEntry(song));
    var trimmed = h.length > 100;
    if (trimmed) h = h.slice(h.length - 100);
    savePrefs({ playHistory: h });
    if (state.current && state.queue.length && !queueHasKey(key)) state.queue.push(listenSong(song));
    syncListenButtons();
    if (state.page === 'history') renderHistoryPage();
    toast(trimmed ? '已加入试听列表（已满，最早的一首已移除）' : '已加入试听列表');
    return true;
  }

  // 播放时记录（正序：去重后追加到最下面，最多保留最近 100 首）
  function recordPlay(song) {
    if (!song || !song.id || !song.source) return;
    var key = keyOf(song);
    var h = (prefs.playHistory || []).slice();
    h = h.filter(function (x) { return (x.source + '|' + x.id) !== key; });
    h.push(historyEntry(song));
    if (h.length > 100) h = h.slice(h.length - 100);
    savePrefs({ playHistory: h });
    syncListenButtons();
    if (state.page === 'history') renderHistoryPage();
  }

  function historySongByKey(key) {
    var list = prefs.playHistory || [];
    for (var i = 0; i < list.length; i++) {
      var x = list[i];
      if ((x.source + '|' + x.id) === key) return listenSong(x);
    }
    return null;
  }

  function removeHistoryItem(key) {
    var h = (prefs.playHistory || []).filter(function (x) { return (x.source + '|' + x.id) !== key; });
    savePrefs({ playHistory: h });
    syncListenButtons();
    renderHistoryPage();
  }

  function clearPlayHistory() {
    if (!(prefs.playHistory || []).length) return;
    savePrefs({ playHistory: [] });
    syncListenButtons();
    renderHistoryPage();
    toast('已清空试听列表');
  }

  function historyCardHtml(song) {
    var key = keyOf(song);
    var playing = state.current && keyOf(state.current) === key && (state.player.playing || state.player.loading);
    var task = findTask(key);
    var ds = dlBtnState(task);
    var ext = (song.ext || '').toLowerCase();
    var extCls = (ext === 'flac' || ext === 'ape') ? 'q-flac' : (ext === 'ogg' ? 'q-ogg' : (ext ? 'q-mp3' : 'q-none'));
    var tags = '<span class="tag src-' + song.source + '">' + SRC_NAME[song.source] + '</span>';
    if (ext) tags += '<span class="tag ' + extCls + '">' + esc(ext.toUpperCase()) + '</span>';
    if (task && task.status === 'done') tags += '<span class="tag done">已下载</span>';
    else if (task && task.status === 'error') tags += '<span class="tag fail-tag">下载失败</span>';
    var cover = song.cover ? '<img src="' + esc(song.cover) + '" loading="lazy" onload="this.className=\'ok\'" onerror="this.style.display=\'none\'">' : '';
    return '<div class="song-card hist-card' + (playing ? ' playing' : '') + '" data-key="' + esc(key) + '">'
      + '<div class="cover">' + cover + '<span class="cover-fb">♪</span></div>'
      + '<div class="song-main">'
      + '<div class="song-title"><span class="eq"><i></i><i></i><i></i></span>' + esc(song.name || '未知歌曲') + '</div>'
      + '<div class="song-sub">' + esc(song.artist || '未知歌手') + ' · ' + esc(fmtRelTime(song.playedAt)) + '</div>'
      + '<div class="song-tags">' + tags + '</div>'
      + '</div>'
      + '<div class="hist-side">'
      + '<button class="fav-btn' + (isFavorite(key) ? ' on' : '') + '" data-key="' + esc(key) + '" aria-label="' + (isFavorite(key) ? '取消收藏' : '收藏') + '">' + (isFavorite(key) ? ICON_HEART_FILL : ICON_HEART) + '</button>'
      + '<button class="dl-btn' + ds.cls + '" data-key="' + esc(key) + '"' + (ds.pct >= 0 ? ' style="--p:' + ds.pct + '%"' : '') + ' aria-label="下载">' + ds.inner + '</button>'
      + '<button class="hist-share" data-key="' + esc(key) + '" aria-label="分享">' + ICON_SHARE + '</button>'
      + '<button class="hist-del" data-key="' + esc(key) + '" aria-label="从试听列表移除">&times;</button>'
      + '</div>'
      + '</div>';
  }

  function renderHistoryPage() {
    var list = prefs.playHistory || [];
    var meta = $('historyMeta');
    if (meta) meta.textContent = list.length ? ('共 ' + list.length + ' 首 · 最早在前，最新在底部 · 最近添加 ' + fmtRelTime(list[list.length - 1].playedAt) + ' · 点歌曲播放并自动连播') : '';
    var html = '';
    for (var i = 0; i < list.length; i++) html += historyCardHtml(list[i]);
    $('historyList').innerHTML = html;
    var empty = $('historyEmpty');
    if (!list.length) {
      empty.innerHTML = '<div class="empty-art">♫</div><h3>还没有试听歌曲</h3><p>在首页或搜索结果点「加入试听列表」按钮即可加入<br>直接播放歌曲也会自动记录；旧记录在上、最新在最下面，点一下即可播放并自动连播，最多保留 100 首</p>';
    } else {
      empty.innerHTML = '';
    }
    $('btnClearHistory').style.display = list.length ? '' : 'none';
  }

  // ==================== 收藏 ====================
  function isFavorite(key) {
    var list = prefs.favorites || [];
    for (var i = 0; i < list.length; i++) {
      if ((list[i].source + '|' + list[i].id) === key) return true;
    }
    return false;
  }

  function favEntry(song) {
    return {
      source: song.source, id: song.id, name: song.name || '', artist: song.artist || '',
      album: song.album || '', duration: song.duration || 0, ext: song.ext || '',
      cover: song.cover || '', sizeBytes: song.sizeBytes || 0, sizeText: song.sizeText || '',
      favoritedAt: Date.now()
    };
  }

  function favSong(x) {
    return {
      source: x.source, id: x.id, name: x.name, artist: x.artist, album: x.album,
      duration: x.duration, ext: x.ext, cover: x.cover, sizeBytes: x.sizeBytes, sizeText: x.sizeText
    };
  }

  function favSongByKey(key) {
    var list = prefs.favorites || [];
    for (var i = 0; i < list.length; i++) {
      if ((list[i].source + '|' + list[i].id) === key) return favSong(list[i]);
    }
    return null;
  }

  // 切换收藏，返回 true=已加入收藏 / false=已取消收藏
  function toggleFavorite(song) {
    if (!song || !song.id || !song.source) return false;
    var key = keyOf(song);
    var list = (prefs.favorites || []).slice();
    var existed = false;
    list = list.filter(function (x) {
      if ((x.source + '|' + x.id) === key) { existed = true; return false; }
      return true;
    });
    if (!existed) {
      list.push(favEntry(song));
      if (list.length > 300) list = list.slice(list.length - 300);
    }
    savePrefs({ favorites: list });
    refreshFavButtons();
    updateSheetFavUI();
    if (state.page === 'favorites') renderFavoritesPage();
    return !existed;
  }

  function refreshFavButtons() {
    var btns = document.querySelectorAll('.fav-btn');
    for (var i = 0; i < btns.length; i++) {
      var on = isFavorite(btns[i].getAttribute('data-key'));
      btns[i].classList.toggle('on', on);
      btns[i].innerHTML = on ? ICON_HEART_FILL : ICON_HEART;
      btns[i].setAttribute('aria-label', on ? '取消收藏' : '收藏');
    }
  }

  function clearFavorites() {
    if (!(prefs.favorites || []).length) return;
    savePrefs({ favorites: [] });
    refreshFavButtons();
    updateSheetFavUI();
    renderFavoritesPage();
    toast('已清空收藏');
  }

  function favCardHtml(song) {
    var key = keyOf(song);
    var playing = state.current && keyOf(state.current) === key && (state.player.playing || state.player.loading);
    var task = findTask(key);
    var ds = dlBtnState(task);
    var ext = (song.ext || '').toLowerCase();
    var extCls = (ext === 'flac' || ext === 'ape') ? 'q-flac' : (ext === 'ogg' ? 'q-ogg' : (ext ? 'q-mp3' : 'q-none'));
    var tags = '<span class="tag src-' + song.source + '">' + SRC_NAME[song.source] + '</span>';
    if (ext) tags += '<span class="tag ' + extCls + '">' + esc(ext.toUpperCase()) + '</span>';
    if (task && task.status === 'done') tags += '<span class="tag done">已下载</span>';
    else if (task && task.status === 'error') tags += '<span class="tag fail-tag">下载失败</span>';
    var cover = song.cover ? '<img src="' + esc(song.cover) + '" loading="lazy" onload="this.className=\'ok\'" onerror="this.style.display=\'none\'">' : '';
    return '<div class="song-card fav-card' + (playing ? ' playing' : '') + '" data-key="' + esc(key) + '">'
      + '<div class="cover">' + cover + '<span class="cover-fb">♪</span></div>'
      + '<div class="song-main">'
      + '<div class="song-title"><span class="eq"><i></i><i></i><i></i></span>' + esc(song.name || '未知歌曲') + '</div>'
      + '<div class="song-sub">' + esc(song.artist || '未知歌手') + ' · 收藏于 ' + esc(fmtRelTime(song.favoritedAt)) + '</div>'
      + '<div class="song-tags">' + tags + '</div>'
      + '</div>'
      + '<div class="hist-side">'
      + '<button class="fav-btn on" data-key="' + esc(key) + '" aria-label="取消收藏">' + ICON_HEART_FILL + '</button>'
      + '<button class="dl-btn' + ds.cls + '" data-key="' + esc(key) + '"' + (ds.pct >= 0 ? ' style="--p:' + ds.pct + '%"' : '') + ' aria-label="下载">' + ds.inner + '</button>'
      + '</div>'
      + '</div>';
  }

  function renderFavoritesPage() {
    var list = prefs.favorites || [];
    var meta = $('favMeta');
    if (meta) meta.textContent = list.length ? ('共 ' + list.length + ' 首 · 最早在前，最新在底部 · 点歌曲立即播放，点爱心可取消收藏') : '';
    var html = '';
    for (var i = 0; i < list.length; i++) html += favCardHtml(list[i]);
    $('favList').innerHTML = html;
    var empty = $('favEmpty');
    if (!list.length) {
      empty.innerHTML = '<div class="empty-art">♥</div><h3>还没有收藏歌曲</h3><p>在「试听」列表点歌曲右侧的爱心<br>即可把喜欢的歌收藏到这里，最新收藏的排在最下面</p>';
    } else {
      empty.innerHTML = '';
    }
    $('btnClearFav').style.display = list.length ? '' : 'none';
  }

  // ==================== 页面切换 ====================
  function switchPage(page) {
    if (state.page === page) {
      if (page === 'search' && state.searchActive) exitSearch();
      return;
    }
    state.page = page;
    var pages = document.querySelectorAll('.page');
    for (var i = 0; i < pages.length; i++) pages[i].classList.toggle('active', pages[i].id === 'page-' + page);
    var items = document.querySelectorAll('.nav-item');
    for (var j = 0; j < items.length; j++) items[j].classList.toggle('active', items[j].getAttribute('data-page') === page);
    if (page === 'search' && state.searchActive) exitSearch();
    if (page === 'history') renderHistoryPage();
    else if (page === 'favorites') renderFavoritesPage();
  }

  // ==================== 事件绑定 ====================
  function bindEvents() {
    // 搜索
    $('btnSearch').addEventListener('click', function () { startSearch($('kw').value); });
    $('kw').addEventListener('keydown', function (e) {
      if (e.keyCode === 13 || e.key === 'Enter') { e.preventDefault(); startSearch($('kw').value); }
    });
    $('kw').addEventListener('input', function () {
      $('btnClearKw').classList.toggle('show', $('kw').value.length > 0);
    });
    $('btnClearKw').addEventListener('click', function () {
      $('kw').value = '';
      $('btnClearKw').classList.remove('show');
      // 清空搜索框：若正处于搜索结果，直接返回首页榜单
      if (state.searchActive) exitSearch();
      else { try { $('kw').focus(); } catch (e) { } }
    });

    // 音源 chips
    $('chips').addEventListener('click', function (e) {
      var chip = e.target.closest ? e.target.closest('.chip') : null;
      if (!chip) return;
      var src = chip.getAttribute('data-src');
      if (state.source === src) return;
      state.source = src;
      renderChips();
      if (state.keyword) startSearch(state.keyword);
    });

    // 结果列表
    $('results').addEventListener('click', function (e) {
      var addBtn = e.target.closest ? e.target.closest('.listen-btn') : null;
      if (addBtn) {
        var s0 = findSong(addBtn.getAttribute('data-key'));
        if (s0) addToListen(s0);
        return;
      }
      var dlBtn = e.target.closest ? e.target.closest('.dl-btn') : null;
      if (dlBtn) {
        var k1 = dlBtn.getAttribute('data-key');
        var s1 = findSong(k1);
        if (s1) handleDownload(s1);
        return;
      }
      var card = e.target.closest ? e.target.closest('.song-card') : null;
      if (!card) return;
      var s2 = findSong(card.getAttribute('data-key'));
      if (s2) handlePlay(s2);
    });

    // 首页热歌榜
    $('btnChartRefresh').addEventListener('click', function () {
      loadCharts(true, true);
    });
    $('chartList').addEventListener('click', function (e) {
      var t = e.target;
      var playAll = t.closest ? t.closest('.chart-playall') : null;
      if (playAll) { playChart(playAll.getAttribute('data-source'), ''); return; }
      var more = t.closest ? t.closest('.chart-more') : null;
      if (more) {
        var msrc = more.getAttribute('data-source');
        state.chartExpanded[msrc] = !state.chartExpanded[msrc];
        renderCharts();
        return;
      }
      var retry = t.closest ? t.closest('.chart-retry') : null;
      if (retry) { loadCharts(true, false); return; }
      var add = t.closest ? t.closest('.chart-listen') : null;
      if (add) {
        var asong = chartSongByKey(add.getAttribute('data-key'));
        if (asong) addToListen(asong);
        return;
      }
      var dl = t.closest ? t.closest('.chart-dl') : null;
      if (dl) {
        var dsong = chartSongByKey(dl.getAttribute('data-key'));
        if (dsong) handleDownload(dsong);
        return;
      }
      var row = t.closest ? t.closest('.chart-row') : null;
      if (!row) return;
      playChart(row.getAttribute('data-source'), row.getAttribute('data-key'));
    });
    $('recentBox').addEventListener('click', function (e) {
      var chip = e.target.closest ? e.target.closest('.hist-chip') : null;
      if (!chip) return;
      var kw = chip.getAttribute('data-kw');
      $('kw').value = kw;
      $('btnClearKw').classList.add('show');
      startSearch(kw);
    });

    // 历史/空状态
    $('emptyState').addEventListener('click', function (e) {
      var chip = e.target.closest ? e.target.closest('.hist-chip') : null;
      if (!chip) return;
      var kw = chip.getAttribute('data-kw');
      $('kw').value = kw;
      $('btnClearKw').classList.add('show');
      startSearch(kw);
    });

    // 底部导航
    $('bottomNav').addEventListener('click', function (e) {
      var item = e.target.closest ? e.target.closest('.nav-item') : null;
      if (!item) return;
      switchPage(item.getAttribute('data-page'));
    });

    // 迷你播放条
    $('miniPlayer').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.mini-btn') : null;
      if (btn) {
        if (btn.id === 'miniPlayBtn') togglePlay();
        else if (btn.id === 'miniNextBtn') nextTrack();
        return;
      }
      openSheet();
    });

    // 播放器
    $('sheetClose').addEventListener('click', closeSheet);
    $('btnPlayBig').addEventListener('click', togglePlay);
    $('btnPrev').addEventListener('click', prevTrack);
    $('btnNext').addEventListener('click', function () { nextTrack(false); });
    $('btnPlayMode').addEventListener('click', cyclePlayMode);
    $('btnSheetFav').addEventListener('click', function () {
      if (!state.current) return;
      var added = toggleFavorite(state.current);
      toast(added ? '已收藏：' + (state.current.name || '') : '已取消收藏');
    });
    $('btnToggleLyric').addEventListener('click', function () {
      setStage(state.stage === 'lyric' ? 'cover' : 'lyric');
    });
    $('btnSheetDl').addEventListener('click', function () {
      if (state.current) handleDownload(state.current);
    });
    // 点击封面 → 切到歌词
    $('coverView').addEventListener('click', function () { setStage('lyric'); });
    // 点击歌词行 → 跳到该行时间点继续播放（实时跟唱）；不再误触切回封面
    $('lyricView').addEventListener('click', function (e) {
      var line = e.target.closest ? e.target.closest('.lyric-line') : null;
      if (!line) return;
      var i = Number(line.getAttribute('data-i'));
      var item = state.lrcLines[i];
      if (!item) return;
      var ms = Math.max(0, Math.round(item.t * 1000));
      if (state.player.dur > 0) ms = Math.min(ms, state.player.dur - 1);
      state.lyricUserAway = false;
      state.lyricUserScrollAt = 0;
      state.lastLyricIdx = -2;
      state.player.pos = ms;
      updatePlayerUI();
      nativeCall('seek', { ms: ms }).catch(function () { });
      updateLyricAt(ms);
      scrollActiveLyric(true);
      hideLyricNow();
    });
    $('btnLyricNow').addEventListener('click', function (e) {
      e.stopPropagation();
      backToCurrentLyric();
    });
    // 手动拖动歌词：暂停自动跟随并提示「回到当前歌词」
    var lrcTouchY = 0;
    $('lyricBox').addEventListener('touchstart', function (e) {
      if (e.touches && e.touches.length) lrcTouchY = e.touches[0].clientY;
    }, { passive: true });
    $('lyricBox').addEventListener('touchmove', function (e) {
      if (g.active && g.lrc) return; // 歌词区的滑动正被收起手势跟踪
      if (!e.touches || !e.touches.length) return;
      if (Math.abs(e.touches[0].clientY - lrcTouchY) > 8) markLyricUserScroll();
    }, { passive: true });
    $('lyricBox').addEventListener('wheel', function () { markLyricUserScroll(); }, { passive: true });
    var seek = $('seekBar');
    seek.addEventListener('input', function () {
      state.sheetDrag = true;
      var pct = Number(seek.value) / 10;
      seek.style.setProperty('--p', pct + '%');
      $('curTime').textContent = fmtTime(state.player.dur * pct / 100000);
    });
    seek.addEventListener('change', function () {
      var pct = Number(seek.value) / 10;
      var ms = Math.round(state.player.dur * pct / 100);
      state.sheetDrag = false;
      state.player.pos = ms;
      nativeCall('seek', { ms: ms }).catch(function () { });
    });

    // 试听列表（播放历史）
    $('historyList').addEventListener('click', function (e) {
      var favBtn = e.target.closest ? e.target.closest('.fav-btn') : null;
      if (favBtn) {
        var fs = historySongByKey(favBtn.getAttribute('data-key'));
        if (fs) {
          var added = toggleFavorite(fs);
          toast(added ? '已收藏：' + (fs.name || '') : '已取消收藏');
        }
        return;
      }
      var del = e.target.closest ? e.target.closest('.hist-del') : null;
      if (del) { removeHistoryItem(del.getAttribute('data-key')); return; }
      var shareBtn = e.target.closest ? e.target.closest('.hist-share') : null;
      if (shareBtn) { shareSongByKey(shareBtn.getAttribute('data-key')); return; }
      var dlBtn = e.target.closest ? e.target.closest('.dl-btn') : null;
      if (dlBtn) {
        var hs = historySongByKey(dlBtn.getAttribute('data-key'));
        if (hs) handleDownload(hs);
        return;
      }
      var card = e.target.closest ? e.target.closest('.song-card') : null;
      if (!card) return;
      var key = card.getAttribute('data-key');
      var list = (prefs.playHistory || []).slice();
      var qi = -1;
      for (var i = 0; i < list.length; i++) if ((list[i].source + '|' + list[i].id) === key) { qi = i; break; }
      if (qi < 0) return;
      // 以试听列表作为播放队列，点哪首播哪首
      state.queue = list.map(function (x) {
        return {
          source: x.source, id: x.id, name: x.name, artist: x.artist, album: x.album,
          duration: x.duration, ext: x.ext, cover: x.cover, sizeBytes: x.sizeBytes, sizeText: x.sizeText, url: ''
        };
      });
      playAt(qi);
    });
    $('btnClearHistory').addEventListener('click', clearPlayHistory);

    // 收藏列表
    $('favList').addEventListener('click', function (e) {
      var favBtn = e.target.closest ? e.target.closest('.fav-btn') : null;
      if (favBtn) {
        var fs = favSongByKey(favBtn.getAttribute('data-key'));
        if (fs) {
          toggleFavorite(fs);
          toast('已取消收藏');
        }
        return;
      }
      var dlBtn = e.target.closest ? e.target.closest('.dl-btn') : null;
      if (dlBtn) {
        var ds = favSongByKey(dlBtn.getAttribute('data-key'));
        if (ds) handleDownload(ds);
        return;
      }
      var card = e.target.closest ? e.target.closest('.song-card') : null;
      if (!card) return;
      var key = card.getAttribute('data-key');
      var list = (prefs.favorites || []).slice();
      var qi = -1;
      for (var i = 0; i < list.length; i++) if ((list[i].source + '|' + list[i].id) === key) { qi = i; break; }
      if (qi < 0) return;
      // 以收藏列表作为播放队列，点哪首播哪首
      state.queue = list.map(favSong);
      playAt(qi);
    });
    $('btnClearFav').addEventListener('click', clearFavorites);

    // 下载管理面板
    $('btnDownloads').addEventListener('click', openDownloads);
    $('dlClose').addEventListener('click', closeDownloads);
    $('dlMask').addEventListener('click', closeDownloads);
    $('dlBody').addEventListener('click', function (e) {
      var row = e.target.closest ? e.target.closest('.dl-row') : null;
      if (!row) return;
      var op = e.target.closest ? e.target.closest('.dl-op') : null;
      var act = op ? op.getAttribute('data-act') : 'play';
      var t = dlTaskById(Number(row.getAttribute('data-id')));
      if (act === 'cancel') {
        if (!t) return;
        nativeCall('cancelDownload', { id: t.id }).then(function () {
          toast('已取消下载：' + (t.name || ''));
        }).catch(function (err) { toast((err && err.message) || '取消失败'); });
        return;
      }
      if (act === 'share') { if (t) shareTask(t); return; }
      if (act === 'retry') { retryDownload(t); return; }
      if (act === 'remove') { removeDownloadRecord(t); return; }
      // 点整行 / 点播放：播放已下载歌曲
      if (t && t.status === 'done' && playDownloaded(t.id)) closeDownloads();
    });

    // 设置页
    $('segLimit').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      savePrefs({ searchLimit: Number(b.getAttribute('data-v')) });
      toast('每源结果数：' + prefs.searchLimit);
    });
    $('segSource').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      var v = b.getAttribute('data-v');
      savePrefs({ defaultSource: v });
      state.source = v;
      renderChips();
      toast('默认音源：' + (v === 'all' ? '全部' : SRC_NAME[v]));
    });
    $('swatches').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.swatch') : null;
      if (!b) return;
      savePrefs({ accent: b.getAttribute('data-v') });
    });
    $('rowAutoDownload').addEventListener('click', function () {
      var next = !autoDownloadOn();
      savePrefs({ autoDownload: next });
      toast(next ? '已开启边听边下载：播放时自动保存到本地' : '已关闭边听边下载');
    });

    // 「正在播放」页面：手指下滑收起页面（不必点左上角收起按钮）
    //   封面页 / 顶栏 / 歌词停在顶部：往下一拖就收起
    //   歌词没停在顶部：快速往下一甩 = 收起；慢慢拖动 = 滚动歌词
    var g = { active: false, lock: false, flick: false, lrc: false, moved: false, startY: 0, startX: 0, t0: 0, dy: 0 };
    var sheetEl = $('playerSheet');
    sheetEl.addEventListener('touchstart', function (e) {
      g.active = false;
      if (!state.sheetOpen || !e.touches || !e.touches.length) return;
      var t = e.target;
      // 按钮与进度条上的触摸不算手势
      if (t && t.closest && t.closest('button, input, a')) return;
      g.active = true; g.lock = false; g.flick = false; g.moved = false; g.dy = 0;
      g.startY = e.touches[0].clientY; g.startX = e.touches[0].clientX; g.t0 = Date.now();
      var lb = $('lyricBox');
      g.lrc = !!(state.stage === 'lyric' && lb && lb.scrollTop > 0 && lb.contains(t));
    }, { passive: true });
    sheetEl.addEventListener('touchmove', function (e) {
      if (!g.active || !e.touches || !e.touches.length) return;
      var y = e.touches[0].clientY, x = e.touches[0].clientX, now = Date.now();
      var dy = y - g.startY;
      var dx = x - g.startX;
      if (!g.lock) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > dy) { g.active = false; return; } // 横向滑动：不是收起手势
        if (g.lrc) {
          if (!g.moved && now - g.t0 > 150) { // 先按住不动再滑：以开始滑动的位置为起点
            g.t0 = now; g.startY = y; g.moved = true;
            if (e.cancelable) e.preventDefault();
            return;
          }
          g.moved = true;
          if (dy <= 0) { g.active = false; return; } // 向上：滚动歌词
          var el = now - g.t0;
          if (dy < 28 && el < 80) { if (e.cancelable) e.preventDefault(); return; } // 先握住不滚动，判断快慢
          if (dy / Math.max(1, el) < 0.6) { g.active = false; return; } // 慢拖：交还给歌词滚动
          g.flick = true;
        } else {
          if (dy <= 10) return; // 还没明确向下
        }
        g.lock = true;
        sheetEl.style.transition = 'none';
      }
      if (e.cancelable) e.preventDefault();
      g.dy = dy;
      sheetEl.style.transform = 'translateY(' + Math.max(0, dy) + 'px)';
    }, { passive: false });
    function sheetGestureEnd() {
      if (!g.active) return;
      g.active = false;
      if (!g.lock) return;
      sheetEl.style.transition = '';
      sheetEl.style.transform = '';
      var v = g.dy / Math.max(1, Date.now() - g.t0);
      // 拉下超过 110px，或拉下 60px 以上且是快速一甩，就收起；否则弹回
      // 歌词页识别出的「一甩」只需 40px 即收起
      if (g.dy > 110 || (g.dy > 60 && v > 0.6) || (g.flick && g.dy > 40)) closeSheet();
    }
    sheetEl.addEventListener('touchend', sheetGestureEnd);
    sheetEl.addEventListener('touchcancel', sheetGestureEnd);
  }

  // ==================== 启动 ====================
  // 旧版本把最新记录插在数组开头；升级后只反转一次并写入标记，之后新增统一追加到末尾。
  // 同时归一化搜索历史，最后合并成一次 setPrefs，避免并发写入互相覆盖。
  function normalizePrefsForBoot() {
    var patch = {};
    if (prefs.listOrder !== LIST_ORDER) {
      if (prefs.playHistory && prefs.playHistory.length) {
        var ph = prefs.playHistory.slice().reverse();
        if (ph.length > 100) ph = ph.slice(ph.length - 100);
        prefs.playHistory = ph;
        patch.playHistory = ph;
      }
      if (prefs.favorites && prefs.favorites.length) {
        var fv = prefs.favorites.slice().reverse();
        if (fv.length > 300) fv = fv.slice(fv.length - 300);
        prefs.favorites = fv;
        patch.favorites = fv;
      }
      prefs.listOrder = LIST_ORDER;
      patch.listOrder = LIST_ORDER;
    }
    var normHist = normalizeHistory(prefs.searchHistory);
    if (JSON.stringify(normHist) !== JSON.stringify(prefs.searchHistory || [])) {
      prefs.searchHistory = normHist;
      patch.searchHistory = normHist;
    }
    if (Object.keys(patch).length) savePrefs(patch);
  }

  function boot() {
    bindEvents();
    renderChips();
    renderStatus();
    renderResults();
    renderHistoryPage();
    nativeCall('init').then(function (d) {
      if (d && d.prefs) {
        for (var k in d.prefs) if (d.prefs.hasOwnProperty(k)) prefs[k] = d.prefs[k];
      }
      if (!prefs.playHistory || !prefs.playHistory.length) prefs.playHistory = prefs.playHistory || [];
      if (!prefs.favorites || !prefs.favorites.length) prefs.favorites = prefs.favorites || [];
      normalizePrefsForBoot();
      var sv = $('setSaveDir');
      if (sv && d && d.saveDir) sv.textContent = d.saveDir.split('/').join(' / ');
      var sh = $('setSaveHint');
      if (sh && d && d.saveHint) sh.textContent = d.saveHint;
      if ($('aboutVer') && d && d.version) $('aboutVer').textContent = 'Android 重制版 · v' + d.version;
      state.source = prefs.defaultSource || 'all';
      applyPrefs();
      renderChips();
      renderResults();
      renderHistoryPage();
      renderFavoritesPage();
      renderRecent();
    }).catch(function () {
      applyPrefs();
      renderHistoryPage();
      renderFavoritesPage();
      renderRecent();
    });
    nativeCall('downloads').then(function (list) {
      onDownloadsEvent(list || []);
    }).catch(function () { });
    renderRecent();
    loadCharts(false);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
