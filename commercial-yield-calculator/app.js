/* ==========================================================================
   상가·오피스텔 임대수익률 & 대출 레버리지(DSCR) 계산기 — app.js
   기준일: 2026-12-20 (지방세법 제11조·제151조, 상가건물 임대차보호법 2026.7.1 시행)
   ========================================================================== */
(function (global) {
  'use strict';
  var H = global.Hub || window.Hub;

  var REGION_LIMIT = { seoul: 90000, metro: 69000, city: 54000, other: 37000 }; // 만원
  var REGION_LABEL = {
    seoul: '서울특별시 9억 원',
    metro: '수도권 과밀억제권역·부산 6억 9천만 원',
    city: '광역시·세종·일부 시 5억 4천만 원',
    other: '그 밖의 지역 3억 7천만 원'
  };
  var PTYPE = {
    commercial: { label: '상가·상업용 건물', tax: 4.6 },
    officetel_off: { label: '오피스텔(업무용)', tax: 4.6 },
    officetel_res: { label: '오피스텔(주거용)', tax: null },
    office: { label: '사무실·근린생활시설', tax: 4.6 }
  };

  var DEFAULTS = {
    ptype: 'commercial', price: 50000, extraRate: 0.5, deposit: 5000, monthlyRent: 250,
    rentVat: 'excl', vacancy: 5, monthlyOpex: 20, loan: 30000, loanRate: 4.5,
    loanTerm: 20, repay: 'annuity', region: 'seoul'
  };

  function houseAcqRate(price, extraRate) {
    // 주거용 오피스텔 = 1주택 취득세율(+지방교육세 10%), 만원 단위
    var rate, edu;
    if (price <= 60000) { rate = 1; }
    else if (price <= 90000) { rate = (price * 2 / 30000 - 3); } // %
    else { rate = 3; }
    edu = rate * 0.1;
    return rate + edu; // % (농특세 제외)
  }

  function acquisitionTaxRate(ptype, price) {
    if (PTYPE[ptype].tax !== null) return PTYPE[ptype].tax;
    return houseAcqRate(price);
  }

  function annuityMonthly(principal, annualRatePct, years) {
    if (principal <= 0) return 0;
    var i = annualRatePct / 100 / 12, n = Math.max(1, Math.round(years * 12));
    if (i === 0) return principal / n;
    return principal * i / (1 - Math.pow(1 + i, -n));
  }

  function firstYearDebt(principal, annualRatePct, years, repay) {
    if (principal <= 0 || years <= 0) return 0;
    var i = annualRatePct / 100 / 12, n = Math.max(1, Math.round(years * 12));
    if (repay === 'interestOnly') return principal * i * 12;
    if (repay === 'equalPrincipal') {
      var mp = principal / n, interest = 0;
      for (var k = 0; k < Math.min(12, n); k++) interest += (principal - mp * k) * i;
      return mp * Math.min(12, n) + interest;
    }
    return annuityMonthly(principal, annualRatePct, years) * 12;
  }

  function compute(inp) {
    var price = Math.max(0, inp.price || 0);
    var ptype = PTYPE[inp.ptype] ? inp.ptype : 'commercial';
    var rentSupply = inp.rentVat === 'incl' ? (inp.monthlyRent || 0) / 1.1 : (inp.monthlyRent || 0);
    var vacancy = Math.min(100, Math.max(0, inp.vacancy || 0));
    var annualGross = rentSupply * 12;
    var effectiveAnnual = annualGross * (1 - vacancy / 100);
    var annualOpex = Math.max(0, inp.monthlyOpex || 0) * 12;
    var noi = effectiveAnnual - annualOpex;
    var taxRate = acquisitionTaxRate(ptype, price);
    var extraRate = Math.max(0, inp.extraRate || 0);
    var acqTax = price * taxRate / 100;
    var acqExtra = price * extraRate / 100;
    var acqCost = acqTax + acqExtra;
    var totalCost = price + acqCost;
    var loan = Math.max(0, inp.loan || 0);
    var deposit = Math.max(0, inp.deposit || 0);
    var rate = Math.max(0, inp.loanRate || 0);
    var term = Math.max(1, inp.loanTerm || 1);
    var repay = inp.repay || 'annuity';
    var monthlyDebt = repay === 'annuity' ? annuityMonthly(loan, rate, term) : firstYearDebt(loan, rate, term, repay) / 12;
    var annualDebt = firstYearDebt(loan, rate, term, repay);
    var equity = totalCost - loan - deposit;
    var annualCashflow = noi - annualDebt;
    var grossYield = price > 0 ? annualGross / price * 100 : null;
    var netYield = totalCost > 0 ? noi / totalCost * 100 : null;
    var cashflowYield = equity > 0 ? annualCashflow / equity * 100 : null;
    var dscr = annualDebt > 0 ? noi / annualDebt : null;
    var breakEvenVacancy = annualGross > 0 ? (1 - (annualOpex + annualDebt) / annualGross) * 100 : null;
    var spread = netYield !== null ? netYield - rate : null;
    var convertedDeposit = deposit + rentSupply * 100;
    var region = REGION_LIMIT[inp.region] !== undefined ? inp.region : 'seoul';
    var stress = null;
    if (annualDebt > 0) {
      var d1 = firstYearDebt(loan, rate + 1, term, repay);
      var d2 = firstYearDebt(loan, rate + 2, term, repay);
      var noiVac = annualGross * (1 - Math.min(100, vacancy + 10) / 100) - annualOpex;
      stress = {
        rate1: d1 > 0 ? noi / d1 : null,
        rate2: d2 > 0 ? noi / d2 : null,
        vacancy10: noiVac / annualDebt
      };
    }
    return {
      ptype: ptype, ptypeLabel: PTYPE[ptype].label, taxRate: taxRate, extraRate: extraRate,
      price: price, acqTax: acqTax, acqExtra: acqExtra, acqCost: acqCost, totalCost: totalCost,
      rentSupply: rentSupply, vacancy: vacancy, annualGross: annualGross, effectiveAnnual: effectiveAnnual,
      annualOpex: annualOpex, noi: noi, grossYield: grossYield, netYield: netYield,
      deposit: deposit, loan: loan, rate: rate, term: term, repay: repay,
      monthlyDebt: monthlyDebt, annualDebt: annualDebt, equity: equity,
      annualCashflow: annualCashflow, monthlyCashflow: annualCashflow / 12,
      cashflowYield: cashflowYield, dscr: dscr, breakEvenVacancy: breakEvenVacancy,
      spread: spread, convertedDeposit: convertedDeposit, region: region,
      regionLimit: REGION_LIMIT[region], regionLabel: REGION_LABEL[region],
      fullProtection: convertedDeposit <= REGION_LIMIT[region], stress: stress
    };
  }

  function won(v) { return Math.round(v).toLocaleString('ko-KR'); }
  function pct(v, d) { return v === null || v === undefined || isNaN(v) ? '-' : v.toFixed(d === undefined ? 1 : d) + '%'; }
  function man(v, d) { return (v === null || v === undefined || isNaN(v) ? '-' : Number(v).toLocaleString('ko-KR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 })) + '만 원'; }

  function dscrGrade(d) {
    if (d === null) return { cls: 'q-info', label: '대출 없음', verdict: 'teal', badge: '무차입' };
    if (d >= 1.5) return { cls: 'q-good', label: '여유', verdict: 'green', badge: 'DSCR 여유' };
    if (d >= 1.2) return { cls: 'q-info', label: '양호', verdict: 'blue', badge: 'DSCR 양호' };
    if (d >= 1.0) return { cls: 'q-warn', label: '주의', verdict: 'amber', badge: 'DSCR 주의' };
    return { cls: 'q-danger', label: '위험', verdict: 'red', badge: 'DSCR 위험' };
  }

  function render(r) {
    var root = document.getElementById('result-root');
    if (!root) return;
    if (!(r.price > 0)) {
      root.innerHTML = '<div class="result-head"><h2>매매가를 입력해 주세요</h2><p class="lead">매매가(취득가액)를 0보다 크게 입력하면 수익률을 계산해 드립니다.</p></div>';
      return;
    }
    var g = dscrGrade(r.dscr);
    var h = '';

    h += '<div class="result-head">';
    h += '<div class="result-head-top"><span class="updated">실시간 계산 · 2026년 기준</span></div>';
    h += '<h2>' + H.esc(r.ptypeLabel) + ' · ' + man(r.price, 0) + ' 기준</h2>';
    h += '<div class="verdict verdict--' + g.verdict + '">';
    h += '<span class="verdict-badge">' + g.badge + '</span>';
    h += '<h3 class="verdict-title">실질 임대수익률 ' + pct(r.netYield, 2) + ' · DSCR ' + (r.dscr === null ? '해당 없음' : r.dscr.toFixed(2)) + '</h3>';
    var vdesc;
    if (r.dscr === null) {
      vdesc = '대출이 없는(또는 0원) 무차입 조건입니다. 실질 수익률과 월 현금흐름을 확인하세요.';
    } else if (r.dscr >= 1.5) {
      vdesc = '임대 순수익(NOI)이 연 원리금의 ' + r.dscr.toFixed(2) + '배입니다. 금리 인상·공실이 늘어도 버틸 여유가 있는 편입니다.';
    } else if (r.dscr >= 1.2) {
      vdesc = '임대 순수익이 연 원리금의 ' + r.dscr.toFixed(2) + '배로 양호한 편입니다. 다만 공실률·금리 변동을 함께 점검하세요.';
    } else if (r.dscr >= 1.0) {
      vdesc = '임대 순수익이 연 원리금의 ' + r.dscr.toFixed(2) + '배로 아슬아슬합니다. 공실이나 금리 인상 시 자기자본을 투입해야 할 수 있습니다.';
    } else {
      vdesc = '임대 순수익(NOI)으로 연 원리금을 감당하지 못합니다(매달 ' + man(Math.abs(r.monthlyCashflow), 0) + ' 적자). 보증금 반환·금리 인상까지 고려하면 위험합니다.';
    }
    h += '<p class="verdict-desc">' + vdesc + '</p>';
    h += '<div class="result-big">';
    h += '<div class="result-big-item"><small>표면 임대수익률</small><strong>' + pct(r.grossYield, 2) + '</strong></div>';
    h += '<div class="result-big-item"><small>실질 수익률 (NOI 기준)</small><strong class="' + (r.netYield >= 5 ? 'is-good' : (r.netYield >= 3 ? 'is-info' : 'is-warn')) + '">' + pct(r.netYield, 2) + '</strong></div>';
    h += '<div class="result-big-item"><small>자기자본수익률 (레버리지)</small><strong class="' + (r.cashflowYield === null ? 'is-danger' : (r.cashflowYield >= 0 ? 'is-info' : 'is-danger')) + '">' + (r.cashflowYield === null ? '-' : pct(r.cashflowYield, 2)) + '</strong></div>';
    h += '</div>';
    h += '<div class="stat-grid">';
    h += '<div class="stat-card ' + (r.monthlyCashflow >= 0 ? 'q-good' : 'q-danger') + '"><small>월 세전 현금흐름</small><strong>' + (r.monthlyCashflow >= 0 ? '+' : '') + won(r.monthlyCashflow) + '</strong><span>만원 / 월 (이자·원금 차감 후)</span></div>';
    h += '<div class="stat-card ' + g.cls + '"><small>DSCR (원리금상환비율)</small><strong>' + (r.dscr === null ? '해당 없음' : r.dscr.toFixed(2) + ' · ' + g.label) + '</strong><span>1.0 미만이면 적자</span></div>';
    h += '<div class="stat-card ' + (r.breakEvenVacancy >= r.vacancy + 10 ? 'q-good' : (r.breakEvenVacancy >= r.vacancy ? 'q-warn' : 'q-danger')) + '"><small>손익분기 공실률</small><strong>' + (r.breakEvenVacancy === null ? '-' : pct(r.breakEvenVacancy, 1)) + '</strong><span>현재 입력 공실률 ' + r.vacancy.toFixed(0) + '%</span></div>';
    h += '<div class="stat-card"><small>자기자본 (실투자금)</small><strong>' + man(r.equity, 0) + '</strong><span>총투자원가 − 대출 − 보증금</span></div>';
    h += '</div></div>';

    /* 01 수익률 구조 */
    h += '<article class="result-card"><header class="card-head"><span class="card-no">01</span><div><h3>임대수익률 구조</h3><p>표면 → 실질 → 자기자본 순으로 보면 숫자가 어디서 나왔는지 확인할 수 있습니다</p></div></header>';
    h += '<div class="line-list">';
    h += '<div class="line-item"><span>연 공급가액 임대료</span><strong>' + won(r.annualGross) + '만 원</strong></div>';
    h += '<div class="line-item"><span>공실률 ' + r.vacancy.toFixed(0) + '% 반영 유효 임대료</span><strong>' + won(r.effectiveAnnual) + '만 원</strong></div>';
    h += '<div class="line-item"><span>연 운영비 (재산세·수선·보험 등)</span><strong>− ' + won(r.annualOpex) + '만 원</strong></div>';
    h += '<div class="line-item"><span>순영업소득(NOI)</span><strong>' + won(r.noi) + '만 원</strong></div>';
    h += '<div class="line-item is-sub"><span>매매가(취득가액)</span><strong>' + won(r.price) + '만 원</strong></div>';
    h += '<div class="line-item is-sub"><span>취득세·지방교육세 (' + r.taxRate.toFixed(2) + '%)</span><strong>' + won(r.acqTax) + '만 원</strong></div>';
    h += '<div class="line-item is-sub"><span>취득세 외 부대비용 (' + r.extraRate.toFixed(1) + '%)</span><strong>' + won(r.acqExtra) + '만 원</strong></div>';
    h += '<div class="line-item"><span>총투자원가</span><strong>' + won(r.totalCost) + '만 원</strong></div>';
    h += '</div>';
    h += '<div class="math-grid">';
    h += '<div class="math-box"><small>표면 임대수익률</small><strong>' + won(r.annualGross) + ' ÷ ' + won(r.price) + ' = ' + pct(r.grossYield, 2) + '</strong><code>연 공급가액 임대료 ÷ 매매가 × 100</code></div>';
    h += '<div class="math-box"><small>실질 수익률</small><strong>' + won(r.noi) + ' ÷ ' + won(r.totalCost) + ' = ' + pct(r.netYield, 2) + '</strong><code>NOI ÷ 총투자원가 × 100</code></div>';
    h += '<div class="math-box"><small>자기자본수익률</small><strong>' + (r.cashflowYield === null ? '자기자본 0 이하' : won(r.annualCashflow) + ' ÷ ' + won(r.equity) + ' = ' + pct(r.cashflowYield, 2)) + '</strong><code>연 세전 현금흐름 ÷ 자기자본 × 100</code></div>';
    h += '</div>';
    if (r.spread !== null) {
      h += '<div class="note ' + (r.spread >= 0 ? 'note--blue' : 'note--amber') + '"><strong>레버리지 점검</strong> — 실질 수익률 ' + pct(r.netYield, 2) + ' vs 대출금리 ' + r.rate.toFixed(2) + '% → 스프레드 ' + (r.spread >= 0 ? '+' : '') + r.spread.toFixed(2) + '%p. ' + (r.spread >= 0 ? '정(+)의 레버리지로, 대출을 활용하면 자기자본수익률이 높아지는 구조입니다.' : '부(-)의 레버리지로, 대출 이자가 수익을 갉아먹습니다. 대출 비중을 줄이거나 금리를 낮춰야 합니다.') + '</div>';
    }
    h += '</article>';

    /* 02 대출·현금흐름·DSCR */
    var repayLabel = r.repay === 'annuity' ? '원리금균등' : (r.repay === 'equalPrincipal' ? '원금균등(1년차 기준)' : '만기일시(이자만)');
    h += '<article class="result-card"><header class="card-head"><span class="card-no">02</span><div><h3>대출 부담 · 월 현금흐름 · DSCR</h3><p>' + man(r.loan, 0) + ' · 연 ' + r.rate.toFixed(2) + '% · ' + r.term + '년 · ' + repayLabel + '</p></div></header>';
    h += '<div class="line-list">';
    h += '<div class="line-item"><span>월 부채서비스 (원리금)</span><strong>' + won(r.monthlyDebt) + '만 원</strong></div>';
    h += '<div class="line-item"><span>연간 부채서비스</span><strong>' + won(r.annualDebt) + '만 원</strong></div>';
    h += '<div class="line-item is-total"><span>월 세전 현금흐름 (NOI/12 − 월 원리금)</span><strong>' + (r.monthlyCashflow >= 0 ? '+' : '') + won(r.monthlyCashflow) + '만 원</strong></div>';
    h += '</div>';
    if (r.dscr !== null) {
      h += '<div class="note ' + (r.dscr >= 1.2 ? 'note--green' : (r.dscr >= 1.0 ? 'note--amber' : 'note--red')) + '"><strong>DSCR ' + r.dscr.toFixed(2) + ' (' + g.label + ')</strong> — NOI ' + won(r.noi) + '만 원 ÷ 연 원리금 ' + won(r.annualDebt) + '만 원. 관행 기준으로 1.0 미만 위험, 1.0~1.2 주의, 1.2~1.5 양호, 1.5 이상 여유로 봅니다.</div>';
      h += '<div class="table-wrap" style="margin-top:12px"><table class="data-table compact"><caption class="sr-only">금리·공실 스트레스 테스트</caption><thead><tr><th scope="col">스트레스 시나리오</th><th scope="col" class="num">연 원리금 / NOI</th><th scope="col" class="num">DSCR</th><th scope="col">판정</th></tr></thead><tbody>';
      var rows = [
        ['기본 조건', r.annualDebt, r.noi, r.dscr],
        ['대출금리 +1%p', firstYearDebt(r.loan, r.rate + 1, r.term, r.repay), r.noi, r.stress.rate1],
        ['대출금리 +2%p', firstYearDebt(r.loan, r.rate + 2, r.term, r.repay), r.noi, r.stress.rate2],
        ['공실률 +10%p', r.annualDebt, r.annualGross * (1 - Math.min(100, r.vacancy + 10) / 100) - r.annualOpex, r.stress.vacancy10]
      ];
      rows.forEach(function (row, i) {
        var d = row[3], gg = dscrGrade(d);
        h += '<tr' + (i === 0 ? ' class="is-highlight"' : '') + '><th scope="row">' + row[0] + '</th><td class="num">' + won(row[1]) + ' / ' + won(row[2]) + '만 원</td><td class="num">' + d.toFixed(2) + '</td><td>' + gg.label + '</td></tr>';
      });
      h += '</tbody></table></div>';
    } else {
      h += '<div class="note note--blue"><strong>무차입 조건</strong> — 대출이 0원이면 DSCR은 계산하지 않습니다. 대출을 입력하면 금리·공실 스트레스 테스트도 함께 보여 드립니다.</div>';
    }
    h += '<div class="note"><strong>손익분기 공실률 ' + (r.breakEvenVacancy === null ? '-' : pct(r.breakEvenVacancy, 1)) + '</strong> — 운영비와 연 원리금을 합친 금액을 임대료로 메울 수 있는 공실률 한계입니다. 입력한 공실률(' + r.vacancy.toFixed(0) + '%)이 이 값을 넘으면 현금흐름이 적자로 돌아섭니다.</div>';
    h += '</article>';

    /* 03 취득 부대비용·자기자본 */
    h += '<article class="result-card"><header class="card-head"><span class="card-no">03</span><div><h3>취득 부대비용과 자기자본</h3><p>대출·보증금을 제외하고 실제로 넣어야 하는 돈입니다</p></div></header>';
    h += '<div class="line-list">';
    h += '<div class="line-item"><span>매매가</span><strong>' + won(r.price) + '만 원</strong></div>';
    h += '<div class="line-item"><span>취득세·지방교육세 (' + (r.ptype === 'officetel_res' ? '주거용 오피스텔 주택 세율 ' : '') + r.taxRate.toFixed(2) + '%)</span><strong>' + won(r.acqTax) + '만 원</strong></div>';
    h += '<div class="line-item"><span>법무사·채권 등 부대비용 (' + r.extraRate.toFixed(1) + '%)</span><strong>' + won(r.acqExtra) + '만 원</strong></div>';
    h += '<div class="line-item is-sub"><span>차감 — 대출금액</span><strong>− ' + won(r.loan) + '만 원</strong></div>';
    h += '<div class="line-item is-sub"><span>차감 — 임차인 보증금 (계약 종료 시 반환)</span><strong>− ' + won(r.deposit) + '만 원</strong></div>';
    h += '<div class="line-item is-total"><span>자기자본 (실투자금)</span><strong>' + won(r.equity) + '만 원</strong></div>';
    h += '</div>';
    if (r.equity <= 0) {
      h += '<div class="note note--red"><strong>자기자본이 0 이하입니다.</strong> 대출 + 보증금이 취득원가를 넘거나 거의 맞먹는 구조입니다. 보증금은 반드시 돌려줘야 하는 돈이므로, 보증금 반환·공실 기간 동안의 현금흐름을 별도로 점검하세요.</div>';
    } else {
      h += '<div class="note note--blue"><strong>자기자본 = 총투자원가 − 대출 − 보증금</strong> — 임차인 보증금은 수익이 아니라 반환 의무가 있는 자금이므로 자기자본에서 차감했습니다. 실제 계약금·중도금·잔금 일정과 취득세 납부 시점(취득일부터 60일)도 함께 확인하세요.</div>';
    }
    if (r.ptype === 'officetel_res') {
      h += '<div class="note">주거용 오피스텔은 취득세율을 1주택(1~3%+지방교육세 10%)로 계산했지만, 실제로는 주택 수 합산·85㎡ 초과 농어촌특별세 0.2%·전입신고 요건에 따라 달라집니다. 세부 세액은 세무사·관할 구청에 확인하세요.</div>';
    }
    h += '</article>';

    /* 04 환산보증금 */
    var diff = r.convertedDeposit - r.regionLimit;
    h += '<article class="result-card"><header class="card-head"><span class="card-no">04</span><div><h3>상가건물 임대차보호법 환산보증금</h3><p>보증금 + 월차임 × 100 (부가세·관리비 제외, 시행령 제2조)</p></div></header>';
    h += '<div class="line-list">';
    h += '<div class="line-item"><span>보증금 + 월차임(' + won(r.rentSupply) + '만 원, 공급가액) × 100</span><strong>' + won(r.convertedDeposit) + '만 원</strong></div>';
    h += '<div class="line-item"><span>지역 기준액 (' + r.regionLabel + ')</span><strong>' + won(r.regionLimit) + '만 원</strong></div>';
    h += '<div class="line-item is-total"><span>' + (r.fullProtection ? '기준 이하 — 법 전부 적용' : '기준 초과 — 일부 조항만 적용') + '</span><strong>' + (diff <= 0 ? won(Math.abs(diff)) + '만 원 여유' : '+' + won(diff) + '만 원 초과') + '</strong></div>';
    h += '</div>';
    h += '<div class="note ' + (r.fullProtection ? 'note--green' : 'note--amber') + '">' + (r.fullProtection
      ? '<strong>법 전부 적용</strong> — 5% 차임 증액 상한(제11조), 확정일자 우선변제권(제5조), 임차권등기명령(제6조), 소액보증금 최우선변제(제14조), 계약갱신요구권(10년) 등이 모두 적용됩니다.'
      : '<strong>기준 초과</strong> — 대항력(제3조), 계약갱신요구권(10년), 권리금 보호(제10조의3~7), 3기 차임연체 해지, 폐업 해지, 표준계약서 등은 적용되지만 5% 증액 상한·확정일자 우선변제·임차권등기명령 등은 적용되지 않습니다.') + '</div>';
    h += '</article>';

    h += '<div class="result-disclaimer"><strong>면책 안내</strong> — 이 결과는 2026년 12월 현행 지방세법·상가건물 임대차보호법과 입력값을 기준으로 한 참고용 추정입니다. 실제 임대료·공실률·운영비·취득세·대출 조건은 물건과 계약에 따라 달라질 수 있으므로, 계약 전 등기부등본·건축물대장·임대차계약서와 현장 상권을 확인하고 세무사·건축사·공인중개사 등 전문가에게 상담하시기 바랍니다.</div>';

    root.innerHTML = h;
  }

  function readInputs() {
    var vat = document.querySelector('input[name="rentVat"]:checked');
    return {
      ptype: (document.getElementById('ptype') || {}).value || 'commercial',
      price: H.numVal('price', 0), extraRate: H.numVal('extraRate', 0),
      deposit: H.numVal('deposit', 0), monthlyRent: H.numVal('monthlyRent', 0),
      rentVat: vat ? vat.value : 'excl', vacancy: H.numVal('vacancy', 0),
      monthlyOpex: H.numVal('monthlyOpex', 0), loan: H.numVal('loan', 0),
      loanRate: H.numVal('loanRate', 0), loanTerm: H.numVal('loanTerm', 1),
      repay: (document.getElementById('repay') || {}).value || 'annuity',
      region: (document.getElementById('region') || {}).value || 'seoul'
    };
  }

  var lastResult = null;
  function update() { lastResult = compute(readInputs()); render(lastResult); }

  function resultText(r) {
    if (!r) return '';
    return '[상가·오피스텔 임대수익률 계산 결과]\n' +
      '물건: ' + r.ptypeLabel + ' / 매매가 ' + man(r.price, 0) +
      '\n표면 수익률: ' + pct(r.grossYield, 2) + ' / 실질 수익률(NOI): ' + pct(r.netYield, 2) +
      ' / 자기자본수익률: ' + (r.cashflowYield === null ? '-' : pct(r.cashflowYield, 2)) +
      '\n월 세전 현금흐름: ' + won(r.monthlyCashflow) + '만 원 / DSCR: ' + (r.dscr === null ? '해당 없음' : r.dscr.toFixed(2)) +
      ' / 손익분기 공실률: ' + (r.breakEvenVacancy === null ? '-' : pct(r.breakEvenVacancy, 1)) +
      '\n환산보증금: ' + won(r.convertedDeposit) + '만 원 (' + (r.fullProtection ? '기준 이하' : '기준 초과') + ')' +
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
      Object.keys(DEFAULTS).forEach(function (k) {
        var el = document.getElementById(k);
        if (el) el.value = DEFAULTS[k];
      });
      var vat = document.querySelector('input[name="rentVat"][value="' + DEFAULTS.rentVat + '"]');
      if (vat) vat.checked = true;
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
    annuityMonthly: annuityMonthly, firstYearDebt: firstYearDebt, acquisitionTaxRate: acquisitionTaxRate
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
