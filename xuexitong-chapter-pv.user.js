// ==UserScript==
// @name         学习通 · 章节学习次数冲量面板
// @namespace    https://mooc1.chaoxing.com/
// @version      3.14
// @updateURL    https://raw.githubusercontent.com/Abrbb/xuexitong-chapter-pv/main/xuexitong-chapter-pv.user.js
// @downloadURL  https://raw.githubusercontent.com/Abrbb/xuexitong-chapter-pv/main/xuexitong-chapter-pv.user.js
// @description  右下角悬浮面板显示章节学习次数 / 目标 / 进度条 / 章节进度 / 预计剩余时间，带开始、暂停、继续、停止；逐章整页进入任务点并静音起播视频，停留默认 35 秒计 1 次（停留时长 25~90 秒可调，次数不增长时可调高试试），目标次数默认 300、可改 1~9999，循环到目标自动停；自动刷新 enc、识别校验失败页、向本机 127.0.0.1:8765 上报运行状态；左下角小红标证明脚本已注入；3.14 支持多个学习通账号同时刷互不干扰（进度/锁按 courseid+cpi 隔离）、后台也点弹窗、视频掉线自愈、白屏重载、统计失败退避重试、报错页红条、清空跳过名单、日志导出、浅色深色、版本自检
// @author       Abrbb
// @copyright    2026 Abrbb. All rights reserved. 版权所有，禁止商业用途
// @license      NonCommercial-1.0
// @homepageURL  https://github.com/Abrbb/xuexitong-chapter-pv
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
// @connect      raw.githubusercontent.com
// @connect      127.0.0.1
// @run-at       document-idle
// @noframes
// ==/UserScript==

