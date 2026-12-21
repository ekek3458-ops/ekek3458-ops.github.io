/* ============================================================
   효효 업무 (hyohyo.co.kr/office/) — 효효간병 통합 업무 프로그램
   · 병원동행(돌봄·동행) 관리자 API + PIN/토큰(care_admin_token_v1) 재사용
   · 가족간병 관리자 API(AKfycbzun73…)는 같은 PIN으로 로그인해 조회·상태 변경(휴지통 삭제·복구)
   · 기존 /apply/ · /settle/ · /care/ · /care-admin/ · 시트는 건드리지 않음
   ============================================================ */
(function () {
  'use strict';

  var CARE_API = 'https://script.google.com/macros/s/AKfycbxISa1wuxh4Iy9ajv_Am3QScISsZ4vAyfe7Dthd6ESiS74soiForFdKFkQBrjQr6i12/exec';
  var FAM_API  = 'https://script.google.com/macros/s/AKfycbzun73Fq9cIv0mJXcukZhIYqRKuCMAhu494aAI1HPhD3UBh7O3UPsbFn9FeD4pA1ku3Hw/exec';
  var SITE = 'https://hyohyo.co.kr';
  var TOK_KEY = 'care_admin_token_v1';
  var FAM_KEY = 'office_family_token_v1';
  var PH_KEY  = 'office_phrases_v1';
  var SNS_KEY = 'office_sns_v1';
  var TEL = '010-8477-2264';

  var MENUS = [
    { id: 'home',    label: '홈',            icon: 'icHome' },
    { id: 'family',  label: '가족간병 관리',  icon: 'icDoc' },
    { id: 'care',    label: '병원동행 관리',  icon: 'icHeart' },
    { id: 'sales',   label: '매출 · 정산',    icon: 'icChart' },
    { id: 'docs',    label: '서류 · 홍보물함', icon: 'icFolder' },
    { id: 'phrases', label: '문구보관함',     icon: 'icChat' },
    { id: 'sns',     label: 'SNS',           icon: 'icShare' }
  ];

  var ICONS = {
    icHome:   '<svg viewBox="0 0 24 24"><path d="M4 11.5 12 4l8 7.5"/><path d="M6.5 10v9.5h11V10"/><path d="M10 19.5v-5.5h4v5.5"/></svg>',
    icDoc:    '<svg viewBox="0 0 24 24"><path d="M7 3.5h7l3.5 3.5v13.5H7z"/><path d="M14 3.5V7h3.5"/><path d="M9.5 11h6M9.5 14.5h6M9.5 18h4"/></svg>',
    icHeart:  '<svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z"/><path d="M9 12h2l1-2 1.5 3.5L15 12h1"/></svg>',
    icChart:  '<svg viewBox="0 0 24 24"><path d="M4 20h16"/><path d="M7 16v-5M12 16V6M17 16v-8"/></svg>',
    icFolder: '<svg viewBox="0 0 24 24"><path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4.5l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v8.3A1.5 1.5 0 0 1 19 19.5H5A1.5 1.5 0 0 1 3.5 18z"/></svg>',
    icChat:   '<svg viewBox="0 0 24 24"><path d="M4 5.5h16v10.5H10l-4.5 3.5v-3.5H4z"/><path d="M8 9.5h8M8 12.5h5"/></svg>',
    icShare:  '<svg viewBox="0 0 24 24"><circle cx="6.5" cy="12" r="2.3"/><circle cx="17" cy="6" r="2.3"/><circle cx="17" cy="18" r="2.3"/><path d="M8.6 10.9 14.9 7.2M8.6 13.1l6.3 3.7"/></svg>'
  };

  var S = {
    token: '', famToken: '', menu: 'home',
    parents: [], teachers: [], careTime: '', careLoaded: false, careLoading: false, careErr: '',
    famRows: [], famSettle: [], famState: 'idle', famMsg: '', famTime: '',
    careTab: 1, careFilter: 'all', careQ: '',
    famFilter: 'all', famQ: '', famMemoDraft: {}, famSel: {}, famBusy: false,
    salesPeriod: 'month',
    calc: { admit: '', disch: '', days: '', rate: '5000' },
    docsCat: 'all', docsQ: '',
    phCat: 'all', phQ: '', phrases: [], phAdd: false, phEdit: null,
    sns: null, snsAutoT: null,
    previewId: null
  };

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function digits(v) { return String(v === undefined || v === null ? '' : v).replace(/[^0-9]/g, ''); }
  function comma(n) { n = Number(n) || 0; return n.toLocaleString('ko-KR'); }
  function won(n) { return comma(n) + '원'; }
  function p2(n) { return ('0' + n).slice(-2); }
  function telLink(t) {
    var d = digits(t); if (!d) return '-';
    if (d.length === 10 && d.charAt(0) !== '0') d = '0' + d;
    return '<a href="tel:' + d + '">' + esc(t) + '</a>';
  }
  function g(k, v, wide) {
    return '<div class="g' + (wide ? ' wide' : '') + '"><span class="k">' + esc(k) + '</span><span class="v">' + v + '</span></div>';
  }
  function searchIcon() {
    return '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';
  }
  var toastT = null;
  function toast(msg) {
    var el = $('toast'); if (!el) return;
    el.textContent = msg; el.className = 'toast on';
    clearTimeout(toastT); toastT = setTimeout(function () { el.className = 'toast'; }, 2200);
  }
  function copyText(text, btn, okMsg) {
    var msg = okMsg || '복사되었습니다 ✓';
    function done() {
      if (btn) {
        var had = btn.getAttribute('data-lbl');
        if (!had) { btn.setAttribute('data-lbl', btn.textContent); had = btn.textContent; }
        btn.classList.add('ok'); btn.textContent = '복사됨 ✓';
        setTimeout(function () { btn.classList.remove('ok'); btn.textContent = had; }, 1600);
      }
      toast(msg);
    }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.top = '-1000px';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      if (ok) done(); else toast('복사가 안 되면 글을 길게 눌러 복사해 주세요.');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(String(text)).then(done).catch(fallback);
    } else fallback();
  }

  /* ---------- dates ---------- */
  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function startOfWeek(d) { var x = startOfDay(d); var wd = (x.getDay() + 6) % 7; x.setDate(x.getDate() - wd); return x; }
  function startOfMonth(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
  function addDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
  function fmtMD(d) { return p2(d.getMonth() + 1) + '.' + p2(d.getDate()); }
  function fmtYMD(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function fmtDateTime(d) { return fmtYMD(d) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); }
  function dayName(d) { return ['일', '월', '화', '수', '목', '금', '토'][d.getDay()]; }
  function hmOf(s) { var m = String(s || '').match(/(\d{1,2}):(\d{2})\s*$/); return m ? p2(+m[1]) + ':' + m[2] : ''; }
  function parseCareTs(s) { var d = new Date(s); return isNaN(d.getTime()) ? null : d; }
  function parseFamTs(s) {
    var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
    return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : null;
  }
  /* 병원동행 서비스 날짜: 일정(when)에 적힌 날짜, 없으면 접수 ts */
  function careDate(p) {
    var ts = parseCareTs(p.ts);
    var s = String(p.when || '');
    var m = s.match(/(\d{4})[.\-\/]\s*(\d{1,2})[.\-\/]\s*(\d{1,2})/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    m = s.match(/(\d{1,2})\s*[\/월\.]\s*(\d{1,2})/);
    if (m) {
      var y = ts ? ts.getFullYear() : new Date().getFullYear();
      var d = new Date(y, +m[1] - 1, +m[2]);
      if (ts && d.getTime() < ts.getTime() - 60 * 864e5) d = new Date(y + 1, +m[1] - 1, +m[2]);
      return d;
    }
    return ts;
  }

  /* ---------- API ---------- */
  function postJson(url, action, args, cb) {
    var body;
    try { body = JSON.stringify({ action: action, args: args || [] }); } catch (e) { cb({ ok: false, message: '요청을 만들지 못했습니다.' }); return; }
    fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: body, redirect: 'follow'
    }).then(function (r) { return r.text(); })
      .then(function (t) {
        var o = null; try { o = JSON.parse(t); } catch (e) { o = null; }
        if (o) cb(o); else jsonp(url, action, args, cb);
      }).catch(function () { jsonp(url, action, args, cb); });
  }
  function jsonp(url, action, args, cb) {
    var name = 'officeCb' + Math.floor(Math.random() * 1e9);
    var s = document.createElement('script'), done = false;
    function fin(o) {
      if (done) return; done = true;
      try { delete window[name]; } catch (e) { window[name] = undefined; }
      if (s.parentNode) s.parentNode.removeChild(s);
      cb(o || { ok: false, message: '응답이 비어 있습니다.' });
    }
    window[name] = fin;
    s.onerror = function () { fin({ ok: false, message: '연결에 문제가 생겼습니다.' }); };
    s.src = url + '?mode=api&action=' + encodeURIComponent(action) + '&args=' + encodeURIComponent(JSON.stringify(args || [])) + '&callback=' + name + '&_=' + Date.now();
    document.head.appendChild(s);
    setTimeout(function () { fin({ ok: false, message: '연결이 오래 걸립니다. 잠시 뒤 다시 시도해 주세요.' }); }, 25000);
  }
  function careCall(action, args, cb) { postJson(CARE_API, action, args, cb); }
  function famCall(action, args, cb) { postJson(FAM_API, action, args, cb); }

  /* ---------- data load ---------- */
  function clearTokens() {
    S.token = ''; S.famToken = '';
    try { localStorage.removeItem(TOK_KEY); localStorage.removeItem(FAM_KEY); } catch (e) {}
  }
  function resetData() {
    S.parents = []; S.teachers = []; S.careTime = ''; S.careLoaded = false; S.careErr = '';
    S.famRows = []; S.famSettle = []; S.famState = 'idle'; S.famMsg = ''; S.famTime = ''; S.famMemoDraft = {}; S.famSel = {};
  }
  function loadCare(cb) {
    if (!S.token) { if (cb) cb(); return; }
    S.careLoading = true;
    careCall('list', [S.token], function (r) {
      S.careLoading = false;
      if (!r || !r.ok) {
        if (r && r.code === 'auth') { clearTokens(); resetData(); showLogin('다시 로그인해 주세요.'); if (cb) cb(); return; }
        S.careErr = (r && r.message) || '불러오지 못했습니다.';
        render(); if (cb) cb(); return;
      }
      S.parents = r.parents || []; S.teachers = r.teachers || [];
      S.careTime = r.time || ''; S.careLoaded = true; S.careErr = '';
      render(); if (cb) cb();
    });
  }
  function loadFamily(cb) {
    if (!S.famToken) { S.famState = 'auth'; render(); if (cb) cb(); return; }
    if (S.famState !== 'ok') { S.famState = 'loading'; render(); }
    famCall('appAdminData', [S.famToken], function (r) {
      if (!r || !r.ok) {
        if (r && /로그인/.test(r.message || '')) { S.famState = 'auth'; S.famMsg = '다시 연결이 필요합니다.'; }
        else { S.famState = 'err'; S.famMsg = (r && r.message) || '불러오지 못했습니다.'; }
        render(); if (cb) cb(); return;
      }
      S.famRows = r.rows || []; S.famFormCount = r.formCount || 0; S.famMemoDraft = {}; S.famSel = {};
      famCall('appAdminSettleList', [S.famToken], function (r2) {
        if (r2 && r2.ok) S.famSettle = r2.rows || [];
        S.famState = 'ok'; S.famTime = hmOf(new Date().getHours() + ':' + new Date().getMinutes());
        render(); if (cb) cb();
      });
    });
  }
  function famConnect(pin) {
    pin = String(pin || '').trim();
    if (!pin) { toast('PIN 번호를 입력해 주세요.'); return; }
    famCall('appAdminLogin', [pin], function (r) {
      if (!r || !r.ok) { toast((r && r.message) || '연결하지 못했습니다.'); return; }
      S.famToken = r.token;
      try { localStorage.setItem(FAM_KEY, r.token); } catch (e) {}
      S.famMsg = '';
      loadFamily();
    });
  }
  /* 가족간병 접수건 상태 변경 — 휴지통으로 옮기기('삭제') / 되돌리기('접수완료') */
  function famSetStatus(no, status, btn, okMsg) {
    if (!S.famToken) { toast('가족간병 관리자 연결이 필요합니다.'); return; }
    if (S.famBusy) return;
    var target = null;
    (S.famRows || []).forEach(function (r) { if (String(r.no) === String(no)) target = r; });
    if (!target) { toast('접수건을 찾지 못했습니다.'); return; }
    var had = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; }
    famCall('appAdminSetStatus', [S.famToken, no, status, null], function (r) {
      if (btn) { btn.disabled = false; if (btn.isConnected && had) btn.textContent = had; }
      if (!r || !r.ok) {
        if (r && /로그인/.test(r.message || '')) { S.famState = 'auth'; S.famMsg = '다시 연결이 필요합니다.'; render(); return; }
        toast((r && r.message) || '상태를 바꾸지 못했습니다.');
        return;
      }
      target.status = status; delete S.famSel[String(no)];
      render();
      toast(okMsg);
    });
  }
  /* 여러 건을 한 번에 처리 — appAdminSetStatus를 순서대로 호출 */
  function famBulkStatus(list, status, okMsg) {
    if (!S.famToken) { toast('가족간병 관리자 연결이 필요합니다.'); return; }
    if (S.famBusy) return;
    if (!list.length) return;
    S.famBusy = true;
    var total = list.length, done = 0, fail = 0, lastMsg = '';
    function finish() {
      S.famBusy = false; S.famSel = {};
      render();
      if (fail) toast('처리 ' + done + '건 · ' + fail + '건 실패' + (lastMsg ? ' (' + lastMsg + ')' : ''));
      else toast(okMsg);
    }
    function next(i) {
      if (i >= total) { finish(); return; }
      famCall('appAdminSetStatus', [S.famToken, list[i].no, status, null], function (r) {
        if (!r || !r.ok) {
          if (r && /로그인/.test(r.message || '')) { S.famBusy = false; S.famState = 'auth'; S.famMsg = '다시 연결이 필요합니다.'; render(); return; }
          fail++; if (r && r.message) lastMsg = r.message;
        } else {
          list[i].status = status; done++;
        }
        next(i + 1);
      });
    }
    next(0);
  }
  /* 가족간병 관리 메모 저장 — appAdminSetStatus(token, no, 현재 상태, 새 메모) */
  function famSaveMemo(no, memo, btn, okMsg) {
    if (!S.famToken) { toast('가족간병 관리자 연결이 필요합니다.'); return; }
    if (S.famBusy) return;
    var target = null;
    (S.famRows || []).forEach(function (r) { if (String(r.no) === String(no)) target = r; });
    if (!target) { toast('접수건을 찾지 못했습니다.'); return; }
    var status = famStatus(target);   /* 예전 이름(서류제출·서류발급)은 확정 이름으로 바꿔 저장 */
    memo = String(memo === undefined || memo === null ? '' : memo).trim().slice(0, 500);
    var had = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; }
    famCall('appAdminSetStatus', [S.famToken, no, status, memo], function (r) {
      if (btn) { btn.disabled = false; if (btn.isConnected && had) btn.textContent = had; }
      if (!r || !r.ok) {
        if (r && /로그인/.test(r.message || '')) { S.famState = 'auth'; S.famMsg = '다시 연결이 필요합니다.'; render(); return; }
        toast((r && r.message) || '메모를 저장하지 못했습니다.');
        return;
      }
      target.status = status; target.memo = memo;
      try { delete S.famMemoDraft[no]; } catch (e) {}
      render();
      toast(okMsg || '관리 메모를 저장했습니다.');
    });
  }

  /* ---------- login / shell ---------- */
  function showLogin(msg) {
    $('shell').classList.add('hidden');
    $('login').classList.remove('hidden');
    $('pin').value = '';
    $('err').textContent = msg || '';
    $('go').disabled = false; $('go').textContent = '들어가기';
    setTimeout(function () { try { $('pin').focus(); } catch (e) {} }, 60);
  }
  function doLogin() {
    var pin = ($('pin').value || '').trim();
    if (!pin) { $('err').textContent = 'PIN 번호를 입력해 주세요.'; return; }
    var b = $('go'); b.disabled = true; b.textContent = '확인 중…'; $('err').textContent = '';
    careCall('login', [pin], function (r) {
      if (!r || !r.ok) {
        b.disabled = false; b.textContent = '들어가기';
        $('err').textContent = (r && r.message) || 'PIN 번호가 맞지 않습니다.';
        return;
      }
      S.token = r.token;
      try { localStorage.setItem(TOK_KEY, r.token); } catch (e) {}
      b.disabled = false; b.textContent = '들어가기';
      enterApp();
      /* 가족간병 관리자도 같은 PIN으로 연결 (목록 조회 · 휴지통 삭제/복구) */
      famCall('appAdminLogin', [pin], function (fr) {
        if (fr && fr.ok && fr.token) {
          S.famToken = fr.token;
          try { localStorage.setItem(FAM_KEY, fr.token); } catch (e) {}
          S.famMsg = '';
          loadFamily();
        } else if (S.famState !== 'ok') {
          S.famState = 'auth';
          if (S.menu === 'home' || S.menu === 'family') render();
        }
      });
    });
  }
  function enterApp() {
    $('login').classList.add('hidden');
    $('shell').classList.remove('hidden');
    var h = (location.hash || '').replace('#', '');
    var ok = false;
    for (var i = 0; i < MENUS.length; i++) if (MENUS[i].id === h) ok = true;
    S.menu = ok ? h : (S.menu || 'home');
    render();
    loadCare();
    if (S.famToken) loadFamily(); else if (S.famState !== 'ok') S.famState = 'auth';
  }
  function logout() {
    clearTokens(); resetData();
    showLogin('');
  }
  function refreshAll() {
    var b = $('btnRefresh'); if (b) b.classList.add('spin');
    var left = 2, ended = false;
    function tick() { left--; if (left <= 0 && !ended) { ended = true; if (b) b.classList.remove('spin'); } }
    if (S.token) loadCare(tick); else { tick(); }
    if (S.famToken) loadFamily(tick); else { tick(); }
    setTimeout(function () { if (b) b.classList.remove('spin'); }, 12000);
  }

  /* ---------- navigation ---------- */
  function curMenu() { for (var i = 0; i < MENUS.length; i++) if (MENUS[i].id === S.menu) return MENUS[i]; return MENUS[0]; }
  function setMenu(id) {
    var ok = false; for (var i = 0; i < MENUS.length; i++) if (MENUS[i].id === id) ok = true;
    if (!ok) return;
    S.menu = id;
    try { history.replaceState(null, '', '#' + id); } catch (e) { location.hash = id; }
    closeDrawer();
    try { window.scrollTo(0, 0); } catch (e) {}
    render();
  }
  function renderNav() {
    var nav = $('nav'), qt = $('qtabs');
    if (!nav) return;
    var nf = (S.famState === 'ok') ? String(famActiveRows().length) : '·';
    var nc = S.careLoaded ? String((S.parents || []).length) : '·';
    nav.innerHTML = MENUS.map(function (m) {
      var badge = '';
      if (m.id === 'family') badge = '<span class="ncount" id="ncFam">' + nf + '</span>';
      if (m.id === 'care') badge = '<span class="ncount" id="ncCare">' + nc + '</span>';
      return '<button type="button" data-act="menu" data-menu="' + m.id + '" class="' + (S.menu === m.id ? 'on' : '') + '">' + ICONS[m.icon] + '<span>' + m.label + '</span>' + badge + '</button>';
    }).join('');
    qt.innerHTML = MENUS.map(function (m) {
      return '<button type="button" data-act="menu" data-menu="' + m.id + '" class="' + (S.menu === m.id ? 'on' : '') + '">' + m.label + '</button>';
    }).join('');
  }
  function syncNav() {
    renderNav();
  }
  function openDrawer() { $('side').classList.add('open'); $('ovl').classList.add('on'); }
  function closeDrawer() { $('side').classList.remove('open'); $('ovl').classList.remove('on'); }

  function render() {
    var m = curMenu();
    $('tbTitle').textContent = m.label;
    $('tbTime').textContent = S.careTime ? ('업데이트 ' + hmOf(S.careTime)) : '';
    renderNav();
    var v = $('view');
    if (m.id === 'home') v.innerHTML = pageHome();
    else if (m.id === 'family') v.innerHTML = pageFamily();
    else if (m.id === 'care') v.innerHTML = pageCare();
    else if (m.id === 'sales') v.innerHTML = pageSales();
    else if (m.id === 'docs') v.innerHTML = pageDocs();
    else if (m.id === 'phrases') v.innerHTML = pagePhrases();
    else if (m.id === 'sns') v.innerHTML = pageSns();
  }
  function refreshList() {
    if (S.menu === 'family') { var el = $('famList'); if (el) el.innerHTML = famListHtml(); }
    else if (S.menu === 'care') { var el2 = $('careList'); if (el2) el2.innerHTML = careListHtml(); }
    else if (S.menu === 'docs') { var el3 = $('docList'); if (el3) el3.innerHTML = docListHtml(); }
    else if (S.menu === 'phrases') { var el4 = $('phList'); if (el4) el4.innerHTML = phListHtml(); }
    else if (S.menu === 'sns') { var el5 = $('snsList'); if (el5) el5.innerHTML = snsListHtml(); updateSnsMeta(); }
    syncNav();
  }

  function pageHead(title, sub, actions) {
    return '<div class="page-head"><div><h1>' + esc(title) + '</h1>' + (sub ? '<p class="ph-sub">' + esc(sub) + '</p>' : '') + '</div>'
      + (actions ? '<div class="ph-act">' + actions + '</div>' : '') + '</div>';
  }
  function chipsHtml(group, items) {
    return '<div class="chips">' + items.map(function (it) {
      return '<button type="button" data-act="filter" data-group="' + group + '" data-val="' + esc(it[0]) + '" class="' + (it[3] ? 'on' : '') + '">' + esc(it[1]) + (it[2] !== undefined && it[2] !== null && it[2] !== '' ? '<span class="n">' + esc(it[2]) + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }
  function sb(st) {
    var m = { '대기': 'b-wait', '매칭중': 'b-match', '확정': 'b-fix', '완료': 'b-done', '취소': 'b-cancel', '삭제': 'b-cancel',
      '접수완료': 'b-done', '안내완료': 'b-fix', '간병중': 'b-live', '서류제출': 'b-fix', '서류발급': 'b-done',
      '서류제출완료': 'b-fix', '수수료입금완료': 'b-done', '서류발급완료': 'b-done', '보류': 'b-match', '검수대기': 'b-fix' };
    if (!st) return '';
    return '<span class="badge ' + (m[st] || 'b-wait') + '">' + esc(st) + '</span>';
  }

  /* ---------- 병원동행 계산 ---------- */
  function carePrice(p) {
    var m = String(p.service || '').match(/([0-9][0-9,]*)\s*원/);
    if (m) return Number(m[1].replace(/,/g, '')) || 0;
    var s = String(p.service || '');
    if (s.indexOf('8시간') >= 0 || s.indexOf('종일') >= 0) return 150000;
    if (s.indexOf('4시간') >= 0) return 80000;
    if (s.indexOf('2시간') >= 0 || s.indexOf('병원동행') >= 0) return 45000;
    return 0;
  }
  function serviceShort(p) {
    return String(p.service || '').replace(/\s*[—–\-·]\s*(?:₩\s*)?[0-9,]+\s*원\s*$/, '').replace(/\s*[0-9,]+\s*원\s*$/, '').trim() || '서비스';
  }
  function payOf(p) {
    var total = Number(digits(p.payTotal)) || 0;
    var hasTax = String(p.payTax === undefined || p.payTax === null ? '' : p.payTax).trim() !== '';
    var hasNet = String(p.payNet === undefined || p.payNet === null ? '' : p.payNet).trim() !== '';
    var tax = hasTax ? (Number(digits(p.payTax)) || 0) : Math.floor(total * 0.033);
    var net = hasNet ? (Number(digits(p.payNet)) || 0) : (total - tax);
    return { total: total, tax: tax, net: net, has: total > 0 };
  }
  function isWaitAssign(p) { return !p.teacher && p.status !== '완료' && p.status !== '취소'; }
  function isWaitDeposit(p) { return p.status !== '완료' && p.status !== '취소' && p.deposit !== '입금 확인'; }
  function sortParentsDesc(list) {
    return list.slice().sort(function (a, b) {
      var da = parseCareTs(a.ts), db = parseCareTs(b.ts);
      return (db ? db.getTime() : 0) - (da ? da.getTime() : 0);
    });
  }

  /* ============================================================
     1. 홈
     ============================================================ */
  function periodPack(from) {
    var now = new Date();
    var care = (S.parents || []).filter(function (p) { var d = parseCareTs(p.ts); return d && d >= from && d <= now; });
    var fam = (S.famRows || []).filter(function (r) {
      if (r.src === 'form' || famIsDeleted(r)) return false;
      var d = parseFamTs(r.ts); return d && d >= from && d <= now;
    });
    return {
      care: care.length,
      wait: care.filter(isWaitAssign).length,
      deposit: care.filter(isWaitDeposit).length,
      fam: fam.length
    };
  }
  function famSettles() {
    var seen = {}, out = [];
    (S.famSettle || []).forEach(function (r) {
      if ((r.status || '') === '삭제') return;   /* 휴지통(삭제) 정산 건은 매출·정산 집계에서 제외 */
      var k = [r.patient, r.admit, r.discharge].join('|');
      if (!seen[k] || String(r.ts || '') > String(seen[k].ts || '')) seen[k] = r;
    });
    for (var k in seen) if (Object.prototype.hasOwnProperty.call(seen, k)) out.push(seen[k]);
    out.sort(function (a, b) { return String(b.ts || '').localeCompare(String(a.ts || '')); });
    return out;
  }
  function pageHome() {
    var now = new Date();
    var w0 = startOfWeek(now), w1 = addDays(w0, 6);
    var m0 = startOfMonth(now), m1 = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    var tPack = periodPack(startOfDay(now)), wPack = periodPack(w0), mPack = periodPack(m0);
    function kpi(title, range, p) {
      return '<div class="kpi"><div class="kh"><b>' + title + '</b><span>' + range + '</span></div><div class="kg">'
        + '<div class="kcell' + (p.care ? ' hot' : '') + '"><div class="num">' + p.care + '<em>건</em></div><div class="lab">병원동행 신청</div></div>'
        + '<div class="kcell' + (p.wait ? ' warm' : '') + '"><div class="num">' + p.wait + '<em>건</em></div><div class="lab">배정 대기</div></div>'
        + '<div class="kcell' + (p.deposit ? ' warm' : '') + '"><div class="num">' + p.deposit + '<em>건</em></div><div class="lab">입금 대기</div></div>'
        + '<div class="kcell' + (p.fam ? ' cool' : '') + '"><div class="num">' + p.fam + '<em>건</em></div><div class="lab">가족간병 접수</div></div>'
        + '</div></div>';
    }
    var h = pageHead('홈', '오늘 할 일과 접수 현황을 한눈에 봅니다. · ' + now.getFullYear() + '.' + (now.getMonth() + 1) + '.' + now.getDate() + ' (' + dayName(now) + ')');
    h += '<div class="kpis">'
      + kpi('오늘', fmtMD(now) + ' (' + dayName(now) + ')', tPack)
      + kpi('이번 주', fmtMD(w0) + ' ~ ' + fmtMD(w1), wPack)
      + kpi('이번 달', (now.getMonth() + 1) + '월', mPack)
      + '</div>';

    /* 빠른 실행 + 가족간병 현황 */
    function qa(href, cls, mark, title, sub) {
      return '<a href="' + href + '" target="_blank" rel="noopener"><span class="qi ' + cls + '">' + mark + '</span><span class="qt"><b>' + title + '</b><small>' + sub + '</small></span><span class="ar">↗</span></a>';
    }
    var quick = '<div class="card"><h2>빠른 실행</h2><p class="csub">자주 여는 화면을 새 탭으로 바로 엽니다.</p><div class="quick">'
      + qa('/apply/', '', '접', '가족간병 접수', '환자 · 간병인 등록')
      + qa('/settle/', 'o', '퇴', '퇴원 접수', '서류 발급 · 수수료 정산')
      + qa('/care/', 'g', '동', '병원동행 신청', '초·중·고 돌봄 · 동행')
      + qa('/care-admin/', 'n', '관', '병원동행 관리자', '배정 · 정산 · 서명')
      + '</div></div>';

    var famBox;
    if (S.famState === 'ok') {
      var rows = famActiveRows();   /* 휴지통(삭제) 건은 홈 요약에서 제외 */
      var own = rows.filter(function (r) { return !famIsForm(r); });
      var forms = rows.filter(famIsForm);
      var c = { '접수완료': 0, '안내완료': 0, '간병중': 0, '서류제출완료': 0, '수수료입금완료': 0, '서류발급완료': 0, '보류': 0, '취소': 0 };
      own.forEach(function (r) { var st = famStatus(r); if (c[st] === undefined) c[st] = 0; c[st]++; });
      var stt = famSettles();
      var feeSum = 0; stt.forEach(function (r) { feeSum += Number(digits(r.fee)) || 0; });
      var stLine = '접수완료 ' + (c['접수완료'] || 0);
      if (c['안내완료']) stLine += ' · 안내완료 ' + c['안내완료'];
      if (c['간병중']) stLine += ' · 간병중 ' + c['간병중'];
      stLine += ' · 보류 ' + (c['보류'] || 0);
      famBox = '<div class="card"><h2>가족간병 현황 <span class="badge b-done">실시간</span></h2><p class="csub">접수 ' + rows.length + '건 · 자체 접수 기준</p>'
        + '<div class="sumline"><span class="sl-k">자체 접수</span><span class="sl-v">' + own.length + '건<em>' + stLine + '</em></span></div>'
        + '<div class="sumline"><span class="sl-k">1차 구글폼</span><span class="sl-v">' + forms.length + '건</span></div>'
        + '<div class="sumline"><span class="sl-k">퇴원 정산</span><span class="sl-v">' + stt.length + '건<em>수수료 ' + won(feeSum) + '</em></span></div>'
        + '<div style="margin-top:10px"><button type="button" class="btn soft sm" data-act="menu" data-menu="family">가족간병 관리 열기 →</button></div></div>';
    } else if (S.famState === 'loading') {
      famBox = '<div class="card"><h2>가족간병 현황</h2><p class="csub">가족간병 목록을 불러오는 중입니다…</p></div>';
    } else {
      famBox = '<div class="card"><h2>가족간병 현황 <span class="badge b-wait">연결 대기</span></h2>'
        + '<p class="csub">가족간병 관리자 연결이 필요합니다. PIN을 한 번 확인하면 접수·퇴원 현황이 여기에 표시됩니다.</p>'
        + '<button type="button" class="btn soft sm" data-act="menu" data-menu="family">가족간병 관리에서 연결하기 →</button></div>';
    }
    h += '<div class="home-grid">' + quick + famBox + '</div>';

    /* 최근 병원동행 신청 */
    var ps = sortParentsDesc(S.parents || []).slice(0, 3);
    h += '<div class="card"><h2>최근 병원동행 신청 <span class="badge b-cat">' + (S.careLoaded ? (S.parents || []).length + '건' : '불러오는 중') + '</span></h2>'
      + '<p class="csub">부모님 신청서(/care/)가 들어오면 바로 표시됩니다.</p>';
    if (!S.careLoaded) h += '<div class="muted" style="font-size:13px">불러오는 중…</div>';
    else if (!ps.length) h += '<div class="empty">아직 병원동행 신청이 없습니다.</div>';
    else {
      h += '<div class="mini-list">' + ps.map(function (p) {
        var d = parseCareTs(p.ts);
        return '<div class="mini"><div class="mi"><b>' + esc(p.guardian || '보호자') + '님 · ' + esc(p.child || '아이') + '</b><small>' + esc(p.hospital || '병원 미정') + (p.when ? ' · ' + esc(p.when) : '') + (d ? ' · 접수 ' + fmtMD(d) : '') + '</small></div>'
          + '<div class="mb">' + sb(p.status || '대기') + (p.deposit === '입금 확인' ? '<span class="badge b-done">입금 확인</span>' : '') + '</div></div>';
      }).join('') + '</div><div style="margin-top:10px"><button type="button" class="btn soft sm" data-act="menu" data-menu="care">병원동행 관리 열기 →</button></div>';
    }
    h += '</div>';

    /* 최근 가족간병 접수 */
    h += '<div class="card"><h2>최근 가족간병 접수</h2><p class="csub">가족간병 관리자에서 실시간으로 불러온 최근 접수입니다.</p>';
    if (S.famState !== 'ok') h += '<div class="muted" style="font-size:13px">' + (S.famState === 'loading' ? '불러오는 중…' : '가족간병 관리 연결 후 표시됩니다.') + '</div>';
    else {
      var fr = famActiveRows().slice(0, 3);
      if (!fr.length) h += '<div class="empty">가족간병 접수가 없습니다.</div>';
      else {
        h += '<div class="mini-list">' + fr.map(function (r) {
          var isForm = r.src === 'form' || String(r.no || '').indexOf('폼') === 0;
          return '<div class="mini"><div class="mi"><b>' + esc(r.patient || '(환자명 없음)') + ' · ' + esc(r.insurer || '보험사 미정') + '</b><small>' + esc(r.hospital || '병원 미정') + (r.caregiver ? ' · 간병인 ' + esc(r.caregiver) : '') + (r.ts ? ' · ' + esc(String(r.ts).slice(0, 16)) : '') + '</small></div>'
            + '<div class="mb">' + (isForm ? '<span class="badge b-form">1차 구글폼</span>' : sb(famStatus(r))) + '</div></div>';
        }).join('') + '</div><div style="margin-top:10px"><button type="button" class="btn soft sm" data-act="menu" data-menu="family">가족간병 관리 열기 →</button></div>';
      }
    }
    h += '</div>';
    return h;
  }

  /* ============================================================
     2. 가족간병 관리
     ============================================================ */
  function famIsForm(r) { return r.src === 'form' || String(r.no || '').indexOf('폼') === 0; }
  function famIsDeleted(r) { return (r.status || '') === '삭제'; }
  var FAM_STS = ['안내완료', '간병중', '서류제출완료', '수수료입금완료', '서류발급완료', '보류', '취소'];   /* 필터 칩·카드 상태 변경용(접수완료 제외) */
  /* 예전 이름으로 시트에 저장된 행도 확정 상태명과 같이 묶어 보이게 */
  var FAM_STS_ALIAS = { '서류제출': '서류제출완료', '서류발급': '서류발급완료' };
  function famStatus(r) { var st = (r && r.status) || '접수완료'; return FAM_STS_ALIAS[st] || st; }
  /* 원터치 태그 — 관리 메모에 [태그] 토글로 넣고 뺍니다 */
  var FAM_TAGS = [['설계사 소개', '🏷️ 설계사 소개'], ['입원 후 접수', '🏥 입원 후 접수']];
  function famTagOn(memo, tag) { return String(memo || '').indexOf('[' + tag + ']') >= 0; }
  function famToggleTag(memo, tag) {
    var m = String(memo || ''), tok = '[' + tag + ']';
    if (m.indexOf(tok) >= 0) return m.split(tok).join(' ').replace(/\s{2,}/g, ' ').trim();
    m = m.trim();
    return m ? m + ' ' + tok : tok;
  }
  function famActiveRows() { return (S.famRows || []).filter(function (r) { return !famIsDeleted(r); }); }
  function famFiltered() {
    var rows = S.famRows || [];
    var f = S.famFilter || 'all', q = String(S.famQ || '').trim().toLowerCase();
    return rows.filter(function (r) {
      var isForm = famIsForm(r), del = famIsDeleted(r);
      if (f === 'trash') { if (!del) return false; }
      else {
        if (del) return false;   /* 기본 목록(전체·상태별·1차 구글폼)에서는 휴지통 건 제외 */
        if (f === 'form') { if (!isForm) return false; }
        else if (f !== 'all') { if (isForm || famStatus(r) !== f) return false; }
      }
      if (q) {
        var hay = [r.no, r.patient, r.guardian, r.guardianTel, r.caregiver, r.careTel, r.hospital, r.room, r.insurer, r.route, r.memo, r.note].join(' ').toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }
  function famListHtml() {
    var rows = famFiltered();
    /* 필터 칩 클릭은 목록만 다시 그리므로(refreshList) 휴지통 안내도 여기에 둡니다 */
    var hint = S.famFilter === 'trash' ? '<p class="note" style="margin:0 0 10px">삭제한 접수건이 모이는 휴지통입니다. 카드의 <b>↩️ 복구</b>를 누르면 접수완료 상태로 되돌아갑니다.</p>' : '';
    if (!rows.length) return hint + '<div class="empty">' + (S.famFilter === 'trash' ? '휴지통이 비어 있습니다.' : '조건에 맞는 가족간병 접수가 없습니다.') + '</div>';
    return hint + famSelBarHtml(rows) + rows.map(famCard).join('');
  }
  /* 체크 선택 + 일괄 처리 막대 */
  function famSelBarHtml(rows) {
    var sel = rows.filter(function (r) { return S.famSel[String(r.no)]; });
    var selectable = rows.filter(function (r) { return !famIsForm(r); });
    var n = sel.length, isTrash = S.famFilter === 'trash';
    var allOn = selectable.length > 0 && n === selectable.length;
    var h = '<div class="selbar' + (n ? ' on' : '') + '">';
    h += '<button type="button" class="btn line sm" data-act="fam-sel-all"' + (S.famBusy ? ' disabled' : '') + '>' + (allOn ? '전체 해제' : '전체 선택') + '</button>';
    if (n) {
      h += '<span class="seln">' + n + '건 선택됨</span>';
      h += isTrash
        ? '<button type="button" class="btn g sm" data-act="fam-sel-restore"' + (S.famBusy ? ' disabled' : '') + '>선택한 ' + n + '건 복구</button>'
        : '<button type="button" class="btn danger sm" data-act="fam-sel-trash"' + (S.famBusy ? ' disabled' : '') + '>선택한 ' + n + '건 휴지통 이동</button>';
    } else {
      h += '<span class="selhint">카드를 체크하면 한 번에 처리할 수 있습니다.</span>';
    }
    h += '</div>';
    return h;
  }
  function famCard(r) {
    var isForm = famIsForm(r);
    var stShow = famIsDeleted(r) ? '삭제' : (isForm ? '' : famStatus(r));
    var tagBadges = '';
    if (!isForm) FAM_TAGS.forEach(function (tg) { if (famTagOn(r.memo, tg[0])) tagBadges += ' <span class="badge b-tag">' + tg[1] + '</span>'; });
    var h = '<div class="item">';
    var chk = isForm ? '' : '<input type="checkbox" class="famChk" data-no="' + esc(r.no) + '"' + (S.famSel[String(r.no)] ? ' checked' : '') + ' aria-label="' + esc((r.patient || '접수건') + ' 선택') + '">';
    h += '<div class="it-top"><div class="it-lead">' + chk + '<div><span class="it-name">' + esc(r.patient || '(환자명 없음)') + '</span> '
      + (stShow ? sb(stShow) : '') + (isForm ? ' <span class="badge b-form">1차 구글폼</span>' : '')
      + (r.insurer ? ' <span class="badge b-cat">' + esc(r.insurer) + '</span>' : '') + tagBadges + '</div></div>'
      + '<span class="it-no">' + esc(r.no || '') + '</span></div>';
    h += '<div class="it-sub">' + esc(r.ts || '') + (r.route ? ' · ' + esc(r.route) : '') + '</div>';
    h += '<div class="it-grid">';
    if (r.guardian || r.guardianTel) h += g('보호자', esc(r.guardian || '-') + (r.guardianTel ? ' · ' + telLink(r.guardianTel) : ''));
    if (r.caregiver || r.careTel) h += g('간병인', esc(r.caregiver || '-') + (r.careTel ? ' · ' + telLink(r.careTel) : ''));
    if (r.start) h += g('간병 시작', esc(r.start));
    if (r.hospital || r.room) h += g('병원', esc(r.hospital || '-') + (r.room ? ' ' + esc(r.room) : ''));
    if (r.method) h += g('일지 방법', esc(r.method));
    if (r.guardianRel) h += g('보호자 관계', esc(r.guardianRel));
    h += '</div>';
    var extras = [];
    if (r.extra2) extras.push(g('추가 간병인 2', esc(r.extra2)));
    if (r.extra3) extras.push(g('추가 간병인 3', esc(r.extra3)));
    if (r.fax) extras.push(g('병원 팩스', esc(r.fax)));
    if (r.email) extras.push(g('이메일', esc(r.email)));
    if (r.note) extras.push(g('특이사항', esc(r.note), true));
    if (r.memo) extras.push(g('관리 메모', esc(r.memo), true));
    if (r.submittedAt) extras.push(g('서류 제출일', esc(r.submittedAt)));
    if (extras.length) h += '<details><summary>상세 정보 · 메모</summary><div class="it-grid">' + extras.join('') + '</div></details>';
    var links = [];
    if (r.pdfUrl) links.push('<a href="' + esc(r.pdfUrl) + '" target="_blank" rel="noopener">회원가입 확인서 PDF</a>');
    if (r.admitUrl) links.push('<a class="dl" href="' + esc(r.admitUrl) + '" target="_blank" rel="noopener">입퇴원확인서</a>');
    if (r.transferUrl) links.push('<a class="dl" href="' + esc(r.transferUrl) + '" target="_blank" rel="noopener">계좌이체증</a>');
    if (links.length) h += '<div class="it-links">' + links.join('') + '</div>';
    /* 상태 변경 · 휴지통 삭제 · 복구 */
    if (famIsDeleted(r)) {
      h += '<div class="ctrl"><div class="ctrl-row"><span class="cl">관리</span><button type="button" class="btn g sm" data-act="fam-restore" data-no="' + esc(r.no) + '">↩️ 복구</button></div></div>';
    } else if (!isForm) {
      h += '<div class="ctrl">';
      h += '<div class="ctrl-row"><span class="cl">상태</span><div class="chips sm">' + FAM_STS.map(function (st) {
        return '<button type="button" data-act="fam-status" data-no="' + esc(r.no) + '" data-st="' + esc(st) + '" class="' + (famStatus(r) === st ? 'on' : '') + '">' + esc(st) + '</button>';
      }).join('') + '</div></div>';
      h += '<div class="ctrl-row"><span class="cl">태그</span><div class="chips sm">' + FAM_TAGS.map(function (tg) {
        var on = famTagOn(r.memo, tg[0]);
        return '<button type="button" data-act="fam-tag" data-no="' + esc(r.no) + '" data-tag="' + esc(tg[0]) + '" aria-pressed="' + (on ? 'true' : 'false') + '" class="' + (on ? 'on' : '') + '">' + tg[1] + '</button>';
      }).join('') + '</div></div>';
      var memoVal = (S.famMemoDraft && S.famMemoDraft[r.no] !== undefined) ? S.famMemoDraft[r.no] : (r.memo || '');
      h += '<div class="ctrl-row memo-row"><span class="cl">메모</span><input type="text" class="famMemoIn" data-no="' + esc(r.no) + '" maxlength="500" placeholder="관리 메모 입력 (예: 12/22 입원 예정)" value="' + esc(memoVal) + '" aria-label="관리 메모"><button type="button" class="btn soft sm" data-act="fam-memo-save" data-no="' + esc(r.no) + '">저장</button></div>';
      h += '<div class="ctrl-row"><span class="cl">관리</span><button type="button" class="btn danger sm" data-act="fam-delete" data-no="' + esc(r.no) + '">🗑️ 삭제</button></div>';
      h += '</div>';
    } else {
      h += '<div class="it-act"><span class="it-act-note">1차 구글폼 응답은 상태 변경·삭제를 할 수 없습니다.</span></div>';
    }
    h += '</div>';
    return h;
  }
  function settleSectionHtml() {
    var rows = famSettles();
    var feeSum = 0; rows.forEach(function (r) { feeSum += Number(digits(r.fee)) || 0; });
    var h = '<div class="card" style="margin-top:16px"><h2>퇴원 정산 <span class="badge b-cat">' + rows.length + '건</span>'
      + (rows.length ? ' <span class="badge b-fix">수수료 합계 ' + won(feeSum) + '</span>' : '') + '</h2>'
      + '<p class="csub">/settle/ 퇴원 접수에서 넘어온 정산 기록입니다. 같은 환자·기간 중복은 최신 1건만 표시합니다.</p>';
    if (!rows.length) return h + '<div class="empty">퇴원 정산 기록이 없습니다.</div></div>';
    h += '<div class="settle-list">';
    rows.forEach(function (r) {
      var links = [];
      if (r.confirmUrl) links.push('<a href="' + esc(r.confirmUrl) + '" target="_blank" rel="noopener">회원가입 확인서</a>');
      if (r.receiptUrl) links.push('<a href="' + esc(r.receiptUrl) + '" target="_blank" rel="noopener">영수증</a>');
      if (r.usageUrl) links.push('<a href="' + esc(r.usageUrl) + '" target="_blank" rel="noopener">사용 확인서</a>');
      if (r.contractUrl) links.push('<a href="' + esc(r.contractUrl) + '" target="_blank" rel="noopener">계약서</a>');
      if (r.admitUrl) links.push('<a class="dl" href="' + esc(r.admitUrl) + '" target="_blank" rel="noopener">입퇴원확인서</a>');
      if (r.transferUrl) links.push('<a class="dl" href="' + esc(r.transferUrl) + '" target="_blank" rel="noopener">계좌이체증</a>');
      h += '<div class="srow"><span class="sn">' + esc(r.patient || '-') + '</span>' + (r.status ? sb(FAM_STS_ALIAS[r.status] || r.status) : '')
        + '<span class="sd">' + esc(r.admit || '') + ' ~ ' + esc(r.discharge || '') + ' · ' + esc(r.days || '-') + '일'
        + (r.hospital ? ' · ' + esc(r.hospital) + (r.room ? ' ' + esc(r.room) : '') : '') + '</span>'
        + '<span class="sf">' + won(Number(digits(r.fee)) || 0) + '</span>'
        + (links.length ? '<div class="it-links" style="width:100%;margin-top:0">' + links.join('') + '</div>' : '') + '</div>';
    });
    h += '</div></div>';
    return h;
  }
  function famAuthCard() {
    return '<div class="card notice"><b>가족간병 관리자 연결이 필요합니다</b>'
      + '<p>' + esc(S.famMsg || '가족간병 관리자 PIN을 한 번 더 확인하면 접수·퇴원 현황을 바로 불러옵니다. (병원동행 관리자와 같은 PIN 번호)') + '</p>'
      + '<div class="toolrow" style="margin-bottom:0">'
      + '<input id="famPin" type="password" inputmode="numeric" maxlength="6" placeholder="PIN 번호" autocomplete="off" style="border:1.5px solid var(--line);border-radius:11px;padding:11px 12px;font-size:18px;letter-spacing:5px;width:150px;font-weight:800;background:#fff">'
      + '<button type="button" class="btn p" data-act="fam-connect">연결하기</button>'
      + '<a class="btn line" href="' + FAM_API + '?mode=admin" target="_blank" rel="noopener">기존 가족간병 관리자 열기 ↗</a>'
      + '</div></div>';
  }
  function pageFamily() {
    var h = pageHead('가족간병 관리', '가족간병 접수와 퇴원 정산 기록을 실시간으로 불러옵니다.',
      '<a class="btn sm line" href="/apply/" target="_blank" rel="noopener">간병인 등록 ↗</a>'
      + '<a class="btn sm line" href="/settle/" target="_blank" rel="noopener">퇴원 접수 ↗</a>'
      + '<a class="btn sm line" href="' + FAM_API + '?mode=admin" target="_blank" rel="noopener">기존 관리자 ↗</a>');
    if (S.famState === 'auth') return h + famAuthCard();
    if (S.famState === 'err') {
      return h + '<div class="card notice"><b>가족간병 목록을 불러오지 못했습니다</b><p>' + esc(S.famMsg || '') + '</p>'
        + '<button type="button" class="btn sm p" data-act="reload-family">다시 시도</button> '
        + '<a class="btn sm line" href="' + FAM_API + '?mode=admin" target="_blank" rel="noopener">기존 관리자 열기 ↗</a></div>';
    }
    if (S.famState === 'loading' || (S.famState !== 'ok' && !S.famRows.length)) {
      return h + '<div class="loading"><span class="sp"></span>가족간병 목록을 불러오는 중입니다…</div>';
    }
    var rows = S.famRows || [];
    var active = rows.filter(function (r) { return !famIsDeleted(r); });
    var trash = rows.filter(famIsDeleted);
    var own = active.filter(function (r) { return !famIsForm(r); });
    var forms = active.filter(famIsForm);
    var sts = FAM_STS;
    var counts = { all: active.length, form: forms.length, trash: trash.length };
    own.forEach(function (r) { var st = famStatus(r); counts[st] = (counts[st] || 0) + 1; });
    var items = [['all', '전체', counts.all]]
      .concat(FAM_STS.map(function (st) { return [st, st, counts[st] || 0]; }))
      .concat([['form', '1차 구글폼', counts.form], ['trash', '🗑️ 휴지통', counts.trash]]);
    items.forEach(function (it) { it[3] = (S.famFilter === it[0]); });
    h += '<div class="filterbar">' + chipsHtml('fam', items) + '</div>';
    h += '<div class="toolrow"><div class="search">' + searchIcon() + '<input id="famQ" type="search" placeholder="환자 · 보호자 · 간병인 · 병원 · 접수번호 검색" value="' + esc(S.famQ) + '"></div></div>';
    h += '<div id="famList">' + famListHtml() + '</div>';
    h += settleSectionHtml();
    h += '<p class="note">목록 카드의 <b>🗑️ 삭제</b>로 접수건을 휴지통에 옮기고, <b>🗑️ 휴지통</b> 칩에서 <b>↩️ 복구</b>(접수완료)할 수 있습니다. 그 밖의 상태 변경·서류 발급은 <a href="' + FAM_API + '?mode=admin" target="_blank" rel="noopener">기존 관리자</a>에서 하실 수 있습니다.</p>';
    return h;
  }

  /* ============================================================
     3. 병원동행 관리
     ============================================================ */
  function careFilterCounts() {
    var P = S.parents || [];
    return {
      all: P.length,
      wait: P.filter(isWaitAssign).length,
      dep: P.filter(isWaitDeposit).length,
      done: P.filter(function (p) { return p.status === '완료'; }).length,
      cancel: P.filter(function (p) { return p.status === '취소'; }).length
    };
  }
  function careParentFiltered() {
    var q = String(S.careQ || '').trim().toLowerCase();
    var f = S.careFilter || 'all';
    return sortParentsDesc(S.parents || []).filter(function (p) {
      if (f === 'wait' && !isWaitAssign(p)) return false;
      if (f === 'dep' && !isWaitDeposit(p)) return false;
      if (f === 'done' && p.status !== '완료') return false;
      if (f === 'cancel' && p.status !== '취소') return false;
      if (q) {
        var hay = [p.guardian, p.tel, p.child, p.hospital, p.hospRoom, p.place, p.from, p.service, p.teacher, p.when, p.memo].join(' ').toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }
  function careTeacherFiltered() {
    var q = String(S.careQ || '').trim().toLowerCase();
    var list = (S.teachers || []).slice().sort(function (a, b) {
      var da = parseCareTs(a.ts), db = parseCareTs(b.ts);
      return (db ? db.getTime() : 0) - (da ? da.getTime() : 0);
    });
    if (!q) return list;
    return list.filter(function (t) {
      var hay = [t.name, t.tel, t.area, t.time, t.days, t.career, t.job, t.gender, t.applyType, t.moveHelp].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function careListHtml() {
    if (S.careTab === 1) {
      var rows = careParentFiltered();
      if (!rows.length) return '<div class="empty">조건에 맞는 신청이 없습니다.<br><span style="font-size:12.5px">/care/ 신청서가 들어오면 이 화면에 바로 나타납니다.</span></div>';
      return rows.map(careParentCard).join('');
    }
    var ts = careTeacherFiltered();
    if (!ts.length) return '<div class="empty">조건에 맞는 선생님이 없습니다.</div>';
    return ts.map(careTeacherCard).join('');
  }
  function teacherOptions(sel) {
    var list = S.teachers || [];
    return '<option value="">선생님 선택…</option>' + list.map(function (t) {
      var nm = String(t.name || '') + (t.area ? ' · ' + String(t.area).split(/\s+/)[0] : '');
      return '<option value="' + esc(t.row) + '"' + (String(sel) === String(t.row) ? ' selected' : '') + '>' + esc(nm) + '</option>';
    }).join('');
  }
  function careParentCard(p) {
    var d = parseCareTs(p.ts);
    var depOk = (p.deposit === '입금 확인');
    var h = '<div class="item" data-prow="' + esc(p.row) + '">';
    h += '<div class="it-top"><div><span class="it-name">' + esc(p.guardian || '보호자') + '님</span> ' + sb(p.status || '대기') + ' '
      + (depOk ? '<span class="badge b-done">입금 확인</span>' : '<span class="badge b-wait">입금 대기</span>') + '</div>'
      + '<span class="it-no">#' + esc(p.row) + '</span></div>';
    h += '<div class="it-sub">' + (d ? fmtDateTime(d) : esc(p.ts || '')) + ' 접수</div>';
    h += '<div class="it-grid">';
    if (p.child) h += g('아이', esc(p.child));
    if (p.when) h += g('일정', esc(p.when));
    h += g('서비스', esc(p.service || '-'), true);
    if (p.hospital) h += g('병원', esc(p.hospital) + (p.hospRoom ? ' · ' + esc(p.hospRoom) : ''), true);
    if (p.place) h += g('만날 곳', esc(p.place), true);
    if (p.from) h += g('출발지', esc(p.from));
    if (p.teacherType) h += g('선생님 유형', esc(p.teacherType));
    if (p.transport) h += g('이동', esc(p.transport));
    if (p.childTel) h += g('아이 연락처', telLink(p.childTel));
    if (p.outpatient) h += g('외래 예약', esc(p.outpatient));
    h += '</div>';
    var extra = [];
    if (p.traits) extra.push(g('아이 성향', esc(p.traits), true));
    if (p.roundQ) extra.push(g('회진 질문', esc(p.roundQ), true));
    if (p.condition) extra.push(g('조건', esc(p.condition), true));
    if (p.insurance) extra.push(g('보험서류', esc(p.insurance)));
    if (p.allowance) extra.push(g('사용일당 특약', esc(p.allowance)));
    if (p.cashReceipt) extra.push(g('현금영수증', esc(p.cashReceipt)));
    if (p.source || p.review) extra.push(g('유입', esc(p.source || '') + (p.review ? ' · 후기할인 참여' : '')));
    if (p.memo) extra.push(g('메모', esc(p.memo), true));
    if (p.settleAccount) extra.push(g('정산 계좌', esc(p.settleAccount), true));
    if (p.payTotal || p.payNet) extra.push(g('지급 내역', '총액 ' + esc(p.payTotal || '-') + ' · 원천세 ' + esc(p.payTax || '-') + ' · 실입금 ' + esc(p.payNet || '-'), true));
    if (p.startAt) extra.push(g('시작 보고', esc(fmtDateTime(parseCareTs(p.startAt) || new Date(p.startAt)))));
    if (p.finAt) extra.push(g('종료 보고', esc(fmtDateTime(parseCareTs(p.finAt) || new Date(p.finAt)))));
    if (p.finRound) extra.push(g('회진·전달', esc(p.finRound), true));
    if (p.finNote) extra.push(g('식사·복약', esc(p.finNote), true));
    if (p.finJournal) extra.push(g('돌봄 일지', esc(String(p.finJournal).slice(-400)), true));
    if (extra.length) h += '<details><summary>상세 정보 · 진행 기록</summary><div class="it-grid">' + extra.join('') + '</div></details>';

    /* 배정 선생님 · 서명 */
    h += '<div class="assigned"><span>배정 선생님</span><b>' + (p.teacher ? esc(p.teacher) : '<span class="muted" style="font-weight:700">아직 없음</span>') + '</b>'
      + (p.sign ? '<button type="button" class="btn g sm" style="margin-left:auto" data-act="sign-view" data-kind="parent" data-row="' + esc(p.row) + '">보호자 서명 보기</button>' : '<small style="margin-left:auto">보호자 서명 없음</small>')
      + '</div>';

    /* 상태 · 입금 · 배정 처리 */
    h += '<div class="ctrl">';
    h += '<div class="ctrl-row"><span class="cl">상태</span><div class="chips sm">' + ['대기', '매칭중', '확정', '완료', '취소'].map(function (st) {
      return '<button type="button" data-act="st-save" data-row="' + esc(p.row) + '" data-st="' + esc(st) + '" class="' + ((p.status || '대기') === st ? 'on' : '') + '">' + esc(st) + '</button>';
    }).join('') + '</div></div>';
    h += '<div class="ctrl-row"><span class="cl">입금</span><div class="chips sm">' + ['입금 대기', '입금 확인'].map(function (st) {
      var cur = depOk ? '입금 확인' : '입금 대기';
      return '<button type="button" data-act="dep-save" data-row="' + esc(p.row) + '" data-st="' + esc(st) + '" class="' + (cur === st ? 'on' : '') + '">' + esc(st) + '</button>';
    }).join('') + '</div></div>';
    h += '<div class="ctrl-row"><span class="cl">배정</span><select id="assignSel_' + esc(p.row) + '" aria-label="배정할 선생님 선택">' + teacherOptions('') + '</select>'
      + '<button type="button" class="btn p sm" data-act="assign" data-row="' + esc(p.row) + '">배정·알리기</button></div>';
    h += '</div>';

    var links = [];
    if (p.key) links.push('<a href="/care/?mode=view&row=' + encodeURIComponent(p.row) + '&k=' + encodeURIComponent(p.key) + '" target="_blank" rel="noopener">부모님 확인 화면</a>');
    links.push('<a href="/care-admin/" target="_blank" rel="noopener">전체 관리자(문자·수정)</a>');
    h += '<div class="it-links">' + links.join('') + '</div>';
    h += '</div>';
    return h;
  }
  function careTeacherCard(t) {
    var d = parseCareTs(t.ts);
    var h = '<div class="item">';
    h += '<div class="it-top"><div><span class="it-name">' + esc(t.name || '(성함 없음)') + '</span> '
      + (t.applyType ? '<span class="badge b-fix">' + esc(t.applyType) + '</span> ' : '')
      + (t.moveHelp ? '<span class="badge b-match">' + esc(t.moveHelp) + '</span>' : '') + '</div>'
      + '<span class="it-no">#' + esc(t.row) + '</span></div>';
    h += '<div class="it-sub">' + (d ? fmtDateTime(d) : esc(t.ts || '')) + ' 등록</div>';
    h += '<div class="it-grid">';
    if (t.tel) h += g('연락처', telLink(t.tel));
    if (t.area) h += g('지역', esc(t.area));
    if (t.time) h += g('가능 시간', esc(t.time), true);
    if (t.days) h += g('가능 요일', esc(t.days));
    if (t.urgent) h += g('긴급 배정', esc(t.urgent));
    if (t.car) h += g('자차', esc(t.car));
    if (t.career) h += g('경력·자격', esc(t.career), true);
    if (t.gender || t.job) h += g('성별·직업', esc(t.gender || '-') + ' · ' + esc(t.job || '-'));
    if (t.birth) h += g('생년월일', esc(t.birth));
    if (t.account) h += g('입금 계좌', esc(t.account), true);
    h += '</div>';
    if (t.sign) h += '<div class="it-links"><button type="button" class="btn g sm" data-act="sign-view" data-kind="teacher" data-row="' + esc(t.row) + '">서명 완료 · 서명 보기</button></div>';
    else h += '<div class="note">업무위탁계약 전자서명 : 미완료 (종이 서면 필요)</div>';
    h += '</div>';
    return h;
  }
  function pageCare() {
    var h = pageHead('병원동행 관리', '부모님 신청과 선생님 지원 현황을 보고 상태를 바로 바꿉니다.',
      '<a class="btn sm line" href="/care/" target="_blank" rel="noopener">신청서 ↗</a>'
      + '<a class="btn sm line" href="/care/teacher/" target="_blank" rel="noopener">지원서 ↗</a>'
      + '<a class="btn sm line" href="/care-admin/" target="_blank" rel="noopener">전체 관리자 ↗</a>');
    if (!S.careLoaded && !S.careErr) return h + '<div class="loading"><span class="sp"></span>병원동행 데이터를 불러오는 중입니다…</div>';
    if (S.careErr) return h + '<div class="card notice"><b>병원동행 데이터를 불러오지 못했습니다</b><p>' + esc(S.careErr) + '</p><button type="button" class="btn sm p" data-act="reload-care">다시 시도</button></div>';
    h += '<div class="subtabs">'
      + '<button type="button" data-act="caretab" data-val="1" class="' + (S.careTab === 1 ? 'on' : '') + '">부모님 신청 ' + (S.parents || []).length + '</button>'
      + '<button type="button" data-act="caretab" data-val="2" class="' + (S.careTab === 2 ? 'on' : '') + '">선생님 지원 ' + (S.teachers || []).length + '</button>'
      + '</div>';
    if (S.careTab === 1) {
      var c = careFilterCounts();
      var items = [['all', '전체', c.all], ['wait', '배정 대기', c.wait], ['dep', '입금 대기', c.dep], ['done', '완료', c.done], ['cancel', '취소', c.cancel]];
      items.forEach(function (it) { it[3] = (S.careFilter === it[0]); });
      h += '<div class="filterbar">' + chipsHtml('care', items) + '</div>';
      h += '<div class="toolrow"><div class="search">' + searchIcon() + '<input id="careQ" type="search" placeholder="보호자 · 아이 · 병원 · 서비스 검색" value="' + esc(S.careQ) + '"></div></div>';
    } else {
      h += '<div class="toolrow"><div class="search">' + searchIcon() + '<input id="careQ" type="search" placeholder="성함 · 지역 · 경력 검색" value="' + esc(S.careQ) + '"></div></div>';
    }
    h += '<div id="careList">' + careListHtml() + '</div>';
    h += '<p class="note">상태·입금 칩과 배정은 기존 관리자(/care-admin/)와 같은 시트에 바로 저장됩니다. 부모님 확인 링크·요금 수정 등 전체 기능은 <a href="/care-admin/" target="_blank" rel="noopener">전체 관리자</a>에서 이용하실 수 있습니다.</p>';
    return h;
  }
  function findParent(row) { for (var i = 0; i < S.parents.length; i++) if (String(S.parents[i].row) === String(row)) return S.parents[i]; return null; }
  function findTeacher(row) { for (var i = 0; i < S.teachers.length; i++) if (String(S.teachers[i].row) === String(row)) return S.teachers[i]; return null; }
  function saveCare(row, fields, btn, okMsg, after) {
    if (!S.token) { toast('다시 로그인해 주세요.'); return; }
    var old = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; }
    careCall('save', [S.token, row, fields], function (r) {
      if (btn) { btn.disabled = false; if (old) btn.textContent = old; }
      if (!r || !r.ok) {
        if (r && r.code === 'auth') { clearTokens(); resetData(); showLogin('다시 로그인해 주세요.'); return; }
        toast((r && r.message) || '저장하지 못했습니다.');
        return;
      }
      if (after) after();
      refreshList();
      if (okMsg) toast(okMsg);
    });
  }

  /* ============================================================
     4. 매출 · 정산
     ============================================================ */
  function salesLines(period) {
    var now = new Date();
    var from = null, to = null;
    if (period === 'week') { from = startOfWeek(now); to = addDays(from, 6); }
    else if (period === 'month') { from = startOfMonth(now); to = new Date(now.getFullYear(), now.getMonth() + 1, 0); }
    var out = [];
    (S.parents || []).forEach(function (p) {
      if (p.status === '취소') return;
      var d = careDate(p); if (!d) return;
      if (from && (d < from || d > to)) return;
      var price = carePrice(p), pay = payOf(p);
      out.push({ p: p, date: d, price: price, payTotal: pay.total, payTax: pay.tax, payNet: pay.net, payHas: pay.has, profit: (price || 0) - (pay.total || 0) });
    });
    out.sort(function (a, b) { return b.date.getTime() - a.date.getTime(); });
    return out;
  }
  function calcOut() {
    var c = S.calc || {};
    var days = 0, dateUsed = false;
    if (c.admit && c.disch) {
      var a = new Date(c.admit + 'T00:00:00'), b = new Date(c.disch + 'T00:00:00');
      if (!isNaN(a.getTime()) && !isNaN(b.getTime()) && b.getTime() >= a.getTime()) {
        days = Math.round((b.getTime() - a.getTime()) / 86400000) + 1; dateUsed = true;
      }
    }
    if (!dateUsed) days = Math.max(0, parseInt(c.days || '0', 10) || 0);
    var rate = Math.max(0, parseInt(c.rate || '0', 10) || 0);
    return { days: days, rate: rate, fee: days * rate, dateUsed: dateUsed };
  }
  function calcOutHtml() {
    var r = calcOut();
    return won(r.fee) + '<small>' + r.days + '일 × ' + won(r.rate) + '</small>';
  }
  function pageSales() {
    var period = S.salesPeriod || 'month';
    var h = pageHead('매출 · 정산', '병원동행 매출(3.3% 원천징수 반영)과 가족간병 수수료를 자동으로 계산합니다.');
    h += '<div class="seg">' + [['week', '이번 주'], ['month', '이번 달'], ['all', '전체']].map(function (it) {
      return '<button type="button" data-act="salperiod" data-val="' + it[0] + '" class="' + (period === it[0] ? 'on' : '') + '">' + it[1] + '</button>';
    }).join('') + '</div>';

    var lines = salesLines(period);
    var sum = { price: 0, total: 0, tax: 0, net: 0, profit: 0, noPay: 0 };
    lines.forEach(function (l) {
      sum.price += l.price; sum.total += l.payTotal; sum.tax += l.payTax; sum.net += l.payNet; sum.profit += l.profit;
      if (!l.payHas) sum.noPay++;
    });
    h += '<div class="sumgrid">'
      + '<div class="sumcard rev"><div class="sk">병원동행 매출 총액</div><div class="sv">' + won(sum.price) + '</div><div class="ss">' + lines.length + '건 · 취소 제외</div></div>'
      + '<div class="sumcard"><div class="sk">선생님 지급 총액</div><div class="sv">' + won(sum.total) + '</div><div class="ss">' + (sum.noPay ? '지급 미입력 ' + sum.noPay + '건' : '세전 금액') + '</div></div>'
      + '<div class="sumcard"><div class="sk">원천징수 3.3%</div><div class="sv">' + won(sum.tax) + '</div><div class="ss">선생님 급여에서 공제</div></div>'
      + '<div class="sumcard"><div class="sk">선생님 실지급액</div><div class="sv">' + won(sum.net) + '</div><div class="ss">원천징수 후 입금액</div></div>'
      + '<div class="sumcard net"><div class="sk">순수익</div><div class="sv">' + won(sum.profit) + '</div><div class="ss">매출 − 선생님 지급총액</div></div>'
      + '</div>';

    h += '<div class="card"><h2>병원동행 매출 내역 <span class="badge b-cat">' + lines.length + '건</span></h2>'
      + '<p class="csub">서비스 일정 날짜 기준 · 취소 건 제외 · 매출은 신청서의 서비스 금액, 지급액은 관리자에 입력한 선생님 지급 총액입니다.</p>';
    if (!lines.length) {
      h += '<div class="empty">이 기간에 병원동행 매출이 없습니다.</div>';
    } else {
      h += '<p class="note only-sm" style="margin:0 0 6px">표는 좌우로 밀어서 보실 수 있습니다.</p>';
      h += '<div class="table-wrap"><table class="tb"><thead><tr>'
        + '<th>날짜</th><th>보호자</th><th>서비스</th><th>매출</th><th>지급총액</th><th>원천세 3.3%</th><th>실지급액</th><th>순수익</th>'
        + '</tr></thead><tbody>' + lines.map(function (l) {
          return '<tr><td>' + fmtMD(l.date) + ' (' + dayName(l.date) + ')</td>'
            + '<td>' + esc(l.p.guardian || '-') + '</td>'
            + '<td class="svc">' + esc(serviceShort(l.p)) + '</td>'
            + '<td class="plus">' + (l.price ? won(l.price) : '미정') + '</td>'
            + '<td>' + (l.payHas ? won(l.payTotal) : '미입력') + '</td>'
            + '<td>' + (l.payHas ? won(l.payTax) : '-') + '</td>'
            + '<td>' + (l.payHas ? won(l.payNet) : '-') + '</td>'
            + '<td class="' + (l.profit > 0 ? 'netc' : (l.profit < 0 ? 'minus' : '')) + '">' + won(l.profit) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
      h += '<p class="note">원천세 3.3%는 선생님 지급 총액에서 원천징수되는 금액이라, 순수익은 <b>매출 − 선생님 지급 총액</b>으로 계산합니다. 지급 총액이 아직 입력되지 않은 건은 지급 0원으로 계산됩니다.</p>';
    }
    h += '</div>';

    /* 가족간병 수수료 계산기 */
    var c = S.calc || {};
    var co = calcOut();
    h += '<div class="card"><h2>가족간병 수수료 계산기</h2>'
      + '<p class="csub">입원일 ~ 퇴원일을 고르거나 일수를 직접 넣으면 수수료가 바로 계산됩니다. (1일 수수료 × 입원일수)</p>'
      + '<div class="calc-grid">'
      + '<div class="calc-field"><label for="calcAdmit">입원일 ~ 퇴원일</label><div class="calc-date">'
      + '<input type="date" id="calcAdmit" value="' + esc(c.admit || '') + '" aria-label="입원일">'
      + '<span>~</span>'
      + '<input type="date" id="calcDisch" value="' + esc(c.disch || '') + '" aria-label="퇴원일"></div></div>'
      + '<div class="calc-field"><label for="calcDays">간병 일수 (일)</label><input type="number" id="calcDays" min="0" inputmode="numeric" placeholder="예) 3" value="' + esc(c.days || '') + '"' + (co.dateUsed ? ' readonly' : '') + '></div>'
      + '<div class="calc-field calc-rate"><label for="calcRate">1일 수수료 (원)</label><input type="number" id="calcRate" min="0" inputmode="numeric" value="' + esc(c.rate || '5000') + '"></div>'
      + '</div>'
      + '<div class="calc-out"><span class="co-k">예상 수수료</span><span class="co-v" id="calcOut">' + calcOutHtml() + '</span></div>'
      + '<p class="note">입원일과 퇴원일을 모두 넣으면 두 날짜를 포함한 일수가 자동으로 계산됩니다. 일수를 직접 고치려면 날짜를 비워 주세요.</p>'
      + '</div>';

    /* 퇴원 정산 기록 */
    var stt = famSettles();
    h += '<div class="card"><h2>가족간병 퇴원 정산 기록 <span class="badge b-cat">' + stt.length + '건</span></h2>'
      + '<p class="csub">/settle/ 퇴원 접수 기록 기준 · 같은 환자·기간 중복은 최신 1건만 표시합니다.</p>';
    if (S.famState !== 'ok') {
      h += '<div class="muted" style="font-size:13px">' + (S.famState === 'loading' ? '불러오는 중…' : '가족간병 관리 연결 후 표시됩니다.') + '</div>';
    } else if (!stt.length) {
      h += '<div class="empty">퇴원 정산 기록이 없습니다.</div>';
    } else {
      var feeAll = 0; stt.forEach(function (r) { feeAll += Number(digits(r.fee)) || 0; });
      h += '<div class="settle-list">' + stt.map(function (r) {
        return '<div class="srow"><span class="sn">' + esc(r.patient || '-') + '</span>' + (r.status ? sb(FAM_STS_ALIAS[r.status] || r.status) : '')
          + '<span class="sd">' + esc(r.admit || '') + ' ~ ' + esc(r.discharge || '') + ' · ' + esc(r.days || '-') + '일' + (r.careTotal && Number(digits(r.careTotal)) ? ' · 간병비 ' + won(Number(digits(r.careTotal))) : '') + '</span>'
          + '<span class="sf">' + won(Number(digits(r.fee)) || 0) + '</span></div>';
      }).join('') + '</div>'
        + '<p class="note">표시된 퇴원 정산 수수료 합계 : <b>' + won(feeAll) + '</b></p>';
    }
    h += '</div>';
    return h;
  }
  function onCalcInput(t) {
    if (!S.calc) S.calc = {};
    if (t.id === 'calcAdmit') S.calc.admit = t.value;
    else if (t.id === 'calcDisch') S.calc.disch = t.value;
    else if (t.id === 'calcDays') S.calc.days = t.value;
    else if (t.id === 'calcRate') S.calc.rate = t.value;
    var daysEl = $('calcDays');
    if (t.id === 'calcAdmit' || t.id === 'calcDisch') {
      var c = S.calc, days = 0, used = false;
      if (c.admit && c.disch) {
        var a = new Date(c.admit + 'T00:00:00'), b = new Date(c.disch + 'T00:00:00');
        if (!isNaN(a.getTime()) && !isNaN(b.getTime()) && b.getTime() >= a.getTime()) { days = Math.round((b.getTime() - a.getTime()) / 86400000) + 1; used = true; }
      }
      if (daysEl) { if (used) { daysEl.value = String(days); S.calc.days = String(days); daysEl.readOnly = true; } else { daysEl.readOnly = false; } }
      var outEl = $('calcOut'); if (outEl) outEl.innerHTML = calcOutHtml();
    } else {
      var outEl2 = $('calcOut'); if (outEl2) outEl2.innerHTML = calcOutHtml();
    }
  }

  /* ============================================================
     5. 서류 · 홍보물함
     ============================================================ */
  var DOC_CATS = [['all', '전체'], ['form', '서류 양식'], ['consult', '상담용 이미지'], ['guide', '실무 기준표'], ['flyer', '홍보지']];
  function catLabel(c) { for (var i = 0; i < DOC_CATS.length; i++) if (DOC_CATS[i][0] === c) return DOC_CATS[i][1]; return c; }
  function flyerItem(id, title, desc, file, thumb, badge) {
    var name = file.split('/').pop();
    var label = /\.png$/i.test(name) ? 'PNG 저장' : 'JPG 저장';
    return { id: id, cat: 'flyer', title: title, desc: desc, badge: badge || '', thumb: thumb, img: file,
      files: [{ label: label, href: file, dl: name }] };
  }
  var DOCS = [
    { id: 'worklog-form', cat: 'form', title: '간병인 근무일지 양식', desc: '빈 양식 · A4 1장 · 최대 15일 기록', badge: '',
      thumb: '/files/일지_미리보기_양식.jpg', img: '/files/효효간병_간병인_근무일지_양식.jpg',
      files: [
        { label: 'JPG 저장', href: '/files/효효간병_간병인_근무일지_양식.jpg', dl: '효효간병_간병인_근무일지_양식.jpg' },
        { label: 'PDF 다운로드', href: '/files/효효간병_간병인_근무일지_양식.pdf', dl: '효효간병_간병인_근무일지_양식.pdf' }
      ] },
    { id: 'worklog-ex', cat: 'form', title: '간병일지 작성 예시', desc: '작성 방법 · 시간 계산 예시', badge: '',
      thumb: '/files/일지_미리보기_작성예시.jpg', img: '/files/효효간병_간병인_근무일지_작성예시.jpg',
      files: [
        { label: 'JPG 저장', href: '/files/효효간병_간병인_근무일지_작성예시.jpg', dl: '효효간병_간병인_근무일지_작성예시.jpg' },
        { label: 'PDF 다운로드', href: '/files/효효간병_간병인_근무일지_작성예시.pdf', dl: '효효간병_간병인_근무일지_작성예시.pdf' }
      ] },
    { id: 'worklog-hand', cat: 'form', title: '수기 작성 예시', desc: '손으로 적으실 때 참고하는 예시', badge: '',
      thumb: '/files/수기작성_예시.jpg', img: '/files/수기작성_예시.jpg',
      files: [{ label: 'JPG 저장', href: '/files/수기작성_예시.jpg', dl: '수기작성_예시.jpg' }] },
    { id: 'worklog-fax', cat: 'form', title: '간병인 근무일지 (팩스용)', desc: '선명한 검정 테두리·검은 헤더 · 팩스 전송용', badge: '',
      thumb: '/office/assets/thumbs/worklog_fax_blackgrid.jpg', img: '/office/assets/worklog_fax_blackgrid.jpg',
      files: [{ label: 'JPG 저장', href: '/office/assets/worklog_fax_blackgrid.jpg', dl: '효효간병_간병인_근무일지_팩스용.jpg' }] },
    { id: 'samsung', cat: 'form', title: '삼성화재 간병일지 양식', desc: 'www.hyohyo.co.kr 버전 · 삼성화재 가입자분께 보내는 양식 (office 전용)', badge: '삼성화재',
      thumb: '/office/assets/thumbs/samsung_log_carelog_hyohyo.jpg', img: '/office/assets/samsung_log_carelog_hyohyo.jpg',
      files: [
        { label: 'JPG 저장', href: '/office/assets/samsung_log_carelog_hyohyo.jpg', dl: '삼성화재_간병일지_양식_hyohyo.jpg' },
        { label: 'PDF 다운로드', href: '/office/assets/samsung_log_carelog_hyohyo.pdf', dl: '삼성화재_간병일지_양식_hyohyo.pdf' }
      ] },
    { id: 'criteria', cat: 'guide', title: '실무 내규 · 보험사 지급기준표 (2026)', desc: '손해·생명보험사 간병보험 지급조건 및 등록·정산·청구 내부 규정 · 내부 상담·업무용', badge: '2026',
      thumb: '/office/assets/thumbs/insurance_criteria_2026.jpg', img: '/office/assets/insurance_criteria_2026.jpg',
      files: [{ label: 'JPG 저장', href: '/office/assets/insurance_criteria_2026.jpg', dl: '실무내규_보험사_지급기준표_2026.jpg' }] },
    { id: 'logo', cat: 'consult', title: '효효간병 로고 (ㅎㅎ 공식업체)', desc: '1080×1080 · 프로필·안내 이미지에 쓰는 공식 로고', badge: '',
      thumb: '/office/assets/thumbs/logo_official.jpg', img: '/office/assets/logo_official.jpg',
      files: [{ label: 'JPG 저장', href: '/office/assets/logo_official.jpg', dl: '효효간병_로고_공식업체.jpg' }] },
    { id: 'transfer', cat: 'consult', title: '간병비 이체 예시', desc: '아빠 계좌 → 엄마 계좌 · 통장 표시 ○○○간병비', badge: '',
      thumb: '/office/assets/thumbs/transfer_example.jpg', img: '/office/assets/transfer_example.jpg',
      files: [{ label: 'JPG 저장', href: '/office/assets/transfer_example.jpg', dl: '간병비_이체_예시.jpg' }] },
    { id: 'caution', cat: 'consult', title: '가족·지인간병 주의사항 A4', desc: '어르신·고객께 전달하는 등록 후 6가지 주의사항 (어르신용 큰 글씨)', badge: '',
      thumb: '/office/assets/thumbs/family_care_caution_a4.jpg', img: '/office/assets/family_care_caution_a4.jpg',
      files: [{ label: 'JPG 저장', href: '/office/assets/family_care_caution_a4.jpg', dl: '가족지인간병_주의사항_A4.jpg' }] },
    { id: 'namecard-simple', cat: 'consult', title: '창원시 제출용 심플 명함', desc: 'QR·등록번호 칸 제외 · 웹용 JPG', badge: '',
      thumb: '/office/assets/thumbs/namecard_changwon_simple.jpg', img: '/office/assets/namecard_changwon_simple.jpg',
      files: [{ label: 'JPG 저장', href: '/office/assets/namecard_changwon_simple.jpg', dl: '창원시_제출용_심플_명함.jpg' }] },
    flyerItem('fl-a4-color', '홍보지 A4 · 컬러', '210×297mm · 인쇄용', '/files/효효간병_홍보지_A4_컬러.jpg', '/files/thumbs/t-a4-color.jpg'),
    flyerItem('fl-a4-color-split', '홍보지 A4 · 컬러 2분할', 'A4 한 장에 2장 · 반 잘라 사용', '/files/효효간병_홍보지_A4_컬러_2분할.jpg', '/files/thumbs/t-a4-color-split.jpg'),
    flyerItem('fl-a4-bw', '홍보지 A4 · 흑백', '복사기·레이저 인쇄 절약용', '/files/효효간병_홍보지_A4_흑백.jpg', '/files/thumbs/t-a4-bw.jpg'),
    flyerItem('fl-a4-bw-split', '홍보지 A4 · 흑백 2분할', 'A4 한 장에 2장 · 흑백 인쇄용', '/files/효효간병_홍보지_A4_흑백_2분할.jpg', '/files/thumbs/t-a4-bw-split.jpg'),
    flyerItem('fl-b5-color', '가족간병안내 간편 · 컬러 (B5)', '182×257mm (B5) · 인쇄용', '/files/효효간병_홍보지_가족간병안내간편_B5_컬러.png', '/files/thumbs/t-designer-color.jpg'),
    flyerItem('fl-b5-bw', '가족간병안내 간편 · 흑백 (B5)', '182×257mm (B5) · 흑백 인쇄용', '/files/효효간병_홍보지_가족간병안내간편_B5_흑백.png', '/files/thumbs/t-designer-bw.jpg'),
    flyerItem('fl-designer-color', '설계사용 홍보지 · 컬러', '보험 설계사 · 제휴처 배포용', '/files/효효간병_홍보지_설계사용_컬러.jpg', '/office/assets/thumbs/flyer_designer_color.jpg'),
    flyerItem('fl-designer-bw', '설계사용 홍보지 · 흑백', '보험 설계사 · 제휴처 배포용 (흑백)', '/files/효효간병_홍보지_설계사용_흑백.jpg', '/office/assets/thumbs/flyer_designer_bw.jpg'),
    flyerItem('fl-delivery', '전달용 홍보지', 'QR 포함 · 바로 전달·캡처용', '/files/효효간병_홍보지_전달용.jpg', '/office/assets/thumbs/flyer_delivery.jpg')
  ];
  function findDoc(id) { for (var i = 0; i < DOCS.length; i++) if (DOCS[i].id === id) return DOCS[i]; return null; }
  function docLink(d) { return SITE + encodeURI(d.files[0].href); }
  function docsFiltered() {
    var c = S.docsCat || 'all', q = String(S.docsQ || '').trim().toLowerCase();
    return DOCS.filter(function (d) {
      if (c !== 'all' && d.cat !== c) return false;
      if (q) {
        var hay = [d.title, d.desc, catLabel(d.cat), d.badge].join(' ').toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }
  function docListHtml() {
    var items = docsFiltered();
    if (!items.length) return '<div class="empty" style="grid-column:1/-1">검색 결과가 없습니다.</div>';
    return items.map(function (d) {
      var h = '<div class="doc-card ' + d.cat + '" data-doc="' + d.id + '">';
      h += '<button type="button" class="doc-thumb" data-act="open-preview" data-item="' + d.id + '" aria-label="' + esc(d.title) + ' 크게 보기">'
        + '<img src="' + encodeURI(d.thumb) + '" alt="' + esc(d.title) + '" loading="lazy" decoding="async">'
        + '<span class="doc-more">크게 보기</span></button>';
      h += '<div class="doc-body"><div class="db-top"><span class="badge b-cat">' + esc(catLabel(d.cat)) + '</span>'
        + (d.badge ? '<span class="badge b-fix">' + esc(d.badge) + '</span>' : '') + '</div>';
      h += '<h3>' + esc(d.title) + '</h3><div class="dd">' + esc(d.desc) + '</div>';
      h += '<div class="doc-acts">' + d.files.map(function (f, i) {
        return '<a class="btn ' + (i === 0 ? 'p' : 'line') + ' sm" href="' + encodeURI(f.href) + '" download="' + esc(f.dl) + '">' + esc(f.label) + '</a>';
      }).join('')
        + '<button type="button" class="btn line sm" data-act="copy-doc-link" data-item="' + d.id + '">링크 복사</button>'
        + '</div></div></div>';
      return h;
    }).join('');
  }
  function pageDocs() {
    var h = pageHead('서류 · 홍보물함', '근무일지·상담용 이미지·실무 기준표·홍보지를 바로 미리 보고 저장하거나 링크를 복사합니다.');
    var items = [['all', '전체', DOCS.length]];
    DOC_CATS.slice(1).forEach(function (c) {
      var n = 0; DOCS.forEach(function (d) { if (d.cat === c[0]) n++; });
      items.push([c[0], c[1], n]);
    });
    items.forEach(function (it) { it[3] = (S.docsCat === it[0]); });
    h += '<div class="filterbar">' + chipsHtml('docs', items) + '</div>';
    h += '<div class="toolrow"><div class="search">' + searchIcon() + '<input id="docsQ" type="search" placeholder="근무일지 · 삼성화재 · 홍보지 · 이체 예시 검색" value="' + esc(S.docsQ) + '"></div></div>';
    h += '<div class="doc-grid" id="docList">' + docListHtml() + '</div>';
    h += '<p class="note">삼성화재 간병일지 양식은 홈페이지에는 노출하지 않고 이 업무 화면(office)에서만 받으실 수 있습니다. 모든 파일은 링크 복사로 카톡·문자에 바로 붙여 보낼 수 있습니다.</p>';
    return h;
  }
  function openDocModal(id) {
    var d = findDoc(id); if (!d) return;
    S.previewId = id;
    var html = '<div class="modalbox">'
      + '<div class="mh"><b>' + esc(d.title) + '</b><button type="button" class="mclose" data-act="modal-close" aria-label="닫기">✕</button></div>'
      + '<div class="mb"><img src="' + encodeURI(d.img) + '" alt="' + esc(d.title) + '"><div class="mdesc">' + esc(d.desc) + '</div></div>'
      + '<div class="mf">'
      + d.files.map(function (f, i) {
        return '<a class="btn ' + (i === 0 ? 'p' : 'line') + ' sm" href="' + encodeURI(f.href) + '" download="' + esc(f.dl) + '">' + esc(f.label) + '</a>';
      }).join('')
      + '<button type="button" class="btn soft sm" data-act="copy-doc-link" data-item="' + d.id + '">링크 복사</button>'
      + '<a class="btn line sm" href="' + encodeURI(d.img) + '" target="_blank" rel="noopener">새 탭에서 열기 ↗</a>'
      + '</div></div>';
    var m = $('modal'); m.innerHTML = html; m.classList.add('on');
    document.body.style.overflow = 'hidden';
  }
  function closeModal() {
    var m = $('modal'); if (!m) return;
    m.classList.remove('on'); m.innerHTML = ''; S.previewId = null;
    document.body.style.overflow = '';
  }

  /* ============================================================
     6. 문구보관함
     ============================================================ */
  var DEFAULT_PHRASES = [
    { id: 'd_ward', cat: '가족간병', title: '병동 · 간호사실 등록 안내',
      text: ['안녕하세요, 효효간병입니다.', '',
        "병원에 입원하시면 병동 간호사실에 '가족이 직접 간병 중입니다'라고 먼저 말씀해 주세요.",
        '간호기록지 작성도 함께 요청해 주시면 보험 청구 때 큰 도움이 됩니다.', '',
        '간병 중 바뀌는 일이 생기면(간호간병통합병동 이동, 퇴원, 간병인 교체 등) 바로 연락 주세요.',
        '간병인 교체·재입원 시에는 새로 등록하셔야 서류가 빠지지 않습니다.', '',
        '문의 010-8477-2264'].join('\n') },
    { id: 'd_discharge', cat: '가족간병', title: '퇴원 서류 · 이체 안내',
      text: ['안녕하세요, 효효간병입니다.', '',
        '퇴원하실 때 아래 두 가지 서류를 사진으로 찍어 문자(010-8477-2264)로 보내 주세요.',
        '1. 입·퇴원확인서',
        '2. 간병비 계좌이체증', '',
        "간병비는 환자(또는 보호자) 통장에서 간병인 통장으로 직접 이체해 주시고, 통장에 찍히는 이름은 '○○○간병비'로 부탁드립니다.",
        '(본인 계좌 → 본인 계좌 이체는 인정되지 않습니다.)', '',
        '서류 확인 후 발급 서류 안내와 수수료 계좌를 보내드립니다.'].join('\n') },
    { id: 'd_fee', cat: '가족간병', title: '수수료 계좌 안내',
      text: ['안녕하세요, 효효간병입니다.', '',
        '서류 발급 수수료 입금 계좌를 안내드립니다.',
        '· 은행 : 카카오뱅크',
        '· 계좌번호 : 3333-38-9753961',
        '· 예금주 : 권효정(효효간병)',
        '· 금액 : 1일 5,000원 × 입원일수', '',
        "입금하실 때 받는 분에 '환자 성함'을 적어 주시면 확인이 빠릅니다.",
        '입금이 확인되면 발급 서류 일체를 이메일·카카오톡으로 보내드립니다.'].join('\n') },
    { id: 'd_daangn_teacher', cat: '당근·SNS', title: '당근 채팅 · 지원자 안내 (/care/teacher/)',
      text: ['안녕하세요, 효효간병입니다.',
        '관심 가져 주셔서 감사합니다.', '',
        '아래 링크에서 로그인 없이 3분 만에 지원서를 작성하실 수 있어요.',
        'https://hyohyo.co.kr/care/teacher/', '',
        '· 하는 일 : 초·중·고 학생 입원 낮 돌봄(8시간), 하교 후 외래 병원동행',
        '· 급여 : 시급 12,000~15,000원 (프리랜서 3.3% 원천징수 후 지급)',
        '· 지역 : 창원', '',
        "지원서를 작성하시면 화면 아래 '지원완료 문자 보내기'로 010-8477-2264에 문자를 보내 주세요.",
        "궁금한 점은 이 채팅이나 카카오톡 채널 '효효간병'으로 편하게 문의해 주세요."].join('\n') },
    { id: 'd_daangn_parent', cat: '당근·SNS', title: '당근 채팅 · 부모님 안내 (/care/)',
      text: ['안녕하세요, 효효간병입니다.',
        '문의 주셔서 감사합니다.', '',
        '아래 링크에서 로그인 없이 3분 만에 신청서를 작성하실 수 있어요.',
        'https://hyohyo.co.kr/care/', '',
        '· 초·중·고 학생 입원 낮 돌봄(8시간) : 150,000원',
        '· 하교 후 외래 병원동행(기본 2시간) : 45,000원',
        '· 입원·퇴원 동행 : 문의', '',
        '신청서가 접수되면 담당 선생님 배정과 입금 안내를 문자로 보내드립니다.',
        '궁금한 점은 이 채팅으로 편하게 문의해 주세요.'].join('\n') },
    { id: 'd_care_ack', cat: '병원동행', title: '병원동행 · 선생님 지원 접수 확인',
      text: ['[효효간병] 지원서가 정상 접수되었습니다.',
        '○○○ 선생님, 지원해 주셔서 감사합니다.',
        '검토 후 배정이 정해지면 문자로 연락드립니다.', '',
        '· 급여 : 시급 12,000~15,000원',
        '· 정산 : 프리랜서 3.3% 원천징수 공제 후 이틀 내 입금', '',
        "문의는 카카오톡 채널 '효효간병'으로 부탁드립니다."].join('\n') },
    { id: 'd_care_match', cat: '병원동행', title: '병원동행 · 부모님께 배정 안내 (틀)',
      text: ['안녕하세요, 효효간병입니다.',
        '○○○님, 신청하신 돌봄·동행 건 담당 선생님이 정해졌습니다.', '',
        '· 만날 장소 : (만날 장소)',
        '· 아이 핸드폰 : (아이 핸드폰)',
        '· 병원 : (병원·층수/호실)',
        '· 일정 : (일정)',
        '· 서비스 : (서비스)',
        '· 담당 선생님 : (선생님 성함) 선생님 (연락처)', '',
        '예약 확정을 위해 선입금을 받고 있습니다.',
        '· 입금 계좌 : 카카오뱅크 3333-38-9753961',
        '· 예금주 : 권효정(효효간병)',
        '· 보내는 분 성함 : (보호자 성함)', '',
        '아래 링크에서 당일 시작·종료·돌봄 일지를 실시간으로 확인하실 수 있습니다.',
        '(부모님 확인 링크)', '',
        '문의 010-8477-2264'].join('\n') }
  ];
  var PH_CATS = ['전체', '가족간병', '병원동행', '당근·SNS', '기타'];
  function copyPhrase(p) { return { id: p.id, cat: p.cat, title: p.title, text: p.text, builtin: !!p.builtin }; }
  function loadPhrases() {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(PH_KEY) || 'null'); } catch (e) { saved = null; }
    if (saved && saved.length) S.phrases = saved;
    else {
      S.phrases = DEFAULT_PHRASES.map(function (p) { var o = copyPhrase(p); o.builtin = true; return o; });
      savePhrases();
    }
  }
  function savePhrases() { try { localStorage.setItem(PH_KEY, JSON.stringify(S.phrases)); } catch (e) {} }
  function findPhrase(id) { for (var i = 0; i < S.phrases.length; i++) if (S.phrases[i].id === id) return S.phrases[i]; return null; }
  function phrasesFiltered() {
    var c = S.phCat || 'all', q = String(S.phQ || '').trim().toLowerCase();
    return S.phrases.filter(function (p) {
      if (c !== 'all' && (p.cat || '기타') !== c) return false;
      if (q) { var hay = ((p.title || '') + ' ' + (p.text || '') + ' ' + (p.cat || '')).toLowerCase(); if (hay.indexOf(q) < 0) return false; }
      return true;
    });
  }
  function phraseFormHtml(p) {
    var isEdit = !!p;
    var cats = ['가족간병', '병원동행', '당근·SNS', '기타'];
    return '<div class="pform">'
      + '<div class="pform-row"><div><label for="phTitle">제목</label><input type="text" id="phTitle" maxlength="60" placeholder="예) 병원 입원 안내" value="' + esc(isEdit ? p.title : '') + '"></div>'
      + '<div><label for="phCat">분류</label><select id="phCat">' + cats.map(function (c) {
        return '<option value="' + esc(c) + '"' + ((isEdit && p.cat === c) ? ' selected' : '') + '>' + esc(c) + '</option>';
      }).join('') + '</select></div></div>'
      + '<label for="phText">문구</label><textarea id="phText" placeholder="복사해 보낼 문구를 적어 주세요.">' + esc(isEdit ? p.text : '') + '</textarea>'
      + '<div class="pform-acts"><button type="button" class="btn p sm" data-act="phrase-save" data-id="' + esc(isEdit ? p.id : '') + '">' + (isEdit ? '수정 저장' : '문구 저장') + '</button>'
      + '<button type="button" class="btn line sm" data-act="phrase-cancel">취소</button></div></div>';
  }
  function phListHtml() {
    var h = '';
    if (S.phEdit) { var pe = findPhrase(S.phEdit); if (pe) h += phraseFormHtml(pe); }
    else if (S.phAdd) h += phraseFormHtml(null);
    var items = phrasesFiltered();
    if (!items.length) return h + '<div class="empty">조건에 맞는 문구가 없습니다.</div>';
    return h + items.map(function (p) {
      return '<div class="phrase-card" data-ph="' + esc(p.id) + '">'
        + '<div class="phrase-top"><b>' + esc(p.title || '(제목 없음)') + '</b><span class="badge b-cat">' + esc(p.cat || '기타') + '</span>'
        + '<span class="pacts"><button type="button" data-act="phrase-edit" data-id="' + esc(p.id) + '">수정</button>'
        + '<button type="button" class="del" data-act="phrase-del" data-id="' + esc(p.id) + '">삭제</button></span></div>'
        + '<pre class="ptext" id="pt_' + esc(p.id) + '">' + esc(p.text || '') + '</pre>'
        + '<div class="phrase-foot"><button type="button" class="toggle" data-act="ptext-toggle" data-id="' + esc(p.id) + '">펼치기</button>'
        + '<button type="button" class="btn p copy" data-act="copy-phrase" data-id="' + esc(p.id) + '">복사</button></div></div>';
    }).join('');
  }
  function pagePhrases() {
    var h = pageHead('문구보관함', '자주 보내는 안내 문구를 한 번 눌러 복사합니다. 추가·수정·삭제한 문구는 이 브라우저에 저장됩니다.',
      '<button type="button" class="btn sm p" data-act="phrase-add-open">+ 새 문구</button>'
      + '<button type="button" class="btn sm line" data-act="phrase-reset">기본 문구 복원</button>');
    var counts = { '가족간병': 0, '병원동행': 0, '당근·SNS': 0, '기타': 0 };
    S.phrases.forEach(function (p) { var c = p.cat || '기타'; counts[c] = (counts[c] || 0) + 1; });
    var items = [['all', '전체', S.phrases.length], ['가족간병', '가족간병', counts['가족간병'] || 0], ['병원동행', '병원동행', counts['병원동행'] || 0],
      ['당근·SNS', '당근·SNS', counts['당근·SNS'] || 0], ['기타', '기타', counts['기타'] || 0]];
    items.forEach(function (it) { it[3] = (S.phCat === it[0]); });
    h += '<div class="filterbar">' + chipsHtml('ph', items) + '</div>';
    h += '<div class="toolrow"><div class="search">' + searchIcon() + '<input id="phQ" type="search" placeholder="제목 · 문구 내용 검색" value="' + esc(S.phQ) + '"></div></div>';
    h += '<div id="phList">' + phListHtml() + '</div>';
    return h;
  }
  function phraseSave(id) {
    var title = ($('phTitle') ? $('phTitle').value : '').trim();
    var cat = ($('phCat') ? $('phCat').value : '기타') || '기타';
    var text = ($('phText') ? $('phText').value : '').replace(/\r\n/g, '\n');
    if (!title) { toast('제목을 적어 주세요.'); if ($('phTitle')) $('phTitle').focus(); return; }
    if (!text.trim()) { toast('문구 내용을 적어 주세요.'); if ($('phText')) $('phText').focus(); return; }
    if (id) {
      var p = findPhrase(id); if (!p) return;
      p.title = title; p.cat = cat; p.text = text;
      toast('문구를 수정했습니다.');
    } else {
      S.phrases.unshift({ id: 'c_' + Date.now(), cat: cat, title: title, text: text, builtin: false });
      toast('새 문구를 추가했습니다.');
    }
    S.phAdd = false; S.phEdit = null;
    savePhrases(); render();
  }

  /* ============================================================
     7. SNS
     ============================================================ */
  var SNS_LINKS = [
    { name: '카카오톡 채널', sub: '효효간병 채널 · 고객 상담', url: 'https://pf.kakao.com/_CNtNX', cls: 'kakao', mark: 'K' },
    { name: '카카오톡 채널 관리자', sub: '채널 홈 · 소식 · 자동응답 관리', url: 'https://center-pf.kakao.com/', cls: 'kakao', mark: 'K' },
    { name: '네이버 블로그', sub: '네이버 검색 유입 · 글 발행', url: 'https://blog.naver.com/gyeongnam23', cls: 'blog', mark: 'N' },
    { name: '인스타그램', sub: '@hyohyo3458 · 카드뉴스 · 릴스', url: 'https://www.instagram.com/hyohyo3458/', cls: 'insta', mark: 'I' },
    { name: '스레드', sub: '@hyohyo3458 · 반말 일상 글', url: 'https://www.threads.com/@hyohyo3458', cls: 'threads', mark: '@' },
    { name: '당근 비즈프로필', sub: '당근비즈니스 · 소식 · 구인', url: 'https://business.daangn.com/', cls: 'daangn', mark: 'D' },
    { name: '네이버 플레이스', sub: '효효간병 플레이스 · 새소식 · 리뷰', url: 'https://m.place.naver.com/place/3825599777/home', cls: 'place', mark: 'P' }
  ];
  var DEFAULT_SNS = [
    '인스타 카드뉴스 4종 발행',
    '스레드 반말 자기소개 게시',
    '블로그 글 5편 발행',
    '당근 소식 · 구인글 게시',
    '릴스 2편 업로드',
    '칼럼 · 인물 인터뷰 발행'
  ];
  function loadSns() {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(SNS_KEY) || 'null'); } catch (e) { saved = null; }
    if (!saved || !saved.items || !saved.items.length) {
      saved = { items: DEFAULT_SNS.map(function (t, i) { return { id: 's' + (i + 1), text: t, done: false, note: '' }; }), memo: '' };
      S.sns = saved; saveSns();
    } else S.sns = saved;
  }
  function saveSns() { try { localStorage.setItem(SNS_KEY, JSON.stringify(S.sns)); } catch (e) {} }
  function saveSnsSoon() {
    clearTimeout(S.snsAutoT);
    S.snsAutoT = setTimeout(function () {
      saveSns(); var a = $('snsAuto'); if (a) a.textContent = '저장됨 ✓ ' + hmOf(new Date().getHours() + ':' + new Date().getMinutes());
    }, 350);
  }
  function snsListHtml() {
    if (!S.sns) loadSns();
    var items = S.sns.items || [];
    if (!items.length) return '<div class="empty" style="padding:18px 14px">체크 항목이 없습니다. 아래에서 새 항목을 추가해 보세요.</div>';
    return items.map(function (it) {
      return '<div class="chk' + (it.done ? ' done' : '') + '" data-sid="' + esc(it.id) + '">'
        + '<label class="cb"><input type="checkbox" class="snsChk" data-id="' + esc(it.id) + '"' + (it.done ? ' checked' : '') + '><span>' + esc(it.text) + '</span></label>'
        + '<button type="button" class="x" data-act="sns-del" data-id="' + esc(it.id) + '" aria-label="항목 삭제">✕</button>'
        + '<input type="text" class="chk-note snsNote" data-id="' + esc(it.id) + '" placeholder="메모 (선택) · 예) 12/19 오전 발행" value="' + esc(it.note || '') + '">'
        + '</div>';
    }).join('');
  }
  function updateSnsMeta() {
    if (!S.sns) return;
    var items = S.sns.items || [];
    var done = 0; items.forEach(function (it) { if (it.done) done++; });
    var c = $('snsCount'); if (c) c.textContent = done + ' / ' + items.length;
    var bar = $('snsBar'); if (bar) bar.style.width = (items.length ? Math.round(done * 100 / items.length) : 0) + '%';
  }
  function pageSns() {
    if (!S.sns) loadSns();
    var h = pageHead('SNS', '효효간병 공식 채널을 바로 열고, 최근 만든 글·이미지 발행 상황을 체크합니다.');
    h += '<div class="sns-grid">' + SNS_LINKS.map(function (s) {
      return '<a class="sns-link" href="' + esc(s.url) + '" target="_blank" rel="noopener"><span class="sns-ico ' + s.cls + '">' + esc(s.mark) + '</span>'
        + '<span class="st"><b>' + esc(s.name) + '</b><small>' + esc(s.sub) + '</small></span><span class="ar">↗</span></a>';
    }).join('') + '</div>';

    var snsItems = S.sns.items || [], snsDone = 0;
    snsItems.forEach(function (it) { if (it.done) snsDone++; });
    var snsPct = snsItems.length ? Math.round(snsDone * 100 / snsItems.length) : 0;
    h += '<div class="card"><h2>발행 체크리스트 <span class="badge b-cat" id="snsCount">' + snsDone + ' / ' + snsItems.length + '</span></h2>'
      + '<p class="csub">최근 만든 글·이미지를 발행하면 체크해 주세요. 체크·메모는 이 브라우저에 자동 저장됩니다.</p>'
      + '<div class="progress"><i id="snsBar" style="width:' + snsPct + '%"></i></div>'
      + '<div class="chk-list" id="snsList">' + snsListHtml() + '</div>'
      + '<div class="chk-add"><input id="snsNew" type="text" maxlength="80" placeholder="새 체크 항목 (예: 12월 4주차 카드뉴스)"><button type="button" class="btn p sm" data-act="sns-add">+ 추가</button></div>'
      + '</div>';

    h += '<div class="card"><h2>발행 메모</h2><p class="csub">오늘 올린 글, 예약 발행, 반응 메모를 자유롭게 적어 두세요.</p>'
      + '<textarea class="memo-area" id="snsMemo" placeholder="예) 12/19 인스타 카드뉴스 1~4 발행 완료 · 블로그 2편 예약 …">' + esc(S.sns.memo || '') + '</textarea>'
      + '<div class="autosave" id="snsAuto">입력하면 자동 저장됩니다</div></div>';
    return h;
  }
  function updateSnsMetaDeferred() { setTimeout(updateSnsMeta, 0); }

  /* ============================================================
     모달 (서명 보기 / 미리보기)
     ============================================================ */
  function showSign(kind, row) {
    var t = null;
    if (kind === 'parent') { var p = findParent(row); t = p; }
    else { t = findTeacher(row); }
    if (!t || !t.sign) { toast('저장된 서명이 없습니다.'); return; }
    var isParent = kind === 'parent';
    var title = isParent ? ((t.guardian || '') + ' 보호자님 서명') : ((t.name || '') + ' 선생님 서명');
    var note = isParent
      ? '위 내용 확인 및 개인정보 수집·이용·담당 선생님 제3자 제공에 전자서명으로 동의했습니다. (접수 ' + esc(t.ts ? fmtDateTime(parseCareTs(t.ts) || new Date(t.ts)) : '') + ' · #' + esc(t.row) + ')'
      : '업무위탁계약 핵심 조항에 전자서명으로 동의했습니다. (접수 ' + esc(t.ts ? fmtDateTime(parseCareTs(t.ts) || new Date(t.ts)) : '') + ' · #' + esc(t.row) + ')';
    var html = '<div class="modalbox"><div class="mh"><b>' + esc(title) + '</b><button type="button" class="mclose" data-act="modal-close" aria-label="닫기">✕</button></div>'
      + '<div class="mb"><img src="' + esc(t.sign) + '" alt="전자서명"><div class="mdesc">' + note + '</div></div></div>';
    var m = $('modal'); m.innerHTML = html; m.classList.add('on');
    document.body.style.overflow = 'hidden';
  }

  /* ============================================================
     이벤트
     ============================================================ */
  document.addEventListener('click', function (e) {
    var t = e.target;
    var el = t && t.closest ? t.closest('[data-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-act');
    if (act === 'menu') {
      e.preventDefault(); setMenu(el.getAttribute('data-menu'));
    } else if (act === 'filter') {
      var grp = el.getAttribute('data-group'), val = el.getAttribute('data-val');
      if (grp === 'fam') { S.famFilter = val; S.famSel = {}; }
      else if (grp === 'care') S.careFilter = val;
      else if (grp === 'docs') S.docsCat = val;
      else if (grp === 'ph') S.phCat = val;
      var bar = el.parentNode;
      if (bar && bar.children) Array.prototype.forEach.call(bar.children, function (c) { c.classList.toggle('on', c === el); });
      refreshList();
    } else if (act === 'salperiod') {
      S.salesPeriod = el.getAttribute('data-val'); render();
    } else if (act === 'caretab') {
      S.careTab = Number(el.getAttribute('data-val')) || 1; render();
      var v = $('view'); if (v) { try { window.scrollTo(0, 0); } catch (er) {} }
    } else if (act === 'fam-connect') {
      famConnect($('famPin') ? $('famPin').value : '');
    } else if (act === 'fam-sel-all') {
      var vis = famFiltered().filter(function (r) { return !famIsForm(r); });
      var allOn = vis.length > 0 && vis.every(function (r) { return S.famSel[String(r.no)]; });
      if (allOn) S.famSel = {};
      else { var nm = {}; vis.forEach(function (r) { nm[String(r.no)] = true; }); S.famSel = nm; }
      refreshList();
    } else if (act === 'fam-sel-trash') {
      var btar = famFiltered().filter(function (r) { return !famIsForm(r) && S.famSel[String(r.no)]; });
      if (!btar.length) return;
      if (!window.confirm('선택한 ' + btar.length + '건을 휴지통으로 옮길까요?')) return;
      famBulkStatus(btar, '삭제', '선택한 ' + btar.length + '건을 휴지통으로 옮겼습니다.');
    } else if (act === 'fam-sel-restore') {
      var btar2 = famFiltered().filter(function (r) { return !famIsForm(r) && S.famSel[String(r.no)]; });
      if (!btar2.length) return;
      if (!window.confirm('선택한 ' + btar2.length + '건을 접수완료로 복구할까요?')) return;
      famBulkStatus(btar2, '접수완료', '선택한 ' + btar2.length + '건을 접수완료로 복구했습니다.');
    } else if (act === 'fam-memo-save') {
      var mno = el.getAttribute('data-no'), minp = null, mins = document.querySelectorAll('.famMemoIn');
      for (var mi = 0; mi < mins.length; mi++) if (String(mins[mi].getAttribute('data-no')) === String(mno)) minp = mins[mi];
      famSaveMemo(mno, minp ? minp.value : ((S.famMemoDraft && S.famMemoDraft[mno]) || ''), el, '관리 메모를 저장했습니다.');
    } else if (act === 'fam-tag') {
      var tno = el.getAttribute('data-no'), ttag = el.getAttribute('data-tag') || '';
      var tcur = null, tins = document.querySelectorAll('.famMemoIn');
      for (var ti = 0; ti < tins.length; ti++) if (String(tins[ti].getAttribute('data-no')) === String(tno)) tcur = tins[ti].value;
      if (tcur === null) tcur = (S.famMemoDraft && S.famMemoDraft[tno] !== undefined) ? S.famMemoDraft[tno] : '';
      var tnew = famToggleTag(tcur, ttag);
      famSaveMemo(tno, tnew, el, famTagOn(tnew, ttag) ? ('「' + ttag + '」 태그를 붙였습니다.') : ('「' + ttag + '」 태그를 뗐습니다.'));
    } else if (act === 'fam-status') {
      var sno = el.getAttribute('data-no'), sst = el.getAttribute('data-st');
      for (var fi = 0; fi < S.famRows.length; fi++) {
        if (String(S.famRows[fi].no) === String(sno) && famStatus(S.famRows[fi]) === sst) return;   /* 이미 같은 상태 */
      }
      famSetStatus(sno, sst, el, '상태를 ' + sst + (((sst.charCodeAt(sst.length - 1) - 0xAC00) % 28) ? '으로' : '로') + ' 바꿨습니다.');
    } else if (act === 'fam-delete') {
      var dno = el.getAttribute('data-no');
      if (!window.confirm('이 접수건을 휴지통으로 옮길까요?')) return;
      famSetStatus(dno, '삭제', el, '휴지통으로 옮겼습니다.');
    } else if (act === 'fam-restore') {
      famSetStatus(el.getAttribute('data-no'), '접수완료', el, '접수완료로 복구했습니다.');
    } else if (act === 'reload-family') {
      loadFamily();
    } else if (act === 'reload-care') {
      loadCare();
    } else if (act === 'st-save') {
      var row = el.getAttribute('data-row'), st = el.getAttribute('data-st');
      var p = findParent(row); if (!p) return;
      saveCare(row, [{ col: '매칭상태', value: st }], el, '상태를 ' + st + '(으)로 바꿨습니다.', function () { p.status = st; });
    } else if (act === 'dep-save') {
      var row2 = el.getAttribute('data-row'), dst = el.getAttribute('data-st');
      var p2 = findParent(row2); if (!p2) return;
      saveCare(row2, [{ col: '입금상태', value: dst }], el, dst === '입금 확인' ? '입금 확인으로 저장했습니다.' : '입금 대기로 되돌렸습니다.', function () { p2.deposit = dst; });
    } else if (act === 'assign') {
      var row3 = el.getAttribute('data-row');
      var p3 = findParent(row3); if (!p3) return;
      var sel = $('assignSel_' + row3);
      var trow = sel ? sel.value : '';
      if (!trow) { toast('배정할 선생님을 선택해 주세요.'); return; }
      var t3 = findTeacher(trow); if (!t3) { toast('선생님을 찾지 못했습니다.'); return; }
      var teacherStr = (t3.name || '') + ' (' + (t3.tel || '') + ')';
      saveCare(row3, [{ col: '매칭상태', value: '매칭중' }, { col: '배정선생님', value: teacherStr }], el, (t3.name || '') + ' 선생님으로 배정했습니다.', function () { p3.teacher = teacherStr; p3.status = '매칭중'; });
    } else if (act === 'sign-view') {
      showSign(el.getAttribute('data-kind') || 'teacher', el.getAttribute('data-row'));
    } else if (act === 'open-preview') {
      openDocModal(el.getAttribute('data-item'));
    } else if (act === 'copy-doc-link') {
      var d = findDoc(el.getAttribute('data-item')); if (!d) return;
      copyText(docLink(d), el);
    } else if (act === 'modal-close') {
      closeModal();
    } else if (act === 'copy-phrase') {
      var ph = findPhrase(el.getAttribute('data-id')); if (!ph) return;
      copyText(ph.text || '', el, '복사되었습니다 ✓');
    } else if (act === 'ptext-toggle') {
      var pre = $('pt_' + el.getAttribute('data-id')); if (!pre) return;
      var open = pre.classList.toggle('open');
      el.textContent = open ? '접기' : '펼치기';
    } else if (act === 'phrase-add-open') {
      S.phAdd = true; S.phEdit = null; render();
      if ($('phTitle')) $('phTitle').focus();
    } else if (act === 'phrase-edit') {
      S.phEdit = el.getAttribute('data-id'); S.phAdd = false; render();
      if ($('phTitle')) { try { $('phTitle').focus(); window.scrollTo(0, 0); } catch (er) {} }
    } else if (act === 'phrase-cancel') {
      S.phEdit = null; S.phAdd = false; render();
    } else if (act === 'phrase-save') {
      phraseSave(el.getAttribute('data-id') || '');
    } else if (act === 'phrase-del') {
      var id = el.getAttribute('data-id'); var pdel = findPhrase(id); if (!pdel) return;
      if (!window.confirm('이 문구를 삭제할까요? "' + (pdel.title || '') + '"')) return;
      S.phrases = S.phrases.filter(function (x) { return x.id !== id; });
      if (S.phEdit === id) S.phEdit = null;
      savePhrases(); render(); toast('문구를 삭제했습니다.');
    } else if (act === 'phrase-reset') {
      if (!window.confirm('기본 문구로 되돌릴까요? 추가·수정한 문구는 사라집니다.')) return;
      S.phrases = DEFAULT_PHRASES.map(function (p) { var o = copyPhrase(p); o.builtin = true; return o; });
      S.phAdd = false; S.phEdit = null; savePhrases(); render(); toast('기본 문구로 되돌렸습니다.');
    } else if (act === 'sns-add') {
      var inp = $('snsNew'); if (!inp) return;
      var txt = (inp.value || '').trim();
      if (!txt) { toast('추가할 항목을 적어 주세요.'); inp.focus(); return; }
      S.sns.items.push({ id: 'c' + Date.now(), text: txt, done: false, note: '' });
      saveSns(); inp.value = ''; refreshList(); toast('체크 항목을 추가했습니다.');
    } else if (act === 'sns-del') {
      var sid = el.getAttribute('data-id'); var it = null;
      for (var i = 0; i < S.sns.items.length; i++) if (S.sns.items[i].id === sid) it = S.sns.items[i];
      if (!it) return;
      if (!window.confirm('이 체크 항목을 삭제할까요? "' + it.text + '"')) return;
      S.sns.items = S.sns.items.filter(function (x) { return x.id !== sid; });
      saveSns(); refreshList(); toast('체크 항목을 삭제했습니다.');
    }
  });

  document.addEventListener('input', function (e) {
    var t = e.target; if (!t) return;
    if (t.id === 'famQ') { S.famQ = t.value; refreshList(); }
    else if (t.classList && t.classList.contains('famMemoIn')) { if (!S.famMemoDraft) S.famMemoDraft = {}; S.famMemoDraft[String(t.getAttribute('data-no'))] = t.value; }
    else if (t.id === 'careQ') { S.careQ = t.value; refreshList(); }
    else if (t.id === 'docsQ') { S.docsQ = t.value; refreshList(); }
    else if (t.id === 'phQ') { S.phQ = t.value; refreshList(); }
    else if (t.id === 'snsMemo') { if (S.sns) { S.sns.memo = t.value; saveSnsSoon(); } }
    else if (t.classList && t.classList.contains('snsNote')) {
      var sid = t.getAttribute('data-id');
      for (var i = 0; i < S.sns.items.length; i++) if (S.sns.items[i].id === sid) S.sns.items[i].note = t.value;
      saveSnsSoon();
    } else if (t.id === 'calcAdmit' || t.id === 'calcDisch' || t.id === 'calcDays' || t.id === 'calcRate') {
      onCalcInput(t);
    }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t && t.classList && t.classList.contains('famChk')) {
      var cno = String(t.getAttribute('data-no'));
      if (!S.famSel) S.famSel = {};
      if (t.checked) S.famSel[cno] = true; else delete S.famSel[cno];
      refreshList();
      return;
    }
    if (t && t.classList && t.classList.contains('snsChk')) {
      var sid = t.getAttribute('data-id');
      if (!S.sns) return;
      for (var i = 0; i < S.sns.items.length; i++) {
        if (S.sns.items[i].id === sid) { S.sns.items[i].done = !!t.checked; S.sns.items[i].updatedAt = Date.now(); }
      }
      var row = t.closest ? t.closest('.chk') : null;
      if (row) row.classList.toggle('done', !!t.checked);
      saveSns(); updateSnsMeta();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if ($('modal').classList.contains('on')) closeModal();
      else closeDrawer();
    }
    if (e.key === 'Enter' && e.target && e.target.id === 'pin') { e.preventDefault(); doLogin(); }
    if (e.key === 'Enter' && e.target && e.target.id === 'snsNew') { e.preventDefault(); var b = document.querySelector('[data-act="sns-add"]'); if (b) b.click(); }
    if (e.key === 'Enter' && e.target && e.target.classList && e.target.classList.contains('famMemoIn')) {
      e.preventDefault();
      var eno = String(e.target.getAttribute('data-no')), mbs = document.querySelectorAll('[data-act="fam-memo-save"]');
      for (var mbi = 0; mbi < mbs.length; mbi++) if (String(mbs[mbi].getAttribute('data-no')) === eno) { mbs[mbi].click(); break; }
    }
  });

  window.addEventListener('hashchange', function () {
    var h = (location.hash || '').replace('#', '');
    for (var i = 0; i < MENUS.length; i++) if (MENUS[i].id === h && h !== S.menu) { S.menu = h; closeDrawer(); render(); break; }
  });

  /* ---------- boot ---------- */
  function boot() {
    loadPhrases();
    loadSns();
    $('go').addEventListener('click', doLogin);
    $('btnRefresh').addEventListener('click', refreshAll);
    $('sideRefresh').addEventListener('click', refreshAll);
    $('sideOut').addEventListener('click', logout);
    $('hamb').addEventListener('click', openDrawer);
    $('ovl').addEventListener('click', closeDrawer);
    var m = $('modal');
    m.addEventListener('click', function (e) { if (e.target === m) closeModal(); });
    try { history.replaceState(null, '', location.pathname + location.search + (location.hash || '')); } catch (e) {}

    var t = '', ft = '';
    try { t = localStorage.getItem(TOK_KEY) || ''; ft = localStorage.getItem(FAM_KEY) || ''; } catch (e) {}
    S.famToken = ft;
    if (t) {
      S.token = t;
      enterApp();
    } else {
      showLogin('');
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
