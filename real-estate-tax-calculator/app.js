/* ==========================================================================
   부동산 취득세·중개보수(복비)·등기비용 통합 계산기 — app.js
   기준일: 2026-12-20
   - 지방세법 제11조·제13조의2·제151조 (시행 2026.7.1 / 지방교육세 2026.1.1)
   - 농어촌특별세법 제5조, 지방세특례제한법 제36조의3 (생애최초 감면)
   - 공인중개사법 시행규칙 제20조·별표1·별표2 (2021.10.19 시행)
   - 주택도시기금법 시행령 제8조 별표 (2025.8.26 개정)
   ========================================================================== */
(function (global) {
  'use strict';
  var H = global.Hub || window.Hub;

  var BOND_DISCOUNT = 0.133; // 2026.12 시세 약 13.3% (즉시 매도 가정)
  var REG_FEE = 1.5;         // 등기신청수수료 e-form 15,000원 (만원)
  var LAWYER_EXTRAS = 18.6;  // 등기원인증서·신고대행·채권대행·등기부등본 등 (만원)

  var PTYPE_LABEL = {
    house: '주택', officetel_res: '오피스텔(주거용)', commercial: '상가·상업용 건물',
    officetel_off: '오피스텔(업무용)', land: '토지'
  };

  var DEFAULTS = {
    ptype: 'house', cause: 'purchase', price: 70000, houseCount: '1', region: 'nonadjust',
    over85: false, firstTime: false, brokerTarget: 'house_sale', brokerAmount: 70000,
    brokerMonthly: 0, syncPrice: true, registryValue: 49000, regRegion: 'metro'
  };

  function isHouseType(ptype) { return ptype === 'house' || ptype === 'officetel_res'; }

  function houseRate(price) { // 만원 → %
    if (price <= 60000) return 1;
    if (price <= 90000) return (price * 2 / 30000 - 3); // 6억 초과~9억 이하 누진
    return 3;
  }

  function acquisitionTax(inp) {
    var price = Math.max(0, inp.price || 0);
    var ptype = PTYPE_LABEL[inp.ptype] ? inp.ptype : 'house';
    var cause = inp.cause || 'purchase';
    var house = isHouseType(ptype);
    var over85 = !!inp.over85;
    var out = {
      ptype: ptype, cause: cause, price: price, rate: 0, rateNote: '',
      baseRaw: 0, exemption: 0, base: 0, edu: 0, rural: 0, total: 0, note: ''
    };
    if (price <= 0) return out;

    if (cause === 'purchase') {
      if (house) {
        var hc = parseInt(inp.houseCount, 10) || 1;
        var adjust = inp.region === 'adjust';
        if (inp.firstTime && price <= 120000 && hc === 1) {
          var r0 = houseRate(price);
          out.rate = r0;
          out.rateNote = '생애최초 감면 적용 (1~3% 주택 세율)';
          out.baseRaw = price * r0 / 100;
          out.edu = out.baseRaw * 0.1;
          out.exemption = Math.min(out.baseRaw, 200); // 일반 주택 200만 원 한도
          out.base = out.baseRaw - out.exemption;
          out.rural = over85 ? price * 0.002 : 0;
          if (over85) out.rural += out.exemption * 0.2; // 감면세액의 20% 농특세 가산
          out.note = '생애최초 감면은 취득세 본세에서만 공제하며(일반 200만 원·소형 비아파트·인구감소지역 300만 원 한도), 지방교육세는 감면 전 금액 기준입니다.';
        } else if (hc === 1 || (hc === 2 && !adjust)) {
          var r1 = houseRate(price);
          out.rate = r1;
          out.rateNote = hc === 1 ? '1주택(무주택 포함) 유상취득' : '비조정대상지역 2주택 — 1~3%';
          out.baseRaw = price * r1 / 100;
          out.edu = out.baseRaw * 0.1;
          out.rural = over85 ? price * 0.002 : 0;
        } else if ((hc === 2 && adjust) || (hc === 3 && !adjust)) {
          out.rate = 8;
          out.rateNote = '다주택 중과 8% (조정 2주택 / 비조정 3주택)';
          out.baseRaw = price * 0.08;
          out.edu = price * 0.004;
          out.rural = over85 ? price * 0.006 : 0;
        } else {
          out.rate = 12;
          out.rateNote = '다주택·법인 중과 12%';
          out.baseRaw = price * 0.12;
          out.edu = price * 0.004;
          out.rural = over85 ? price * 0.01 : 0;
        }
        out.base = out.baseRaw - out.exemption;
      } else {
        out.rate = 4;
        out.rateNote = '주택 외 유상취득 — 취득세 4% + 지방교육세 0.4% + 농어촌특별세 0.2%';
        out.baseRaw = price * 0.04;
        out.edu = price * 0.004;
        out.rural = price * 0.002;
        out.base = out.baseRaw;
        if (ptype === 'land') out.note = '농지를 자경 목적으로 취득하면 3%(2년 이상 자경 1.5%) 특례가 있습니다(농지법 요건 확인).';
        if (ptype === 'officetel_res') out.note = '주거용 오피스텔은 주택으로 보아 1~3% 세율과 주택 수 합산이 적용됩니다.';
      }
    } else if (cause === 'gift') {
      out.rate = 3.5;
      out.rateNote = '증여(무상취득) 3.5%';
      out.baseRaw = price * 0.035;
      out.edu = price * 0.003;
      out.rural = (house && !over85) ? 0 : price * 0.002;
      out.base = out.baseRaw;
      out.note = '조정대상지역 시가표준액 3억 원 이상 주택을 다주택자가 증여하면 12% 중과가 적용될 수 있습니다(1세대 1주택자의 배우자·직계존비속 등 제외).';
    } else if (cause === 'inherit') {
      out.rate = 2.8;
      out.rateNote = '상속(농지 외) 2.8%';
      out.baseRaw = price * 0.028;
      out.edu = price * 0.0016;
      out.rural = (house && !over85) ? 0 : price * 0.002;
      out.base = out.baseRaw;
      out.note = '무주택자가 1가구 1주택을 상속하면 취득세 0.8%(교육세 0.16%) 특례가 있습니다(지방세법 제15조).';
    } else {
      out.rate = 2.8;
      out.rateNote = '신축 등 원시취득 2.8%';
      out.baseRaw = price * 0.028;
      out.edu = price * 0.0016;
      out.rural = (house && !over85) ? 0 : price * 0.002;
      out.base = out.baseRaw;
    }
    out.total = out.base + out.edu + out.rural;
    return out;
  }

  function brokerFee(target, amount, monthly) {
    var amt = Math.max(0, amount || 0);
    var mon = Math.max(0, monthly || 0);
    var deal = amt;
    if (mon > 0) {
      var conv = amt + mon * 100;
      if (conv < 5000) conv = amt + mon * 70;
      deal = conv;
    }
    var rate = 0.009, cap = null;
    if (target === 'house_sale') {
      if (deal < 5000) { rate = 0.006; cap = 25; }
      else if (deal < 20000) { rate = 0.005; cap = 80; }
      else if (deal < 90000) rate = 0.004;
      else if (deal < 120000) rate = 0.005;
      else if (deal < 150000) rate = 0.006;
      else rate = 0.007;
    } else if (target === 'house_lease') {
      if (deal < 5000) { rate = 0.005; cap = 20; }
      else if (deal < 10000) { rate = 0.004; cap = 30; }
      else if (deal < 60000) rate = 0.003;
      else if (deal < 120000) rate = 0.004;
      else if (deal < 150000) rate = 0.005;
      else rate = 0.006;
    } else if (target === 'officetel_sale') rate = 0.005;
    else if (target === 'officetel_lease') rate = 0.004;
    else rate = 0.009;

    var raw = deal * rate;
    var fee = cap !== null ? Math.min(raw, cap) : raw;
    return {
      target: target, amount: amt, monthly: mon, deal: deal, rate: rate, cap: cap,
      raw: raw, fee: Math.round(fee * 10) / 10, totalBoth: Math.round(fee * 20) / 10, isOther: target === 'other',
      capApplied: cap !== null && raw > cap
    };
  }

  function bondRateFor(ptype, cause, v, regRegion) {
    // 만원 단위 시가표준액 v → 매입률
    var m = regRegion !== 'other';
    var house = isHouseType(ptype);
    if (cause === 'gift' || cause === 'inherit') {
      if (v < 1000) return 0;
      if (v < 5000) return m ? 0.018 : 0.014;
      if (v < 15000) return m ? 0.028 : 0.025;
      return m ? 0.042 : 0.039;
    }
    if (house) {
      if (v < 2000) return 0;
      if (v < 5000) return 0.013;
      if (v < 10000) return m ? 0.019 : 0.014;
      if (v < 16000) return m ? 0.021 : 0.016;
      if (v < 26000) return m ? 0.023 : 0.018;
      if (v < 60000) return m ? 0.026 : 0.021;
      return m ? 0.031 : 0.026;
    }
    if (ptype === 'land') {
      if (v < 500) return 0;
      if (v < 5000) return m ? 0.025 : 0.020;
      if (v < 10000) return m ? 0.040 : 0.035;
      return m ? 0.050 : 0.045;
    }
    // 상가·업무용 오피스텔 등 건물
    if (v < 1000) return 0;
    if (v < 13000) return m ? 0.010 : 0.008;
    if (v < 25000) return m ? 0.016 : 0.014;
    return m ? 0.020 : 0.018;
  }

  function lawyerBaseFee(v) { // 만원
    if (v <= 5000) return 21;
    if (v <= 10000) return 21 + (v - 5000) * 0.001;
    if (v <= 30000) return 26 + (v - 10000) * 0.0009;
    if (v <= 50000) return 44 + (v - 30000) * 0.0008;
    if (v <= 100000) return 60 + (v - 50000) * 0.0007;
    if (v <= 200000) return 95 + (v - 100000) * 0.0005;
    if (v <= 2000000) return 145 + (v - 200000) * 0.0004;
    return 865 + (v - 2000000) * 0.0001;
  }

  function registryCost(inp, price) {
    var rv = Math.max(0, inp.registryValue || 0);
    var rate = bondRateFor(inp.ptype, inp.cause, rv, inp.regRegion);
    var bondAmount = Math.round(rv * rate); // 만원 단위 (5천원 이상 올림)
    var bondDiscount = bondAmount * BOND_DISCOUNT;
    var baseFee = lawyerBaseFee(price || 0);
    var lawyer = (baseFee + LAWYER_EXTRAS) * 1.1;
    var total = REG_FEE + lawyer + bondDiscount;
    return {
      registryValue: rv, rate: rate, bondAmount: bondAmount, bondDiscount: bondDiscount,
      regFee: REG_FEE, lawyerBase: baseFee, lawyer: lawyer, total: total
    };
  }

  function compute(inp) {
    var tax = acquisitionTax(inp);
    var fee = brokerFee(inp.brokerTarget || 'house_sale', inp.brokerAmount, inp.brokerMonthly);
    var reg = registryCost(inp, tax.price);
    var grand = tax.total + fee.fee + reg.total;
    var grandBoth = tax.total + fee.totalBoth + reg.total;
    return {
      tax: tax, broker: fee, registry: reg,
      grand: grand, grandBoth: grandBoth,
      grandRate: tax.price > 0 ? grand / tax.price * 100 : null,
      cashNeeded: tax.price + grand
    };
  }

  function won(v, d) { return v === null || v === undefined || isNaN(v) ? '-' : Number(v).toLocaleString('ko-KR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function pct(v, d) { return v === null || v === undefined || isNaN(v) ? '-' : v.toFixed(d === undefined ? 2 : d) + '%'; }
  function man(v, d) { return won(v, d) + '만 원'; }

  function render(r) {
    var root = document.getElementById('result-root');
    if (!root) return;
    if (!(r.tax.price > 0)) {
      root.innerHTML = '<div class="result-head"><h2>취득가액을 입력해 주세요</h2><p class="lead">취득가액(과세표준)을 0보다 크게 입력하면 취득세·중개보수·등기비용을 계산해 드립니다.</p></div>';
      return;
    }
    var t = r.tax, b = r.broker, g = r.registry;
    var h = '';
    h += '<div class="result-head">';
    h += '<div class="result-head-top"><span class="updated">실시간 계산 · 2026년 지방세법 기준</span></div>';
    h += '<h2>' + H.esc(PTYPE_LABEL[t.ptype]) + ' · ' + man(t.price, 0) + ' · ' + { purchase: '매매', gift: '증여', inherit: '상속', new: '신축(원시취득)' }[t.cause] + '</h2>';
    h += '<div class="verdict verdict--blue">';
    h += '<span class="verdict-badge">총 부대비용 ' + pct(r.grandRate, 2) + '</span>';
    h += '<h3 class="verdict-title">취득세 등 ' + man(t.total, 0) + ' · 중개보수 ' + man(b.fee, 0) + ' · 등기비용 ' + man(g.total, 0) + '</h3>';
    h += '<p class="verdict-desc">취득가액 외에 실제로 더 필요한 현금은 <strong>' + man(r.grand, 0) + '</strong>(취득가액의 ' + pct(r.grandRate, 2) + ')입니다. 중개보수를 매도인·매수인 쌍방으로 계산하면 ' + man(r.grandBoth, 0) + '입니다.</p>';
    h += '<div class="result-big">';
    h += '<div class="result-big-item"><small>취득세 합계 (본세+교육세+농특세)</small><strong class="is-info">' + won(t.total, 0) + '<em>만 원</em></strong></div>';
    h += '<div class="result-big-item"><small>중개보수 상한 (한쪽)</small><strong>' + won(b.fee, 0) + '<em>만 원</em></strong></div>';
    h += '<div class="result-big-item"><small>등기비용 추정</small><strong>' + won(g.total, 0) + '<em>만 원</em></strong></div>';
    h += '</div>';
    h += '<div class="stat-grid">';
    h += '<div class="stat-card q-info"><small>적용 취득세율</small><strong>' + t.rate.toFixed(4).replace(/0+$/, '').replace(/\.$/, '') + '%</strong><span>' + H.esc(t.rateNote) + '</span></div>';
    h += '<div class="stat-card"><small>지방교육세</small><strong>' + man(t.edu, 0) + '</strong><span>취득세율에 연동</span></div>';
    h += '<div class="stat-card"><small>농어촌특별세</small><strong>' + man(t.rural, 0) + '</strong><span>' + (t.rural > 0 ? '85㎡ 초과 주택·주택 외' : '비과세·해당 없음') + '</span></div>';
    h += '<div class="stat-card ' + (t.exemption > 0 ? 'q-good' : '') + '"><small>생애최초 감면</small><strong>' + (t.exemption > 0 ? '− ' + man(t.exemption, 0) : '해당 없음') + '</strong><span>' + (t.exemption > 0 ? '취득세 본세에서 공제' : '해당 시 체크') + '</span></div>';
    h += '</div>';
    h += '</div>';

    /* 01 취득세 */
    h += '<article class="result-card"><header class="card-head"><span class="card-no">01</span><div><h3>취득세 상세</h3><p>지방세법 제11조·제13조의2·제151조, 농어촌특별세법 제5조</p></div></header>';
    h += '<div class="line-list">';
    h += '<div class="line-item"><span>과세표준 (취득가액)</span><strong>' + won(t.price) + '만 원</strong></div>';
    h += '<div class="line-item"><span>취득세 본세 (' + t.rate.toFixed(4).replace(/\.?0+$/, '') + '%)</span><strong>' + won(t.baseRaw, 1) + '만 원</strong></div>';
    if (t.exemption > 0) h += '<div class="line-item"><span>생애최초 취득세 감면</span><strong>− ' + won(t.exemption, 1) + '만 원</strong></div>';
    h += '<div class="line-item"><span>지방교육세</span><strong>' + won(t.edu, 1) + '만 원</strong></div>';
    h += '<div class="line-item"><span>농어촌특별세</span><strong>' + won(t.rural, 1) + '만 원</strong></div>';
    h += '<div class="line-item is-total"><span>취득세 합계 (납부할 지방세)</span><strong>' + won(t.total, 1) + '만 원</strong></div>';
    h += '</div>';
    h += '<div class="note note--blue"><strong>적용 세율 안내</strong> — ' + H.esc(t.rateNote) + '. ' + (t.exemption > 0 ? H.esc(t.note) : '') + '</div>';
    if (t.note && t.exemption === 0) h += '<div class="note">' + H.esc(t.note) + '</div>';
    h += '<div class="note">취득세는 취득일부터 <strong>60일 이내</strong>(상속은 6개월 이내)에 신고·납부해야 하며, 기한을 넘기면 무신고 가산세 20%와 지연 가산세가 붙습니다. 지자체 감면 조례·생애최초 감면(2028.12.31까지, 12억 원 이하)은 별도 신청이 필요합니다.</div>';
    h += '</article>';

    /* 02 중개보수 */
    var targetLabel = {
      house_sale: '주택 — 매매·교환', house_lease: '주택 — 임대차', officetel_sale: '주거용 오피스텔 — 매매',
      officetel_lease: '주거용 오피스텔 — 임대차', other: '그 외 (상가·토지·업무용 오피스텔)'
    }[b.target] || '주택 — 매매·교환';
    h += '<article class="result-card"><header class="card-head"><span class="card-no">02</span><div><h3>중개보수(복비) 법정 상한</h3><p>공인중개사법 시행규칙 제20조·별표1·별표2 — 한쪽(매도인 또는 매수인) 기준</p></div></header>';
    h += '<div class="line-list">';
    h += '<div class="line-item"><span>중개 대상</span><strong>' + targetLabel + '</strong></div>';
    h += '<div class="line-item"><span>거래금액' + (b.monthly > 0 ? ' (보증금 ' + won(b.amount) + ' + 월세 ' + won(b.monthly) + '×' + (b.deal < 5000 ? '70' : '100') + ')' : '') + '</span><strong>' + won(b.deal) + '만 원</strong></div>';
    h += '<div class="line-item"><span>상한요율</span><strong>' + (b.rate * 100).toFixed(1) + '%' + (b.isOther ? ' 이내 협의' : '') + '</strong></div>';
    if (b.cap !== null) h += '<div class="line-item"><span>구간 한도액</span><strong>' + won(b.cap) + '만 원' + (b.capApplied ? ' (한도 적용)' : ' (한도 미적용)') + '</strong></div>';
    h += '<div class="line-item is-total"><span>중개보수 상한 (한쪽)</span><strong>' + won(b.fee) + '만 원</strong></div>';
    h += '<div class="line-item is-sub"><span>매도·매수(임대·임차) 각각 상한 — 쌍방 합계</span><strong>' + won(b.totalBoth) + '만 원</strong></div>';
    h += '</div>';
    h += '<div class="note note--blue"><strong>법정 요율은 상한입니다.</strong> 실제 중개보수는 상한 이내에서 중개의뢰인과 개업공인중개사가 협의해 정하며, 부가가치세와 실비는 별도입니다. 월세 거래금액은 보증금 + 월세×100(합계 5천만 원 미만이면 월세×70)으로 환산합니다.</div>';
    h += '</article>';

    /* 03 등기비용 */
    h += '<article class="result-card"><header class="card-head"><span class="card-no">03</span><div><h3>등기비용 추정</h3><p>국민주택채권 + 등기신청수수료 + 법무사 보수 추정(VAT 포함)</p></div></header>';
    h += '<div class="line-list">';
    h += '<div class="line-item"><span>시가표준액 (공시가격)</span><strong>' + won(g.registryValue) + '만 원</strong></div>';
    h += '<div class="line-item"><span>국민주택채권 매입률 (' + (g.rate * 100).toFixed(2) + '%) · 매입액</span><strong>' + won(g.bondAmount) + '만 원</strong></div>';
    h += '<div class="line-item"><span>채권 즉시매도 할인 부담 (약 13.3%)</span><strong>' + won(g.bondDiscount, 1) + '만 원</strong></div>';
    h += '<div class="line-item"><span>등기신청수수료 (전자표준양식)</span><strong>' + won(g.regFee, 1) + '만 원</strong></div>';
    h += '<div class="line-item"><span>법무사 보수 추정 (기본 ' + won(g.lawyerBase, 1) + ' + 부대업무 18.6, VAT 10%)</span><strong>' + won(g.lawyer, 1) + '만 원</strong></div>';
    h += '<div class="line-item is-total"><span>등기비용 추정 합계</span><strong>' + won(g.total, 1) + '만 원</strong></div>';
    h += '</div>';
    h += '<div class="note">국민주택채권 매입액은 <strong>실거래가가 아니라 시가표준액</strong> 기준이며, 할인율은 시세에 따라 매일 변동합니다. 대출을 받으면 근저당권 설정 비용(등록면허세 채권최고액의 0.2% + 지방교육세 20% + 국민주택채권 1% + 법무사 보수)이 별도로 발생합니다.</div>';
    h += '</article>';

    /* 04 총 부대비용 */
    h += '<article class="result-card"><header class="card-head"><span class="card-no">04</span><div><h3>총 부대비용 요약</h3><p>취득가액 외에 준비해야 할 현금</p></div></header>';
    h += '<div class="line-list">';
    h += '<div class="line-item"><span>취득세·지방교육세·농어촌특별세</span><strong>' + won(t.total, 1) + '만 원</strong></div>';
    h += '<div class="line-item"><span>중개보수 상한 (내 한쪽 몫)</span><strong>' + won(b.fee) + '만 원</strong></div>';
    h += '<div class="line-item"><span>등기비용 추정</span><strong>' + won(g.total, 1) + '만 원</strong></div>';
    h += '<div class="line-item is-total"><span>총 부대비용 합계 (취득가액의 ' + pct(r.grandRate, 2) + ')</span><strong>' + won(r.grand, 1) + '만 원</strong></div>';
    h += '<div class="line-item is-sub"><span>취득가액 + 총 부대비용 = 필요 자금</span><strong>' + won(r.cashNeeded, 1) + '만 원</strong></div>';
    h += '</div>';
    h += '<div class="note note--amber"><strong>계약 전 확인</strong> — 중개보수는 협의로 달라질 수 있고, 법무사 보수·채권 할인율·등기부등본 수수료 등은 실제 견적에 따라 차이가 있습니다. 대출을 받는 경우 인지세(5천만~1억 총 7만 원, 1억~10억 총 15만 원, 10억 초과 총 35만 원 — 은행과 50%씩)와 근저당 설정비도 함께 예산에 넣으세요.</div>';
    h += '</article>';

    h += '<div class="result-disclaimer"><strong>면책 안내</strong> — 이 결과는 2026년 12월 현행 지방세법·농어촌특별세법·지방세특례제한법·공인중개사법 시행규칙·주택도시기금법 시행령 별표와 입력값을 기준으로 한 참고용 추정입니다. 조정대상지역 지정 현황, 지자체 감면 조례, 취득 원인별 시가인정액, 공동명의 지분, 실제 법무사 보수에 따라 달라질 수 있으므로 신고·계약 전 세무사·법무사·관할 시·군·구청에서 최종 확인하시기 바랍니다.</div>';

    root.innerHTML = h;
  }

  function readInputs() {
    var rc = document.querySelector('input[name="regRegion"]:checked');
    var rg = document.querySelector('input[name="region"]:checked');
    return {
      ptype: (document.getElementById('ptype') || {}).value || 'house',
      cause: (document.getElementById('cause') || {}).value || 'purchase',
      price: H.numVal('price', 0),
      houseCount: (document.getElementById('houseCount') || {}).value || '1',
      region: rg ? rg.value : 'nonadjust',
      over85: !!(document.getElementById('over85') || {}).checked,
      firstTime: !!(document.getElementById('firstTime') || {}).checked,
      brokerTarget: (document.getElementById('brokerTarget') || {}).value || 'house_sale',
      brokerAmount: H.numVal('brokerAmount', 0),
      brokerMonthly: H.numVal('brokerMonthly', 0),
      syncPrice: !!(document.getElementById('syncPrice') || {}).checked,
      registryValue: H.numVal('registryValue', 0),
      regRegion: rc ? rc.value : 'metro'
    };
  }

  var lastResult = null;
  function update() {
    var inp = readInputs();
    var house = isHouseType(inp.ptype);
    var hf = document.getElementById('houseFields');
    if (hf) hf.style.display = house ? '' : 'none';
    if (inp.syncPrice && inp.brokerTarget !== 'house_lease' && inp.brokerTarget !== 'officetel_lease') {
      var ba = document.getElementById('brokerAmount');
      if (ba) { ba.value = inp.price; inp.brokerAmount = inp.price; }
    }
    lastResult = compute(inp);
    render(lastResult);
  }

  function resultText(r) {
    if (!r) return '';
    var t = r.tax, b = r.broker, g = r.registry;
    return '[부동산 취득세·중개보수·등기비용 계산 결과]\n' +
      PTYPE_LABEL[t.ptype] + ' / 취득가액 ' + man(t.price, 0) + ' / 취득세율 ' + t.rate.toFixed(4).replace(/\.?0+$/, '') + '%' +
      '\n취득세 합계: ' + man(t.total, 1) + ' (본세 ' + man(t.base, 1) + ', 지방교육세 ' + man(t.edu, 1) + ', 농특세 ' + man(t.rural, 1) + (t.exemption > 0 ? ', 감면 ' + man(t.exemption, 1) : '') + ')' +
      '\n중개보수 상한(한쪽): ' + man(b.fee, 0) + ' (거래금액 ' + man(b.deal, 0) + ', 요율 ' + (b.rate * 100).toFixed(1) + '%)' +
      '\n등기비용 추정: ' + man(g.total, 1) +
      '\n총 부대비용: ' + man(r.grand, 1) + ' (취득가액의 ' + pct(r.grandRate, 2) + ')' +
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
      ['ptype', 'cause', 'price', 'houseCount', 'brokerTarget', 'brokerAmount', 'brokerMonthly', 'registryValue'].forEach(function (k) {
        var el = document.getElementById(k); if (el) el.value = DEFAULTS[k];
      });
      document.getElementById('over85').checked = DEFAULTS.over85;
      document.getElementById('firstTime').checked = DEFAULTS.firstTime;
      document.getElementById('syncPrice').checked = DEFAULTS.syncPrice;
      var rg = document.querySelector('input[name="region"][value="' + DEFAULTS.region + '"]'); if (rg) rg.checked = true;
      var rc = document.querySelector('input[name="regRegion"][value="' + DEFAULTS.regRegion + '"]'); if (rc) rc.checked = true;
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
    acquisitionTax: acquisitionTax, brokerFee: brokerFee, registryCost: registryCost,
    houseRate: houseRate, bondRateFor: bondRateFor, lawyerBaseFee: lawyerBaseFee
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
