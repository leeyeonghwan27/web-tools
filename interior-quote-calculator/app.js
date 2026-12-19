/* ==========================================================================
   상가·사무실 인테리어 평당 자동 견적 & 공정 기간 계산기 — app.js
   기준일: 2026-12-20 (2026년 수도권 공개 시세·업체 견적 범위 기반 참고 모델)
   ========================================================================== */
(function (global) {
  'use strict';
  var H = global.Hub || window.Hub;

  var PY_PER_M2 = 3.305785;

  var UNIT = {
    cafe: { label: '카페·베이커리', unit: { basic: 150, standard: 230, premium: 330 }, weeks: 3.0 },
    restaurant: { label: '음식점·주점', unit: { basic: 130, standard: 190, premium: 260 }, weeks: 4.0 },
    office: { label: '사무실·오피스', unit: { basic: 90, standard: 130, premium: 180 }, weeks: 2.5 },
    clinic: { label: '의원·한의원·클리닉', unit: { basic: 200, standard: 270, premium: 360 }, weeks: 4.5 }
  };
  var GRADE_LABEL = { basic: '기본(경제형)', standard: '표준(실속형)', premium: '고급(프리미엄)' };

  var SHARES = [
    { key: 'demo', name: '철거·폐기물', share: 0.06 },
    { key: 'wood', name: '목공·경량벽체', share: 0.20 },
    { key: 'elec', name: '전기·조명', share: 0.15 },
    { key: 'plumb', name: '수도·배관 설비', share: 0.10 },
    { key: 'hvac', name: '냉난방·환기(HVAC)', share: 0.14 },
    { key: 'paint', name: '도장·마감', share: 0.09 },
    { key: 'floor', name: '바닥·타일', share: 0.10 },
    { key: 'furn', name: '가구·집기·사인', share: 0.11 },
    { key: 'misc', name: '현장관리·안전', share: 0.05 }
  ];

  var PHASES = [
    { name: '설계·실측·자재 발주', share: 0.10 },
    { name: '철거·폐기물 반출', share: 0.10, demoOnly: true },
    { name: '전기·수도·냉난방 설비', share: 0.28 },
    { name: '목공·경량벽체', share: 0.22 },
    { name: '도장·바닥·타일 마감', share: 0.15 },
    { name: '가구·집기·사인 설치', share: 0.08 },
    { name: '최종 점검·준비·인허가', share: 0.07 }
  ];

  var DEFAULTS = { btype: 'cafe', pyeong: 30, grade: 'standard', demo: true, hvac: true };

  function areaFactor(p) {
    if (p < 10) return 1.12;
    if (p < 20) return 1.05;
    if (p >= 100) return 0.92;
    if (p >= 50) return 0.96;
    return 1;
  }

  function compute(inp) {
    var btype = UNIT[inp.btype] ? inp.btype : 'cafe';
    var T = UNIT[btype];
    var grade = GRADE_LABEL[inp.grade] ? inp.grade : 'standard';
    var p = Math.max(0.1, inp.pyeong || 0);
    var af = areaFactor(p);
    var unit = T.unit[grade];
    var subtotal = unit * p * af;
    var items = SHARES.map(function (s) {
      var factor = 1;
      if (s.key === 'demo' && !inp.demo) factor = 0;
      if (s.key === 'hvac' && !inp.hvac) factor = 0.4;
      var amount = subtotal * s.share * factor;
      return { key: s.key, name: s.name, share: s.share * factor, amount: amount };
    });
    var total = items.reduce(function (a, b) { return a + b.amount; }, 0);
    var vat = total * 0.1;
    var reserve = total * 0.1;
    var w = T.weeks + p * 0.06;
    if (grade === 'premium') w += 1;
    if (!inp.demo) w -= 0.5;
    if (!inp.hvac) w -= 0.5;
    w = Math.max(1.5, Math.round(w * 2) / 2);
    var minWeeks = Math.max(1, w - 1), maxWeeks = w + 1;
    var cursor = 0;
    var phases = PHASES.map(function (ph) {
      var share = ph.demoOnly && !inp.demo ? 0 : ph.share;
      var start = cursor;
      var end = cursor + share * w;
      cursor = end;
      return { name: ph.name, start: start, end: end, included: share > 0 };
    });
    // 설비 비중은 demo 제외 시 줄어든 만큼 총 공정의 10%를 다른 단계에 재배분하지 않고 그대로 둠
    return {
      btype: btype, btypeLabel: T.label, grade: grade, gradeLabel: GRADE_LABEL[grade],
      pyeong: p, m2: p * PY_PER_M2, areaFactor: af, unitPrice: unit, subtotal: subtotal,
      items: items, total: total, perPyeong: total / p, vat: vat, totalWithVat: total + vat,
      reserve: reserve, budget: total + vat + reserve,
      low: total * 0.85, high: total * 1.15,
      weeks: w, minWeeks: minWeeks, maxWeeks: maxWeeks, workdays: Math.round(w * 5),
      phases: phases, demo: !!inp.demo, hvac: !!inp.hvac
    };
  }

  function won(v) { return Math.round(v).toLocaleString('ko-KR'); }
  function eok(v) { // 만원 → 억/만 표기
    if (v >= 10000) return (v / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 2 }) + '억';
    return won(v) + '만';
  }

  function render(r) {
    var root = document.getElementById('result-root');
    if (!root) return;
    var h = '';
    h += '<div class="result-head">';
    h += '<div class="result-head-top"><span class="updated">실시간 계산 · 2026년 시세 기준</span></div>';
    h += '<h2>' + H.esc(r.btypeLabel) + ' · ' + r.pyeong + '평(' + r.m2.toFixed(1) + '㎡) · ' + H.esc(r.gradeLabel) + '</h2>';
    h += '<div class="verdict verdict--blue">';
    h += '<span class="verdict-badge">예상 공사비 범위 ±15%</span>';
    h += '<h3 class="verdict-title">공급가액 ' + eok(r.total) + '원 · 평당 ' + won(r.perPyeong) + '만 원 · 예상 ' + r.weeks + '주(' + r.workdays + '영업일)</h3>';
    h += '<p class="verdict-desc">2026년 수도권 공개 시세 기준 내부 인테리어 <strong>공급가액</strong> 예상입니다. 부가가치세 10% 별도, 간판·소방·전기 증설·주방/의료 장비는 별도입니다.</p>';
    h += '<div class="result-big">';
    h += '<div class="result-big-item"><small>예상 공사비 (공급가액)</small><strong class="is-info">' + won(r.total) + '<em>만 원</em></strong></div>';
    h += '<div class="result-big-item"><small>부가세 포함</small><strong>' + won(r.totalWithVat) + '<em>만 원</em></strong></div>';
    h += '<div class="result-big-item"><small>예상 공정 기간</small><strong>' + r.weeks + '<em>주 · ' + r.minWeeks + '~' + r.maxWeeks + '주</em></strong></div>';
    h += '</div>';
    h += '<div class="stat-grid">';
    h += '<div class="stat-card q-info"><small>평당 공사비 (공급가액)</small><strong>' + won(r.perPyeong) + '만 원</strong><span>기준 단가 ' + r.unitPrice + '만 × 보정 ' + r.areaFactor.toFixed(2) + '</span></div>';
    h += '<div class="stat-card"><small>부가가치세 (10%)</small><strong>' + won(r.vat) + '만 원</strong><span>공급가액과 별도</span></div>';
    h += '<div class="stat-card q-warn"><small>권장 예비비 (10%)</small><strong>' + won(r.reserve) + '만 원</strong><span>철거 후 변수 대비</span></div>';
    h += '<div class="stat-card"><small>총 투자예산 (VAT+예비비)</small><strong>' + won(r.budget) + '만 원</strong><span>별도 비용 제외</span></div>';
    h += '</div></div>';

    /* 01 공종별 견적 */
    h += '<article class="result-card"><header class="card-head"><span class="card-no">01</span><div><h3>공종별 예상 견적</h3><p>공급가액 기준 · 실제 견적서의 공종 누락 여부를 비교해 보세요</p></div></header>';
    h += '<div class="table-wrap"><table class="data-table compact"><caption class="sr-only">공종별 예상 견적</caption><thead><tr><th scope="col">공종</th><th scope="col" class="num">비중</th><th scope="col" class="num">예상 금액</th></tr></thead><tbody>';
    r.items.forEach(function (it) {
      var off = (it.key === 'demo' && !r.demo) || (it.key === 'hvac' && !r.hvac);
      h += '<tr' + (off ? ' style="opacity:.55"' : '') + '><th scope="row">' + it.name + (it.key === 'demo' && !r.demo ? ' <small>(제외)</small>' : '') + (it.key === 'hvac' && !r.hvac ? ' <small>(기존 활용 60% 감액)</small>' : '') + '</th><td class="num">' + (it.share * 100).toFixed(1) + '%</td><td class="num">' + won(it.amount) + '만 원</td></tr>';
    });
    h += '<tr class="is-highlight"><th scope="row">공급가액 합계</th><td class="num">100%</td><td class="num">' + won(r.total) + '만 원</td></tr>';
    h += '<tr><th scope="row">부가가치세 (10%)</th><td class="num">—</td><td class="num">' + won(r.vat) + '만 원</td></tr>';
    h += '<tr><th scope="row">부가세 포함 총액</th><td class="num">—</td><td class="num"><strong>' + won(r.totalWithVat) + '만 원</strong></td></tr>';
    h += '</tbody></table></div>';
    h += '<div class="note note--blue"><strong>예상 범위 ' + won(r.low) + '만 ~ ' + won(r.high) + '만 원(공급가액)</strong> — 같은 업종·평수라도 마감재·설비 범위·현장 상태에 따라 ±15% 이상 차이가 납니다. 최소 2~3곳에서 같은 공종 범위로 상세 견적을 받아 비교하세요.</div>';
    h += '</article>';

    /* 02 공정 기간 */
    h += '<article class="result-card"><header class="card-head"><span class="card-no">02</span><div><h3>예상 공정 기간 · 주차별 공정표</h3><p>순공사 기준 · 설계·견적·인허가 기간 제외</p></div></header>';
    h += '<div class="line-list">';
    h += '<div class="line-item"><span>예상 순공사 기간</span><strong>' + r.weeks + '주 (' + r.workdays + '영업일)</strong></div>';
    h += '<div class="line-item"><span>범위 (현장 변수 반영)</span><strong>' + r.minWeeks + ' ~ ' + r.maxWeeks + '주</strong></div>';
    h += '<div class="line-item is-sub"><span>설계·견적·인허가(용도변경·소방) 별도</span><strong>통상 +2 ~ 6주</strong></div>';
    h += '</div>';
    h += '<div class="table-wrap" style="margin-top:12px"><table class="data-table compact"><caption class="sr-only">주차별 공정표</caption><thead><tr><th scope="col">공정</th><th scope="col" class="num">시작 주차</th><th scope="col" class="num">종료 주차</th><th scope="col">비고</th></tr></thead><tbody>';
    r.phases.forEach(function (ph) {
      h += '<tr' + (ph.included ? '' : ' style="opacity:.5"') + '><th scope="row">' + ph.name + '</th><td class="num">' + (ph.included ? (ph.start + 1).toFixed(1) : '-') + '주</td><td class="num">' + (ph.included ? ph.end.toFixed(1) : '-') + '주</td><td>' + (ph.included ? (ph.end - ph.start).toFixed(1) + '주' : '제외') + '</td></tr>';
    });
    h += '</tbody></table></div>';
    h += '<div class="note"><strong>일정 관리 팁</strong> — 개업일에서 역산해 공정표를 잡으세요. 인허가(용도변경·다중이용업소 완비증명)와 자재 발주 기간이 가장 자주 일정을 밀어냅니다. 착공 전 건축물대장 용도와 소방·전기 용량을 확인하세요.</div>';
    h += '</article>';

    /* 03 별도 비용 체크리스트 */
    h += '<article class="result-card"><header class="card-head"><span class="card-no">03</span><div><h3>이 계산기에 포함되지 않은 별도 비용</h3><p>계약 전에 견적서에 포함 여부를 반드시 확인하세요</p></div></header>';
    h += '<div class="check-grid">';
    var extras = [
      ['외부 간판·파사드', '300~800만 원/면', 'check', '외부 사인·조명 포함 여부를 견적서에서 분리해 확인'],
      ['소방 설계·완비증명', '현장별 별도', 'apply', '음식점·카페 100㎡(지하 66㎡) 이상은 다중이용업소'],
      ['전기 증설(한전)', '150~600만 원', 'apply', '오븐·머신·냉난방 동시 사용 시 계약전력 확인'],
      ['주방·제빵 설비', '500~2,000만 원', 'check', '덕트·배기 200~700만 원 별도인 경우 많음'],
      ['의료 장비·가스', '현장별 별도', 'check', '의원·한의원: 의료 가스·X-ray 차폐·통신'],
      ['에어컨·냉난방기 본체', '현장별 별도', 'check', '배관·드레인·천장 타공 공사비 별도 확인'],
      ['엘리베이터·주차 이용료', '20~100만 원', 'info', '건물 관리 규정·양중 제한 시간 확인'],
      ['폐기물 반출·처리비', '평당 10~30만 원', 'check', '“철거 포함”이어도 반출·처리비는 별도인 경우 많음']
    ];
    extras.forEach(function (e) {
      h += '<div class="check-item check-item--' + e[2] + '"><div class="check-head"><h4>' + e[0] + '</h4><span class="check-badge">' + e[1] + '</span></div><p>' + e[3] + '</p></div>';
    });
    h += '</div></article>';

    h += '<div class="result-disclaimer"><strong>면책 안내</strong> — 이 결과는 2026년 수도권 공개 시세와 업종별 평균 단가를 바탕으로 한 <strong>예산 범위 시뮬레이션</strong>이며, 실제 견적·계약 금액을 보장하지 않습니다. 현장 실측, 기존 시설 상태, 건물 관리 규정, 자재 브랜드·등급, 인허가 조건에 따라 달라질 수 있습니다. 계약서에는 공사 범위·기간·자재 규격·추가 공사 단가·하자보수 기간을 명시하시기 바랍니다.</div>';

    root.innerHTML = h;
  }

  function readInputs() {
    var g = document.querySelector('input[name="grade"]:checked');
    return {
      btype: (document.getElementById('btype') || {}).value || 'cafe',
      pyeong: H.numVal('areaPyeong', 0),
      grade: g ? g.value : 'standard',
      demo: !!(document.getElementById('demo') || {}).checked,
      hvac: !!(document.getElementById('hvac') || {}).checked
    };
  }

  var lastResult = null;
  var syncing = false;
  function update() {
    lastResult = compute(readInputs());
    render(lastResult);
  }

  function resultText(r) {
    if (!r) return '';
    return '[인테리어 평당 견적 계산 결과]\n' +
      r.btypeLabel + ' / ' + r.pyeong + '평(' + r.m2.toFixed(1) + '㎡) / ' + r.gradeLabel +
      '\n예상 공급가액: ' + won(r.total) + '만 원 (평당 ' + won(r.perPyeong) + '만 원) · 범위 ' + won(r.low) + '~' + won(r.high) + '만 원' +
      '\n부가세 포함: ' + won(r.totalWithVat) + '만 원 · 권장 예비비 포함 예산: ' + won(r.budget) + '만 원' +
      '\n예상 공정 기간: ' + r.weeks + '주 (' + r.minWeeks + '~' + r.maxWeeks + '주, ' + r.workdays + '영업일)' +
      '\n— 상권리서치랩 계산기 허브 (' + location.href.split('#')[0] + ')';
  }

  function init() {
    var form = document.getElementById('calc-form');
    if (!form) return;
    var pEl = document.getElementById('areaPyeong');
    var mEl = document.getElementById('areaM2');
    if (pEl && mEl) {
      pEl.addEventListener('input', function () {
        if (syncing) return; syncing = true;
        var v = parseFloat(pEl.value);
        if (isFinite(v)) mEl.value = (v * PY_PER_M2).toFixed(1);
        syncing = false; update();
      });
      mEl.addEventListener('input', function () {
        if (syncing) return; syncing = true;
        var v = parseFloat(mEl.value);
        if (isFinite(v)) pEl.value = (v / PY_PER_M2).toFixed(2);
        syncing = false; update();
      });
      var swap = document.getElementById('areaSwap');
      if (swap) swap.addEventListener('click', function () {
        var active = document.activeElement;
        (active === pEl ? mEl : pEl).focus();
      });
    }
    document.querySelectorAll('#areaChips button[data-area]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var v = parseFloat(btn.getAttribute('data-area'));
        if (pEl) pEl.value = v;
        if (mEl) mEl.value = (v * PY_PER_M2).toFixed(1);
        document.querySelectorAll('#areaChips button').forEach(function (b) { b.classList.toggle('is-active', b === btn); });
        update();
      });
    });
    form.addEventListener('change', update);
    form.addEventListener('input', function (e) {
      if (e.target && (e.target.id === 'areaPyeong' || e.target.id === 'areaM2')) return;
      update();
    });
    var reset = document.getElementById('resetBtn');
    if (reset) reset.addEventListener('click', function () {
      document.getElementById('btype').value = DEFAULTS.btype;
      document.getElementById('areaPyeong').value = DEFAULTS.pyeong;
      document.getElementById('areaM2').value = (DEFAULTS.pyeong * PY_PER_M2).toFixed(1);
      var gg = document.querySelector('input[name="grade"][value="' + DEFAULTS.grade + '"]'); if (gg) gg.checked = true;
      document.getElementById('demo').checked = DEFAULTS.demo;
      document.getElementById('hvac').checked = DEFAULTS.hvac;
      update();
    });
    var copy = document.getElementById('copyBtn');
    if (copy) copy.addEventListener('click', function () { H.copyText(resultText(lastResult), '계산 결과가 복사되었습니다.'); });
    var print = document.getElementById('printBtn');
    if (print) print.addEventListener('click', function () { window.print(); });
    update();
  }

  global.CalcEngine = {
    compute: compute, defaults: function () { return Object.assign({}, DEFAULTS); },
    UNIT: UNIT, SHARES: SHARES, PY_PER_M2: PY_PER_M2
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
