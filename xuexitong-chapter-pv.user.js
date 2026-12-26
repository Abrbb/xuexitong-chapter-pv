// ==UserScript==
// @name         学习通 · 章节学习次数冲量面板（目标 300）
// @namespace    https://mooc1.chaoxing.com/
// @version      3.9
// @description  右下角悬浮面板显示章节学习次数 / 目标 / 进度条 / 章节进度 / 预计剩余时间，带开始、暂停、继续、停止；逐章整页进入任务点并静音起播视频，停留默认 35 秒计 1 次（停留时长可调，次数不增长时可调高试试），循环到目标自动停；自动刷新 enc、识别校验失败页、向本机 127.0.0.1:8765 上报运行状态；左下角小红标证明脚本已注入
// @author       征
// @match        *://mooc1.chaoxing.com/mycourse/studentstudy*
// @match        *://mooc1.chaoxing.com/mooc-ans/visit/stucoursemiddle*
// @match        *://mooc1.chaoxing.com/mooc-ans/knowledge/cards*
// @match        *://mooc2-ans.chaoxing.com/mooc2-ans/mycourse/*
// @match        *://mooc2-ans.chaoxing.com/mooc2-ans/visit/*
// @match        *://mooc2-ans.chaoxing.com/mooc2-ans/knowledge/*
// @match        *://mooc1-1.chaoxing.com/mycourse/studentstudy*
// @match        *://mooc1-2.chaoxing.com/mycourse/studentstudy*
// @match        *://mooc1-3.chaoxing.com/mycourse/studentstudy*
// @match        *://mooc2-ans.chaoxing.com/mooc2-ans/mycourse/studentcourse*
// @grant        GM_xmlhttpRequest
// @connect      mooc2-ans.chaoxing.com
// @connect      mooc1.chaoxing.com
// @connect      stat2-ans.chaoxing.com
// @connect      127.0.0.1
// @run-at       document-idle
// @noframes
// ==/UserScript==

// ============================================================================
//  README · 学习通「章节学习次数」冲量面板  v3.9
// ============================================================================
//
//  【它做什么】
//    在学习通课程页右下角挂一个小面板，显示：章节学习次数 / 目标 300、进度条、
//    今日增加次数、正在跑第几章、运行状态（运行中 / 已暂停 / 出错）。
//    自动逐章整页进入任务点、静音起播、每章停留 35 秒（计 1 次），循环刷到 300
//    自动停止；全程可暂停 / 继续 / 停止。
//
//  【装在哪】
//    Edge：装好篡改猴 → 打开本 .user.js → 安装。
//    Chrome 138 及以上：先到 chrome://extensions → 篡改猴「详情」→ 打开
//      「允许用户脚本」(Allow User Scripts)，否则脚本一律不执行、面板永远不出现。
//    装完到篡改猴「已安装脚本」确认本脚本是「已启用」，且没有同名重复条目。
//
//  【怎么用】
//    1. 打开带 cpi / enc 的课程页面（下面任一种都会出面板）：
//       mooc2-ans.chaoxing.com/mooc2-ans/mycourse/stu?courseid=..&clazzid=..&cpi=..&enc=..
//       mooc1.chaoxing.com/mycourse/studentstudy?chapterId=..&courseId=..&clazzid=..&cpi=..&enc=..
//    2. 面板出来后点「开始」，脚本自己整页跳到第 1 章任务点开刷。
//    3. 想停点「暂停」（刷完当前章停住）/「继续」放行 /「停止」收工。
//    ⚠ URL 里没有 cpi 的页面拿不到数据（比如不带参数的课程列表），面板会显示「--」。
//
//  【面板上的东西】
//    225 / 300       已刷次数 / 目标；「--」= 还没取到（接口慢或被拦）
//    进度条           225/300 的完成百分比
//    今日 +62         今天已增加次数，是判断"还在不在计数"最灵敏的信号
//    第 1 轮 6/47     当前第几轮 / 本轮第几章（全课共 47 章）
//    预计还需 2 小时 13 分（剩 75 次 · 约 1.4 次/分）· 约 18:40 结束
//                    按最近实际的上涨速率推算还要多久，以及大概几点能到 300
//                    （3.9 新增；速率取自每次读统计的采样点，跨页面刷新也能续算）
//    运行中 / 已暂停  当前状态
//    [开始][暂停][继续][停止]   主控按钮
//    ⚙               设置：改目标次数、单章停留秒数、重新获取 enc
//    拖右下角         调面板宽度；拖标题栏换位置；点「—」收起
//
//  【URL 参数（可手拼，脚本也会自己维护）】
//    pvauto=1       打开页面就自动开始
//    pvidx=6        从第 7 章开始（下标 0 起）
//    pvcycle=1      第几轮
//    pvdwell=35     单章停留秒数（别低于 30，太低容易被判无效不计次）
//    pvtarget=300   目标次数
//    学习通跳转时会吞掉这些参数，脚本用 localStorage 兜底记住进度，
//    所以中途手动刷新页面不会从头刷。
//
//  【计数原理 / 注意】
//    · 一次「章节学习次数」= 进入某章任务点并有播放行为，本脚本按停留 35 秒算 1 次。
//    · 同一章反复进不一定重复计数，因此按章轮转，一轮刷完回到第 1 章再来一轮。
//    · 35 秒 × 47 章 ≈ 28 分钟一轮 ≈ 47 次；0 → 300 约 6~7 轮、3~4 小时。
//    · 接口返回的 total 有分钟级缓存会滞后，看「今日 +N」涨没涨比看 total 准。
//    · 只用于自己已登录的账号，停留秒数别调到 30 以下。
//
//  【时长可以调｜次数不涨就把它调高】
//    · 单章停留时长是**可以调整**的：点面板「⚙」改「每章停留」秒数（5~90），
//      也可以用 URL 参数 pvdwell=45；默认 35 秒。
//    · 如果刷了一阵发现「今日 +N」不涨、面板次数也不动，说明这一章被判无效、
//      没计入次数 —— 这时先把停留时长调高再试：45 秒 → 60 秒 → 75 秒，
//      调完刷两三个章回来看今日次数有没有涨。
//    · 反过来，调到 30 秒以下很容易不计次，白刷一轮还看不出来；
//      时长调高只是变慢，不会刷坏，宁可慢点也别刷空。
//
//  【不显示面板？按顺序查】
//    1. 看屏幕左下角有没有红色小块「PV 3.9 已注入」：
//       有 → 脚本在跑，是页面不匹配或取数据失败（面板会写原因）；
//       没有 → 脚本根本没被注入，看第 2 步。
//    2. 篡改猴「已安装脚本」里本脚本是否「已启用」、是否有同名重复条目（只启用一个）。
//    3. Chrome 138+ 的「允许用户脚本」是否已开；浏览器是否开了「开发者模式」。
//    4. 当前页域名是否在脚本 @match 列表里（必须是 chaoxing.com 的课程 / 任务点页）。
//    5. 面板可能跑到屏幕外：清掉 localStorage 里的 pv_pos、pv_w 再刷新即回默认位置。
//
//  【可选：本机上报】
//    本机若起了 node serve.mjs（127.0.0.1:8765），脚本会把 boot / step / dwell /
//    stat 等事件 GET 到 /log，用来证明"真的在跑"；没起服务不影响刷课，只是少份日志。
//
//  【版本】
//    3.9  面板新增「预计还需多久 / 剩几次 / 速率 / 预计几点结束」；注释补「时长可调、次数不涨就调高」
//    3.8  加注入自证红标、全量 try/catch、安全 localStorage、@match 扩到 10 条
//    3.7  报错页自动重取 enc 自救；上报带事件类型
//    3.6  接口调用加超时，避免卡死
//    3.5  加本机 beacon 上报
//    3.4  加 enc 刷新与会话兜底
//    3.3  首版：整页跳转逐章停留 35 秒 + 浮动面板
//
// ============================================================================

