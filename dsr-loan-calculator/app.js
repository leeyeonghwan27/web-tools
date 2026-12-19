/* ==========================================================================
   대출 DSR & 원리금균등·원금균등 상환 비교 계산기 — app.js
   기준일: 2026-12-20
   - DSR 40%(은행) / 50%(2금융), 스트레스 DSR 3단계(2025.7.1~, 1.5%p)
   - 수도권·규제지역 주담대 스트레스 금리 하한 3.0%p(2025.10.16~)
   - 지방 주담대 0.75%p 2단계 유예 2027.6.30까지(2026.12 금융위)
   ========================================================================== */
(function (global) {
  'use strict';
  var H = global.Hub || window.Hub;

  var DEFAULTS = {
    income: 6000, existing: 0, loan: 30000, rate: 4.5, term: 30,
    repay: 'annuity', limit: '40', stress: '1.5'
  };

  function annuityMonthly(P, annualPct, years) {
    if (P <= 0) return 0;
    var i = annualPct / 100 / 12, n = Math.max(1, Math.round(years * 12));
    if (i === 0) return P / n;
    return P * i / (1 - Math.pow(1 + i, -n));
  }

  function firstYearEqualPrincipal(P, annualPct, years) {
    if (P <= 0) return 0;
    var i = annualPct / 100 / 12, n = Math.max(1, Math.round(years * 12));
    var mp = P / n, interest = 0;
    for (var k = 0; k < Math.min(12, n); k++) interest += (P - mp * k) * i;
    return mp * Math.min(12, n) + interest;
  }

  function schedule(P, annualPct, years, repay) {
    var i = annualPct / 100 / 12, n = Math.max(1, Math.round(years * 12));
    var bal = P, rows = [];
    var monthly = repay === 'annuity' ? annuityMonthly(P, annualPct, years) : 0;
    var mp = P / n;
    for (var m = 1; m <= n; m++) {
      var interest = bal * i;
      var principal = repay === 'annuity' ? (monthly - interest) : mp;
      if (m === n) principal = bal; // 마지막 회차 잔액 정리
      bal = Math.max(0, bal - principal);
      rows.push({ m: m, interest: interest, principal: principal, balance: bal });
    }
    return rows;
  }

  function sumInterest(rows) { return rows.reduce(function (a, r) { return a + r.interest; }, 0); }

  function compute(inp) {
    var income = Math.max(0, inp.income || 0);
    var existing = Math.max(0, inp.existing || 0);
    var loan = Math.max(0, inp.loan || 0);
    var rate = Math.max(0, inp.rate || 0);
    var term = Math.max(1, inp.term || 1);
    var n = Math.round(term * 12);
    var i = rate / 100 / 12;
    var limit = parseFloat(inp.limit) || 40;
    var stress = parseFloat(inp.stress) || 0;
    var repay = inp.repay === 'equalPrincipal' ? 'equalPrincipal' : 'annuity';

    var monthlyA = annuityMonthly(loan, rate, term);
    var annualA = monthlyA * 12;
    var totalIntA = monthlyA > 0 ? monthlyA * n - loan : 0;

    var mpEP = loan / n;
    var firstEP = loan > 0 ? mpEP + loan * i : 0;
    var lastEP = loan > 0 ? mpEP + mpEP * i : 0;
    var annualEP = firstYearEqualPrincipal(loan, rate, term);
    var totalIntEP = loan > 0 ? loan * i * (n + 1) / 2 : 0;

    var selectedMonthly = repay === 'annuity' ? monthlyA : firstEP;
    var selectedAnnual = repay === 'annuity' ? annualA : annualEP;
    var selectedTotalInt = repay === 'annuity' ? totalIntA : totalIntEP;

    var stressRate = rate + stress;
    var monthlyStress = annuityMonthly(loan, stressRate, term);
    var annualStress = repay === 'annuity' ? monthlyStress * 12 : firstYearEqualPrincipal(loan, stressRate, term);

    var dsrBase = income > 0 ? (existing + selectedAnnual) / income * 100 : null;
    var dsrStress = income > 0 ? (existing + annualStress) / income * 100 : null;

    var allowedAnnual = income * limit / 100 - existing;
    var is = stressRate / 100 / 12;
    var maxLoanStress = allowedAnnual > 0 ? (is > 0 ? (allowedAnnual / 12) * (1 - Math.pow(1 + is, -n)) / is : (allowedAnnual / 12) * n) : 0;
    var ib = rate / 100 / 12;
    var maxLoanBase = allowedAnnual > 0 ? (ib > 0 ? (allowedAnnual / 12) * (1 - Math.pow(1 + ib, -n)) / ib : (allowedAnnual / 12) * n) : 0;

    var rowsA = loan > 0 ? schedule(loan, rate, term, 'annuity') : [];
    var rowsEP = loan > 0 ? schedule(loan, rate, term, 'equalPrincipal') : [];
    var checkIntA = sumInterest(rowsA), checkIntEP = sumInterest(rowsEP);

    // 연차별 요약 (1년차, 5년 단위, 만기)
    var yearMarks = [];
    for (var y = 1; y <= term; y++) {
      if (y === 1 || y === term || y % 5 === 0) yearMarks.push(y);
    }
    var yearly = yearMarks.map(function (y) {
      var idx = Math.min(rowsA.length, y * 12) - 1;
      var prev = y === 1 ? -1 : (y - 1) * 12 - 1;
      var intYear = 0, prinYear = 0;
      for (var k = prev + 1; k <= idx; k++) {
        if (rowsA[k]) { intYear += rowsA[k].interest; prinYear += rowsA[k].principal; }
      }
      return {
        year: y,
        balanceA: rowsA[idx] ? rowsA[idx].balance : 0,
        balanceEP: rowsEP[idx] ? rowsEP[idx].balance : 0,
        interestA: intYear, principalA: prinYear
      };
    });

    var monthlyPlus1 = annuityMonthly(loan, rate + 1, term);

    return {
      income: income, existing: existing, loan: loan, rate: rate, term: term, repay: repay,
      limit: limit, stress: stress, stressRate: stressRate,
      annuity: { monthly: monthlyA, annual: annualA, totalInterest: totalIntA, totalPayment: loan + totalIntA },
      equalPrincipal: { first: firstEP, last: lastEP, annual: annualEP, totalInterest: totalIntEP, totalPayment: loan + totalIntEP },
      selectedMonthly: selectedMonthly, selectedAnnual: selectedAnnual, selectedTotalInterest: selectedTotalInt,
      dsrBase: dsrBase, dsrStress: dsrStress, monthlyStress: monthlyStress, annualStress: annualStress,
      allowedAnnual: allowedAnnual, maxLoanStress: maxLoanStress, maxLoanBase: maxLoanBase,
      monthlyPlus1: monthlyPlus1, yearly: yearly, checkIntA: checkIntA, checkIntEP: checkIntEP,
      interestDiff: totalIntA - totalIntEP
    };
  }

  function won(v, d) { return v === null || v === undefined || isNaN(v) ? '-' : Number(v).toLocaleString('ko-KR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function pct(v, d) { return v === null || v === undefined || isNaN(v) ? '-' : v.toFixed(d === undefined ? 1 : d) + '%'; }
  function man(v, d) { return won(v, d) + '만 원'; }

  function render(r) {
    var root = document.getElementById('result-root');
    if (!root) return;
    if (!(r.income > 0)) {
      root.innerHTML = '<div class="result-head"><h2>연소득을 입력해 주세요</h2><p class="lead">연소득(세전)을 0보다 크게 입력하면 DSR과 대출 한도를 계산해 드립니다.</p></div>';
      return;
    }
    var ok = r.dsrStress <= r.limit;
    var near = !ok && r.dsrStress <= r.limit + 10;
    var verdict = ok ? 'green' : (near ? 'amber' : 'red');
    var badge = ok ? 'DSR 한도 충족' : (near ? 'DSR 초과 — 2금융권만 가능성' : 'DSR 한도 초과');
    var h = '';
    h += '<div class="result-head">';
    h += '<div class="result-head-top"><span class="updated">실시간 계산 · 2026년 12월 DSR 기준</span></div>';
    h += '<h2>연소득 ' + man(r.income, 0) + ' · 신규 대출 ' + man(r.loan, 0) + ' · ' + r.rate.toFixed(2) + '% / ' + r.term + '년</h2>';
    h += '<div class="verdict verdict--' + verdict + '">';
    h += '<span class="verdict-badge">' + badge + '</span>';
    h += '<h3 class="verdict-title">스트레스 DSR ' + pct(r.dsrStress, 1) + ' · 기본 DSR ' + pct(r.dsrBase, 1) + ' (한도 ' + r.limit + '%)</h3>';
    var vd = ok
      ? '스트레스 금리 ' + r.stress + '%p를 더한 금리(' + r.stressRate.toFixed(2) + '%) 기준으로도 한도 ' + r.limit + '% 이내입니다. 다만 실제 승인은 LTV·DTI·신용도·은행 자체 심사에 따라 달라집니다.'
      : '스트레스 금리 ' + r.stress + '%p 적용 시 한도 ' + r.limit + '%를 ' + (r.dsrStress - r.limit).toFixed(1) + '%p 초과합니다. 대출금액을 줄이거나 기간을 늘리거나 고정금리 상품을 검토하세요.';
    h += '<p class="verdict-desc">' + vd + '</p>';
    h += '<div class="result-big">';
    h += '<div class="result-big-item"><small>스트레스 DSR</small><strong class="' + (ok ? 'is-good' : (near ? 'is-warn' : 'is-danger')) + '">' + pct(r.dsrStress, 1) + '</strong></div>';
    h += '<div class="result-big-item"><small>기본 DSR</small><strong>' + pct(r.dsrBase, 1) + '</strong></div>';
    h += '<div class="result-big-item"><small>월 상환액 (' + (r.repay === 'annuity' ? '원리금균등' : '원금균등 첫 달') + ')</small><strong class="is-info">' + won(r.selectedMonthly, 0) + '<em>만 원</em></strong></div>';
    h += '<div class="result-big-item"><small>DSR 기준 최대 대출 (스트레스)</small><strong>' + won(r.maxLoanStress, 0) + '<em>만 원</em></strong></div>';
    h += '</div>';
    h += '<div class="stat-grid">';
    h += '<div class="stat-card"><small>기존 연 원리금</small><strong>' + man(r.existing, 0) + '</strong><span>모든 가계대출 합산</span></div>';
    h += '<div class="stat-card"><small>신규 연 원리금 (기본 금리)</small><strong>' + man(r.selectedAnnual, 0) + '</strong><span>' + (r.repay === 'annuity' ? '월 상환액 × 12' : '원금균등 1년차 합계') + '</span></div>';
    h += '<div class="stat-card ' + (ok ? 'q-good' : 'q-warn') + '"><small>신규 연 원리금 (스트레스)</small><strong>' + man(r.annualStress, 0) + '</strong><span>금리 ' + r.stressRate.toFixed(2) + '% 가정</span></div>';
    h += '<div class="stat-card ' + (ok ? 'q-good' : 'q-danger') + '"><small>한도 대비 여유</small><strong>' + (r.limit - r.dsrStress >= 0 ? '−' : '+') + Math.abs(r.limit - r.dsrStress).toFixed(1) + '%p</strong><span>' + (r.limit - r.dsrStress >= 0 ? '한도 이내' : '한도 초과') + '</span></div>';
    h += '</div></div>';

    /* 01 DSR 진단 */
    h += '<article class="result-card"><header class="card-head"><span class="card-no">01</span><div><h3>DSR 진단</h3><p>(기존 + 신규 연간 원리금) ÷ 연소득 × 100</p></div></header>';
    h += '<div class="line-list">';
    h += '<div class="line-item"><span>연소득</span><strong>' + won(r.income) + '만 원</strong></div>';
    h += '<div class="line-item"><span>기존 대출 연간 원리금</span><strong>' + won(r.existing) + '만 원</strong></div>';
    h += '<div class="line-item"><span>신규 대출 연간 원리금 (기본 ' + r.rate.toFixed(2) + '%)</span><strong>' + won(r.selectedAnnual) + '만 원</strong></div>';
    h += '<div class="line-item"><span>신규 대출 연간 원리금 (스트레스 ' + r.stressRate.toFixed(2) + '%)</span><strong>' + won(r.annualStress) + '만 원</strong></div>';
    h += '<div class="line-item is-total"><span>스트레스 DSR (한도 ' + r.limit + '%)</span><strong>' + pct(r.dsrStress, 1) + '</strong></div>';
    h += '</div>';
    h += '<div style="margin-top:12px">';
    h += '<div class="bar-row"><span>기본 DSR</span><div class="bar-track"><div class="bar-fill" style="width:' + Math.min(100, r.dsrBase) + '%"></div></div><strong>' + pct(r.dsrBase, 1) + '</strong></div>';
    h += '<div class="bar-row"><span>스트레스 DSR</span><div class="bar-track"><div class="bar-fill ' + (ok ? 'is-2' : '') + '" style="width:' + Math.min(100, r.dsrStress) + '%;' + (ok ? '' : 'background:var(--red)') + '"></div></div><strong>' + pct(r.dsrStress, 1) + '</strong></div>';
    h += '</div>';
    h += '<div class="note ' + (ok ? 'note--green' : 'note--amber') + '"><strong>DSR 기준</strong> — 은행권은 40%, 2금융권(상호금융·저축은행·여전사·보험)은 50% 한도가 적용됩니다. 2025년 7월 1일 시행된 스트레스 DSR 3단계는 모든 가계대출에 스트레스 금리 1.5%p를 반영하며, 수도권·규제지역 주택담보대출은 하한 3.0%p, 지방 주택담보대출은 0.75%p(2027.6.30까지 유예)가 적용됩니다.</div>';
    h += '</article>';

    /* 02 상환방식 비교 */
    h += '<article class="result-card"><header class="card-head"><span class="card-no">02</span><div><h3>원리금균등 vs 원금균등 상환 비교</h3><p>대출 ' + man(r.loan, 0) + ' · 연 ' + r.rate.toFixed(2) + '% · ' + r.term + '년(' + (r.term * 12) + '개월)</p></div></header>';
    h += '<div class="table-wrap"><table class="data-table compact"><caption class="sr-only">상환방식별 비교</caption><thead><tr><th scope="col">구분</th><th scope="col" class="num">원리금균등</th><th scope="col" class="num">원금균등</th></tr></thead><tbody>';
    h += '<tr' + (r.repay === 'annuity' ? ' class="is-highlight"' : '') + '><th scope="row">첫 달 상환액 (원금+이자)</th><td class="num">' + won(r.annuity.monthly) + '만 원</td><td class="num">' + won(r.equalPrincipal.first) + '만 원</td></tr>';
    h += '<tr' + (r.repay === 'equalPrincipal' ? ' class="is-highlight"' : '') + '><th scope="row">마지막 달 상환액</th><td class="num">' + won(r.annuity.monthly) + '만 원</td><td class="num">' + won(r.equalPrincipal.last) + '만 원</td></tr>';
    h += '<tr><th scope="row">총 이자</th><td class="num">' + won(r.annuity.totalInterest) + '만 원</td><td class="num">' + won(r.equalPrincipal.totalInterest) + '만 원</td></tr>';
    h += '<tr><th scope="row">총 상환액 (원금+이자)</th><td class="num">' + won(r.annuity.totalPayment) + '만 원</td><td class="num">' + won(r.equalPrincipal.totalPayment) + '만 원</td></tr>';
    h += '<tr><th scope="row">1년차 연간 원리금 (DSR 산정)</th><td class="num">' + won(r.annuity.annual) + '만 원</td><td class="num">' + won(r.equalPrincipal.annual) + '만 원</td></tr>';
    h += '</tbody></table></div>';
    h += '<div class="note note--blue"><strong>총이자 차이 ' + won(Math.abs(r.interestDiff)) + '만 원</strong> — 원금균등이 원리금균등보다 총이자가 ' + (r.interestDiff >= 0 ? '적습니다' : '많습니다') + '. 대신 원금균등의 첫 달 상환액은 원리금균등보다 ' + won(Math.abs(r.equalPrincipal.first - r.annuity.monthly)) + '만 원 ' + (r.equalPrincipal.first > r.annuity.monthly ? '많습니다' : '적습니다') + '. 초기 현금흐름이 빠듯하면 원리금균등, 여유가 있으면 원금균등이 유리합니다.</div>';
    h += '<div class="note">금리 1%p 인상(' + (r.rate + 1).toFixed(2) + '%) 시 원리금균등 월 상환액은 ' + won(r.annuity.monthly) + '만 원 → ' + won(r.monthlyPlus1) + '만 원으로 ' + won(r.monthlyPlus1 - r.annuity.monthly) + '만 원 늘어납니다.</div>';
    h += '</article>';

    /* 03 연도별 상환 요약 */
    h += '<article class="result-card"><header class="card-head"><span class="card-no">03</span><div><h3>연도별 잔여원금 · 이자 요약</h3><p>원리금균등 기준 연도별 이자·원금 납입과 두 방식의 잔여원금</p></div></header>';
    h += '<div class="table-wrap"><table class="data-table compact"><caption class="sr-only">연도별 상환 요약</caption><thead><tr><th scope="col">연차</th><th scope="col" class="num">연간 이자</th><th scope="col" class="num">연간 원금</th><th scope="col" class="num">원리금균등 잔여원금</th><th scope="col" class="num">원금균등 잔여원금</th></tr></thead><tbody>';
    r.yearly.forEach(function (y) {
      h += '<tr' + (y.year === r.term ? ' class="is-highlight"' : '') + '><th scope="row">' + y.year + '년차</th><td class="num">' + won(y.interestA) + '만 원</td><td class="num">' + won(y.principalA) + '만 원</td><td class="num">' + won(y.balanceA) + '만 원</td><td class="num">' + won(y.balanceEP) + '만 원</td></tr>';
    });
    h += '</tbody></table></div>';
    h += '</article>';

    /* 04 최대 대출 한도 역산 */
    h += '<article class="result-card"><header class="card-head"><span class="card-no">04</span><div><h3>DSR 기준 최대 대출한도 (역산)</h3><p>원리금균등분할상환 · 기존 대출 유지 가정</p></div></header>';
    h += '<div class="line-list">';
    h += '<div class="line-item"><span>연소득의 ' + r.limit + '% 허용액</span><strong>' + won(r.income * r.limit / 100) + '만 원</strong></div>';
    h += '<div class="line-item"><span>기존 대출 차감 후 허용 연 원리금</span><strong>' + won(Math.max(0, r.allowedAnnual)) + '만 원</strong></div>';
    h += '<div class="line-item"><span>스트레스 금리(' + r.stressRate.toFixed(2) + '%) 적용 최대 대출금액</span><strong>' + won(Math.max(0, r.maxLoanStress)) + '만 원</strong></div>';
    h += '<div class="line-item is-sub"><span>기본 금리(' + r.rate.toFixed(2) + '%)만 적용 시 최대 대출금액</span><strong>' + won(Math.max(0, r.maxLoanBase)) + '만 원</strong></div>';
    h += '<div class="line-item is-total"><span>현재 입력 대출금액 대비 여유 / 초과</span><strong>' + (r.loan <= r.maxLoanStress ? '여유 ' + won(r.maxLoanStress - r.loan) : '초과 ' + won(r.loan - r.maxLoanStress)) + '만 원</strong></div>';
    h += '</div>';
    h += '<div class="note note--amber"><strong>참고용 한도입니다</strong> — 이 금액은 DSR 규제만 반영한 이론값입니다. 실제 대출은 LTV(담보가치 대비)·DTI·신용점수·소득 증빙·기존 담보·지역별 규제·은행 자체 심사에 따라 더 줄어들 수 있습니다. 고정금리 기간 5년 이상 주담대는 스트레스 금리가 적용되지 않아 한도가 더 클 수 있습니다.</div>';
    h += '</article>';

    h += '<div class="result-disclaimer"><strong>면책 안내</strong> — 이 결과는 2026년 12월 금융위원회 스트레스 DSR 행정지도와 입력값을 기준으로 한 참고용 추정입니다. 실제 DSR 산정·대출 한도·금리·수수료는 금융회사의 심사 기준과 상품 약관에 따라 달라질 수 있으므로, 대출 실행 전 금융회사와 금융감독원·금융위원회 공식 자료를 확인하시기 바랍니다.</div>';

    root.innerHTML = h;
  }

  function readInputs() {
    var rp = document.querySelector('input[name="repay"]:checked');
    return {
      income: H.numVal('income', 0), existing: H.numVal('existing', 0), loan: H.numVal('loan', 0),
      rate: H.numVal('rate', 0), term: H.numVal('term', 1), repay: rp ? rp.value : 'annuity',
      limit: (document.getElementById('limit') || {}).value || '40',
      stress: (document.getElementById('stress') || {}).value || '1.5'
    };
  }

  var lastResult = null;
  function update() { lastResult = compute(readInputs()); render(lastResult); }

  function resultText(r) {
    if (!r) return '';
    return '[대출 DSR·상환 비교 계산 결과]\n' +
      '연소득 ' + man(r.income, 0) + ' / 신규 대출 ' + man(r.loan, 0) + ' / 금리 ' + r.rate.toFixed(2) + '% / ' + r.term + '년' +
      '\n기본 DSR: ' + pct(r.dsrBase, 1) + ' / 스트레스 DSR: ' + pct(r.dsrStress, 1) + ' (한도 ' + r.limit + '%)' +
      '\n월 상환액(원리금균등): ' + man(r.annuity.monthly, 0) + ' / 총이자 ' + man(r.annuity.totalInterest, 0) +
      '\n원금균등: 첫 달 ' + man(r.equalPrincipal.first, 0) + ' / 총이자 ' + man(r.equalPrincipal.totalInterest, 0) +
      '\nDSR 기준 최대 대출(스트레스): ' + man(Math.max(0, r.maxLoanStress), 0) +
      '\n— 상권리서치랩 계산기 허브 (' + location.href.split('#')[0] + ')';
  }

  function init() {
    var form = document.getElementById('calc-form');
    if (!form) return;
    form.addEventListener('input', update);
    form.addEventListener('change', update);
    document.querySelectorAll('.chips button[data-target]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var el = document.getElementById(btn.getAttribute('data-target'));
        if (el) { el.value = btn.getAttribute('data-val'); update(); }
      });
    });
    var reset = document.getElementById('resetBtn');
    if (reset) reset.addEventListener('click', function () {
      ['income', 'existing', 'loan', 'rate', 'term', 'limit', 'stress'].forEach(function (k) {
        var el = document.getElementById(k); if (el) el.value = DEFAULTS[k];
      });
      var rp = document.querySelector('input[name="repay"][value="' + DEFAULTS.repay + '"]'); if (rp) rp.checked = true;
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
    annuityMonthly: annuityMonthly, firstYearEqualPrincipal: firstYearEqualPrincipal, schedule: schedule
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
