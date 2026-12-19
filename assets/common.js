/* ==========================================================================
   상권리서치랩 계산기 허브 — common.js
   토스트, 공유하기, 복사, AdSense 슬롯 활성화 등 모든 페이지 공통 동작
   ========================================================================== */
(function (global) {
  'use strict';

  /* 광고 설정 ---------------------------------------------------------------
     adsEnabled: true 로 바꾸고 index.html <head> 주석의 AdSense 스크립트를
     해제하면 페이지의 .ad-slot 이 표시됩니다. (게시자 ID 치환 필요) */
  var SITE = {
    adsEnabled: false,
    siteName: '상권리서치랩 계산기 허브',
    kmongProfile: 'https://kmong.com/@%EC%83%81%EA%B6%8C%EB%A6%AC%EC%84%9C%EC%B9%98%EB%9E%A9',
    kmongKit949763: 'https://kmong.com/gig/949763'
  };
  global.HubSite = SITE;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-show'); }, 2200);
  }

  function copyText(text, okMsg) {
    function done() { toast(okMsg || '복사되었습니다.'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else { fallback(); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('복사에 실패했습니다. 주소를 길게 눌러 복사해 주세요.'); }
      document.body.removeChild(ta);
    }
  }

  function share(title, text) {
    var url = location.href.split('#')[0];
    var payload = { title: title || document.title, text: text || document.title, url: url };
    if (navigator.share) {
      navigator.share(payload).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        copyText(url, '이 페이지 링크가 복사되었습니다.');
      });
    } else {
      copyText(url, '이 페이지 링크가 복사되었습니다.');
    }
  }

  function fmtWon(n) {
    if (n === null || n === undefined || isNaN(n)) return '-';
    return Math.round(n).toLocaleString('ko-KR');
  }
  function fmtMan(n, digits) {
    if (n === null || n === undefined || isNaN(n)) return '-';
    return Number(n).toLocaleString('ko-KR', { minimumFractionDigits: digits || 0, maximumFractionDigits: digits || 0 });
  }
  function toManWon(n) { return Math.round(n / 10000); } // 원 -> 만원
  function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
  function numVal(id, def) {
    var el = document.getElementById(id);
    if (!el) return def;
    var v = parseFloat(String(el.value).replace(/,/g, ''));
    return isFinite(v) ? v : def;
  }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* 공유 버튼(data-share) */
  function bindShare() {
    $$('[data-share]').forEach(function (btn) {
      if (btn.dataset.shareBound) return;
      btn.dataset.shareBound = '1';
      btn.addEventListener('click', function () {
        share(btn.getAttribute('data-share-title') || document.title,
              btn.getAttribute('data-share-text') || '');
      });
    });
  }

  /* 허브 카테고리 필터 */
  function bindFilters() {
    var bar = $('#filter-bar');
    if (!bar) return;
    var btns = $$('.filter-btn', bar);
    var cards = $$('[data-cat]');
    var count = $('#filter-count');
    function apply(cat) {
      var shown = 0;
      cards.forEach(function (card) {
        var match = cat === 'all' || card.getAttribute('data-cat').split(' ').indexOf(cat) !== -1;
        card.hidden = !match;
        if (match) shown++;
      });
      if (count) count.textContent = shown + '개 계산기';
    }
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        btns.forEach(function (x) { x.classList.toggle('is-active', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        apply(b.getAttribute('data-filter'));
      });
    });
    apply('all');
  }

  function init() {
    if (SITE.adsEnabled) {
      $$('.ad-slot').forEach(function (el) { el.hidden = false; });
    }
    bindShare();
    bindFilters();
    $$('[data-copy-url]').forEach(function (btn) {
      btn.addEventListener('click', function () { copyText(location.href.split('#')[0], '이 페이지 링크가 복사되었습니다.'); });
    });
  }

  global.Hub = {
    toast: toast, copyText: copyText, share: share,
    fmtWon: fmtWon, fmtMan: fmtMan, toManWon: toManWon, clamp: clamp, numVal: numVal, esc: esc, $: $, $$: $$
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
