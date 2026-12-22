/* ==========================================================================
   상권리서치랩 계산기 허브 — common.js
   토스트, 공유하기, 복사, AdSense 슬롯 활성화 등 모든 페이지 공통 동작
   ========================================================================== */
(function (global) {
  'use strict';

  /* 광고·제휴 설정 -----------------------------------------------------------
     adsEnabled: true 로 바꾸고 각 페이지 <head>의 AdSense 스크립트를 확인하면
     페이지의 .ad-slot 이 표시됩니다.
     affiliateEnabled: 제휴 슬롯(.affiliate-slot) 스위치. false면 어떤 제휴 배너·링크도 노출되지 않습니다.
       true이면 아래 쿠팡 파트너스 다이나믹 배너(iframe)와 affiliateItems의 링크가
       공정위 대가성 문구(affiliateDisclosure)와 함께 표시됩니다. */
  var SITE = {
    adsEnabled: false,
    affiliateEnabled: true,
    affiliatePartnerId: 'AF2837274', // 쿠팡 파트너스 추적 코드(trackingCode)
    affiliateBannerId: 1070557,      // 쿠팡 파트너스 다이나믹 배너 id
    affiliateBannerTemplate: 'carousel',
    affiliateBannerMaxWidth: 680,    // 데스크톱 기준 폭 — 모바일에서는 컨테이너 폭에 맞춰 자동 축소
    affiliateBannerHeight: 140,
    affiliateDisclosure: '이 게시물은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.',
    affiliateItems: [
      // (선택) 텍스트 제휴 링크를 함께 노출하려면 아래 형식으로 추가
      // { slot: 'all', label: '상품명', note: '한 줄 설명', url: 'https://link.coupang.com/a/XXXXXXX' }
    ],
    siteName: '상권리서치랩 계산기 허브',
    kmongProfile: 'https://kmong.com/@%EC%83%81%EA%B6%8C%EB%A6%AC%EC%84%9C%EC%B9%98%EB%9E%A9',
    kmongGig920576: 'https://kmong.com/gig/920576', // 용도변경 건축법규 사전검토 리포트 (5,000원~)
    kmongGig919725: 'https://kmong.com/gig/919725', // 창업 입지 분석 리포트 (5,000원~)
    kmongGig920617: 'https://kmong.com/gig/920617', // CAD 도면 DWG 변환 (5,000원~)
    kmongGig955423: 'https://kmong.com/gig/955423'  // 구글시트·엑셀 반복 업무 자동화 (15,000원~)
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

  /* 쿠팡 파트너스 다이나믹 배너 — g.js(document.write) 대신 widgets.html iframe으로 안전하게 삽입 */
  function hasAffiliateBanner() {
    var id = SITE.affiliateBannerId;
    return SITE.affiliateEnabled === true && !!SITE.affiliatePartnerId && id !== '' && id !== null && id !== undefined;
  }
  function coupangBannerUrl(width) {
    var h = parseInt(SITE.affiliateBannerHeight, 10) || 140;
    return 'https://ads-partners.coupang.com/widgets.html?id=' + encodeURIComponent(String(SITE.affiliateBannerId)) +
      '&template=' + encodeURIComponent(SITE.affiliateBannerTemplate || 'carousel') +
      '&trackingCode=' + encodeURIComponent(String(SITE.affiliatePartnerId)) +
      '&subId=&width=' + encodeURIComponent(String(width)) +
      '&height=' + encodeURIComponent(String(h)) + '&tsource=';
  }
  function fitAffiliateBanner(slot, iframe) {
    var maxW = parseInt(SITE.affiliateBannerMaxWidth, 10) || 680;
    var cs = window.getComputedStyle(slot);
    var avail = slot.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    var w = Math.min(maxW, Math.max(280, Math.floor(avail)));
    if (iframe.getAttribute('width') !== String(w)) {
      iframe.setAttribute('width', String(w));
      iframe.setAttribute('src', coupangBannerUrl(w));
    }
  }
  var affiliateResizeTimer = null;
  function bindAffiliateResize() {
    if (bindAffiliateResize.bound) return;
    bindAffiliateResize.bound = true;
    window.addEventListener('resize', function () {
      clearTimeout(affiliateResizeTimer);
      affiliateResizeTimer = setTimeout(function () {
        $$('.affiliate-slot').forEach(function (slot) {
          var iframe = $('.affiliate-banner-frame', slot);
          if (iframe && !slot.hidden) fitAffiliateBanner(slot, iframe);
        });
      }, 150);
    });
  }

  /* 제휴 슬롯 — affiliateEnabled === true일 때 쿠팡 파트너스 배너와 제휴 링크를 표시 */
  function renderAffiliate() {
    var slots = $$('.affiliate-slot');
    if (!slots.length) return;
    var bannerOn = hasAffiliateBanner();
    var items = (SITE.affiliateEnabled && Array.isArray(SITE.affiliateItems)) ? SITE.affiliateItems : [];
    slots.forEach(function (slot) {
      var key = slot.getAttribute('data-affiliate') || 'all';
      var list = items.filter(function (it) {
        if (!it || !it.label || !it.url) return false;
        if (!/^https:\/\//i.test(String(it.url))) return false;
        return key === 'all' || !it.slot || it.slot === key;
      });
      if (!list.length && !bannerOn) { slot.hidden = true; return; }
      while (slot.firstChild) slot.removeChild(slot.firstChild);
      var head = document.createElement('div');
      head.className = 'affiliate-head';
      head.textContent = bannerOn ? '제휴 · 쿠팡 파트너스' : '제휴 링크';
      slot.appendChild(head);
      if (bannerOn) {
        var box = document.createElement('div');
        box.className = 'affiliate-banner';
        var iframe = document.createElement('iframe');
        iframe.className = 'affiliate-banner-frame';
        iframe.title = '쿠팡 파트너스 추천 상품 배너';
        iframe.height = String(parseInt(SITE.affiliateBannerHeight, 10) || 140);
        iframe.setAttribute('scrolling', 'no');
        iframe.setAttribute('frameborder', '0');
        iframe.setAttribute('loading', 'lazy');
        iframe.setAttribute('referrerpolicy', 'unsafe-url');
        box.appendChild(iframe);
        slot.appendChild(box);
      }
      if (list.length) {
        var wrap = document.createElement('div');
        wrap.className = 'affiliate-list';
        list.forEach(function (it) {
          var a = document.createElement('a');
          a.className = 'affiliate-item';
          a.href = String(it.url);
          a.target = '_blank';
          a.rel = 'sponsored noopener';
          var strong = document.createElement('strong');
          strong.textContent = String(it.label);
          a.appendChild(strong);
          if (it.note) {
            var span = document.createElement('span');
            span.textContent = String(it.note);
            a.appendChild(span);
          }
          wrap.appendChild(a);
        });
        slot.appendChild(wrap);
      }
      var disc = document.createElement('p');
      disc.className = 'affiliate-disclosure';
      disc.textContent = SITE.affiliateDisclosure || '이 게시물은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.';
      slot.appendChild(disc);
      slot.hidden = false;
      if (bannerOn) fitAffiliateBanner(slot, $('.affiliate-banner-frame', slot));
    });
    if (bannerOn) bindAffiliateResize();
  }

  function init() {
    if (SITE.adsEnabled) {
      $$('.ad-slot').forEach(function (el) { el.hidden = false; });
    }
    renderAffiliate();
    bindShare();
    bindFilters();
    $$('[data-copy-url]').forEach(function (btn) {
      btn.addEventListener('click', function () { copyText(location.href.split('#')[0], '이 페이지 링크가 복사되었습니다.'); });
    });
  }

  global.Hub = {
    renderAffiliate: renderAffiliate,
    toast: toast, copyText: copyText, share: share,
    fmtWon: fmtWon, fmtMan: fmtMan, toManWon: toManWon, clamp: clamp, numVal: numVal, esc: esc, $: $, $$: $$
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