// ============================================================================
//  README · 学习通「章节学习次数」冲量面板  v3.14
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
//    待确认 +2        已起播确认、但服务端统计还没更新的次数（数字会因此一章一跳，不会一次跳好几个）
//    跳过 3 章        视频连续 2 次起不来、已被自动踢出轮转的章节数
//    迷你条           点标题栏「—」收起后，标题变成 `227/300 · 还需 52 分` 一行小条，不挡页面
//    日志抽屉         点标题栏「▤」展开最近 8 条运行日志，带「复制」「导出」
//    v3.14 可更新     标题栏右侧绿色小标：远端脚本比本地新时才出现，点它去安装
//    琥珀色提示条     另一个标签正在跑时出现，「抢回来」可把运行权切到本标签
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
//    · 单章停留时长是**可以调整**的：点面板「⚙」改「每章停留」秒数（25~90），
//      也可以用 URL 参数 pvdwell=45；默认 35 秒。
//    · 如果刷了一阵发现「今日 +N」不涨、面板次数也不动，说明这一章被判无效、
//      没计入次数 —— 这时先把停留时长调高再试：45 秒 → 60 秒 → 75 秒，
//      调完刷两三个章回来看今日次数有没有涨。
//    · 反过来，调到 30 秒以下很容易不计次，白刷一轮还看不出来；
//      时长调高只是变慢，不会刷坏，宁可慢点也别刷空。
//
//  【开关（⚙ 里勾选，记住选择）】
//    ☑ 自动点「继续学习」等确认弹窗
//       学习通刷到一半会弹「您是否还在学习 / 请点击继续学习」，不点就停在那里不计次。
//       勾上后脚本每 2.5 秒扫一次这类按钮，命中就点掉并记日志。
//       只认「继续学习 / 是否还在学习 / 继续观看 / 我知道了」这类明确文案；
//       单独的「确定 / 继续」只在对话框里才点，避免误点页面上的别的按钮。
//    ☑ 达标时响一声
//       到目标时用 WebAudio 响三声（不需要音频文件）。浏览器可能因没点过页面而拦住声音，
//       所以同时会把标签页标题改成 `✅ 227/300`，切到后台也看得见。
//    ☐ 达标后尝试关闭标签页
//       到目标 2.5 秒后试 window.close()。只有本标签页是脚本/链接打开时浏览器才允许关，
//       被拦掉会记一条日志，手动关即可。
//
//  【多标签互斥（3.12）】
//    同一账号开两个标签页都跑本脚本时，两边会抢着整页跳转，互相打断、次数白刷。
//    现在用 localStorage 心跳锁：先跑起来的标签持有锁（每 3 秒续一次），
//    后开的标签发现锁还在 → 自己不跳转，面板显示琥珀色提示条
//    「已被另一个标签接管 · 01:23:45」+「抢回来」按钮。
//    想换到新标签跑就点「抢回来」，它会接管并刷新；旧标签下一次心跳发现锁易主，
//    会自动暂停（不会两边同时跑）。锁 12 秒没心跳算失效，标签关掉了另一个自动接管。
//
//  【进度按课程 + 账号隔离（3.12）】
//    v3.11 之前 pv_idx / pv_cycle / pv_chapters / pv_target 都是全局键，换课程或换账号
//    会串进度（B 账号接着 A 账号的章号跑）。现在除偏好类设置外，全部进度键都带
//    `ns_<courseid>_<cpi后4位>_` 前缀，进哪门课、哪个账号就认领哪份进度。
//    首次运行会自动把旧键搬到新命名空间，**已有进度不会清零**。
//    仍然全局共享的：目标次数、单章停留、三个勾选开关、面板位置宽度、日志抽屉开合。
//
//  【版本自检（3.12）】
//    每天最多查一次 @updateURL 指向的远端脚本，比对 @version：
//    远端更新就在面板标题栏右侧冒一个绿色小标 `v3.14 可更新`，点它直接开安装页。
//    查不到（没网 / 仓库没更新 / 被拦）就什么都不显示，不影响刷课。
//
//  【日志导出（3.12）】
//    日志抽屉右上角「导出」把运行日志（最近 200 条）+ 全部次数采样点 + 当前状态
//    存成一个 txt 下载，出问题把文件发出来就能复盘。
//
//  【浅色 / 深色（3.12）】
//    面板颜色跟随系统「浅色 / 深色模式」自动切换，不用手动设。
//
//  【多个学习通账号同时刷，互不干扰（3.13）】
//    同一浏览器里切过好几个学习通账号、或者几个浏览器/配置各登一个账号，都能同时跑：
//    · 进度、跳过名单、心跳锁全部按 `课程 + cpi` 分键，账号 A 的标签和账号 B 的标签
//      各刷各的，谁也不会把谁按停（锁键是 pv2_lock_<courseid>_<cpi后4位>）。
//    · 面板信息行最前面显示 `cpi 9626`，两个面板放一起也认得出是哪个账号；
//      如果 cpi 是从上次会话兜底来的，会标成 `cpi 9626(兜底)`。
//    · 全局共享的只有偏好：目标次数、单章停留、三个勾选开关、面板位置大小。
//    · 注意：同一个浏览器同一时间只能登录一个学习通账号（cookie 只有一份），
//      真要两个账号同时刷，请用两个浏览器 / 两个浏览器配置（Profile）。
//
//  【v3.14 改了什么】
//    · 预计剩余时间改成"值变了才写 DOM"（之前每秒重排一次，后台标签页白烧 CPU）。
//    · 被踢到登录页 / 课程页被换成登录表单 → 识别为登录失效，红条 + 暂停，
//      不再当成"白屏"去消耗 3 次重载机会。
//    · 双击面板标题栏 = 复位到右下角（面板被拖出屏幕时不用再去控制台清 pv_pos）。
//    · 仓库补上 CHANGELOG.md 与面板截图。
//
//  【v3.13 修了什么】
//    · 后台标签页不再跳过弹窗守护（之前 `document.hidden` 直接 return，刷课都在后台，
//      等于这个功能白给）。
//    · 起播等待 8 秒 → 15 秒；无效章要连续 3 次起不来才踢出轮转（之前 2 次就踢，
//      网络慢时会把好章冤杀）；设置里新增「清空跳过名单」一键恢复。
//    · 每章停留下限从 5 秒提到 25 秒，手滑也输不进 5 秒那种白刷值。
//    · 统计接口失败改成退避重试（15 秒 / 40 秒各再试一次），累计 6 次才暂停；
//      以前连续 3 次就停，挂着睡觉网络抖一下就整夜停摆。
//    · 后台标签页里视频被浏览器暂停 → 每 5 秒自检并自动重播。
//    · 跳转后页面没加载出来（白屏）→ 12 秒内没骨架就重载本章，连续 3 次才暂停。
//    · 报错页每 10 秒盯一次，面板挂红色提示条 + 「重取 enc」按钮。
//    · 信息行显示账号 cpi、5 分钟没涨会变黄标 `⚠ N 分钟没涨`；达标日志记总耗时；
//      心跳重绘不再把日志滚动条拽回底部。
//
//  【不显示面板？按顺序查】
//    1. 看屏幕左下角有没有红色小块「PV 3.14 已注入」：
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
//    3.13 后台也点弹窗；起播等 15 秒 / 3 次才踢无效章 + 清空跳过名单；停留下限 25 秒；统计失败退避重试；后台视频自愈；白屏重载；报错页红条；显示账号 cpi、卡住预警、达标总耗时；多账号彻底隔离（锁也按 courseid+cpi 分键）
//    3.12 多标签互斥（心跳锁+抢回来）；进度键按 courseid+cpi 隔离并自动迁移；版本自检（远端更新就冒小标）；日志导出 txt（日志+采样点）；面板跟随系统浅色/深色
//    3.11 加 @updateURL/@downloadURL（篡改猴能自动查更新）；新增可勾选的「继续学习」弹窗守护、达标提示音/标题、达标后关标签页；面板加迷你条与可折叠日志抽屉
//    3.10 次数一章一跳（本地先 +1 再与服务端对账）；视频必须真起播才算数，起不来 2 次即跳过；统计连续失败 3 次自动暂停；面板文字不再被省略号截断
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
  BADGE('PV 3.14 已注入 · 正在加载…', '#c62828');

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
    cpiSess: false,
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
    del(k) { try { localStorage.removeItem('pv_' + k); } catch (e) {} },
  };

  /* ---------- 进度按「课程 + 账号」隔离（3.12） ----------
     旧版 idx / cycle / chapters / oc / samples / skip 都是全局键，换课换号会串数据。
     现在统一加 ns_<courseid>_<cpi后4位>_ 前缀；偏好类（目标、停留、勾选开关、面板位置）仍全局。 */
  const NS = CFG.courseid ? CFG.courseid + '_' + String(CFG.cpi || 'nocpi').slice(-4) : '';
  const K = (k) => (NS ? 'ns_' + NS + '_' + k : k);
  const KG = (k, d) => LS.get(K(k), d);
  const KS = (k, v) => LS.set(K(k), v);

  /* 首次升级到 3.12：把旧全局键搬进当前命名空间，进度不清零 */
  (function migrate() {
    if (!NS || KG('init', false) === true) return;
    const oldCourse = LS.get('course', '');
    const same = !oldCourse || oldCourse === CFG.courseid;
    let moved = 0;
    if (same) {
      ['idx', 'cycle', 'samples', 'rate', 'encfix'].forEach((k) => {
        const v = LS.get(k, null);
        if (v !== null && v !== undefined) { KS(k, v); moved++; }
      });
      const oc = LS.get('oc', null);
      if (oc && oc.courseid === CFG.courseid && !(oc.cpi && CFG.cpi && oc.cpi !== CFG.cpi)) { KS('oc', oc); moved++; }
      const chs = LS.get('chapters', null);
      if (chs && chs.list && chs.list.length) { KS('chapters', chs); moved++; }
      const st = lsStr('pv_state');
      if (st) KS('state', st);
      const skipOld = LS.get('skip_' + CFG.courseid + '_' + String(CFG.cpi || '').slice(-4), null);
      if (skipOld) { KS('skip', skipOld); moved++; }
      if (LS.get('auto', false) === true) KS('auto', true);
    }
    KS('init', true);
    try { console.log('[PV] 键隔离迁移', { ns: NS, moved }); } catch (e) {}
  })();

  /* ---------- 多标签互斥（3.12） ----------
     整页跳转会让页面重载，所以标签身份放 sessionStorage（同一标签刷新后不变）。
     同账号两个标签同时跑会互相抢跳转，用 localStorage 心跳锁只放一个跑。 */
  const TAB = (function () {
    try {
      let t = sessionStorage.getItem('pv_tab');
      if (!t) { t = 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); sessionStorage.setItem('pv_tab', t); }
      return t;
    } catch (e) { return 't0'; }
  })();
  /* 锁键也按「课程 + 账号」分开：同一浏览器里换账号（或两个账号各开标签）时
     各跑各的，谁也不会把谁按停；只有同一账号同一课程的两个标签才互斥 */
  const LOCK_KEY = 'pv2_lock_' + (NS || 'anon');
  const LOCK_TTL = 12000;
  const LOCK = {
    tk: null,
    beat() { try { localStorage.setItem(LOCK_KEY, JSON.stringify({ id: TAB, ts: Date.now() })); } catch (e) {} },
    read() { try { return JSON.parse(localStorage.getItem(LOCK_KEY) || 'null'); } catch (e) { return null; } },
    /* 别人持有且还活着 → 返回那条锁记录 */
    holder() {
      const o = this.read();
      return o && o.id !== TAB && Date.now() - (o.ts || 0) < LOCK_TTL ? o : null;
    },
    release() { const o = this.read(); if (o && o.id === TAB) { try { localStorage.removeItem(LOCK_KEY); } catch (e) {} } },
    take() { this.beat(); S.otherTab = null; render(); },
    tick() {
      const o = this.holder();
      if (o) {
        S.otherTab = o;
        if (S.auto) {
          S.auto = false;
          KS('auto', false);
          setState('paused');
          log('另一个标签接管了运行权（' + fmtClock(o.ts) + '）→ 本标签已暂停，需要的话点「抢回来」');
        }
        render();
        return;
      }
      S.otherTab = null;
      if (S.auto) this.beat(); else this.release();
      render();
    },
    start() {
      if (this.tk) return;
      this.tick();
      this.tk = setInterval(() => this.tick(), 3000);
    },
  };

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
    if (!CFG.cpi && s.cpi && Date.now() - (s.ts || 0) < SESS_TTL) { CFG.cpi = s.cpi; CFG.cpiSess = true; }
    if (!CFG.enc && s.enc && Date.now() - (s.ts || 0) < SESS_TTL) { CFG.enc = s.enc; CFG.encSess = true; }
  })();

  const S = {
    auto: qs.get('pvauto') === '1' || KG('auto', false) === true,
    idx: num('pvidx', KG('idx', 0)),
    cycle: num('pvcycle', KG('cycle', 1)),
    otherTab: null,
    lastUp: 0,
    start0: 0,
    target: num('pvtarget', lsNum('pv_target', 300)),
    dwell: Math.min(90, Math.max(25, num('pvdwell', lsNum('pv_dwell', 35)) || 35)),
    total: 0,
    server: 0,
    extra: 0,
    low: 0,
    statFail: 0,
    badN: 0,
    doneFired: false,
    logOpen: false,
    /* 可勾选的开关，默认：弹窗守护开、提示音开、达标后不自动关标签页 */
    opts: Object.assign({ clicker: true, sound: true, tclose: false }, LS.get('opt', {}) || {}),
    today: 0,
    rate: 0,
    samples: [],
    state: 'idle',
    goodEnc: '',
    chapters: [],
    logLines: [],
  };
  S.state = S.auto ? 'running' : (KG('state', 'idle') || 'idle');
  if (CFG.cpi) saveSess();

  /* ETA 采样点（跨页持久化）：每个「次数」变化点记一条 {t,total}，用于算真实上涨速率 */
  S.samples = (function () {
    const a = KG('samples', []);
    return Array.isArray(a) ? a.filter((x) => x && typeof x.t === 'number' && typeof x.total === 'number') : [];
  })();
  S.rate = Number(KG('rate', 0)) || 0;
  S.lastUp = Number(KG('lastup', 0)) || 0;
  S.start0 = Number(KG('start0', 0)) || 0;

  /* 乐观计数：每章起播确认后先本地 +1，服务端 total 回来后对账。
     否则 total 有分钟级缓存，面板数字会一次跳好几个，看着像没在涨。 */
  (function restoreOc() {
    const o = KG('oc', null);
    if (!o || o.courseid !== CFG.courseid) return;
    if (o.cpi && CFG.cpi && o.cpi !== CFG.cpi) return;
    if (typeof o.server === 'number') S.server = o.server;
    if (typeof o.extra === 'number' && o.extra >= 0 && o.extra <= 20) S.extra = o.extra;
    if (typeof o.low === 'number') S.low = o.low;
    S.total = S.server + S.extra;
  })();

  /* 无效章跳过名单（视频连续 2 次起不来的章节）：走 NS 前缀，天然按课程 + 账号隔离 */
  const SKIP = {
    key: 'skip',
    all() { const m = KG(this.key, {}); return m && typeof m === 'object' ? m : {}; },
    add(id) { if (!id) return; const m = this.all(); m[id] = (m[id] || 0) + 1; KS(this.key, m); },
    del(id) { if (!id) return; const m = this.all(); if (m[id]) { delete m[id]; KS(this.key, m); } },
    bad(id) { return !!(id && (this.all()[id] || 0) >= 3); },
    count() { const m = this.all(); return Object.keys(m).filter((k) => m[k] >= 3).length; },
  };
  S.badN = SKIP.count();
  S.logOpen = LS.get('logopen', false) === true;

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
    if (S.logLines.length > 200) S.logLines.shift();
    render();
  }
  function setState(st) {
    S.state = st;
    KS('state', st);
    if (st === 'done') doneActions();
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
    KS('chapters', { cpi: CFG.cpi, enc: CFG.enc || '', list: S.chapters });
    saveSess();
    return { enc, list };
  }

  async function ensureChapters(force) {
    if (S.chapters.length && CFG.enc && !force) return S.chapters;
    if (!force) {
      try {
        const cached = KG('chapters', null);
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
    const prev = S.server;
    if (j.total >= prev) {
      /* 服务端确认增长：抵掉本地乐观计数，数字既不倒退、也不一步跳好几个 */
      S.extra = Math.max(0, S.extra - (j.total - prev));
      S.server = j.total;
      S.low = 0;
      if (j.total > prev) { S.lastUp = Date.now(); KS('lastup', S.lastUp); }
    } else {
      /* total 偶发回退（缓存抖动）：连续 3 次更低才认 */
      S.low += 1;
      if (S.low >= 3) { S.server = j.total; S.extra = 0; S.low = 0; }
    }
    S.total = S.server + S.extra;
    saveOc();
    const day = d.getDate();
    S.today = Array.isArray(j.count) ? (j.count[day - 1] ?? j.count[j.count.length - 1] ?? 0) : 0;
    recordSample(S.total);
    render();
    return S.server;
  }

  async function readStatSafe() {
    /* 退避重试：网络抖一下别直接停，等 15 / 40 秒各再试一次，累计 6 次才真暂停 */
    for (let k = 0; k < 3; k++) {
      try {
        const t = await withTimeout(readStat(), 9000, '统计请求');
        S.statFail = 0;
        beacon('stat', { total: S.total, today: S.today });
        return t;
      } catch (e) {
        S.statFail = (S.statFail || 0) + 1;
        log('读取统计失败（连续 ' + S.statFail + ' 次）：' + ((e && e.message) || e));
        beacon('stat_fail', { msg: String((e && e.message) || e).slice(0, 100) });
        if (k < 2 && S.auto) {
          const wait = k === 0 ? 15000 : 40000;
          log('等 ' + Math.round(wait / 1000) + ' 秒后重试（退避）');
          const t0 = Date.now();
          while (Date.now() - t0 < wait) { if (!S.auto) break; await sleep(500); }
          if (!S.auto) return null;
          continue;
        }
      }
    }
    if (S.statFail >= 6 && S.auto) {
      S.auto = false;
      setState('paused');
      KS('auto', false);
      log('统计接口连续 ' + S.statFail + ' 次失败 → 已自动暂停（多为登录态过期或网络问题，处理完点「继续」）');
    }
    return null;
  }

  /* ---------- 识别学习通的报错页 ---------- */
  /* 被踢到登录页 / 课程页被换成登录表单：这不是"页面没加载"，别拿 3 次重载机会去撞 */
  function kickedOut() {
    try {
      const h = location.hostname || '';
      if (/^passport\d*\./.test(h) || /^i\.chaoxing\.com$/i.test(h)) return '被重定向到登录页（登录已失效）';
      const skel = document.querySelector('#mainid, #chapterUl, .chapter_item, video, #lessonVideo, .videoArea');
      if (!skel && document.querySelector('input[type=password]')) return '课程页被换成了登录表单（登录已失效）';
    } catch (e) {}
    return '';
  }

  function pageErrs() {
    let t = '';
    try { t = ((document.body && document.body.innerText) || '').slice(0, 800); } catch (e) { return ''; }
    if (/enc\s*校验失败|校验失败/.test(t)) return 'enc 校验失败（登录会话变了）';
    if (/无效的参数/.test(t)) return '无效的参数（cpi 过期）';
    if (/请重新登录|登录已失效|未登录/.test(t)) return '登录已失效，请重新登录';
    const k = kickedOut();
    if (k) return k;
    return '';
  }

  /* ---------- 起播视频 + 停留 ---------- */
  /* 等真的播起来（currentTime 在走），最多 15 秒；中途补点播放按钮 */
  async function confirmPlaying(v) {
    for (let i = 0; i < 30; i++) {
      if (!v.paused && v.currentTime > 0.2) return true;
      if (i === 6 || i === 14 || i === 22) {
        const btn = document.querySelector('.vjs-big-play-button, .xgplayer-start, .prism-big-play-btn');
        if (btn) { try { btn.click(); } catch (e) {} }
        await v.play().catch(() => {});
      }
      await sleep(500);
    }
    return !v.paused && v.currentTime > 0.2;
  }

  /* 页面骨架在不在（白屏 / 还没渲染出来时别傻等 35 秒） */
  function pageReady() {
    try {
      if (document.querySelector('#mainid, #chapterUl, .chapter_item, .prev_current, #lessonVideo, .videoArea, video')) return true;
      const b = document.body;
      if (!b) return false;
      let t = b.innerText || '';
      /* 排掉面板自己：面板上的文字本身就两三百字，一起算会把白屏误判成"已加载" */
      if (host) {
        const h = host.innerText || '';
        if (h) t = t.split(h).join('');
      }
      return t.replace(/\s+/g, '').length > 200;
    } catch (e) { return true; }
  }
  async function waitPageReady(ms) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (!S.auto || pageReady()) return pageReady();
      await sleep(500);
    }
    return pageReady();
  }

  async function playAndDwell(dwellMs) {
    let played = false;
    let hadVideo = false;
    let v = null;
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
      for (let k = 0; k < 24 && !v; k++) {
        v = findVideo(document, 0);
        if (!v) await sleep(500);
      }
      if (v) {
        hadVideo = true;
        v.muted = true;
        v.volume = 0;
        v.autoplay = true;
        await v.play().catch(() => {});
        played = await confirmPlaying(v);
      }
    } catch (e) {}
    /* 页面上明明有视频却起不来：这一章基本不会计次，别白停 35 秒 */
    if (hadVideo && !played) return { played: false, hadVideo: true };
    const t0 = Date.now();
    let lastChk = Date.now();
    while (Date.now() - t0 < dwellMs) {
      if (!S.auto) break;
      /* 后台标签页里浏览器会把视频悄悄暂停：每 5 秒自检一次，停了就重播 */
      if (v && Date.now() - lastChk > 5000) {
        lastChk = Date.now();
        if (v.paused || v.ended) {
          try { await v.play(); } catch (e) {}
          log('视频被浏览器暂停了 → 已自动重播');
          beacon('replay', { idx: S.idx });
        }
      }
      await sleep(400);
    }
    return { played, hadVideo };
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
    KS('idx', i);
    KS('cycle', S.cycle);
    LOCK.beat();
    beacon('go', { i: i, ch: (S.chapters[i] || {}).num || '' });
    location.href = u;
  }

  /* 跳过已知无效章：视频连续 2 次起不来的那一章不再白停 */
  function nextIdx() {
    let i = S.idx + 1;
    if (i >= S.chapters.length) { S.cycle += 1; i = 0; }
    let guard = 0;
    while (guard++ < S.chapters.length && SKIP.bad((S.chapters[i] || {}).id)) {
      i += 1;
      if (i >= S.chapters.length) { S.cycle += 1; i = 0; }
    }
    return i;
  }

  /* ---------- 自动流程 ---------- */
  async function autoStep() {
    if (!S.auto) return;
    if (!CFG.courseid || !CFG.clazzid) { S.auto = false; setState('error'); log('缺课程参数'); return; }
    setState('running');
    LOCK.beat();
    beacon('step', { idx: S.idx, ch: CFG.chapterId || '' });
    try {
      await ensureChapters();
      render();
      if (!CFG.chapterId) { goChapter(S.idx); return; }
      const bad = pageErrs();
      if (bad) {
        S.auto = false;
        KS('auto', false);
        setState('error');
        if (/登录/.test(bad)) log('页面报错：' + bad + ' → 已暂停，不消耗重载次数；重新登录后回课程页点「继续」');
        else log('页面报错：' + bad + ' → 已暂停，请从首页重进课程');
        return;
      }
      const ch = S.chapters[S.idx] || {};
      /* 白屏 / 没渲染完就别傻等 35 秒，最多等 12 秒没骨架就重载本章（连续 3 次才认栽） */
      if (!(await waitPageReady(12000))) {
        const tries = Number(KG('reloads', 0)) || 0;
        if (tries < 3) {
          KS('reloads', tries + 1);
          log('本章页面没加载出来（第 ' + (tries + 1) + ' 次）→ 重新载入');
          beacon('pagereload', { idx: S.idx, n: tries + 1 });
          location.reload();
          return;
        }
        log('连续 3 次没加载出来 → 已暂停，检查网络后点「继续」');
        S.auto = false;
        KS('auto', false);
        setState('paused');
        return;
      }
      KS('reloads', 0);
      const res = await playAndDwell(S.dwell * 1000 + Math.random() * 1200);
      const played = !!res.played;
      beacon('dwell', { idx: S.idx, played: played ? 1 : 0, video: res.hadVideo ? 1 : 0 });
      if (played) {
        SKIP.del(ch.id);
        S.badN = SKIP.count();
        /* 起播确认即视为这一章到手：立刻本地 +1，让面板一章一跳，不等服务端分钟级缓存 */
        bumpExtra(1);
      } else if (res.hadVideo) {
        SKIP.add(ch.id);
        S.badN = SKIP.count();
        log('本章视频没起来 → 记为无效章（第 ' + (SKIP.all()[ch.id] || 0) + ' 次，3 次后才跳过）');
      }
      if (!S.auto) return;
      S.idx = nextIdx();
      let t = S.total;
      const tt = await readStatSafe();
      if (tt !== null) t = tt;
      log(`第 ${S.cycle} 轮 · 已跑 ${S.idx === 0 ? S.chapters.length : S.idx}/${S.chapters.length} 章 · ${played ? '起播成功' : '未起播'} → ${t} 次`);
      beacon('chapter', { idx: S.idx, played: played ? 1 : 0, total: t, today: S.today || 0 });
      if (played) { try { KS('encfix', 0); } catch (e) {} }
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
  /* 乐观计数落盘：跨页跳转后数字不清零、不倒退 */
  function saveOc() {
    KS('oc', { courseid: CFG.courseid, cpi: CFG.cpi, server: S.server, extra: S.extra, low: S.low });
  }
  function bumpExtra(n) {
    S.extra += n;
    if (S.extra > 20) {
      /* 服务端统计长期不更新时别把数字吹上天，按服务端为准校准 */
      S.extra = 0;
      log('待确认次数过多（服务端统计可能一直没更新），已按服务端数字校准');
    }
    S.total = S.server + S.extra;
    S.lastUp = Date.now();
    KS('lastup', S.lastUp);
    recordSample(S.total);
    render();
    saveOc();
  }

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
      KS('samples', arr);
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
        KS('rate', perSec);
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

  /* 只在文字/颜色真变了才写 DOM：后台标签页里每秒重排是白烧 CPU */
  let etaTxt = '';
  let etaCol = '';
  function paintEta(txt, col) {
    if (etaTxt !== txt) { el.eta.textContent = txt; etaTxt = txt; }
    if (etaCol !== col) { el.eta.style.color = col; etaCol = col; }
  }

  function renderEta() {
    if (!el.eta) return;
    const target = Number(S.target) || 0;
    if (target && (S.total || 0) >= target) {
      paintEta('已完成 · 不用再刷了', '#7ee0a8');
      return;
    }
    if (!S.total) { paintEta('预计 --（还没取到次数）', '#8ab4f8'); return; }
    const left = Math.max(0, target - (S.total || 0));
    const sec = etaSeconds();
    const speed = S.rate > 0 ? ' · 约 ' + (S.rate * 60).toFixed(1) + ' 次/分' : '';
    let tail = '';
    if (S.state === 'running') tail = ' · 约 ' + fmtClock(Date.now() + sec * 1000) + ' 结束';
    else if (S.state === 'paused') tail = ' · 暂停中';
    paintEta('预计还需 ' + fmtDur(sec) + '（剩 ' + left + ' 次' + speed + '）' + tail, '#8ab4f8');
  }

  /* ---------- 达标动作：提示音 + 标题 + 可选关标签页 ---------- */
  let AC = null;
  function beep() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      AC = AC || new Ctx();
      if (AC.state === 'suspended') AC.resume();
      const t0 = AC.currentTime + 0.02;
      [0, 0.26, 0.52].forEach((off, i) => {
        const o = AC.createOscillator();
        const g = AC.createGain();
        o.type = 'sine';
        o.frequency.value = i === 2 ? 1174 : 880;
        g.gain.setValueAtTime(0.0001, t0 + off);
        g.gain.exponentialRampToValueAtTime(0.2, t0 + off + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + off + 0.2);
        o.connect(g); g.connect(AC.destination);
        o.start(t0 + off); o.stop(t0 + off + 0.22);
      });
    } catch (e) {}
  }

  function doneActions() {
    if (S.doneFired) return;
    S.doneFired = true;
    const tag = '✅ ' + (S.total || S.server || 0) + '/' + S.target;
    try { if (!String(document.title).startsWith('✅')) document.title = tag + ' · ' + document.title; } catch (e) {}
    if (S.opts.sound !== false) beep();
    /* 总耗时：从点「开始」那一刻算起 */
    if (S.start0 > 0) {
      const used = Math.max(0, Date.now() - S.start0);
      log('达标用时 ' + Math.floor(used / 3600000) + ' 小时 ' + Math.round((used % 3600000) / 60000) + ' 分');
    }
    if (S.opts.tclose === true) {
      setTimeout(() => {
        try { window.close(); } catch (e) {}
        log('已尝试关闭标签页；窗口还在的话是浏览器拦了，手动关一下即可');
      }, 2500);
    }
  }

  /* 迷你条：收起后标题栏那一行 `227/300 · 还需 52 分` */
  function renderMini() {
    if (!el.mini) return;
    const t = Number(S.target) || 0;
    if (t && (S.total || 0) >= t) { el.mini.textContent = '✅ ' + (S.total || 0) + '/' + t; return; }
    const sec = etaSeconds();
    const h = Math.floor(sec / 3600);
    const m = Math.max(1, Math.round((sec % 3600) / 60));
    const dur = h > 0 ? h + ' 小时 ' + m + ' 分' : m + ' 分';
    el.mini.textContent = (S.total || '--') + '/' + (t || '--') + ' · ' + (S.total ? '还需 ' + dur : '待读次数');
  }

  /* ---------- 版本自检（每天最多查一次远端 @version） ---------- */
  const UPD = {
    url: 'https://raw.githubusercontent.com/Abrbb/xuexitong-chapter-pv/main/xuexitong-chapter-pv.user.js',
    cur: '3.14',
    newer: '',
    vnum(v) {
      const m = String(v || '').trim().split('.').map((x) => parseInt(x, 10) || 0);
      return (m[0] || 0) * 10000 + (m[1] || 0) * 100 + (m[2] || 0);
    },
    show(v) {
      this.newer = v;
      if (!el.upd) return;
      el.upd.textContent = 'v' + v + ' 可更新';
      el.upd.style.display = 'inline-block';
      el.upd.title = '远端已发布 v' + v + '，点这里去安装';
    },
    async check(force) {
      try {
        if (!force && Date.now() - lsNum('pv_updchk', 0) < 86400000) {
          const v = lsStr('pv_updnew') || '';
          if (v && this.vnum(v) > this.vnum(this.cur)) this.show(v);
          return;
        }
        const r = await withTimeout(gm({ method: 'GET', url: this.url + '?cb=' + Date.now() }), 9000, '版本检查');
        try { localStorage.setItem('pv_updchk', String(Date.now())); } catch (e) {}
        const m = String((r && r.responseText) || '').match(/@version\s+([\d.]+)/);
        if (!m) return;
        const remote = m[1];
        if (this.vnum(remote) > this.vnum(this.cur)) {
          try { localStorage.setItem('pv_updnew', remote); } catch (e) {}
          this.show(remote);
          log('发现新版本 v' + remote + '（本地 ' + this.cur + '）→ 点标题栏右侧绿色小标去更新');
        } else {
          try { localStorage.removeItem('pv_updnew'); } catch (e) {}
          this.newer = '';
          if (el.upd) el.upd.style.display = 'none';
        }
      } catch (e) {
        /* 查不到就算，不影响刷课 */
      }
    },
    open() { try { window.open(this.url, '_blank', 'noopener'); } catch (e) {} },
  };

  /* ---------- 日志导出：日志 + 采样点 + 当前状态，存成 txt ---------- */
  function exportLog() {
    const pad = (n) => String(n).padStart(2, '0');
    const d = new Date();
    const stamp = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes());
    const L = [];
    L.push('学习通 · 章节学习次数冲量面板  v' + UPD.cur);
    L.push('导出时间：' + d.toLocaleString('zh-CN', { hour12: false }));
    L.push('页面：' + location.href);
    L.push('课程：courseid=' + CFG.courseid + '  clazzid=' + CFG.clazzid + '  cpi=' + CFG.cpi + '  enc=' + (CFG.enc ? CFG.enc.slice(0, 8) + '…' : '无'));
    L.push('目标：' + S.target + ' 次    单章停留：' + S.dwell + ' 秒');
    L.push('显示次数：' + (S.total || '--') + '（服务端 ' + S.server + ' + 待确认 ' + S.extra + '）    今日：' + (S.today || 0) + ' 次');
    L.push('进度：第 ' + S.cycle + ' 轮 · ' + Math.min(S.idx + 1, S.chapters.length || 47) + '/' + (S.chapters.length || 47) + ' 章    状态：' + ((STATE_TEXT[S.state] || STATE_TEXT.idle)[0]));
    L.push('跳过章节：' + S.badN + '    自动点弹窗：' + CLICKER.n + ' 次    速率：' + (S.rate > 0 ? (S.rate * 60).toFixed(2) + ' 次/分' : '未知'));
    L.push('开关：弹窗守护=' + (S.opts.clicker !== false) + '  提示音=' + (S.opts.sound !== false) + '  达标关标签=' + (S.opts.tclose === true));
    L.push('命名空间：' + (NS || '(无)'));
    L.push('');
    L.push('==== 运行日志（最近 ' + S.logLines.length + ' 条）====');
    if (S.logLines.length) L.push(...S.logLines); else L.push('（无）');
    L.push('');
    L.push('==== 次数采样点（每次变化一条，共 ' + S.samples.length + ' 条）====');
    L.push('时间\t次数\t增量');
    if (S.samples.length) {
      S.samples.forEach((s, i) => {
        const prev = i > 0 ? S.samples[i - 1].total : s.total;
        const delta = s.total - prev;
        const tt = new Date(s.t);
        L.push(pad(tt.getHours()) + ':' + pad(tt.getMinutes()) + ':' + pad(tt.getSeconds()) + '\t' + s.total + '\t' + (delta >= 0 ? '+' : '') + delta);
      });
    } else L.push('（无）');
    L.push('');
    L.push('==== 跳过名单 ====');
    const sk = SKIP.all();
    const ids = Object.keys(sk);
    if (ids.length) ids.forEach((id) => L.push(id + '：无效 ' + sk[id] + ' 次'));
    else L.push('（无）');
    try {
      const blob = new Blob(['\ufeff' + L.join('\r\n')], { type: 'text/plain;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '学习通PV日志_' + (CFG.courseid || 'course') + '_' + String(CFG.cpi || '').slice(-4) + '_' + stamp + '.txt';
      (document.body || document.documentElement).appendChild(a);
      a.click();
      setTimeout(() => { try { URL.revokeObjectURL(a.href); a.remove(); } catch (e) {} }, 4000);
      log('已导出：' + S.logLines.length + ' 条日志 + ' + S.samples.length + ' 个采样点');
    } catch (e) {
      log('导出失败：' + ((e && e.message) || e));
    }
  }

  /* ---------- 面板 ---------- */
  const css = `
  #pv-panel{position:fixed;right:16px;bottom:56px;width:288px;max-width:calc(100vw - 20px);max-height:calc(100vh - 24px);
    display:flex;flex-direction:column;box-sizing:border-box;z-index:2147483600;
    font:13px/1.5 "Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif;
    --pv-bg:#1f2430;--pv-hd:#2a3140;--pv-line:#39404f;--pv-txt:#e8eaed;--pv-sub:#8f9aab;
    --pv-strong:#cfd6e2;--pv-green:#7ee0a8;--pv-blue:#8ab4f8;--pv-track:#343a48;
    --pv-btn:#4c586e;--pv-btn-txt:#fff;--pv-input:#121722;--pv-logbg:#121722;--pv-loghd:#1a2130;--pv-logtxt:#93a1b5;
    --pv-shadow:0 10px 28px rgba(0,0,0,.42);
    color:var(--pv-txt);background:var(--pv-bg);border:1px solid var(--pv-line);
    border-radius:10px;box-shadow:var(--pv-shadow);overflow:hidden;user-select:none}
  @media (prefers-color-scheme: light){
    #pv-panel{--pv-bg:#ffffff;--pv-hd:#eef1f6;--pv-line:#d3d9e3;--pv-txt:#1f2430;--pv-sub:#5f6b7d;
      --pv-strong:#2b3446;--pv-green:#0f7a46;--pv-blue:#1a5fd0;--pv-track:#e3e7ef;
      --pv-btn:#e4e9f2;--pv-btn-txt:#26303f;--pv-input:#ffffff;--pv-logbg:#f6f8fb;--pv-loghd:#eaeef5;--pv-logtxt:#48546a;
      --pv-shadow:0 8px 22px rgba(28,40,64,.18)}
  }
  #pv-panel *{box-sizing:border-box}
  #pv-hd{display:flex;align-items:center;justify-content:space-between;padding:7px 10px;background:var(--pv-hd);cursor:move;flex:0 0 auto}
  #pv-hd b{font-size:12px;font-weight:600;color:var(--pv-strong)}
  #pv-hd .ops{display:flex;gap:8px;align-items:center}
  #pv-hd .ops i{font-style:normal;color:var(--pv-sub);cursor:pointer;font-size:13px;line-height:1}
  #pv-hd .ops #pv-upd{display:none;font-style:normal;font-size:10px;line-height:1.6;color:#0b1020;background:#7ee0a8;
    padding:0 6px;border-radius:9px;cursor:pointer;white-space:nowrap;font-weight:600}
  @media (prefers-color-scheme: light){ #pv-hd .ops #pv-upd{color:#062a17;background:#a8ecc4} }
  #pv-bd{padding:10px 12px 12px;overflow-y:auto;overflow-x:hidden;flex:1 1 auto;min-height:0}
  #pv-grip{position:absolute;right:1px;bottom:1px;width:14px;height:14px;cursor:nwse-resize;
    background:linear-gradient(135deg,transparent 46%,var(--pv-sub) 46%,var(--pv-sub) 56%,transparent 56%,transparent 66%,var(--pv-sub) 66%,var(--pv-sub) 76%,transparent 76%)}
  #pv-top{display:flex;align-items:flex-start;justify-content:space-between}
  #pv-num{font-size:24px;font-weight:700;color:var(--pv-green);letter-spacing:.5px;line-height:1.15}
  #pv-num s{text-decoration:none;font-size:15px;color:var(--pv-sub);font-weight:400}
  #pv-state{font-size:12px;padding-top:6px;color:var(--pv-blue);white-space:nowrap}
  #pv-track{height:10px;background:var(--pv-track);border-radius:0;margin:9px 0 8px;overflow:hidden}
  #pv-fill{height:100%;width:0;background:var(--pv-green);transition:width .35s ease}
  #pv-info{font-size:11px;color:var(--pv-sub);white-space:normal;line-height:1.4;word-break:break-word}
  #pv-eta{font-size:11px;color:var(--pv-blue);margin-top:3px;white-space:normal;line-height:1.45;word-break:break-word}
  #pv-lock{display:none;align-items:center;gap:6px;margin-top:8px;padding:4px 7px;border-radius:5px;
    background:#5a4420;color:#ffe3a8;font-size:11px;line-height:1.45;word-break:break-word}
  #pv-lock.on{display:flex}
  #pv-lock button{margin-left:auto;height:22px;border:0;border-radius:4px;background:#e0a83a;color:#231a06;
    font:11px/1 inherit;padding:0 7px;cursor:pointer;flex:0 0 auto}
  @media (prefers-color-scheme: light){
    #pv-lock{background:#fff4d6;color:#7a5400;border:1px solid #f0dcae}
    #pv-lock button{background:#d99b21;color:#2a1d02}
  }
  #pv-alert{display:none;align-items:center;gap:6px;margin-top:8px;padding:4px 7px;border-radius:5px;
    background:#5b1f1f;color:#ffc9c9;font-size:11px;line-height:1.45;word-break:break-word}
  #pv-alert.on{display:flex}
  #pv-alert button{margin-left:auto;height:22px;border:0;border-radius:4px;background:#e07a5f;color:#2b0d0a;
    font:11px/1 inherit;padding:0 7px;cursor:pointer;flex:0 0 auto}
  @media (prefers-color-scheme: light){
    #pv-alert{background:#ffe8e8;color:#8f2020;border:1px solid #f3c9c9}
    #pv-alert button{background:#d9534f;color:#fff}
  }
  #pv-btns{display:flex;gap:6px;margin-top:11px}
  #pv-btns button{flex:1;height:34px;border:0;border-radius:5px;cursor:pointer;font:12px/1 "Microsoft YaHei UI",sans-serif;
    color:var(--pv-btn-txt);background:var(--pv-btn);transition:filter .15s}
  #pv-btns button:hover{filter:brightness(1.12)}
  #pv-btns button.primary{background:#2f6fed;color:#fff}
  #pv-btns button.danger{background:#8b3d3d;color:#fff}
  #pv-btns button.on{box-shadow:inset 0 0 0 1px var(--pv-blue);filter:brightness(1.1)}
  #pv-btns button:disabled{opacity:.45;cursor:not-allowed;filter:none}
  #pv-more{display:none;margin-top:9px}
  #pv-more.open{display:block}
  #pv-more .row{display:flex;align-items:center;gap:6px;margin-bottom:6px;font-size:11px;color:var(--pv-sub)}
  #pv-more button{height:24px;border:0;border-radius:4px;background:var(--pv-btn);color:var(--pv-btn-txt);font:11px/1 inherit;padding:0 8px;cursor:pointer;flex:0 0 auto}
  #pv-more button:hover{filter:brightness(1.12)}
  #pv-enc{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:10px/1.4 Consolas,monospace;color:var(--pv-sub)}
  #pv-more input{width:58px;background:var(--pv-input);border:1px solid var(--pv-line);color:var(--pv-txt);border-radius:4px;padding:2px 5px;font:11px/1.4 inherit}
  #pv-logbox{display:none;margin-top:9px;border:1px solid var(--pv-line);border-radius:6px;overflow:hidden;background:var(--pv-logbg)}
  #pv-logbox.open{display:block}
  #pv-loghd{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:4px 7px;background:var(--pv-loghd);border-bottom:1px solid var(--pv-line);font-size:11px;color:var(--pv-sub)}
  #pv-loghd .acts{display:flex;gap:8px;flex:0 0 auto}
  #pv-loghd i{font-style:normal;color:var(--pv-blue);cursor:pointer}
  #pv-loglist{max-height:104px;overflow:auto;padding:5px 7px;font:11px/1.55 Consolas,monospace;color:var(--pv-logtxt);white-space:pre-wrap;word-break:break-all}
  #pv-more .chk{display:flex;align-items:center;gap:5px;font-size:11px;color:var(--pv-sub);margin-bottom:5px;cursor:pointer}
  #pv-more .chk input{width:auto;height:auto;margin:0;padding:0;cursor:pointer}
  #pv-mini{display:none;font-size:11px;color:var(--pv-green);white-space:nowrap;align-self:center;letter-spacing:.2px}
  #pv-panel.min{width:auto!important;min-width:120px}
  #pv-panel.min #pv-hd{padding:5px 9px}
  #pv-panel.min #pv-hd b{display:none}
  #pv-panel.min #pv-mini{display:inline}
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
        <span id="pv-mini">--/--</span>
        <div class="ops"><i id="pv-upd" title="有新版本"></i><i id="pv-logbtn" title="运行日志">▤</i><i id="pv-gear" title="设置">⚙</i><i id="pv-min" title="收起 / 迷你">—</i></div>
      </div>
      <div id="pv-bd">
        <div id="pv-top">
          <div id="pv-num">-- <s>/ <b id="pv-target">300</b></s></div>
          <div id="pv-state">未开始</div>
        </div>
        <div id="pv-track"><div id="pv-fill"></div></div>
        <div id="pv-info">等待数据…</div>
        <div id="pv-eta">预计 --</div>
        <div id="pv-lock"><span id="pv-lockinfo">另一个标签正在跑</span><button id="pv-take">抢回来</button></div>
        <div id="pv-alert"><span id="pv-alertinfo">页面异常</span><button id="pv-fixenc">重取 enc</button></div>
        <div id="pv-btns">
          <button id="pv-start" class="primary">开始</button>
          <button id="pv-pause">暂停</button>
          <button id="pv-resume">继续</button>
          <button id="pv-stop" class="danger">停止</button>
        </div>
        <div id="pv-logbox">
          <div id="pv-loghd"><span>运行日志 · 最近 8 条</span><span class="acts"><i id="pv-export" title="导出全部日志与采样点">导出</i><i id="pv-copy" title="复制全部日志">复制</i></span></div>
          <div id="pv-loglist"></div>
        </div>
        <div id="pv-more">
          <div class="row"><label>目标次数</label><input id="pv-in-target" type="number" min="1" max="9999">
            <label style="margin-left:8px">每章停留</label><input id="pv-in-dwell" type="number" min="25" max="90"><span>秒</span></div>
          <label class="chk"><input type="checkbox" id="pv-opt-clicker"><span>自动点「继续学习」等确认弹窗</span></label>
          <label class="chk"><input type="checkbox" id="pv-opt-sound"><span>达标时响一声</span></label>
          <label class="chk"><input type="checkbox" id="pv-opt-tclose"><span>达标后尝试关闭标签页</span></label>
          <div class="row"><button id="pv-clearskip">清空跳过名单</button><span id="pv-skipn">跳过 0 章</span></div>
          <div class="row"><button id="pv-reenc">重取 enc</button><span id="pv-enc">enc —</span></div>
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
      fill: host.querySelector('#pv-fill'), info: host.querySelector('#pv-info'),
      eta: host.querySelector('#pv-eta'), mini: host.querySelector('#pv-mini'),
      lock: host.querySelector('#pv-lock'), lockinfo: host.querySelector('#pv-lockinfo'),
      take: host.querySelector('#pv-take'), upd: host.querySelector('#pv-upd'),
      alert: host.querySelector('#pv-alert'), alertinfo: host.querySelector('#pv-alertinfo'),
      fixenc: host.querySelector('#pv-fixenc'),
      clearskip: host.querySelector('#pv-clearskip'), skipn: host.querySelector('#pv-skipn'),
      logbox: host.querySelector('#pv-logbox'), loglist: host.querySelector('#pv-loglist'),
      logbtn: host.querySelector('#pv-logbtn'), copy: host.querySelector('#pv-copy'),
      exp: host.querySelector('#pv-export'),
      start: host.querySelector('#pv-start'), pause: host.querySelector('#pv-pause'),
      resume: host.querySelector('#pv-resume'), stop: host.querySelector('#pv-stop'),
      more: host.querySelector('#pv-more'), gear: host.querySelector('#pv-gear'), min: host.querySelector('#pv-min'),
      inTarget: host.querySelector('#pv-in-target'), inDwell: host.querySelector('#pv-in-dwell'),
      optClicker: host.querySelector('#pv-opt-clicker'),
      optSound: host.querySelector('#pv-opt-sound'),
      optTclose: host.querySelector('#pv-opt-tclose'),
      grip: host.querySelector('#pv-grip'),
      reenc: host.querySelector('#pv-reenc'), enc: host.querySelector('#pv-enc'),
    };
    el.inTarget.value = S.target;
    el.inDwell.value = S.dwell;
    if (el.optClicker) el.optClicker.checked = S.opts.clicker !== false;
    if (el.optSound) el.optSound.checked = S.opts.sound !== false;
    if (el.optTclose) el.optTclose.checked = S.opts.tclose === true;
    if (S.logOpen && el.logbox) el.logbox.classList.add('open');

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
      const other = LOCK.holder();
      if (other) {
        log('另一个标签正在跑（' + fmtClock(other.ts) + '）→ 先点「抢回来」把运行权切到本标签，再点开始');
        S.otherTab = other;
        render();
        return;
      }
      LOCK.beat();
      S.cycle = 1; S.idx = 0; S.auto = true; setState('running');
      S.start0 = Date.now(); KS('start0', S.start0);
      KS('auto', true); LS.set('course', CFG.courseid); KS('idx', 0); KS('cycle', 1);
      log('开始：进入第 1 章');
      try { await ensureChapters(); goChapter(0); }
      catch (e) { S.auto = false; setState('error'); log('出错：' + ((e && e.message) || e)); }
    };
    el.pause.onclick = () => {
      if (!S.auto) return;
      S.auto = false;
      setState('paused');
      KS('auto', false);
      LOCK.release();
      stripAuto();
      log('已暂停（当前章停留结束后停下，可点继续）');
    };
    el.resume.onclick = () => {
      if (S.auto) return;
      if (S.state !== 'paused' && S.state !== 'stopped') return;
      const other = LOCK.holder();
      if (other) {
        log('另一个标签正在跑（' + fmtClock(other.ts) + '）→ 先点「抢回来」再继续');
        S.otherTab = other;
        render();
        return;
      }
      LOCK.beat();
      S.auto = true;
      setState('running');
      KS('auto', true);
      log('继续');
      if (S.chapters.length) goChapter(S.idx);
      else { ensureChapters().then(() => goChapter(S.idx)).catch((e) => log('出错：' + e.message)); }
    };
    el.stop.onclick = () => {
      S.auto = false;
      S.cycle = 0; S.idx = 0;
      setState('stopped');
      KS('auto', false); KS('idx', 0); KS('cycle', 0);
      LOCK.release();
      stripAuto();
      log('已停止');
    };
    el.gear.onclick = () => el.more.classList.toggle('open');
    el.logbtn.onclick = () => {
      S.logOpen = !S.logOpen;
      el.logbox.classList.toggle('open', S.logOpen);
      LS.set('logopen', S.logOpen);
      render();
    };
    if (el.copy) el.copy.onclick = async () => {
      const txt = S.logLines.join('\n');
      try {
        await navigator.clipboard.writeText(txt);
        log('日志已复制（' + S.logLines.length + ' 条）');
      } catch (e) {
        log('复制失败，可直接选中日志区拖动复制');
      }
    };
    if (el.exp) el.exp.onclick = () => exportLog();
    if (el.upd) el.upd.onclick = () => UPD.open();
    if (el.take) el.take.onclick = () => {
      LOCK.take();
      try { sessionStorage.setItem('pv_resume', '1'); } catch (e) {}
      log('已接管运行权，正在刷新…');
      setTimeout(() => { try { location.reload(); } catch (e) {} }, 350);
    };
    const bindOpt = (node, key, label) => {
      if (!node) return;
      node.onchange = () => {
        S.opts[key] = !!node.checked;
        LS.set('opt', S.opts);
        log('开关「' + label + '」' + (node.checked ? '已打开' : '已关闭'));
      };
    };
    bindOpt(el.optClicker, 'clicker', '自动点确认弹窗');
    bindOpt(el.optSound, 'sound', '达标提示音');
    bindOpt(el.optTclose, 'tclose', '达标后关标签页');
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
      renderMini();
    };
    el.inTarget.onchange = () => {
      S.target = Math.min(9999, Math.max(1, Number(el.inTarget.value) || 300));
      localStorage.setItem('pv_target', S.target);
      render();
    };
    el.inDwell.onchange = () => {
      S.dwell = Math.min(90, Math.max(25, Number(el.inDwell.value) || 35));
      el.inDwell.value = S.dwell;
      localStorage.setItem('pv_dwell', String(S.dwell));
      if (S.dwell <= 25) log('停留 25 秒是下限，再低容易被判无效不计次');
      render();
    };
    if (el.fixenc) el.fixenc.onclick = () => { if (el.reenc) el.reenc.click(); else log('设置里点「重取 enc」'); };
    if (el.clearskip) el.clearskip.onclick = () => {
      const n = Object.keys(SKIP.all()).length;
      KS('skip', {});
      S.badN = 0;
      log('已清空跳过名单（' + n + ' 章重新参与轮转）');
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
    /* 双击标题栏 = 面板跑出屏幕时的救命键（不用再去控制台清 pv_pos） */
    hd.addEventListener('dblclick', (e) => {
      if (e.target.id === 'pv-min' || e.target.id === 'pv-gear') return;
      LS.del('pos');
      host.style.left = '';
      host.style.top = '';
      host.style.right = '';
      host.style.bottom = '';
      log('面板位置已复位到右下角');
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
    /* 每 2.5 秒扫一次「继续学习」类确认弹窗 */
    if (!mount.ck) mount.ck = setInterval(() => CLICKER.tick(), 2500);
    /* 每 10 秒看一眼是不是停在报错页 */
    ERRWATCH.start();

    render();
  }

  /* ---------- 「继续学习」等确认弹窗守护（⚙ 里可勾选） ---------- */
  const CLICKER = {
    strong: /继续学习|是否还在学习|继续观看|我知道了|是否继续/,
    weak: /^(确定|知道了|继续|好的)$/,
    n: 0,
    lastLog: 0,
    inLayer(b) {
      try { return !!b.closest('.layui-layer,.layui-layer-btn,.popup,.pop,.mask,[class*=dialog],[class*=layer],[class*=pop]'); } catch (e) { return false; }
    },
    tick() {
      /* 后台标签页也要点：刷课基本都在后台，之前这里 return 会让守护形同虚设 */
      if (!S.opts.clicker) return;
      const now = Date.now();
      let list;
      try {
        list = document.querySelectorAll('button, a, input[type=button], input[type=submit], [role=button], .popbtn, .layui-layer-btn a');
      } catch (e) { return; }
      for (const b of list) {
        if (host && host.contains(b)) continue;
        if (b.__pvAt && now - b.__pvAt < 8000) continue; /* 同一个按钮 8 秒内只点一次，防连点 */
        const txt = String(b.textContent || b.value || '').replace(/\s+/g, '');
        if (!txt || txt.length > 12) continue;
        if (!(this.strong.test(txt) || (this.weak.test(txt) && this.inLayer(b)))) continue;
        let r = null;
        try { r = b.getBoundingClientRect(); } catch (e) { continue; }
        if (!r || r.width < 8 || r.height < 8 || b.disabled) continue;
        try { b.click(); } catch (e) { continue; }
        b.__pvAt = now;
        this.n += 1;
        if (now - this.lastLog > 4000) { this.lastLog = now; log('自动点了确认弹窗：「' + txt + '」'); }
      }
    },
  };

  /* ---------- 报错页盯梢：每 10 秒看一次，异常就在面板挂红条 ---------- */
  const ERRWATCH = {
    tk: null,
    last: '',
    tick() {
      const b = pageErrs();
      if (el.alert) {
        el.alert.classList.toggle('on', !!b);
        if (b && el.alertinfo) el.alertinfo.textContent = '当前页面：' + b;
      }
      if (b && b !== this.last) {
        log('页面异常：' + b + '（点「重取 enc」自救；自动流程会暂停）');
        beacon('pageerr', { msg: b.slice(0, 60) });
      } else if (!b && this.last) {
        log('页面已恢复正常');
      }
      this.last = b;
    },
    start() { if (this.tk) return; this.tk = setInterval(() => this.tick(), 10000); this.tick(); },
  };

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
    /* 账号标识：两个账号同时刷时靠这个认面板（cpi 后 4 位 + 是否会话兜底） */
    if (CFG.cpi) parts.push('cpi ' + String(CFG.cpi).slice(-4) + (CFG.cpiSess ? '(兜底)' : ''));
    if (S.cycle > 0) parts.push(`第 ${S.cycle} 轮`);
    if (S.auto || S.idx > 0) parts.push(`${Math.min(S.idx + 1, totalCh)}/${totalCh} 章`);
    if (S.today) parts.push(`今日 ${S.today} 次`);
    if (S.extra > 0) parts.push(`待确认 +${S.extra}`);
    if (S.badN > 0) parts.push(`跳过 ${S.badN} 章`);
    /* 卡住检测：5 分钟没涨就标出来，别让 ETA 一直乐观 */
    if (S.lastUp > 0 && (S.auto || S.state === 'running')) {
      const idleMin = Math.floor((Date.now() - S.lastUp) / 60000);
      if (idleMin >= 5) parts.push(`⚠ ${idleMin} 分钟没涨`);
    }
    parts.push(hhmmss());
    el.info.textContent = parts.join(' · ');
    el.info.style.color = (S.lastUp > 0 && (S.auto || S.state === 'running') && Date.now() - S.lastUp >= 300000) ? '#f0c460' : '';
    if (el.enc) el.enc.textContent = CFG.enc ? 'enc ' + CFG.enc.slice(0, 8) + '…' : 'enc 未取到';
    if (el.skipn) el.skipn.textContent = '跳过 ' + S.badN + ' 章';

    el.start.disabled = S.auto || S.state === 'done';
    el.pause.disabled = !S.auto;
    el.resume.disabled = everyNot(S.state);
    el.stop.disabled = S.state === 'stopped' && !S.auto;
    el.pause.classList.toggle('on', S.state === 'paused');
    el.resume.classList.toggle('primary', S.state === 'paused');

    if (el.lock) {
      const on = !!S.otherTab;
      el.lock.classList.toggle('on', on);
      if (on && el.lockinfo) el.lockinfo.textContent = '另一个标签正在跑 · ' + fmtClock(S.otherTab.ts);
    }

    renderEta();
    renderMini();

    /* 日志区只在内容真的变了才重绘：心跳每 3 秒渲染一次，否则会把滚动条一直拽到底 */
    if (el.loglist) {
      const stamp = S.logLines.length + '|' + (S.logLines[S.logLines.length - 1] || '');
      if (mount.logStamp !== stamp) {
        mount.logStamp = stamp;
        const stick = el.loglist.scrollHeight - el.loglist.scrollTop - el.loglist.clientHeight < 24;
        el.loglist.innerHTML = S.logLines.slice(-8).map((l) => `<div>${l.replace(/</g, '&lt;')}</div>`).join('');
        if (stick) el.loglist.scrollTop = el.loglist.scrollHeight;
      }
    }
  }
  const everyNot = (st) => !(st === 'paused' || st === 'stopped');

  /* ---------- 启动 ---------- */
  (async () => {
    try {
      mount();
      BADGE('');
      console.log('[PV v3.14] mounted', { url: location.href, auto: S.auto, idx: S.idx, cycle: S.cycle, enc: !!CFG.enc, cpi: CFG.cpi });
      beacon('boot', { ver: '3.14', auto: S.auto ? 1 : 0, cpi: CFG.cpi ? 1 : 0, enc: CFG.enc ? 1 : 0, ch: CFG.chapterId || '', idx: S.idx });
      const bad0 = pageErrs();
      if (bad0) {
        log('当前是学习通报错页：' + bad0);
        /* 自动模式下先自救：现场重取 enc 再继续，最多 3 次，避免死循环 */
        if (S.auto) {
          const tries = Number(KG('encfix', 0)) || 0;
          if (tries < 3) {
            KS('encfix', tries + 1);
            log('自动重取 enc 后续跑（第 ' + (tries + 1) + ' 次）');
            try {
              CFG.enc = '';
              S.goodEnc = '';
              LS.del(K('chapters'));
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
        try { KS('auto', false); } catch (e) {}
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
          if (t !== null && t >= S.target) {
            S.auto = false;
            KS('auto', false);
            setState('done');
            stripAuto();
          }
        } catch (e) {}
      });
      /* 多标签互斥：心跳锁 + 版本自检 */
      LOCK.start();
      UPD.check();
      /* 点过「抢回来」→ 刷新后自动接着跑 */
      try {
        if (sessionStorage.getItem('pv_resume') === '1') {
          sessionStorage.removeItem('pv_resume');
          if (!LOCK.holder() && S.state !== 'done') {
            S.auto = true;
            KS('auto', true);
            setState('running');
          }
        }
      } catch (e) {}
      if (S.auto && S.otherTab) {
        S.auto = false;
        KS('auto', false);
        setState('paused');
        log('另一个标签正在跑（' + fmtClock(S.otherTab.ts) + '）→ 本标签未接管，需要的话点「抢回来」');
      } else if (S.auto) {
        log(S.chapterId ? '继续自动流程' : '自动流程：前往第 ' + (S.idx + 1) + ' 章');
        await autoStep();
      }
    } catch (e) {
      console.error('[PV v3.14] fatal', e);
      try { BADGE('PV 3.14 启动失败：' + ((e && e.message) || e), '#8e0000'); } catch (_) {}
      try { log('启动失败：' + ((e && e.message) || e)); } catch (_) {}
    }
  })();
  } catch (err) {
    /* 同步阶段就出错（例如存储被禁）时，也要在页面上留下可见痕迹 */
    try { BADGE('PV 3.14 脚本出错：' + ((err && err.message) || err), '#8e0000'); } catch (_) {}
    try { console.error('[PV v3.14] fatal-sync', err); } catch (_) {}
  }
})();
