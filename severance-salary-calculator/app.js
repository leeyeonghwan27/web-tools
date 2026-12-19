/* ==========================================================================
   2026 연봉 실수령액 & 퇴직금 자동 계산기 — app.js
   기준일: 2026-12-20
   - 2026년 4대보험: 국민연금 9.5%(근로자 4.75%, 기준소득월액 41~659만)
     건강보험 7.19%(근로자 3.595%), 장기요양 건강보험료×13.14%, 고용보험 1.8%(근로자 0.9%)
   - 소득세법 제47조·제55조·제59조·제59조의2 (2026년 귀속)
   - 퇴직금: 근로기준법 제34조 / 퇴직소득세: 소득세법 제48조·제55조
   ========================================================================== */
(function (global) {
  'use strict';
  var H = global.Hub || window.Hub;

  var RATES = {
    npsEmp: 0.0475, npsCap: 659, npsFloor: 41, // 만원
    healthEmp: 0.03595, ltcOfHealth: 13.14, // % of health premium
    empEmp: 0.009, mealLimit: 20 // 만원/월
  };

  var DEFAULTS = { salary: 6000, meal: 20, family: '1', children: '0', wage: 500, bonus: 0, years: 10, months: 0 };

  function bracketTax(base) { // 만원 → 만원
    if (base <= 0) return 0;
    var t = [
      [1400, 0.06, 0], [5000, 0.15, 126], [8800, 0.24, 576], [15000, 0.35, 1544],
      [30000, 0.38, 1994], [50000, 0.40, 2594], [100000, 0.42, 3594], [Infinity, 0.45, 6594]
    ];
    for (var i = 0; i < t.length; i++) {
      if (base <= t[i][0]) return Math.max(0, base * t[i][1] - t[i][2]);
    }
    return 0;
  }

  function earnedIncomeDeduction(gross) {
    var d;
    if (gross <= 500) d = gross * 0.70;
    else if (gross <= 1500) d = 350 + (gross - 500) * 0.40;
    else if (gross <= 4500) d = 750 + (gross - 1500) * 0.15;
    else if (gross <= 10000) d = 1200 + (gross - 4500) * 0.05;
    else d = 1475 + (gross - 10000) * 0.02;
    return Math.min(2000, d);
  }

  function laborTaxCreditLimit(gross) {
    if (gross <= 3300) return 74;
    if (gross <= 7000) return Math.max(66, 74 - (gross - 3300) * 0.008);
    if (gross <= 12000) return Math.max(50, 66 - (gross - 7000) * 0.005);
    return Math.max(20, 50 - (gross - 12000) * 0.005);
  }

  function childCredit(n) {
    if (n <= 0) return 0;
    if (n === 1) return 25;
    if (n === 2) return 55;
    return 55 + 40 * (n - 2);
  }

  function serviceYearDeduction(y) {
    if (y <= 0) return 0;
    if (y <= 5) return 100 * y;
    if (y <= 10) return 500 + 200 * (y - 5);
    if (y <= 20) return 1500 + 250 * (y - 10);
    return 4000 + 300 * (y - 20);
  }

  function convertedSalaryDeduction(c) {
    if (c <= 800) return c;
    if (c <= 7000) return 800 + (c - 800) * 0.60;
    if (c <= 10000) return 4520 + (c - 7000) * 0.55;
    if (c <= 30000) return 6170 + (c - 10000) * 0.45;
    return 15170 + (c - 30000) * 0.35;
  }

  function compute(inp) {
    var salary = Math.max(0, inp.salary || 0);
    var meal = Math.min(RATES.mealLimit, Math.max(0, inp.meal || 0));
    var family = Math.max(1, parseInt(inp.family, 10) || 1);
    var children = Math.max(0, parseInt(inp.children, 10) || 0);

    /* ---- 연봉 실수령액 ---- */
    var grossAnnual = Math.max(0, salary - meal * 12); // 총급여(과세대상)
    var monthlyTaxable = grossAnnual / 12;
    var npsBase = Math.min(RATES.npsCap, Math.max(RATES.npsFloor, Math.floor(monthlyTaxable)));
    var npsMonth = npsBase * RATES.npsEmp;
    var healthMonth = monthlyTaxable * RATES.healthEmp;
    var ltcMonth = healthMonth * RATES.ltcOfHealth / 100;
    var empMonth = monthlyTaxable * RATES.empEmp;
    var insMonth = npsMonth + healthMonth + ltcMonth + empMonth;
    var insAnnual = insMonth * 12;

    var earnedDed = earnedIncomeDeduction(grossAnnual);
    var earnedIncome = grossAnnual - earnedDed;
    var personalDed = family * 150;
    var npsDed = npsMonth * 12;
    var taxBase = Math.max(0, earnedIncome - personalDed - npsDed);
    var calcTax = bracketTax(taxBase);
    var laborCreditRaw = calcTax <= 130 ? calcTax * 0.55 : 130 * 0.55 + (calcTax - 130) * 0.30;
    var laborCredit = Math.min(laborCreditRaw, laborTaxCreditLimit(grossAnnual), calcTax);
    var childCr = childCredit(children);
    var standardCr = 13;
    var totalCredit = laborCredit + childCr + standardCr;
    var determinedTax = Math.max(0, calcTax - totalCredit);
    var localTax = determinedTax * 0.10;
    var annualNet = salary - insAnnual - determinedTax - localTax;
    var monthlyNet = annualNet / 12;
    var effectiveTaxRate = salary > 0 ? (determinedTax + localTax) / salary * 100 : null;
    var insRate = salary > 0 ? insAnnual / salary * 100 : null;

    /* ---- 퇴직금 ---- */
    var wage = Math.max(0, inp.wage || 0);
    var bonus = Math.max(0, inp.bonus || 0);
    var years = Math.max(0, inp.years || 0);
    var months = Math.max(0, inp.months || 0);
    var workDays = years * 365 + months * (365 / 12);
    var eligible = workDays >= 365;
    var dailyAvg = (wage * 3 + bonus * 3 / 12) / (365 / 4); // 만원/일
    var severance = eligible ? dailyAvg * 30 * workDays / 365 : 0;
    var taxYears = years + (months > 0 ? 1 : 0);
    if (taxYears < 1 && eligible) taxYears = 1;
    var svDed = Math.min(severance, serviceYearDeduction(taxYears));
    var svAfter = Math.max(0, severance - svDed);
    var converted = taxYears > 0 ? svAfter / taxYears * 12 : 0;
    var convDed = Math.min(converted, convertedSalaryDeduction(converted));
    var svTaxBase = Math.max(0, converted - convDed);
    var convCalcTax = bracketTax(svTaxBase);
    var severanceTax = convCalcTax / 12 * taxYears;
    var severanceLocal = severanceTax * 0.10;
    var severanceNet = Math.max(0, severance - severanceTax - severanceLocal);

    return {
      salary: salary, meal: meal, grossAnnual: grossAnnual, family: family, children: children,
      npsBase: npsBase, npsMonth: npsMonth, healthMonth: healthMonth, ltcMonth: ltcMonth, empMonth: empMonth,
      insMonth: insMonth, insAnnual: insAnnual, insRate: insRate,
      earnedDed: earnedDed, earnedIncome: earnedIncome, personalDed: personalDed, npsDed: npsDed,
      taxBase: taxBase, calcTax: calcTax, laborCredit: laborCredit, childCredit: childCr, standardCredit: standardCr,
      determinedTax: determinedTax, localTax: localTax, monthlyIncomeTax: determinedTax / 12, monthlyLocalTax: localTax / 12,
      annualNet: annualNet, monthlyNet: monthlyNet, effectiveTaxRate: effectiveTaxRate,
      wage: wage, bonus: bonus, years: years, months: months, workDays: workDays, eligible: eligible,
      dailyAvg: dailyAvg, severance: severance, taxYears: taxYears, serviceDeduction: svDed, svAfter: svAfter,
      converted: converted, convDed: convDed, svTaxBase: svTaxBase, convCalcTax: convCalcTax,
      severanceTax: severanceTax, severanceLocal: severanceLocal, severanceNet: severanceNet
    };
  }

  function won(v, d) { return v === null || v === undefined || isNaN(v) ? '-' : Number(v).toLocaleString('ko-KR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function wonWon(v) { return won(v, 0) + '만 원'; }
  function pct(v, d) { return v === null || v === undefined || isNaN(v) ? '-' : v.toFixed(d === undefined ? 1 : d) + '%'; }

  function render(r) {
    var root = document.getElementById('result-root');
    if (!root) return;
    if (!(r.salary > 0)) {
      root.innerHTML = '<div class="result-head"><h2>연봉을 입력해 주세요</h2><p class="lead">연봉(세전)을 0보다 크게 입력하면 실수령액과 퇴직금을 계산해 드립니다.</p></div>';
      return;
    }
    var h = '';
    h += '<div class="result-head">';
    h += '<div class="result-head-top"><span class="updated">실시간 계산 · 2026년 4대보험·소득세 기준</span></div>';
    h += '<h2>연봉 ' + wonWon(r.salary) + ' · 식대 ' + r.meal + '만 원/월 · 부양가족 ' + r.family + '명 · 자녀 ' + r.children + '명</h2>';
    h += '<div class="verdict verdict--green">';
    h += '<span class="verdict-badge">월 실수령액 추정</span>';
    h += '<h3 class="verdict-title">월 ' + won(r.monthlyNet, 0) + '만 원 · 연 ' + won(r.annualNet, 0) + '만 원</h3>';
    h += '<p class="verdict-desc">연봉에서 4대보험료(월 ' + won(r.insMonth, 1) + '만 원)와 소득세·지방소득세(월 ' + won(r.monthlyIncomeTax + r.monthlyLocalTax, 1) + '만 원)를 뺀 <strong>세후 연간 수령액</strong>입니다. 퇴직금은 ' + (r.eligible ? wonWon(r.severance) + ' 예상' : '1년 미만 근속으로 해당 없음') + '입니다.</p>';
    h += '<div class="result-big">';
    h += '<div class="result-big-item"><small>월 실수령액</small><strong class="is-good">' + won(r.monthlyNet, 0) + '<em>만 원</em></strong></div>';
    h += '<div class="result-big-item"><small>연 실수령액</small><strong>' + won(r.annualNet, 0) + '<em>만 원</em></strong></div>';
    h += '<div class="result-big-item"><small>퇴직금 (세후)</small><strong class="is-info">' + (r.eligible ? won(r.severanceNet, 0) : '0') + '<em>만 원</em></strong></div>';
    h += '</div>';
    h += '<div class="stat-grid">';
    h += '<div class="stat-card"><small>4대보험료 (월, 근로자)</small><strong>' + won(r.insMonth, 1) + '만 원</strong><span>연봉의 ' + pct(r.insRate, 2) + '</span></div>';
    h += '<div class="stat-card"><small>소득세 + 지방소득세 (월)</small><strong>' + won(r.monthlyIncomeTax + r.monthlyLocalTax, 1) + '만 원</strong><span>연 ' + won(r.determinedTax + r.localTax, 1) + '만 원</span></div>';
    h += '<div class="stat-card"><small>실효세율 (소득세 기준)</small><strong>' + pct(r.effectiveTaxRate, 2) + '</strong><span>연봉 대비 소득세+지방세</span></div>';
    h += '<div class="stat-card ' + (r.eligible ? 'q-info' : 'q-warn') + '"><small>예상 퇴직금 (세전)</small><strong>' + (r.eligible ? won(r.severance, 0) + '만 원' : '해당 없음') + '</strong><span>' + (r.eligible ? '근속 ' + r.years + '년 ' + r.months + '개월 · 세금 ' + won(r.severanceTax + r.severanceLocal, 1) + '만 원' : '1년 이상 근속 시 발생') + '</span></div>';
    h += '</div></div>';

    /* 01 월 실수령액 */
    h += '<article class="result-card"><header class="card-head"><span class="card-no">01</span><div><h3>월 실수령액 공제 내역</h3><p>2026년 요율 — 국민연금 4.75% · 건강보험 3.595% · 장기요양 13.14% · 고용보험 0.9%</p></div></header>';
    h += '<div class="line-list">';
    h += '<div class="line-item"><span>연봉 (세전, 식대 포함)</span><strong>' + won(r.salary) + '만 원</strong></div>';
    h += '<div class="line-item is-sub"><span>비과세 식대 (월 ' + r.meal + '만 원 × 12)</span><strong>− ' + won(r.meal * 12) + '만 원</strong></div>';
    h += '<div class="line-item is-sub"><span>과세대상 급여 (총급여)</span><strong>' + won(r.grossAnnual, 1) + '만 원</strong></div>';
    h += '<div class="line-item"><span>국민연금 (기준소득월액 ' + won(r.npsBase) + '만 원 × 4.75%)</span><strong>− ' + won(r.npsMonth, 1) + '만 원/월</strong></div>';
    h += '<div class="line-item"><span>건강보험 (보수월액 × 3.595%)</span><strong>− ' + won(r.healthMonth, 1) + '만 원/월</strong></div>';
    h += '<div class="line-item"><span>장기요양보험 (건강보험료 × 13.14%)</span><strong>− ' + won(r.ltcMonth, 1) + '만 원/월</strong></div>';
    h += '<div class="line-item"><span>고용보험 (보수월액 × 0.9%)</span><strong>− ' + won(r.empMonth, 1) + '만 원/월</strong></div>';
    h += '<div class="line-item"><span>소득세 (연 ' + won(r.determinedTax, 1) + '만 원 ÷ 12)</span><strong>− ' + won(r.monthlyIncomeTax, 1) + '만 원/월</strong></div>';
    h += '<div class="line-item"><span>지방소득세 (소득세의 10%)</span><strong>− ' + won(r.monthlyLocalTax, 1) + '만 원/월</strong></div>';
    h += '<div class="line-item is-total"><span>월 실수령액</span><strong>' + won(r.monthlyNet, 0) + '만 원</strong></div>';
    h += '</div>';
    h += '<div class="note note--blue"><strong>월 공제 합계 약 ' + won(r.salary / 12 - r.monthlyNet, 1) + '만 원</strong> — 4대보험 월 ' + won(r.insMonth, 1) + '만 원 + 소득세·지방세 월 ' + won(r.monthlyIncomeTax + r.monthlyLocalTax, 1) + '만 원입니다. 실제 급여명세서는 국세청 근로소득 간이세액표를 적용하므로 월별 소득세가 이 연간 추정치와 조금 다를 수 있습니다.</div>';
    h += '</article>';

    /* 02 소득세 계산 과정 */
    h += '<article class="result-card"><header class="card-head"><span class="card-no">02</span><div><h3>소득세 계산 과정</h3><p>근로소득공제 → 인적공제 → 과세표준 → 기본세율 → 세액공제</p></div></header>';
    h += '<div class="line-list">';
    h += '<div class="line-item"><span>총급여 (과세대상)</span><strong>' + won(r.grossAnnual, 1) + '만 원</strong></div>';
    h += '<div class="line-item"><span>− 근로소득공제</span><strong>' + won(r.earnedDed, 1) + '만 원</strong></div>';
    h += '<div class="line-item"><span>= 근로소득금액</span><strong>' + won(r.earnedIncome, 1) + '만 원</strong></div>';
    h += '<div class="line-item"><span>− 인적공제 (부양가족 ' + r.family + '명 × 150만)</span><strong>' + won(r.personalDed) + '만 원</strong></div>';
    h += '<div class="line-item"><span>− 국민연금 보험료 공제 (연)</span><strong>' + won(r.npsDed, 1) + '만 원</strong></div>';
    h += '<div class="line-item"><span>= 과세표준</span><strong>' + won(r.taxBase, 1) + '만 원</strong></div>';
    h += '<div class="line-item"><span>산출세액 (기본세율 6~45%)</span><strong>' + won(r.calcTax, 1) + '만 원</strong></div>';
    h += '<div class="line-item"><span>− 근로소득세액공제</span><strong>− ' + won(r.laborCredit, 1) + '만 원</strong></div>';
    h += '<div class="line-item"><span>− 자녀세액공제 (' + r.children + '명)</span><strong>− ' + won(r.childCredit, 1) + '만 원</strong></div>';
    h += '<div class="line-item"><span>− 표준세액공제</span><strong>− ' + won(r.standardCredit, 1) + '만 원</strong></div>';
    h += '<div class="line-item"><span>= 결정세액 (연간 소득세)</span><strong>' + won(r.determinedTax, 1) + '만 원</strong></div>';
    h += '<div class="line-item is-total"><span>+ 지방소득세 (10%) = 연간 세금 합계</span><strong>' + won(r.determinedTax + r.localTax, 1) + '만 원</strong></div>';
    h += '</div>';
    h += '<div class="note"><strong>반영한 공제</strong> — 근로소득공제(소득세법 제47조), 본인·부양가족 기본공제(1명당 150만 원), 국민연금 보험료 공제, 근로소득세액공제(제59조), 자녀세액공제(제59조의2, 8~20세 자녀 1명 25만·2명 55만·3명 이상 55만+1명당 40만), 표준세액공제 13만 원을 반영했습니다. 신용카드·주택자금·의료비·연금저축·월세 세액공제 등은 개인별로 달라 제외했습니다.</div>';
    h += '</article>';

    /* 03 퇴직금 */
    h += '<article class="result-card"><header class="card-head"><span class="card-no">03</span><div><h3>퇴직금 · 퇴직소득세</h3><p>근로기준법 제34조 · 소득세법 제48조·제55조</p></div></header>';
    if (!r.eligible) {
      h += '<div class="note note--amber"><strong>퇴직금 대상이 아닙니다</strong> — 근속 기간이 1년(365일) 미만입니다. 1주 15시간 이상, 1년 이상 계속 근무해야 퇴직금이 발생합니다.</div>';
    } else {
      h += '<div class="line-list">';
      h += '<div class="line-item"><span>월 평균임금</span><strong>' + won(r.wage) + '만 원</strong></div>';
      h += '<div class="line-item"><span>연간 상여금 (3/12 반영)</span><strong>' + won(r.bonus) + '만 원</strong></div>';
      h += '<div class="line-item"><span>1일 평균임금 (3개월 임금총액 ÷ 91.25일)</span><strong>' + won(r.dailyAvg, 2) + '만 원</strong></div>';
      h += '<div class="line-item"><span>재직일수 (근속 ' + r.years + '년 ' + r.months + '개월)</span><strong>' + won(r.workDays, 0) + '일</strong></div>';
      h += '<div class="line-item is-total"><span>퇴직금 = 1일 평균임금 × 30일 × (재직일수 ÷ 365)</span><strong>' + won(r.severance, 1) + '만 원</strong></div>';
      h += '</div>';
      h += '<div class="line-list" style="margin-top:12px">';
      h += '<div class="line-item"><span>세법상 근속연수 (1년 미만 올림)</span><strong>' + r.taxYears + '년</strong></div>';
      h += '<div class="line-item"><span>− 근속연수공제</span><strong>' + won(r.serviceDeduction, 1) + '만 원</strong></div>';
      h += '<div class="line-item"><span>환산급여 = (퇴직금 − 공제) ÷ 근속연수 × 12</span><strong>' + won(r.converted, 1) + '만 원</strong></div>';
      h += '<div class="line-item"><span>− 환산급여공제</span><strong>' + won(r.convDed, 1) + '만 원</strong></div>';
      h += '<div class="line-item"><span>퇴직소득 과세표준</span><strong>' + won(r.svTaxBase, 1) + '만 원</strong></div>';
      h += '<div class="line-item"><span>환산산출세액 (기본세율)</span><strong>' + won(r.convCalcTax, 2) + '만 원</strong></div>';
      h += '<div class="line-item"><span>퇴직소득세 = 환산산출세액 ÷ 12 × 근속연수</span><strong>' + won(r.severanceTax, 1) + '만 원</strong></div>';
      h += '<div class="line-item"><span>지방소득세 (10%)</span><strong>' + won(r.severanceLocal, 1) + '만 원</strong></div>';
      h += '<div class="line-item is-total"><span>퇴직금 실수령액</span><strong>' + won(r.severanceNet, 1) + '만 원</strong></div>';
      h += '</div>';
      h += '<div class="note note--blue"><strong>퇴직금의 ' + pct(r.severance > 0 ? (r.severanceTax + r.severanceLocal) / r.severance * 100 : 0, 2) + '</strong>가 퇴직소득세·지방소득세입니다. IRP·퇴직연금 계좌로 이전하면 퇴직소득세를 바로 내지 않고 연금 수령 시까지 과세를 미룰 수 있습니다.</div>';
    }
    h += '<div class="note">실제 3개월 일수(89~92일)와 퇴직 전 3개월 임금총액 산정 방식(상여금·연차수당 포함 여부), 회사 규정에 따라 퇴직금이 달라질 수 있습니다. 퇴직금은 퇴직일부터 14일 이내 지급이 원칙입니다.</div>';
    h += '</article>';

    h += '<div class="result-disclaimer"><strong>면책 안내</strong> — 이 결과는 2026년 12월 현행 4대보험 요율(국민연금 9.5%, 건강보험 7.19%, 장기요양 13.14%, 고용보험 1.8%)·소득세법 기본세율·근로기준법을 바탕으로 한 참고용 추정입니다. 실제 급여명세서·퇴직금은 회사 규정, 급여 항목(비과세·상여·수당), 연말정산 공제, 기준소득월액·보수월액 고지 방식에 따라 달라질 수 있으므로 국세청 홈택스·4대사회보험 정보연계센터·회사 급여 담당자에게 확인하시기 바랍니다.</div>';

    root.innerHTML = h;
  }

  function readInputs() {
    return {
      salary: H.numVal('salary', 0), meal: H.numVal('meal', 0),
      family: (document.getElementById('family') || {}).value || '1',
      children: (document.getElementById('children') || {}).value || '0',
      wage: H.numVal('wage', 0), bonus: H.numVal('bonus', 0),
      years: H.numVal('years', 0), months: H.numVal('months', 0)
    };
  }

  var lastResult = null;
  function update() { lastResult = compute(readInputs()); render(lastResult); }

  function resultText(r) {
    if (!r) return '';
    return '[2026 연봉 실수령액·퇴직금 계산 결과]\n' +
      '연봉 ' + wonWon(r.salary) + ' / 식대 ' + r.meal + '만 원/월 / 부양가족 ' + r.family + '명 / 자녀 ' + r.children + '명' +
      '\n월 실수령액: ' + wonWon(r.monthlyNet) + ' (연 ' + wonWon(r.annualNet) + ')' +
      '\n4대보험(월): ' + won(r.insMonth, 1) + '만 원 / 소득세+지방세(월): ' + won(r.monthlyIncomeTax + r.monthlyLocalTax, 1) + '만 원' +
      '\n퇴직금(세전): ' + (r.eligible ? wonWon(r.severance) : '해당 없음') + ' / 퇴직소득세+지방세: ' + won(r.severanceTax + r.severanceLocal, 1) + '만 원 / 실수령: ' + wonWon(r.severanceNet) +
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
      ['salary', 'meal', 'family', 'children', 'wage', 'bonus', 'years', 'months'].forEach(function (k) {
        var el = document.getElementById(k); if (el) el.value = DEFAULTS[k];
      });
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
    bracketTax: bracketTax, earnedIncomeDeduction: earnedIncomeDeduction
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