(function () {
  'use strict';
  if (window.top !== window.self) return;

  /* ---------- 注入自证小标：脚本一被注入就会在左下角出现 ---------- */
  const BADGE = (function () {
    function node() {
      let d = document.getElementById('pv-badge');
      if (!d) {
        try {
          d = document.createElement('div');
          d.id = 'pv-badge';
          d.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483647;background:#c62828;color:#fff;padding:3px 7px;border-radius:4px;font:12px/1.4 -apple-system,"Microsoft YaHei",sans-serif;max-width:46vw;white-space:normal;box-shadow:0 2px 8px rgba(0,0,0,.25)';
          (document.body || document.documentElement).appendChild(d);
        } catch (e) { d = null; }
      }
      return d;
    }
    return function (txt, color) {
      try {
        const d = node();
        if (!d) return;
        if (!txt) { d.remove(); return; }
        d.textContent = txt;
        if (color) d.style.background = color;
      } catch (e) {}
    };
  })();
  BADGE('PV 3.9 已注入 · 正在加载…', '#c62828');

  const qs = new URLSearchParams(location.search);
  /* 顶层 localStorage 在个别浏览器配置下会抛错，统一包一层 */
  const lsStr = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsNum = (k, d) => {
    const v = lsStr(k);
    const n = v === null || v === '' ? NaN : Number(v);
    return Number.isFinite(n) ? n : d;
  };
  const num = (k, d) => {
    const v = qs.get(k);
    const n = v === null ? NaN : Number(v);
    return Number.isFinite(n) ? n : d;
  };
  try {
  const CFG = {
    courseid: qs.get('courseid') || qs.get('courseId') || '',
    clazzid: qs.get('clazzid') || qs.get('classId') || '',
    cpi: qs.get('cpi') || '',
    enc: qs.get('enc') || qs.get('pvenc') || '',
    chapterId: qs.get('chapterId') || '',
  };

  /* localStorage 兜底：学习通跳转时可能吞掉 URL 参数，靠它记住跑到第几章 */
  const LS = {
    get(k, d) {
      try {
        const v = localStorage.getItem('pv_' + k);
        return v === null ? d : JSON.parse(v);
      } catch (e) { return d; }
    },
    set(k, v) { try { localStorage.setItem('pv_' + k, JSON.stringify(v)); } catch (e) {} },
  };
  const sameCourse = !CFG.courseid || !LS.get('course', '') || LS.get('course', '') === CFG.courseid;

  /* 会话兜底：cpi / enc 会随登录会话变化，URL 里没有时用上次真实页面上见到的（6 小时内） */
  const SESS_TTL = 6 * 3600 * 1000;
  function saveSess() {
    if (!CFG.courseid || !CFG.cpi) return;
    const old = LS.get('sess', null);
    const keepEnc = old && old.courseid === CFG.courseid && old.cpi === CFG.cpi ? (old.enc || '') : '';
    LS.set('sess', { courseid: CFG.courseid, cpi: CFG.cpi, enc: S.goodEnc || CFG.enc || keepEnc, ts: Date.now() });
  }
  (function restoreSess() {
    const s = LS.get('sess', null);
    if (!s || !s.courseid || (CFG.courseid && s.courseid !== CFG.courseid)) return;
    if (!CFG.courseid) CFG.courseid = s.courseid;
    if (!CFG.cpi && s.cpi && Date.now() - (s.ts || 0) < SESS_TTL) CFG.cpi = s.cpi;
    if (!CFG.enc && s.enc && Date.now() - (s.ts || 0) < SESS_TTL) CFG.enc = s.enc;
  })();

  const S = {
    auto: qs.get('pvauto') === '1' || (LS.get('auto', false) === true && sameCourse),
    idx: num('pvidx', LS.get('idx', 0)),
    cycle: num('pvcycle', LS.get('cycle', 1)),
    target: num('pvtarget', lsNum('pv_target', 300)),
    dwell: num('pvdwell', lsNum('pv_dwell', 35)),
    total: 0,
    today: 0,
    rate: 0,
    samples: [],
    state: 'idle',
    goodEnc: '',
    chapters: [],
    logLines: [],
  };
  S.state = S.auto ? 'running' : (lsStr('pv_state') || 'idle');
  if (CFG.cpi) saveSess();

  /* ETA 采样点（跨页持久化）：每个「次数」变化点记一条 {t,total}，用于算真实上涨速率 */
  S.samples = (function () {
    const a = LS.get('samples', []);
    return Array.isArray(a) ? a.filter((x) => x && typeof x.t === 'number' && typeof x.total === 'number') : [];
  })();
  S.rate = Number(LS.get('rate', 0)) || 0;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  /* 给任意 promise 加硬超时，避免网络请求卡住整条流程 */
  function withTimeout(p, ms, label) {
    let tid = null;
    const guard = new Promise((_, rej) => {
      tid = setTimeout(() => rej(new Error((label || '请求') + '超过 ' + Math.round(ms / 1000) + ' 秒')), ms);
    });
    return Promise.race([p, guard]).finally(() => { if (tid) clearTimeout(tid); });
  }
  const hhmmss = () => new Date().toLocaleTimeString('zh-CN', { hour12: false });

  function log(msg) {
    S.logLines.push(`[${hhmmss()}] ${msg}`);
    if (S.logLines.length > 40) S.logLines.shift();
    render();
  }
  function setState(st) {
    S.state = st;
    try { localStorage.setItem('pv_state', st); } catch (e) {}
    render();
  }

  function gm(opts) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({ timeout: 20000, ...opts, onload: resolve, onerror: reject, ontimeout: reject });
    });
  }

  /* 向本机小服务（127.0.0.1:8765）上报运行状态，便于外部确认脚本是否真的在跑 */
  function beacon(ev, data) {
    try {
      const q = new URLSearchParams(Object.assign({ ev, url: String(location.href).slice(0, 260) }, data || {}));
      gm({ method: 'GET', url: 'http://127.0.0.1:8765/log?' + q.toString() }).catch(() => {});
    } catch (e) {}
  }

  /* ---------- 章节列表 + enc 刷新 ---------- */
  async function fetchCourse() {
    if (!CFG.courseid || !CFG.clazzid || !CFG.cpi) throw new Error('缺 cpi：请从学习通首页重新进入课程');
    const url = `https://mooc2-ans.chaoxing.com/mooc2-ans/mycourse/studentcourse?courseid=${CFG.courseid}&clazzid=${CFG.clazzid}&cpi=${CFG.cpi}`;
    const r = await withTimeout(gm({ method: 'GET', url }), 12000, '课程接口');
    const html = r.responseText || '';
    const enc = (html.match(/var\s+enc\s*=\s*"([a-f0-9]{16,})"/i) || [])[1]
      || (html.match(/[?&]enc=([a-f0-9]{16,})/i) || [])[1] || '';
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const list = [...doc.querySelectorAll('.chapter_item')]
      .map((el2) => {
        const n = ((el2.querySelector('.catalog_sbar') || {}).textContent || '').trim();
        const inp = el2.querySelector('input[type=checkbox]');
        return { id: inp ? inp.value : '', num: n };
      })
      .filter((x) => /^\d+(\.\d+)+/.test(x.num) && /^\d{6,}$/.test(x.id));
    if (!list.length && !enc) throw new Error('接口没返回 enc：cpi 可能已过期，请回首页重进课程');
    if (enc) { CFG.enc = enc; S.goodEnc = enc; }
    if (list.length) S.chapters = list;
    try {
      localStorage.setItem('pv_chapters', JSON.stringify({ cpi: CFG.cpi, enc: CFG.enc || '', list: S.chapters }));
    } catch (e) {}
    saveSess();
    return { enc, list };
  }

  async function ensureChapters(force) {
    if (S.chapters.length && CFG.enc && !force) return S.chapters;
    if (!force) {
      try {
        const cached = JSON.parse(localStorage.getItem('pv_chapters') || 'null');
        // 只信任同一 cpi（同一会话）下缓存下来的章节与 enc
        if (cached && cached.list && cached.list.length && (!cached.cpi || cached.cpi === CFG.cpi)) {
          S.chapters = cached.list;
          if (!CFG.enc && cached.enc && cached.cpi && cached.cpi === CFG.cpi) CFG.enc = cached.enc;
          if (CFG.enc) return S.chapters;
        }
      } catch (e) {}
    }
    await fetchCourse();
    if (!S.chapters.length) throw new Error('没取到章节，确认已登录');
    return S.chapters;
  }

  async function ensureEnc() {
    if (CFG.enc) return CFG.enc;
    await fetchCourse();
    if (!CFG.enc) throw new Error('拿不到有效 enc，请回首页重新进入课程');
    return CFG.enc;
  }


  /* ---------- 读次数 ---------- */
  async function readStat() {
    const d = new Date();
    const body = new URLSearchParams({
      clazzid: CFG.clazzid, courseid: CFG.courseid, cpi: CFG.cpi, ut: 's',
      year: String(d.getFullYear()), month: String(d.getMonth() + 1).padStart(2, '0'),
    }).toString();
    const r = await gm({
      method: 'POST',
      url: 'https://stat2-ans.chaoxing.com/study-pv/chart',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      data: body,
    });
    const j = JSON.parse(r.responseText);
    if (typeof j.total !== 'number') throw new Error('统计返回异常');
    S.total = j.total;
    const day = d.getDate();
    S.today = Array.isArray(j.count) ? (j.count[day - 1] ?? j.count[j.count.length - 1] ?? 0) : 0;
    recordSample(S.total);
    render();
    return j.total;
  }

  async function readStatSafe() {
    try {
      const t = await withTimeout(readStat(), 9000, '统计请求');
      beacon('stat', { total: S.total, today: S.today });
      return t;
    } catch (e) {
      log('读取统计失败：' + ((e && e.message) || e));
      beacon('stat_fail', { msg: String((e && e.message) || e).slice(0, 100) });
      return null;
    }
  }

  /* ---------- 识别学习通的报错页 ---------- */
  function pageErrs() {
    let t = '';
    try { t = ((document.body && document.body.innerText) || '').slice(0, 800); } catch (e) { return ''; }
    if (/enc\s*校验失败|校验失败/.test(t)) return 'enc 校验失败（登录会话变了）';
    if (/无效的参数/.test(t)) return '无效的参数（cpi 过期）';
    if (/请重新登录|登录已失效|未登录/.test(t)) return '登录已失效，请重新登录';
    return '';
  }

  /* ---------- 起播视频 + 停留 ---------- */
  async function playAndDwell(dwellMs) {
    let played = false;
    const findVideo = (doc, depth) => {
      if (!doc || depth > 3) return null;
      const own = doc.querySelector('video');
      if (own) return own;
      for (const fr of doc.querySelectorAll('iframe')) {
        let sub = null;
        try { sub = fr.contentDocument; } catch (e) { continue; }
        if (!sub) continue;
        const r = findVideo(sub, depth + 1);
        if (r) return r;
      }
      return null;
    };
    try {
      let v = null;
      for (let k = 0; k < 24 && !v; k++) {
        v = findVideo(document, 0);
        if (!v) await sleep(500);
      }
      if (v) {
        v.muted = true;
        v.volume = 0;
        v.autoplay = true;
        await v.play().catch(() => {});
        played = !v.paused;
        // 有些播放器需要点一下播放按钮
        if (!played) {
          const btn = document.querySelector('.vjs-big-play-button, .xgplayer-start, .prism-big-play-btn');
          if (btn) { try { btn.click(); } catch (e) {} }
          await sleep(600);
          played = !v.paused;
        }
      }
    } catch (e) {}
    const t0 = Date.now();
    while (Date.now() - t0 < dwellMs) {
      if (!S.auto) break;
      await sleep(400);
    }
    return played;
  }

  /* ---------- 跳到第 i 章（带状态参数，整页跳转） ---------- */
  function chapterUrl(i, auto) {
    const ch = S.chapters[i];
    if (!ch) return null;
    const p = new URLSearchParams({
      chapterId: ch.id,
      courseId: CFG.courseid,
      clazzid: CFG.clazzid,
      cpi: CFG.cpi,
      enc: S.goodEnc || CFG.enc,
      mooc2: '1', hidetype: '0', fanyaVersion: '0',
      pvauto: auto ? '1' : '0',
      pvidx: String(i),
      pvcycle: String(S.cycle),
      pvdwell: String(S.dwell),
      pvtarget: String(S.target),
    });
    return 'https://mooc1.chaoxing.com/mycourse/studentstudy?' + p.toString();
  }
  async function goChapter(i) {
    if (!S.chapters[i]) { S.auto = false; setState('error'); log('章节索引越界'); return; }
    try {
      if (!CFG.enc) await ensureEnc();
    } catch (e) {
      S.auto = false; setState('error');
      log('enc 拿不到：' + ((e && e.message) || e));
      return;
    }
    const u = chapterUrl(i, true);
    LS.set('idx', i);
    LS.set('cycle', S.cycle);
    beacon('go', { i: i, ch: (S.chapters[i] || {}).num || '' });
    location.href = u;
  }

  /* ---------- 自动流程 ---------- */
  async function autoStep() {
    if (!S.auto) return;
    if (!CFG.courseid || !CFG.clazzid) { S.auto = false; setState('error'); log('缺课程参数'); return; }
    setState('running');
    beacon('step', { idx: S.idx, ch: CFG.chapterId || '' });
    try {
      await ensureChapters();
      render();
      if (!CFG.chapterId) { goChapter(S.idx); return; }
      const bad = pageErrs();
      if (bad) {
        S.auto = false;
        LS.set('auto', false);
        setState('error');
        log('页面报错：' + bad + ' → 已暂停，请从首页重进课程');
        return;
      }
      const played = await playAndDwell(S.dwell * 1000 + Math.random() * 1200);
      beacon('dwell', { idx: S.idx, played: played ? 1 : 0 });
      if (!S.auto) return;
      S.idx += 1;
      if (S.idx >= S.chapters.length) { S.cycle += 1; S.idx = 0; }
      let t = S.total;
      const tt = await readStatSafe();
      if (tt !== null) t = tt;
      log(`第 ${S.cycle} 轮 · 已跑 ${S.idx === 0 ? S.chapters.length : S.idx}/${S.chapters.length} 章 · ${played ? '起播成功' : '未起播'} → ${t} 次`);
      beacon('chapter', { idx: S.idx, played: played ? 1 : 0, total: t, today: S.today || 0 });
      if (played) { try { localStorage.setItem('pv_encfix', '0'); } catch (e) {} }
      if (t >= S.target) {
        S.auto = false;
        setState('done');
        log(`已达标 ${t}/${S.target}`);
        stripAuto();
        return;
      }
      if (!S.auto) return;
      goChapter(S.idx);
    } catch (e) {
      S.auto = false;
      setState('error');
      log('出错：' + ((e && e.message) || e));
      beacon('err', { msg: String((e && e.message) || e).slice(0, 140) });
    }
  }

  // 去掉 URL 里的自动标记，避免刷新后自动又跑起来
  function stripAuto() {
    try {
      const u = new URL(location.href);
      ['pvauto', 'pvidx', 'pvcycle'].forEach((k) => u.searchParams.delete(k));
      history.replaceState(null, '', u.toString());
    } catch (e) {}
  }

  /* ---------- 预计剩余时间（ETA） ---------- */
  /* 记录一个采样点并更新速率；速率单位：次/秒 */
  function recordSample(total) {
    if (typeof total !== 'number' || !Number.isFinite(total)) return;
    const now = Date.now();
    const arr = (S.samples || []).filter((s) => now - s.t < 3 * 3600 * 1000);
    const last = arr[arr.length - 1];
    if (!last || total !== last.total) {
      arr.push({ t: now, total });
      if (arr.length > 40) arr.splice(0, arr.length - 40);
      S.samples = arr;
      LS.set('samples', arr);
    }
    /* 用最近最多 12 个点、且时间跨度 ≥60 秒的两端算速率 */
    let a = null, b = null;
    for (let i = arr.length - 1; i >= 0 && i >= arr.length - 12; i--) {
      if (!b) b = arr[i];
      a = arr[i];
      if (b.t - a.t >= 60000) break;
    }
    if (a && b && b.t > a.t) {
      const perSec = (b.total - a.total) / ((b.t - a.t) / 1000);
      if (perSec > 0) {
        S.rate = perSec;
        LS.set('rate', perSec);
      }
    }
  }

  /* 还要多少秒：优先用真实速率，没有速率就按「每章约 1 次」估 */
  function etaSeconds() {
    const left = Math.max(0, (Number(S.target) || 0) - (S.total || 0));
    if (left <= 0) return 0;
    if (S.rate > 0) return left / S.rate;
    const per = Math.max(10, (Number(S.dwell) || 35) + 10);
    return left * per;
  }

  function fmtDur(sec) {
    sec = Math.max(0, Math.round(sec));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return h + ' 小时 ' + m + ' 分';
    if (m > 0) return m + ' 分 ' + s + ' 秒';
    return s + ' 秒';
  }

  function fmtClock(ts) {
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, '0');
    const today = new Date();
    const hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (d.toDateString() === today.toDateString()) return hm;
    const tmr = new Date(today.getTime() + 86400000);
    if (d.toDateString() === tmr.toDateString()) return '明天 ' + hm;
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hm;
  }

  function renderEta() {
    if (!el.eta) return;
    const target = Number(S.target) || 0;
    if (target && (S.total || 0) >= target) {
      el.eta.textContent = '已完成 · 不用再刷了';
      el.eta.style.color = '#7ee0a8';
      return;
    }
    el.eta.style.color = '#8ab4f8';
    if (!S.total) { el.eta.textContent = '预计 --（还没取到次数）'; return; }
    const left = Math.max(0, target - (S.total || 0));
    const sec = etaSeconds();
    const speed = S.rate > 0 ? ' · 约 ' + (S.rate * 60).toFixed(1) + ' 次/分' : '';
    let tail = '';
    if (S.state === 'running') tail = ' · 约 ' + fmtClock(Date.now() + sec * 1000) + ' 结束';
    else if (S.state === 'paused') tail = ' · 暂停中';
    el.eta.textContent = '预计还需 ' + fmtDur(sec) + '（剩 ' + left + ' 次' + speed + '）' + tail;
  }

  /* ---------- 面板 ---------- */
  const css = `
  #pv-panel{position:fixed;right:16px;bottom:56px;width:288px;max-width:calc(100vw - 20px);max-height:calc(100vh - 24px);
    display:flex;flex-direction:column;box-sizing:border-box;z-index:2147483600;
    font:13px/1.5 "Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif;color:#e8eaed;
    background:#1f2430;border:1px solid #39404f;border-radius:10px;box-shadow:0 10px 28px rgba(0,0,0,.42);
    overflow:hidden;user-select:none}
  #pv-panel *{box-sizing:border-box}
  #pv-hd{display:flex;align-items:center;justify-content:space-between;padding:7px 10px;background:#2a3140;cursor:move;flex:0 0 auto}
  #pv-hd b{font-size:12px;font-weight:600;color:#cfd6e2}
  #pv-hd .ops{display:flex;gap:8px;align-items:center}
  #pv-hd .ops i{font-style:normal;color:#8f9aab;cursor:pointer;font-size:13px;line-height:1}
  #pv-bd{padding:10px 12px 12px;overflow-y:auto;overflow-x:hidden;flex:1 1 auto;min-height:0}
  #pv-grip{position:absolute;right:1px;bottom:1px;width:14px;height:14px;cursor:nwse-resize;
    background:linear-gradient(135deg,transparent 46%,#5a6478 46%,#5a6478 56%,transparent 56%,transparent 66%,#5a6478 66%,#5a6478 76%,transparent 76%)}
  #pv-top{display:flex;align-items:flex-start;justify-content:space-between}
  #pv-num{font-size:24px;font-weight:700;color:#7ee0a8;letter-spacing:.5px;line-height:1.15}
  #pv-num s{text-decoration:none;font-size:15px;color:#8f9aab;font-weight:400}
  #pv-state{font-size:12px;padding-top:6px;color:#8ab4f8;white-space:nowrap}
  #pv-track{height:10px;background:#343a48;border-radius:0;margin:9px 0 8px;overflow:hidden}
  #pv-fill{height:100%;width:0;background:#7ee0a8;transition:width .35s ease}
  #pv-info{font-size:11px;color:#8f9aab;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #pv-eta{font-size:11px;color:#8ab4f8;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #pv-btns{display:flex;gap:6px;margin-top:11px}
  #pv-btns button{flex:1;height:34px;border:0;border-radius:5px;cursor:pointer;font:12px/1 "Microsoft YaHei UI",sans-serif;
    color:#fff;background:#4c586e;transition:filter .15s}
  #pv-btns button:hover{filter:brightness(1.12)}
  #pv-btns button.primary{background:#2f6fed}
  #pv-btns button.danger{background:#8b3d3d}
  #pv-btns button:disabled{opacity:.45;cursor:not-allowed;filter:none}
  #pv-more{display:none;margin-top:9px}
  #pv-more.open{display:block}
  #pv-more .row{display:flex;align-items:center;gap:6px;margin-bottom:6px;font-size:11px;color:#8f9aab}
  #pv-more button{height:24px;border:0;border-radius:4px;background:#4c586e;color:#fff;font:11px/1 inherit;padding:0 8px;cursor:pointer;flex:0 0 auto}
  #pv-more button:hover{filter:brightness(1.12)}
  #pv-enc{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:10px/1.4 Consolas,monospace;color:#6f7b8d}
  #pv-more input{width:58px;background:#121722;border:1px solid #3a4356;color:#e8eaed;border-radius:4px;padding:2px 5px;font:11px/1.4 inherit}
  #pv-log{height:70px;overflow:auto;background:#121722;border-radius:5px;padding:5px 6px;color:#93a1b5;font:11px/1.5 Consolas,monospace}
  #pv-panel.min #pv-bd{display:none}
  `;

  let host, el = {};
  function mount() {
    host = document.getElementById('pv-panel');
    if (!host) {
      host = document.createElement('div');
      host.id = 'pv-panel';
      host.innerHTML = `
      <div id="pv-hd">
        <b>章节学习次数</b>
        <div class="ops"><i id="pv-gear" title="设置 / 日志">⚙</i><i id="pv-min" title="收起">—</i></div>
      </div>
      <div id="pv-bd">
        <div id="pv-top">
          <div id="pv-num">-- <s>/ <b id="pv-target">300</b></s></div>
          <div id="pv-state">未开始</div>
        </div>
        <div id="pv-track"><div id="pv-fill"></div></div>
        <div id="pv-info">等待数据…</div>
        <div id="pv-eta">预计 --</div>
        <div id="pv-btns">
          <button id="pv-start" class="primary">开始</button>
          <button id="pv-pause">暂停</button>
          <button id="pv-resume">继续</button>
          <button id="pv-stop" class="danger">停止</button>
        </div>
        <div id="pv-more">
          <div class="row"><label>目标次数</label><input id="pv-in-target" type="number" min="1" max="9999">
            <label style="margin-left:8px">每章停留</label><input id="pv-in-dwell" type="number" min="5" max="90"><span>秒</span></div>
          <div class="row"><button id="pv-reenc">重取 enc</button><span id="pv-enc">enc —</span></div>
          <div id="pv-log"></div>
        </div>
      </div>
      <div id="pv-grip" title="拖动调整宽度"></div>`;
      (document.body || document.documentElement).appendChild(host);
    }
    if (!document.getElementById('pv-style')) {
      const st = document.createElement('style');
      st.id = 'pv-style';
      st.textContent = css;
      (document.head || document.documentElement).appendChild(st);
    }
    el = {
      num: host.querySelector('#pv-num'), state: host.querySelector('#pv-state'),
      fill: host.querySelector('#pv-fill'), info: host.querySelector('#pv-info'), log: host.querySelector('#pv-log'),
      eta: host.querySelector('#pv-eta'),
      start: host.querySelector('#pv-start'), pause: host.querySelector('#pv-pause'),
      resume: host.querySelector('#pv-resume'), stop: host.querySelector('#pv-stop'),
      more: host.querySelector('#pv-more'), gear: host.querySelector('#pv-gear'), min: host.querySelector('#pv-min'),
      inTarget: host.querySelector('#pv-in-target'), inDwell: host.querySelector('#pv-in-dwell'),
      grip: host.querySelector('#pv-grip'),
      reenc: host.querySelector('#pv-reenc'), enc: host.querySelector('#pv-enc'),
    };
    el.inTarget.value = S.target;
    el.inDwell.value = S.dwell;

    /* 恢复上次的位置 / 宽度 / 收起状态，并夹进可视区 */
    const vw = () => Math.max(240, document.documentElement.clientWidth || window.innerWidth);
    const vh = () => Math.max(320, document.documentElement.clientHeight || window.innerHeight);
    const savedW = LS.get('w', 0);
    if (savedW >= 220 && savedW <= 520) host.style.width = savedW + 'px';
    const savedPos = LS.get('pos', null);
    if (savedPos && Number.isFinite(savedPos.left) && Number.isFinite(savedPos.top)) {
      const r0 = host.getBoundingClientRect();
      const left = Math.min(Math.max(0, savedPos.left), vw() - r0.width - 4);
      const top = Math.min(Math.max(0, savedPos.top), vh() - r0.height - 4);
      host.style.left = left + 'px';
      host.style.top = top + 'px';
      host.style.right = 'auto';
      host.style.bottom = 'auto';
    }
    if (LS.get('min', false) === true) {
      host.classList.add('min');
      el.min.textContent = '+';
    }

    el.start.onclick = async () => {
      if (S.auto) return;
      if (!CFG.courseid || !CFG.clazzid) { log('当前页缺课程参数，请回课程章节页再点开始'); return; }
      S.cycle = 1; S.idx = 0; S.auto = true; setState('running');
      LS.set('auto', true); LS.set('course', CFG.courseid); LS.set('idx', 0); LS.set('cycle', 1);
      log('开始：进入第 1 章');
      try { await ensureChapters(); goChapter(0); }
      catch (e) { S.auto = false; setState('error'); log('出错：' + ((e && e.message) || e)); }
    };
    el.pause.onclick = () => {
      if (!S.auto) return;
      S.auto = false;
      setState('paused');
      LS.set('auto', false);
      stripAuto();
      log('已暂停（当前章停留结束后停下，可点继续）');
    };
    el.resume.onclick = () => {
      if (S.auto) return;
      if (S.state !== 'paused' && S.state !== 'stopped') return;
      S.auto = true;
      setState('running');
      LS.set('auto', true);
      log('继续');
      if (S.chapters.length) goChapter(S.idx);
      else { ensureChapters().then(() => goChapter(S.idx)).catch((e) => log('出错：' + e.message)); }
    };
    el.stop.onclick = () => {
      S.auto = false;
      S.cycle = 0; S.idx = 0;
      setState('stopped');
      LS.set('auto', false); LS.set('idx', 0); LS.set('cycle', 0);
      stripAuto();
      log('已停止');
    };
    el.gear.onclick = () => el.more.classList.toggle('open');
    if (el.reenc) el.reenc.onclick = async () => {
      el.reenc.disabled = true;
      const old = CFG.enc;
      CFG.enc = '';
      try {
        await fetchCourse();
        log(CFG.enc ? `重取 enc 成功：${CFG.enc.slice(0, 8)}… · ${S.chapters.length} 章` : '重取到了页面但没 enc');
      } catch (e) {
        CFG.enc = old;
        log('重取失败：' + ((e && e.message) || e));
      } finally {
        el.reenc.disabled = false;
        render();
      }
    };
    el.min.onclick = () => {
      host.classList.toggle('min');
      const isMin = host.classList.contains('min');
      el.min.textContent = isMin ? '+' : '—';
      LS.set('min', isMin);
    };
    el.inTarget.onchange = () => {
      S.target = Math.min(9999, Math.max(1, Number(el.inTarget.value) || 300));
      localStorage.setItem('pv_target', S.target);
      render();
    };
    el.inDwell.onchange = () => {
      S.dwell = Math.min(90, Math.max(5, Number(el.inDwell.value) || 35));
      localStorage.setItem('pv_dwell', S.dwell);
      render();
    };

    const hd = host.querySelector('#pv-hd');
    let dx = 0, dy = 0, drag = false, resizing = false, startX = 0, startW = 0;
    hd.addEventListener('mousedown', (e) => {
      if (e.target.id === 'pv-min' || e.target.id === 'pv-gear') return;
      drag = true;
      const r = host.getBoundingClientRect();
      dx = e.clientX - r.left; dy = e.clientY - r.top;
      e.preventDefault();
    });
    el.grip.addEventListener('mousedown', (e) => {
      resizing = true;
      startX = e.clientX;
      startW = host.getBoundingClientRect().width;
      e.preventDefault();
      e.stopPropagation();
    });
    document.addEventListener('mousemove', (e) => {
      if (resizing) {
        const w = Math.min(Math.max(220, startW + (e.clientX - startX)), Math.min(520, vw() - 16));
        host.style.width = w + 'px';
        return;
      }
      if (!drag) return;
      host.style.left = Math.max(0, e.clientX - dx) + 'px';
      host.style.top = Math.max(0, e.clientY - dy) + 'px';
      host.style.right = 'auto'; host.style.bottom = 'auto';
    });
    document.addEventListener('mouseup', () => {
      if (resizing) {
        resizing = false;
        LS.set('w', Math.round(host.getBoundingClientRect().width));
        return;
      }
      if (!drag) return;
      drag = false;
      const r = host.getBoundingClientRect();
      LS.set('pos', { left: Math.round(r.left), top: Math.round(r.top) });
    });

    /* 每秒刷新一次预计剩余时间（倒计时感） */
    if (!mount.tk) mount.tk = setInterval(renderEta, 1000);

    render();
  }

  const STATE_TEXT = {
    idle: ['未开始', '#8ab4f8'],
    running: ['运行中', '#8ab4f8'],
    paused: ['已暂停', '#f0c460'],
    done: ['已达标', '#7ee0a8'],
    stopped: ['已停止', '#c87878'],
    error: ['出错', '#c87878'],
  };

  function render() {
    if (!el.num) return;
    el.num.innerHTML = `${S.total || '--'} <s>/ <b id="pv-target">${S.target}</b></s>`;
    const st = STATE_TEXT[S.state] || STATE_TEXT.idle;
    el.state.textContent = st[0];
    el.state.style.color = st[1];
    const ratio = S.target > 0 ? Math.min(1, (S.total || 0) / S.target) : 0;
    el.fill.style.width = (ratio * 100).toFixed(1) + '%';
    const totalCh = S.chapters.length || 47;
    const parts = [];
    if (S.cycle > 0) parts.push(`第 ${S.cycle} 轮`);
    if (S.auto || S.idx > 0) parts.push(`${Math.min(S.idx + 1, totalCh)}/${totalCh} 章`);
    if (S.today) parts.push(`今日 ${S.today} 次`);
    parts.push(hhmmss());
    el.info.textContent = parts.join(' · ');
    if (el.enc) el.enc.textContent = CFG.enc ? 'enc ' + CFG.enc.slice(0, 8) + '…' : 'enc 未取到';

    el.start.disabled = S.auto || S.state === 'done';
    el.pause.disabled = !S.auto;
    el.resume.disabled = everyNot(S.state);
    el.stop.disabled = S.state === 'stopped' && !S.auto;
    el.pause.style.background = S.state === 'paused' ? '#40506b' : '#4c586e';
    el.resume.style.background = S.state === 'paused' ? '#2f6fed' : '#4c586e';

    renderEta();

    if (el.log) {
      el.log.innerHTML = S.logLines.slice(-12).map((l) => `<div>${l.replace(/</g, '&lt;')}</div>`).join('');
      el.log.scrollTop = el.log.scrollHeight;
    }
  }
  const everyNot = (st) => !(st === 'paused' || st === 'stopped');

  /* ---------- 启动 ---------- */
  (async () => {
    try {
      mount();
      BADGE('');
      console.log('[PV v3.9] mounted', { url: location.href, auto: S.auto, idx: S.idx, cycle: S.cycle, enc: !!CFG.enc, cpi: CFG.cpi });
      beacon('boot', { ver: '3.9', auto: S.auto ? 1 : 0, cpi: CFG.cpi ? 1 : 0, enc: CFG.enc ? 1 : 0, ch: CFG.chapterId || '', idx: S.idx });
      const bad0 = pageErrs();
      if (bad0) {
        log('当前是学习通报错页：' + bad0);
        /* 自动模式下先自救：现场重取 enc 再继续，最多 3 次，避免死循环 */
        if (S.auto) {
          const tries = Number(localStorage.getItem('pv_encfix') || 0);
          if (tries < 3) {
            localStorage.setItem('pv_encfix', String(tries + 1));
            log('自动重取 enc 后续跑（第 ' + (tries + 1) + ' 次）');
            try {
              CFG.enc = '';
              S.goodEnc = '';
              try { localStorage.removeItem('pv_chapters'); } catch (e) {}
              await fetchCourse();
              beacon('encfix', { ver: '3.7', ok: CFG.enc ? 1 : 0 });
              await goChapter(S.idx);
              return;
            } catch (e) {
              log('重取 enc 失败：' + ((e && e.message) || e));
              beacon('encfix_fail', { ver: '3.7', msg: String((e && e.message) || e).slice(0, 120) });
            }
          }
        }
        S.auto = false;
        try { LS.set('auto', false); } catch (e) {}
        setState('error');
        log('→ 请从首页 → 局部解剖学 → 章节 重新进入后再点开始');
        el.info.textContent = '请在课程页面重新进入后再点开始';
        render();
        return;
      }
      if (!CFG.courseid || !CFG.clazzid) {
        beacon('noparam', { ver: '3.7' });
        el.info.textContent = '请在课程章节页打开（带 courseid / clazzid 参数）';
        render();
        return;
      }
      render();
      readStatSafe().then((t) => {
        try {
          if (t !== null && S.total >= S.target) {
            S.auto = false;
            LS.set('auto', false);
            setState('done');
            stripAuto();
          }
        } catch (e) {}
      });
      if (S.auto) {
        log(S.chapterId ? '继续自动流程' : '自动流程：前往第 ' + (S.idx + 1) + ' 章');
        await autoStep();
      }
    } catch (e) {
      console.error('[PV v3.9] fatal', e);
      try { BADGE('PV 3.9 启动失败：' + ((e && e.message) || e), '#8e0000'); } catch (_) {}
      try { log('启动失败：' + ((e && e.message) || e)); } catch (_) {}
    }
  })();
  } catch (err) {
    /* 同步阶段就出错（例如存储被禁）时，也要在页面上留下可见痕迹 */
    try { BADGE('PV 3.9 脚本出错：' + ((err && err.message) || err), '#8e0000'); } catch (_) {}
    try { console.error('[PV v3.9] fatal-sync', err); } catch (_) {}
  }
})();
