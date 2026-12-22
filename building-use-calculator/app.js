/* ==========================================================================
   상가 용도변경·주차대수·인허가 3초 자가진단기 — app.js
   기준일: 2026-12-19 (건축법 시행령 별표1·제14조 / 주차장법 시행령 제6조·별표1 2026.8.28 시행 /
   다중이용업소법 시행령 제2조 2026.7.1 시행 / 하수도법 시행령 제24조 / 편의증진법 시행령 별표1)
   ========================================================================== */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------------------
     사이트 설정 — 배포 후 링크·광고 설정을 여기서 바꿉니다.
     ------------------------------------------------------------------------ */
  var SITE_CONFIG = {
    adsEnabled: false, // true + AdSense 코드 삽입 시 .ad-slot 표시
    /* 제휴 슬롯(쿠팡 파트너스 등) — affiliateEnabled:false면 어떤 제휴 배너·링크도 노출되지 않습니다.
       true이면 쿠팡 파트너스 다이나믹 배너(iframe)와 affiliateItems 링크를 대가성 문구와 함께 표시합니다. */
    affiliateEnabled: true,
    affiliatePartnerId: 'AF2837274', // 쿠팡 파트너스 추적 코드(trackingCode)
    affiliateBannerId: 1070557, // 쿠팡 파트너스 다이나믹 배너 id
    affiliateBannerTemplate: 'carousel',
    affiliateBannerMaxWidth: 680, // 데스크톱 기준 폭 — 모바일에서는 컨테이너 폭에 맞춰 자동 축소
    affiliateBannerHeight: 140,
    affiliateDisclosure: '이 게시물은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.',
    affiliateItems: [
      // (선택) 텍스트 제휴 링크를 함께 노출하려면 { slot: 'all', label: '상품명', note: '설명', url: 'https://...' } 추가
    ],
    links: {
      profile: 'https://kmong.com/@%EC%83%81%EA%B6%8C%EB%A6%AC%EC%84%9C%EC%B9%98%EB%9E%A9',
      // 용도변경 건축법규 사전검토 리포트 — 판매 중 (5,000원~)
      reviewReport: 'https://kmong.com/gig/920576',
      // 크몽 심사 중(#942441, 점검표 19,000원 예정) — 승인 후 'https://kmong.com/gig/942441'로 교체
      kitChecklist: 'https://kmong.com/@%EC%83%81%EA%B6%8C%EB%A6%AC%EC%84%9C%EC%B9%98%EB%9E%A9',
      // 크몽 심사 중(#949763, 통합 엑셀 키트 39,000원 예정) — 승인 후 'https://kmong.com/gig/949763'로 교체
      kitIntegrated: 'https://kmong.com/@%EC%83%81%EA%B6%8C%EB%A6%AC%EC%84%9C%EC%B9%98%EB%9E%A9'
    }
  };

  var PY_PER_M2 = 3.305785; // 1평 = 3.305785㎡
  var REFERENCE_DATE = '2026-12-19';

  var GROUPS = {
    1: '자동차 관련 시설군',
    2: '산업 등 시설군',
    3: '전기통신시설군',
    4: '문화집회시설군',
    5: '영업시설군',
    6: '교육 및 복지시설군',
    7: '근린생활시설군',
    8: '주거업무시설군',
    9: '그 밖의 시설군'
  };

  /* 주차장법 시행령 별표1 (2026.8.25 개정 / 2026.8.28 시행) */
  var PARKING = {
    FP100: { divisor: 100, label: '위락시설 · 100㎡당 1대' },
    FP150: { divisor: 150, label: '150㎡당 1대 (판매·업무·의료·운동·문화집회·종교·운수·장례식장 등)' },
    FP200: { divisor: 200, label: '제1·2종 근린생활시설·숙박시설 · 200㎡당 1대' },
    FP300: { divisor: 300, label: '그 밖의 건축물(교육연구시설 등) · 300㎡당 1대' },
    FP350: { divisor: 350, label: '수련시설·공장(아파트형 제외)·발전시설 · 350㎡당 1대' },
    FP400: { divisor: 400, label: '창고시설·학생용 기숙사·데이터센터 · 400㎡당 1대' }
  };

  var REGIONS = {
    seoul: {
      label: '서울특별시',
      note: '서울특별시 주차장 설치 및 관리 조례에 따라 용도별 부설주차장 설치기준이 시행령과 다르게(주로 강화) 적용될 수 있습니다. 관할 구청 교통지도과·건축과에서 구별 기준을 확인하세요.'
    },
    metro: {
      label: '광역시·세종특별자치시',
      note: '광역시·세종시 조례에서 시설물 종류를 세분하거나 설치기준을 시행령의 ±1/2 범위에서 강화·완화할 수 있습니다. 관할 구청(시청) 주차 담당 부서에서 확인하세요.'
    },
    other: {
      label: '기타 시·군',
      note: '시·군 조례에서 설치기준을 강화·완화하거나 구역별로 다르게 정할 수 있습니다. 도심 간선도로변·관리지역 등은 별도 기준이 있을 수 있어 관할 시·군청에서 확인하세요.'
    }
  };

  /* 현재 건축물대장 용도 (대분류 기준) */
  var CURRENT_USES = {
    type1: { label: '제1종 근린생활시설', group: 7, parking: 'FP200', family: 'type1' },
    type2: { label: '제2종 근린생활시설(다중생활시설 제외)', group: 7, parking: 'FP200', family: 'type2' },
    type2_dorm: { label: '제2종 근린생활시설 중 다중생활시설(고시원)', group: 5, parking: 'FP200', family: 'type2_dorm' },
    retail: { label: '판매시설', group: 5, parking: 'FP150', family: 'retail' },
    office: { label: '업무시설', group: 8, parking: 'FP150', family: 'office' },
    medical: {
      label: '의료시설', group: 6, parking: 'FP150', family: 'medical',
      note: '정신병원·요양병원·격리병원은 150㎡/대 기준에서 제외되어 ‘그 밖의 건축물(300㎡/대)’ 기준이 적용됩니다.'
    },
    education: { label: '교육연구시설', group: 6, parking: 'FP300', family: 'education' },
    elderly: { label: '노유자시설', group: 6, parking: 'FP300', family: 'elderly' },
    training: { label: '수련시설', group: 6, parking: 'FP350', family: 'training' },
    sports: { label: '운동시설', group: 5, parking: 'FP150', family: 'sports' },
    lodging: { label: '숙박시설', group: 5, parking: 'FP200', family: 'lodging' },
    culture: { label: '문화 및 집회시설', group: 4, parking: 'FP150', family: 'culture' },
    religion: { label: '종교시설', group: 4, parking: 'FP150', family: 'religion' },
    amusement: { label: '위락시설', group: 4, parking: 'FP100', family: 'amusement' },
    warehouse: { label: '창고시설', group: 2, parking: 'FP400', family: 'warehouse' },
    factory: { label: '공장', group: 2, parking: 'FP350', family: 'factory' },
    transport: { label: '운수시설', group: 2, parking: 'FP150', family: 'transport' },
    animal: { label: '동물 및 식물 관련 시설', group: 9, parking: 'FP300', family: 'animal' }
  };

  /* 희망 업종·용도 → 건축법 시행령 별표1 용도 (면적에 따라 분류가 갈리는 경우 resolve에서 처리) */
  var TARGETS = {
    cafe: {
      label: '카페·휴게음식점·제과점',
      resolve: function (a) {
        if (a < 300) {
          return {
            kind: 'type1', clause: '별표1 제3호나목', legalName: '제1종 근린생활시설(휴게음식점·제과점)',
            group: 7, parking: 'FP200', excepted: false, food: true, convenience: 'cafe', septic: null,
            boundary: '같은 건축물 해당 용도 바닥면적 합계 300㎡ 미만 → 제1종 근린생활시설'
          };
        }
        return {
          kind: 'type2', clause: '별표1 제4호아목', legalName: '제2종 근린생활시설(휴게음식점·제과점)',
          group: 7, parking: 'FP200', excepted: false, food: true, convenience: 'cafe', septic: null,
          boundary: '같은 건축물 해당 용도 바닥면적 합계 300㎡ 이상 → 제2종 근린생활시설'
        };
      }
    },
    restaurant: {
      label: '일반음식점',
      resolve: function () {
        return {
          kind: 'type2', clause: '별표1 제4호자목', legalName: '제2종 근린생활시설(일반음식점)',
          group: 7, parking: 'FP200', excepted: false, food: true, convenience: 'restaurant',
          septic: { name: '일반음식점', coef: 0.175 }
        };
      }
    },
    pub: {
      label: '단란주점·호프',
      resolve: function (a) {
        if (a < 150) {
          return {
            kind: 'type2', clause: '별표1 제4호더목', legalName: '제2종 근린생활시설(단란주점)',
            group: 7, parking: 'FP200', excepted: true, multi: 'pub', convenience: 'none', septic: null,
            boundary: '같은 건축물 해당 용도 바닥면적 합계 150㎡ 미만 → 제2종 근린생활시설(단란주점)'
          };
        }
        return {
          kind: 'amusement', clause: '별표1 제16호가목', legalName: '위락시설(단란주점)',
          group: 4, parking: 'FP100', excepted: true, multi: 'pub', convenience: 'none', septic: null,
          boundary: '150㎡ 이상 → 위락시설(문화집회시설군)'
        };
      }
    },
    academy: {
      label: '학원·교습소·직업훈련소',
      resolve: function (a) {
        if (a < 500) {
          return {
            kind: 'type2', clause: '별표1 제4호카목', legalName: '제2종 근린생활시설(학원·교습소·직업훈련소)',
            group: 7, parking: 'FP200', excepted: true, convenience: 'academy', septic: null,
            boundary: '같은 건축물 해당 용도 바닥면적 합계 500㎡ 미만 → 제2종 근린생활시설'
          };
        }
        return {
          kind: 'education', clause: '별표1 교육연구시설', legalName: '교육연구시설(학원)',
          group: 6, parking: 'FP300', excepted: false, convenience: 'academy', septic: null,
          boundary: '500㎡ 이상 → 교육연구시설'
        };
      }
    },
    clinic: {
      label: '의원·치과의원·한의원',
      resolve: function () {
        return {
          kind: 'type1', clause: '별표1 제3호라목', legalName: '제1종 근린생활시설(의원·치과의원·한의원)',
          group: 7, parking: 'FP200', excepted: true, convenience: 'clinic', septic: null,
          note: '의원·치과의원·한의원은 면적과 관계없이 제1종 근린생활시설(7군)입니다. 입원실·인공신장실이 있으면 간이스프링클러 대상이므로 소방서에 확인하세요.'
        };
      }
    },
    gym: {
      label: '헬스장·필라테스·요가·체육도장',
      resolve: function (a) {
        if (a < 500) {
          return {
            kind: 'type1', clause: '별표1 제3호마목', legalName: '제1종 근린생활시설(체육도장)',
            group: 7, parking: 'FP200', excepted: false, convenience: 'gymSmall', septic: null,
            boundary: '같은 건축물 해당 용도 바닥면적 합계 500㎡ 미만 → 제1종 근린생활시설(체육도장)',
            note: '필라테스·요가·헬스장은 실무상 ‘체육도장’으로 분류되지만, 기구·운영 형태에 따라 해석이 갈릴 수 있어 구청 건축과 확인이 안전합니다.'
          };
        }
        return {
          kind: 'sports', clause: '별표1 운동시설', legalName: '운동시설(체육관 등)',
          group: 5, parking: 'FP150', excepted: false, convenience: 'gymLarge', septic: null,
          boundary: '500㎡ 이상 → 운동시설'
        };
      }
    },
    religious: {
      label: '교회·성당·사찰 등 종교집회장',
      resolve: function (a) {
        if (a < 500) {
          return {
            kind: 'type2', clause: '별표1 제4호나목', legalName: '제2종 근린생활시설(종교집회장)',
            group: 7, parking: 'FP200', excepted: false, convenience: 'none', septic: null,
            boundary: '같은 건축물 해당 용도 바닥면적 합계 500㎡ 미만 → 제2종 근린생활시설(종교집회장)'
          };
        }
        return {
          kind: 'religion', clause: '별표1 종교시설', legalName: '종교시설(종교집회장)',
          group: 4, parking: 'FP150', excepted: false, convenience: 'religious', septic: null,
          boundary: '500㎡ 이상 → 종교시설'
        };
      }
    },
    retail: {
      label: '소매점·무인매장·편의점',
      resolve: function (a) {
        if (a < 1000) {
          return {
            kind: 'type1', clause: '별표1 제3호가목', legalName: '제1종 근린생활시설(소매점)',
            group: 7, parking: 'FP200', excepted: false, convenience: 'retail', septic: null,
            boundary: '같은 건축물 해당 용도 바닥면적 합계 1,000㎡ 미만 → 제1종 근린생활시설(소매점)'
          };
        }
        return {
          kind: 'retail', clause: '별표1 제7호다목', legalName: '판매시설(상점)',
          group: 5, parking: 'FP150', excepted: false, convenience: 'retailLarge', septic: null,
          boundary: '1,000㎡ 이상 → 판매시설(상점)'
        };
      }
    },
    office: {
      label: '사무실·부동산중개·금융업소',
      resolve: function (a) {
        if (a < 30) {
          return {
            kind: 'type1', clause: '별표1 제3호자목', legalName: '제1종 근린생활시설(소규모 사무소)',
            group: 7, parking: 'FP200', excepted: false, convenience: 'officeSmall',
            septic: { name: '사무소', coef: 0.075 },
            boundary: '같은 건축물 해당 용도 바닥면적 합계 30㎡ 미만 → 제1종 근린생활시설(일반업무시설)'
          };
        }
        if (a < 500) {
          return {
            kind: 'type2', clause: '별표1 제4호하목', legalName: '제2종 근린생활시설(사무소)',
            group: 7, parking: 'FP200', excepted: false, convenience: 'officeSmall',
            septic: { name: '사무소', coef: 0.075 },
            boundary: '같은 건축물 해당 용도 바닥면적 합계 30㎡ 이상 500㎡ 미만 → 제2종 근린생활시설(일반업무시설)'
          };
        }
        return {
          kind: 'office', clause: '별표1 제14호나목', legalName: '업무시설(일반업무시설)',
          group: 8, parking: 'FP150', excepted: false, convenience: 'officeLarge',
          septic: { name: '사무소', coef: 0.075 },
          boundary: '500㎡ 이상 → 업무시설(일반업무시설)'
        };
      }
    },
    beauty: {
      label: '미용실·이용원·세탁소',
      resolve: function () {
        return {
          kind: 'type1', clause: '별표1 제3호다목', legalName: '제1종 근린생활시설(미용원·이용원·세탁소 등)',
          group: 7, parking: 'FP200', excepted: false, convenience: 'beauty', septic: null,
          note: '이용원·미용원은 50㎡ 이상이면 편의시설 설치 대상입니다. 세탁소의 편의시설 적용은 구청 담당 부서에 확인하세요.'
        };
      }
    },
    entertainment: {
      label: '노래연습장·PC방·게임제공업',
      resolve: function () {
        return {
          kind: 'type2', clause: '별표1 제4호라목·사목', legalName: '제2종 근린생활시설(노래연습장·게임제공업)',
          group: 7, parking: 'FP200', excepted: true, multi: 'other', convenience: 'none', septic: null,
          note: 'PC방·게임제공업소는 같은 건축물 해당 용도 바닥면적 합계 500㎡ 미만이어야 제2종 근린생활시설입니다. 노래연습장·PC방은 업종별 다중이용업소 기준을 별도로 확인하세요.'
        };
      }
    },
    lodging: {
      label: '숙박시설',
      resolve: function () {
        return {
          kind: 'lodging', clause: '별표1 제15호', legalName: '숙박시설',
          group: 5, parking: 'FP200', excepted: true, convenience: 'lodging',
          septic: { name: '숙박시설', coef: 0.08 },
          note: '생활숙박시설로 변경하는 경우 같은 호·제1·2종 상호 간 변경이라도 기재내용 변경 신청이 필요한 단서 대상입니다.'
        };
      }
    },
    warehouse: {
      label: '창고시설(물류창고)',
      resolve: function () {
        return {
          kind: 'warehouse', clause: '별표1 창고시설', legalName: '창고시설',
          group: 2, parking: 'FP400', excepted: false, convenience: 'none', septic: null
        };
      }
    },
    factory: {
      label: '제조업소·공방·공장',
      resolve: function (a) {
        if (a < 500) {
          return {
            kind: 'type2', clause: '별표1 제4호너목', legalName: '제2종 근린생활시설(제조업소·수리점)',
            group: 7, parking: 'FP200', excepted: false, convenience: 'none', septic: null,
            boundary: '500㎡ 미만 → 제2종 근린생활시설(제조업소) — 배출시설 설치 허가·신고 비대상이거나 폐수를 전량 위탁처리하는 경우 등 요건 충족 시'
          };
        }
        return {
          kind: 'factory', clause: '별표1 공장', legalName: '공장',
          group: 2, parking: 'FP350', excepted: false, convenience: 'none', septic: null,
          boundary: '500㎡ 이상 → 공장'
        };
      }
    }
  };

  var PROCEDURE_META = {
    permit: {
      tone: 'danger', badge: '허가 대상', title: '용도변경 허가',
      summary: '번호가 더 작은 상위 시설군으로 옮기는 용도변경입니다. 관할 시·군·구청의 허가를 받아야 합니다.',
      basis: '건축법 제19조 제2항 제1호 · 시행령 제14조 제5항',
      docs: '용도변경 허가신청서, 변경 후 평면도, 용도변경으로 바뀌는 내화·방화·피난·건축설비 사항을 표시한 도서 (건축법 시행규칙 제12조의2)',
      flow: ['사전협의(구청 건축과)', '설계·도서 준비', '허가 신청(세움터·구청)', '관련 부서 협의·심의', '허가서 발급', '공사·사용승인(대상 시)', '영업신고·사업자등록'],
      timing: '협의·심의·도서 보완에 따라 처리 기간이 달라집니다(통상 수주~수개월). 구청 사전협의로 일정을 확인하세요.'
    },
    report: {
      tone: 'amber', badge: '신고 대상', title: '용도변경 신고',
      summary: '번호가 더 큰 하위 시설군으로 옮기는 용도변경입니다. 관할 시·군·구청에 신고하고 수리 통지를 받아야 합니다.',
      basis: '건축법 제19조 제2항 제2호 · 시행령 제14조 제5항',
      docs: '용도변경 신고서(건축법 시행규칙 별지 제6호), 변경 후 평면도, 내화·방화·피난·건축설비 변경사항을 표시한 도서',
      flow: ['사전협의(구청 건축과)', '도면·서류 준비', '신고 접수(세움터·구청)', '수리 통지', '공사·사용승인(대상 시)', '영업신고·사업자등록'],
      timing: '신고서 접수일부터 5일 이내 수리 여부 통지(심의·협의가 필요하면 20일 이내) — 건축법 제14조 제3항을 제19조 제7항으로 준용'
    },
    register: {
      tone: 'teal', badge: '기재내용 변경', title: '건축물대장 기재내용 변경',
      summary: '같은 시설군 안에서의 용도변경입니다. 관할 시·군·구청에 건축물대장 기재내용 변경을 신청합니다.',
      basis: '건축법 제19조 제3항 · 시행령 제14조 제4항',
      docs: '건축물대장 기재내용 변경 신청서, 변경 현황도·증빙 서류 (세움터·정부24 신청 가능)',
      flow: ['건축물대장 확인', '기재내용 변경 신청(세움터·정부24)', '현황도·증빙 첨부', '구청 확인', '건축물대장 갱신'],
      timing: '구청 처리 — 서류가 갖춰지면 통상 며칠 내 처리됩니다.'
    },
    exempt: {
      tone: 'green', badge: '기재내용 변경 면제', title: '용도변경 신청 없이 가능 (특례)',
      summary: '같은 시설군 안이면서 시행령 제14조 제4항의 특례(같은 호 상호 간 또는 제1·2종 근생 상호 간)에 해당해 건축물대장 기재내용 변경 신청을 생략할 수 있습니다.',
      basis: '건축법 제19조 제3항 단서 · 시행령 제14조 제4항',
      docs: '별도 신청서 없음. 다만 용도제한(용도지역·지구단위계획)에 적합해야 하고, 주차·소방·정화조·편의시설 기준은 그대로 적용됩니다. 변경 후 건축물대장 기재가 실제와 달라지면 구청 상담 후 정비하세요.',
      flow: ['용도제한 확인', '건축기준·주차·소방·정화조 충족', '용도변경 실시', '필요 시 건축물대장 정비'],
      timing: '신청 절차 없음 — 단, 변경 용도의 건축기준에 맞게 사용해야 합니다(건축법 제19조 제1항).'
    }
  };

  /* ------------------------------------------------------------------------
     유틸
     ------------------------------------------------------------------------ */
  function round2(v) { return Math.round(v * 100) / 100; }
  function plainNum(v) { return String(round2(v)); }
  function fmt2(v) { return (Math.round(v * 100) / 100).toFixed(2); }
  function fmt1(v) { return (Math.round(v * 10) / 10).toFixed(1); }
  function fmtNum(v) {
    var r = round2(v);
    if (Number.isInteger(r)) return r.toLocaleString('ko-KR');
    return r.toLocaleString('ko-KR', { maximumFractionDigits: 2 });
  }
  function isType12(family) { return family === 'type1' || family === 'type2'; }
  function hasValue(v) { return v !== undefined && v !== null && String(v).trim() !== ''; }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ------------------------------------------------------------------------
     핵심 로직: diagnose
     input = { region, currentUse, targetUse, areaM2, floor, alteration }
     ------------------------------------------------------------------------ */
  function diagnose(input) {
    var area = Number(input.areaM2);
    var cur = CURRENT_USES[input.currentUse] || CURRENT_USES.type2;
    var tgtDef = TARGETS[input.targetUse] || TARGETS.cafe;
    var region = REGIONS[input.region] || REGIONS.seoul;
    var floor = input.floor || 'ground';
    var alteration = !!input.alteration;

    if (!isFinite(area) || area <= 0) {
      return { valid: false, message: '면적을 1㎡ 이상 숫자로 입력해 주세요.' };
    }

    var tgt = tgtDef.resolve(area);
    var curGroup = cur.group;
    var tgtGroup = tgt.group;
    var procedure;
    var reason = '';

    if (tgtGroup < curGroup) {
      procedure = 'permit';
      reason = '현재 ' + curGroup + '군(' + GROUPS[curGroup] + ') → 변경 후 ' + tgtGroup + '군(' + GROUPS[tgtGroup] + ')으로 번호가 더 작은 상위 시설군으로 이동합니다.';
    } else if (tgtGroup > curGroup) {
      procedure = 'report';
      reason = '현재 ' + curGroup + '군(' + GROUPS[curGroup] + ') → 변경 후 ' + tgtGroup + '군(' + GROUPS[tgtGroup] + ')으로 번호가 더 큰 하위 시설군으로 이동합니다.';
    } else {
      var sameFamily = cur.family === tgt.kind;
      var type12pair = isType12(cur.family) && isType12(tgt.kind);
      if (tgt.excepted) {
        procedure = 'register';
        reason = '같은 시설군(' + tgtGroup + '군)이지만, 변경하려는 용도가 건축법 시행령 제14조 제4항 단서에 열거된 예외 용도(목욕장·의원 등·공연장·게임제공업소·학원·골프연습장·놀이형시설·단란주점·안마시술소·노래연습장·주문배송시설·생활숙박시설·위락시설 등)에 해당해 건축물대장 기재내용 변경 신청이 필요합니다.';
      } else if (sameFamily) {
        procedure = 'exempt';
        reason = '현재 용도와 변경 후 용도가 별표1의 같은 호에 속합니다(시행령 제14조 제4항 제1호). 세부 용도가 같으면 용도변경 자체가 불필요하고, 다르면 건축물대장 기재내용 변경 신청을 생략할 수 있습니다.';
      } else if (type12pair) {
        procedure = 'exempt';
        reason = '제1종 근린생활시설과 제2종 근린생활시설 상호 간의 용도변경입니다(시행령 제14조 제4항 제2호). 용도지역·지구단위계획 등 용도제한에 적합하면 건축물대장 기재내용 변경 신청을 생략할 수 있습니다.';
      } else {
        procedure = 'register';
        reason = '같은 시설군(' + tgtGroup + '군) 안에서 별표1의 다른 호로 용도가 바뀝니다. 건축물대장 기재내용 변경 신청 대상입니다.';
      }
    }

    var isPermit = procedure === 'permit';
    var isReport = procedure === 'report';
    var isApprovalType = isPermit || isReport;

    /* 건축사 설계 / 사용승인 / 감리 */
    var designRequired = isPermit && area >= 500;
    var design = designRequired
      ? { status: '필수', tone: 'danger', text: '허가 대상 + 변경면적 500㎡ 이상 — 건축사가 설계한 도서로 신청해야 합니다(건축법 제19조 제6항, 제23조 준용).' }
      : isPermit
        ? { status: '의무 없음', tone: 'info', text: '500㎡ 미만 허가 대상 — 법정 건축사 설계 의무는 없습니다. 다만 변경 후 평면도·내화·방화·피난·설비 도서는 필요하며, 구조 변경이 있으면 건축사 검토를 권장합니다.' }
        : { status: '의무 없음', tone: 'good', text: '허가 대상이 아니어서 건축사 설계 의무가 없습니다. 변경 후 평면도·설비 도서는 준비하고, 도면 작성이 어려우면 건축사 상담을 권장합니다.' };

    var useApproval = isApprovalType && area >= 100 && !(area < 500 && !alteration);
    var approval;
    if (useApproval) {
      approval = { status: '대상', tone: 'danger', text: '허가·신고 대상 + 변경면적 100㎡ 이상 — 공사 완료 후 사용승인 절차를 준용합니다(건축법 제19조 제5항).' };
    } else if (isApprovalType && area >= 100 && area < 500 && !alteration) {
      approval = { status: '제외', tone: 'info', text: '변경면적 100㎡ 이상이지만 500㎡ 미만이고 대수선 공사가 없어 사용승인 준용이 제외됩니다(건축법 제19조 제5항 단서).' };
    } else if (isApprovalType) {
      approval = { status: '비대상', tone: 'good', text: '변경면적 100㎡ 미만으로 사용승인 준용 대상이 아닙니다.' };
    } else {
      approval = { status: '비대상', tone: 'good', text: '허가·신고 대상이 아니어서 사용승인 절차가 없습니다.' };
    }

    var supervision = alteration
      ? { status: '확인 필요', tone: 'warn', text: '대수선(내력벽 철거·증설, 기둥·보 변경 등)을 수반하면 대수선 허가·신고 대상과 구조 검토, 공사감리 대상 여부를 별도로 확인해야 합니다.' }
      : { status: '원칙 비대상', tone: 'good', text: '용도변경만으로는 건축법 제25조 공사감리자 지정 대상이 아닙니다. 다만 지자체 허가 조건으로 감리·확인을 요구할 수 있어 관할 구청에 확인하세요.' };

    /* 주차 */
    var beforePK = PARKING[cur.parking];
    var afterPK = PARKING[tgt.parking];
    var beforeRaw = area / beforePK.divisor;
    var afterRaw = area / afterPK.divisor;
    var diffRaw = afterRaw - beforeRaw;
    var additional = 0;
    var roundingRule;
    if (diffRaw <= 0) {
      additional = 0;
      roundingRule = '차이 없음 — 추가 부담 없음';
    } else if (diffRaw < 1) {
      additional = 0;
      roundingRule = '차이 1대 미만 → 0대 (주차장법 시행령 별표1 비고7)';
    } else {
      additional = Math.floor(diffRaw + 0.5);
      roundingRule = '소수점 0.5 이상 올림 (주차장법 시행령 별표1 비고6)';
    }
    var strength = afterPK.divisor < beforePK.divisor ? 'strengthen' : (afterPK.divisor > beforePK.divisor ? 'relax' : 'same');
    var level = additional >= 1 ? 'high' : (diffRaw > 0 ? 'mid' : 'low');
    var levelLabel = level === 'high' ? '높음 — 추가 확보 필요' : (level === 'mid' ? '주의 — 기준 강화(1대 미만)' : (strength === 'relax' ? '낮음 — 기준 완화' : '낮음 — 기준 동일'));
    var riskText;
    if (additional >= 1) {
      riskText = '변경 면적 기준 추가로 ' + additional + '대의 부설주차장을 확보해야 합니다. 기존 부설주차장에 여유가 있으면 그 범위에서 충족될 수 있으니 건축물대장의 주차대수를 먼저 확인하세요.';
    } else if (diffRaw > 0) {
      riskText = '기준은 강화(' + beforePK.divisor + '㎡당 1대 → ' + afterPK.divisor + '㎡당 1대)되지만, 변경면적 기준 차이가 1대 미만(' + fmt2(diffRaw) + '대)이라 비고7에 따라 추가 0대입니다. 같은 부분을 나누어 2회 이상 용도변경하면 합산 1대 이상이 될 때 다시 적용됩니다.';
    } else if (strength === 'same') {
      riskText = '변경 전·후 주차 기준이 같아(' + afterPK.divisor + '㎡당 1대) 추가 확보 부담이 없습니다.';
    } else {
      riskText = '기준이 완화(' + beforePK.divisor + '㎡당 1대 → ' + afterPK.divisor + '㎡당 1대)되어 추가 확보 대상이 아닙니다.';
    }
    var parking = {
      beforeDivisor: beforePK.divisor, afterDivisor: afterPK.divisor,
      beforeLabel: beforePK.label, afterLabel: afterPK.label,
      beforeRaw: beforeRaw, afterRaw: afterRaw, diffRaw: diffRaw,
      additional: additional, roundingRule: roundingRule,
      strength: strength, level: level, levelLabel: levelLabel, riskText: riskText,
      regionName: region.label, regionNote: region.note
    };

    /* 체크리스트 */
    var multi = evalMultiUse(tgt, area, floor);
    var sprinkler = evalSprinkler(tgt, area);
    var septic = evalSeptic(tgt, area, floor);
    var convenience = evalConvenience(tgt, area);

    /* 지금 할 일 */
    var actions = buildActions({
      procedure: procedure, cur: cur, tgt: tgt, area: area, alteration: alteration,
      parking: parking, multi: multi, septic: septic, convenience: convenience,
      design: design, approval: approval, region: region
    });

    return {
      valid: true,
      referenceDate: REFERENCE_DATE,
      input: { region: input.region, regionLabel: region.label, currentUse: input.currentUse, targetUse: input.targetUse, areaM2: area, floor: floor, alteration: alteration },
      cur: { key: input.currentUse, label: cur.label, group: curGroup, groupName: GROUPS[curGroup], parkingKey: cur.parking, note: cur.note || '', family: cur.family },
      tgt: {
        key: input.targetUse, label: tgtDef.label, legalName: tgt.legalName, clause: tgt.clause,
        group: tgtGroup, groupName: GROUPS[tgtGroup], kind: tgt.kind, parkingKey: tgt.parking,
        boundary: tgt.boundary || '', note: tgt.note || '', excepted: !!tgt.excepted
      },
      procedure: procedure,
      procedureMeta: PROCEDURE_META[procedure],
      reason: reason,
      design: design,
      approval: approval,
      supervision: supervision,
      useApprovalRequired: useApproval,
      parking: parking,
      multi: multi,
      sprinkler: sprinkler,
      septic: septic,
      convenience: convenience,
      actions: actions
    };
  }

  /* ------------------------------ 다중이용업소 ------------------------------ */
  function evalMultiUse(tgt, area, floor) {
    var floorName = floor === 'b1' ? '지하층' : (floor === 'ground' ? '1층' : '2층 이상');
    if (tgt.food) {
      var threshold = floor === 'b1' ? 66 : 100;
      if (area < threshold) {
        return {
          key: 'ok', badge: '비대상', title: '다중이용업소 · 소방 완비증명',
          lines: [
            '영업장 바닥면적 합계가 기준(' + threshold + '㎡) 미만이라 다중이용업소에 해당하지 않습니다.',
            '다만 소화기·감지기·유도등·비상조명 등 기본 소방시설은 용도·면적별 기준을 확인하세요.'
          ]
        };
      }
      if (floor === 'ground') {
        return {
          key: 'check', badge: '확인 필요', title: '다중이용업소 · 소방 완비증명',
          lines: [
            '영업장 면적 ' + fmtNum(area) + '㎡(지상 1층) — 지상 1층은 주된 출입구가 건물 외부 지면과 직접 연결되고 내부계단으로 연결된 복층구조가 아니면 다중이용업소에서 제외됩니다.',
            '출입구 구조·복층 여부를 관할 소방서 예방과에서 확인하세요. 해당되면 영업신고 전 소방 완비증명이 필요합니다.'
          ]
        };
      }
      return {
        key: 'apply', badge: '해당', title: '다중이용업소 · 소방 완비증명',
        lines: [
          '영업장 ' + floorName + ' · ' + fmtNum(area) + '㎡ → ' + (floor === 'b1' ? '지하층 66㎡ 이상' : '100㎡ 이상') + ' 기준에 해당합니다. 다중이용업소입니다.',
          '영업신고 전에 소방서 안전시설 완비증명을 받아야 합니다(설계도서 사전신고 → 공사 → 완비증명 → 영업신고).',
          '실내장식물 방염, 피난통로, 화재배상책임보험·종업원 소방안전교육도 확인하세요.'
        ]
      };
    }
    if (tgt.multi === 'pub') {
      return {
        key: 'apply', badge: '해당', title: '다중이용업소 · 소방 완비증명',
        lines: [
          '단란주점·유흥주점은 면적·층수와 관계없이 다중이용업소입니다.',
          '영업신고 전에 소방 완비증명이 필요하며, 실내장식물 방염·피난설비·화재배상책임보험 기준이 적용됩니다.'
        ]
      };
    }
    if (tgt.multi === 'other') {
      return {
        key: 'check', badge: '확인 필요', title: '다중이용업소 · 소방 완비증명',
        lines: [
          '노래연습장·PC방(인터넷컴퓨터게임시설제공업) 등은 업종별 다중이용업소 지정 기준(바닥면적·층수)이 따로 있습니다.',
          '해당되면 영업신고 전 소방 완비증명이 필요하므로 소방서 예방과에 업종·면적·층수를 알려 확인하세요.'
        ]
      };
    }
    return {
      key: 'ok', badge: '비대상', title: '다중이용업소 · 소방 완비증명',
      lines: [
        '이 업종은 다중이용업소(음식점·단란주점 등) 기준에 해당하지 않습니다.',
        '다만 문화 및 집회시설·종교집회장 등은 수용인원·면적에 따라 별도 소방 기준이 적용될 수 있어 소방서 확인을 권장합니다.'
      ]
    };
  }

  /* ------------------------------ 소방시설 ------------------------------ */
  function evalSprinkler(tgt, area) {
    var isNeighborhood = tgt.kind === 'type1' || tgt.kind === 'type2';
    if (isNeighborhood && area >= 1000) {
      return {
        key: 'apply', badge: '대상 가능', title: '소방시설 · 간이스프링클러',
        lines: [
          '근린생활시설 바닥면적 합계 1,000㎡ 이상 → 모든 층에 간이스프링클러설비 설치 대상입니다(소방시설법 시행령 별표4).',
          '여기서 면적은 같은 건축물의 해당 용도 바닥면적 합계 기준이므로, 건물 전체 면적을 소방서·건축사와 함께 확인하세요.'
        ]
      };
    }
    if (area >= 1000) {
      return {
        key: 'check', badge: '확인 필요', title: '소방시설 · 간이스프링클러',
        lines: [
          '변경 면적이 1,000㎡ 이상입니다. 용도·층수·연면적에 따라 스프링클러·옥내소화전·자동화재탐지설비 등 소방시설 기준이 달라집니다.',
          '건물 전체 연면적·층수 기준으로 소방서 예방과 사전협의를 받으세요.'
        ]
      };
    }
    if (tgt.convenience === 'clinic') {
      return {
        key: 'check', badge: '확인 필요', title: '소방시설 · 간이스프링클러',
        lines: [
          '의원·치과의원·한의원 등은 입원실 또는 인공신장실이 있는 경우 간이스프링클러설비 설치 대상입니다(소방시설법 시행령 별표4).',
          '입원실·인공신장실 유무와 건물 전체 소방시설 기준을 소방서 예방과에서 확인하세요.'
        ]
      };
    }
    return {
      key: 'ok', badge: '기본 확인', title: '소방시설 · 간이스프링클러',
      lines: [
        '간이스프링클러 의무 기준(근린생활시설 1,000㎡ 이상, 입원실이 있는 의원 등)에 해당하지 않는 면적입니다.',
        '소화기·화재감지기·유도등·비상조명 등 기본 소방시설과 피난 통로를 확인하세요.'
      ]
    };
  }

  /* ------------------------------ 정화조 ------------------------------ */
  function evalSeptic(tgt, area) {
    var common = '정화조 설치 대상 여부는 하수처리구역 밖이거나 합류식 하수관로 지역에서 수세식 변기를 설치하는 경우입니다. 건축물대장의 하수처리시설 용량(㎥·인용)을 먼저 확인하세요.';
    if (tgt.septic) {
      var N = tgt.septic.coef * area;
      var Nrounded = Math.round(N * 10) / 10;
      var V;
      if (N <= 3) V = 1.0;
      else if (N <= 5) V = 1.5;
      else V = 1.5 + 0.5 * ((N - 5) / 5);
      V = Math.ceil(V * 10) / 10;
      return {
        key: 'info', badge: '계산 결과', title: '정화조 · 개인하수처리시설',
        calc: '처리대상인원 N ≈ ' + fmt1(Nrounded) + '명 · 필요 유효용량 ≈ ' + fmt1(V) + '㎥',
        lines: [
          tgt.septic.name + ' 계수 N = ' + tgt.septic.coef + ' × ' + fmtNum(area) + '㎡ ≈ ' + fmt1(Nrounded) + '명',
          '유효용량 = 1.5㎥ + 5명 초과 시 5명당 0.5㎥ ≈ ' + fmt1(V) + '㎥ (3인 이하 1.0㎥ 이상)',
          '기존 정화조 용량이 이보다 부족하면 증설·교체와 개인하수처리시설 변경신고가 필요합니다.',
          common
        ],
        numeric: true, N: Nrounded, V: V
      };
    }
    return {
      key: 'check', badge: '확인 필요', title: '정화조 · 개인하수처리시설',
      lines: [
        '이 용도는 「건축물의 용도별 오수발생량 및 정화조 처리대상인원 산정방법」 고시 별표의 용도별 계수를 적용합니다.',
        '용도변경으로 오수 발생량이 늘면 기존 정화조 용량이 부족할 수 있으니 구청 환경과·건축사와 처리대상인원·유효용량을 확인하세요.',
        common
      ]
    };
  }

  /* ------------------------------ 편의시설 ------------------------------ */
  function evalConvenience(tgt, area) {
    var parkingNote = '부설주차장 주차대수가 10대 이상이면 주차대수의 2~4% 범위에서 조례로 정한 비율 이상을 장애인전용 주차구역으로 설치해야 합니다(주차장법 시행령 별표1 비고10).';
    var c = tgt.convenience;
    if (c === 'cafe' || c === 'restaurant' || c === 'beauty' || c === 'retail') {
      if (area < 50) {
        return { key: 'ok', badge: '비대상', title: '장애인 등 편의시설', lines: ['같은 건축물 해당 용도 바닥면적 합계가 50㎡ 미만이라 편의시설 설치 대상이 아닙니다(건축조례 완화 기준 확인).', parkingNote] };
      }
      var reason = c === 'cafe' ? '휴게음식점·제과점은 50㎡ 이상~300㎡ 미만(제1종)과 300㎡ 이상(제2종) 모두 대상입니다.'
        : c === 'restaurant' ? '일반음식점은 같은 건축물 해당 용도 바닥면적 합계 50㎡ 이상이면 대상입니다.'
        : c === 'beauty' ? '이용원·미용원은 50㎡ 이상이면 대상입니다(세탁소는 구청 확인).'
        : '일용품 소매점은 50㎡ 이상~1,000㎡ 미만(제1종), 판매시설은 1,000㎡ 이상이면 대상입니다.';
      return {
        key: 'apply', badge: '대상', title: '장애인 등 편의시설',
        lines: [reason, '출입구 유효폭·문턱·경사로(기울기 1/12 이하 등)·장애인전용 화장실·점자블록을 평면도에 반영하세요.', parkingNote]
      };
    }
    if (c === 'retailLarge') {
      return { key: 'apply', badge: '대상', title: '장애인 등 편의시설', lines: ['판매시설 바닥면적 합계 1,000㎡ 이상 → 편의시설 설치 대상입니다.', '출입구·경사로·장애인전용 화장실·주차구역을 평면도에 반영하세요.', parkingNote] };
    }
    if (c === 'academy') {
      return { key: 'apply', badge: '대상', title: '장애인 등 편의시설', lines: ['학원·교습소·직업훈련소(500㎡ 미만)와 교육연구시설(500㎡ 이상) 모두 편의시설 설치 대상입니다.', '출입구·계단·복도·화장실·안내판을 평면도에 반영하세요.', parkingNote] };
    }
    if (c === 'clinic') {
      return { key: 'apply', badge: '대상', title: '장애인 등 편의시설', lines: ['의원·치과의원·한의원·침술원·접골원·조산원·산후조리원은 면적 기준 없이 편의시설 설치 대상입니다.', '출입구 유효폭·경사로·장애인전용 화장실을 평면도에 반영하세요.', parkingNote] };
    }
    if (c === 'gymSmall') {
      return { key: 'ok', badge: '비대상', title: '장애인 등 편의시설', lines: ['제1종 근린생활시설 중 체육도장(500㎡ 미만)은 편의증진법 시행령 별표1의 설치 대상 목록에 없습니다.', '건축조례·허가권자의 조건이 있을 수 있어 구청에 확인하세요.', parkingNote] };
    }
    if (c === 'gymLarge') {
      return { key: 'apply', badge: '대상', title: '장애인 등 편의시설', lines: ['운동시설 중 바닥면적 합계 500㎡ 이상(체육관 등)은 편의시설 설치 대상입니다.', '출입구·경사로·관람석·화장실 접근 동선을 확인하세요.', parkingNote] };
    }
    if (c === 'officeSmall') {
      return { key: 'ok', badge: '비대상', title: '장애인 등 편의시설', lines: ['제2종 근린생활시설 사무소(500㎡ 미만)는 편의증진법 시행령 별표1의 설치 대상 목록에 없습니다.', '다만 업무시설 500㎡ 이상은 대상이므로, 같은 건축물 전체 업무시설 면적을 확인하세요.', parkingNote] };
    }
    if (c === 'officeLarge') {
      return { key: 'apply', badge: '대상', title: '장애인 등 편의시설', lines: ['업무시설(일반업무시설) 바닥면적 합계 500㎡ 이상 → 편의시설 설치 대상입니다.', '출입구·승강기·화장실·장애인전용 주차구역을 평면도에 반영하세요.', parkingNote] };
    }
    if (c === 'religious') {
      return { key: 'apply', badge: '대상', title: '장애인 등 편의시설', lines: ['종교집회장 바닥면적 합계 500㎡ 이상 → 편의시설 설치 대상입니다.', '예배실 접근 동선·경사로·화장실을 확인하세요.', parkingNote] };
    }
    if (c === 'lodging') {
      return { key: 'check', badge: '확인 필요', title: '장애인 등 편의시설', lines: ['일반숙박시설·생활숙박시설은 객실 수 30실 이상이면 대상이고, 관광숙박시설(호텔·호스텔 등)은 별도 기준이 적용됩니다.', '객실 수와 숙박시설 종류를 확인하세요.', parkingNote] };
    }
    return { key: 'ok', badge: '비대상', title: '장애인 등 편의시설', lines: ['편의증진법 시행령 별표1의 공공건물·공중이용시설 설치 대상 목록에 해당하지 않습니다.', '지자체 건축조례에 별도 기준이 있는지 구청에 확인하세요.', parkingNote] };
  }

  /* ------------------------------ 지금 할 일 ------------------------------ */
  function buildActions(o) {
    var a = [];
    a.push('건축물대장(정부24)에서 현재 용도·바닥면적·주차대수·정화조 용량·위반건축물 표시 여부를 먼저 확인하세요.');
    if (o.procedure === 'permit') {
      a.push('관할 구청 건축과에 주소·도면·희망 업종으로 사전협의하고, 용도변경 허가신청서·변경 후 평면도·내화·방화·피난·설비 도서를 준비하세요.');
    } else if (o.procedure === 'report') {
      a.push('관할 구청 건축과에 사전협의한 뒤 용도변경 신고서(별지 제6호)와 변경 후 평면도·설비 도서를 제출하고 수리 통지를 받으세요.');
    } else if (o.procedure === 'register') {
      a.push('건축물대장 기재내용 변경 신청서와 변경 현황도를 준비해 세움터·정부24에서 신청하세요.');
    } else {
      a.push('용도제한(용도지역·지구단위계획)에 적합한지 구청에서 확인한 뒤, 변경 용도의 건축기준(주차·소방·정화조·편의시설)을 갖춰 사용하세요.');
    }
    if (o.design.status === '필수') {
      a.push('허가 대상 + 500㎡ 이상이므로 건축사가 설계한 도면으로 신청해야 합니다. 건축사에게 일정·비용을 미리 문의하세요.');
    }
    if (o.parking.additional >= 1) {
      a.push('추가 주차 ' + o.parking.additional + '대 확보 방안(기존 주차 여유분·공유주차·기계식 등)을 건물주와 확인하고, 임대차 계약에 주차 확보·비용 부담 특약을 넣으세요.');
    } else if (o.parking.diffRaw > 0) {
      a.push('주차 기준은 강화되지만 변경면적 기준 1대 미만이라 추가 0대입니다. 같은 부분을 나눠 2회 이상 변경할 계획이면 합산 1대 이상 여부를 미리 확인하세요.');
    }
    if (o.multi.key === 'apply' || o.multi.key === 'check') {
      a.push('다중이용업소 해당 여부를 소방서 예방과에 확인하고, 해당되면 설계도서 사전신고 → 공사 → 완비증명 → 영업신고 순서로 진행하세요.');
    }
    if (o.septic.numeric) {
      a.push('기존 정화조 용량(건축물대장)과 필요 유효용량 약 ' + fmt1(o.septic.V) + '㎥를 비교하고, 부족하면 증설·변경신고 비용을 임대차 특약에 반영하세요.');
    }
    if (o.convenience.key === 'apply') {
      a.push('출입구 유효폭·경사로·장애인전용 화장실을 평면도 단계에서 반영하고, 주차대수 10대 이상이면 장애인전용 주차구역을 확인하세요.');
    }
    a.push('최종 인허가 전에는 관할 구청과 건축사사무소에서 최신 조례·기준을 확인하세요.');
    return a;
  }

  /* ------------------------------------------------------------------------
     결과 요약 텍스트 (복사용)
     ------------------------------------------------------------------------ */
  function buildSummaryText(r) {
    if (!r || !r.valid) return '';
    var lines = [];
    lines.push('[상가 용도변경·주차대수 자가진단 결과]');
    lines.push('지역: ' + r.input.regionLabel + ' / 층수: ' + (r.input.floor === 'b1' ? '지하층' : r.input.floor === 'ground' ? '1층' : '2층 이상') + ' / 면적: ' + fmtNum(r.input.areaM2) + '㎡ (' + fmtNum(round2(r.input.areaM2 / PY_PER_M2)) + '평)');
    lines.push('현재: ' + r.cur.label + ' (' + r.cur.group + '군 ' + r.cur.groupName + ')');
    lines.push('변경 후: ' + r.tgt.legalName + ' (' + r.tgt.clause + ', ' + r.tgt.group + '군 ' + r.tgt.groupName + ')');
    lines.push('▶ 절차: ' + r.procedureMeta.title + ' — ' + r.reason);
    lines.push('▶ 건축사 설계: ' + r.design.status + ' / 사용승인: ' + r.approval.status + ' / 감리: ' + r.supervision.status);
    lines.push('▶ 부설주차장: 변경 전 ' + r.parking.beforeDivisor + '㎡당 1대 → 변경 후 ' + r.parking.afterDivisor + '㎡당 1대 · 차이 ' + fmt2(r.parking.diffRaw) + '대 → 추가 ' + r.parking.additional + '대 (' + r.parking.levelLabel + ')');
    lines.push('▶ 다중이용업소: ' + r.multi.badge + ' / 정화조: ' + (r.septic.calc ? r.septic.calc : r.septic.badge) + ' / 편의시설: ' + r.convenience.badge);
    lines.push('▶ 지금 할 일');
    r.actions.forEach(function (a, i) { lines.push('  ' + (i + 1) + '. ' + a); });
    lines.push('※ 2026년 12월 현행 법령 기준 간이 자가진단. 지자체 조례·기존 대장 현황에 따라 달라질 수 있으므로 최종 인허가 전 건축사사무소·관할 구청 확인을 권장합니다.');
    return lines.join('\n');
  }

  /* ------------------------------------------------------------------------
     브라우저 DOM 바인딩 (Node/테스트 환경에서는 건너뜀)
     ------------------------------------------------------------------------ */
  var CalcEngine = {
    version: REFERENCE_DATE,
    PY_PER_M2: PY_PER_M2,
    GROUPS: GROUPS, PARKING: PARKING, REGIONS: REGIONS,
    CURRENT_USES: CURRENT_USES, TARGETS: TARGETS,
    diagnose: diagnose,
    buildSummaryText: buildSummaryText
  };
  global.CalcEngine = CalcEngine;

  if (typeof document === 'undefined') return;

  /* ------------------------------ DOM helpers ------------------------------ */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  var els = {};
  var state = { region: 'seoul', currentUse: 'type2', targetUse: 'cafe', areaM2: 80, floor: 'ground', alteration: false };
  var lastResult = null;

  function init() {
    els.form = $('#calc-form');
    els.resultRoot = $('#result-root');
    els.areaM2 = $('#areaM2');
    els.areaPyeong = $('#areaPyeong');
    els.areaChips = $('#areaChips');
    els.areaSwap = $('#areaSwap');
    els.currentUse = $('#currentUse');
    els.targetUse = $('#targetUse');
    els.alteration = $('#alteration');
    els.regionNote = $('#region-note');
    els.toast = $('#toast');

    hydrateSiteUrls();
    applySiteConfig();
    readInitialStateFromQuery();
    bindEvents();
    syncInputsFromState();
    render();
  }

  function hydrateSiteUrls() {
    try {
      if (location.protocol === 'http:' || location.protocol === 'https:') {
        var base = location.origin + location.pathname.replace(/index\.html$/, '').replace(/\/$/, '');
        $all('[href^="__SITE_URL__"], [content^="__SITE_URL__"]').forEach(function (el) {
          var attr = el.hasAttribute('href') ? 'href' : 'content';
          el.setAttribute(attr, el.getAttribute(attr).replace('__SITE_URL__', base));
        });
      }
    } catch (e) { /* noop */ }
  }

  function applySiteConfig() {
    var links = SITE_CONFIG.links || {};
    var byId = { 'kit-link-main': links.profile, 'kit-link-review': links.reviewReport };
    Object.keys(byId).forEach(function (id) {
      var el = document.getElementById(id);
      if (el && hasValue(byId[id])) el.setAttribute('href', byId[id]);
    });
    $all('[data-link-key]').forEach(function (el) {
      var key = el.getAttribute('data-link-key');
      if (hasValue(links[key])) el.setAttribute('href', links[key]);
    });
    if (SITE_CONFIG.adsEnabled) {
      $all('.ad-slot').forEach(function (el) { el.hidden = false; });
    }
    renderAffiliates();
  }

  /* 쿠팡 파트너스 다이나믹 배너 — g.js(document.write) 대신 widgets.html iframe으로 안전하게 삽입 */
  function hasAffiliateBanner() {
    var id = SITE_CONFIG.affiliateBannerId;
    return SITE_CONFIG.affiliateEnabled === true && !!SITE_CONFIG.affiliatePartnerId && id !== '' && id !== null && id !== undefined;
  }
  function coupangBannerUrl(width) {
    var h = parseInt(SITE_CONFIG.affiliateBannerHeight, 10) || 140;
    return 'https://ads-partners.coupang.com/widgets.html?id=' + encodeURIComponent(String(SITE_CONFIG.affiliateBannerId)) +
      '&template=' + encodeURIComponent(SITE_CONFIG.affiliateBannerTemplate || 'carousel') +
      '&trackingCode=' + encodeURIComponent(String(SITE_CONFIG.affiliatePartnerId)) +
      '&subId=&width=' + encodeURIComponent(String(width)) +
      '&height=' + encodeURIComponent(String(h)) + '&tsource=';
  }
  function fitAffiliateBanner(slot, iframe) {
    var maxW = parseInt(SITE_CONFIG.affiliateBannerMaxWidth, 10) || 680;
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
        $all('.affiliate-slot').forEach(function (slot) {
          var iframe = $('.affiliate-banner-frame', slot);
          if (iframe && !slot.hidden) fitAffiliateBanner(slot, iframe);
        });
      }, 150);
    });
  }

  /* 제휴 슬롯 — affiliateEnabled === true일 때 쿠팡 파트너스 배너와 제휴 링크를 표시 */
  function renderAffiliates() {
    var slots = $all('.affiliate-slot');
    if (!slots.length) return;
    var bannerOn = hasAffiliateBanner();
    var items = (SITE_CONFIG.affiliateEnabled && Array.isArray(SITE_CONFIG.affiliateItems)) ? SITE_CONFIG.affiliateItems : [];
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
        iframe.height = String(parseInt(SITE_CONFIG.affiliateBannerHeight, 10) || 140);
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
      disc.textContent = SITE_CONFIG.affiliateDisclosure || '이 게시물은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.';
      slot.appendChild(disc);
      slot.hidden = false;
      if (bannerOn) fitAffiliateBanner(slot, $('.affiliate-banner-frame', slot));
    });
    if (bannerOn) bindAffiliateResize();
  }

  function readInitialStateFromQuery() {
    try {
      var p = new URLSearchParams(location.search);
      var region = p.get('region');
      if (region && REGIONS[region]) state.region = region;
      var cur = p.get('cur') || p.get('currentUse');
      if (cur && CURRENT_USES[cur]) state.currentUse = cur;
      var tgt = p.get('tgt') || p.get('targetUse');
      if (tgt && TARGETS[tgt]) state.targetUse = tgt;
      var floor = p.get('floor');
      if (floor === 'b1' || floor === 'ground' || floor === 'upper') state.floor = floor;
      var alter = p.get('alter');
      if (alter === '1' || alter === 'true') state.alteration = true;
      var area = parseFloat(p.get('area') || p.get('areaM2'));
      if (isFinite(area) && area > 0 && area <= 100000) state.areaM2 = area;
    } catch (e) { /* noop */ }
  }

  function writeQuery() {
    try {
      if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
      var p = new URLSearchParams();
      p.set('region', state.region);
      p.set('cur', state.currentUse);
      p.set('tgt', state.targetUse);
      p.set('area', String(round2(state.areaM2)));
      p.set('floor', state.floor);
      if (state.alteration) p.set('alter', '1');
      history.replaceState(null, '', '?' + p.toString() + location.hash);
    } catch (e) { /* noop */ }
  }

  function syncInputsFromState() {
    $all('input[name="region"]').forEach(function (el) { el.checked = el.value === state.region; });
    $all('input[name="floor"]').forEach(function (el) { el.checked = el.value === state.floor; });
    els.currentUse.value = state.currentUse;
    els.targetUse.value = state.targetUse;
    els.alteration.checked = state.alteration;
    els.areaM2.value = state.areaM2 > 0 ? plainNum(state.areaM2) : '';
    els.areaPyeong.value = state.areaM2 > 0 ? plainNum(state.areaM2 / PY_PER_M2) : '';
    markActiveChip();
  }

  function markActiveChip() {
    $all('button', els.areaChips).forEach(function (b) {
      var v = parseFloat(b.getAttribute('data-area'));
      b.classList.toggle('is-active', Math.abs(v - state.areaM2) < 0.05);
    });
  }

  function setAreaM2(v, source) {
    if (!isFinite(v)) v = 0;
    if (v < 0) v = 0;
    if (v > 100000) v = 100000;
    state.areaM2 = v;
    if (source !== 'm2') els.areaM2.value = v > 0 ? plainNum(v) : '';
    if (source !== 'pyeong') els.areaPyeong.value = v > 0 ? plainNum(v / PY_PER_M2) : '';
    markActiveChip();
  }

  function readStateFromInputs() {
    var r = document.querySelector('input[name="region"]:checked');
    if (r) state.region = r.value;
    var f = document.querySelector('input[name="floor"]:checked');
    if (f) state.floor = f.value;
    state.currentUse = els.currentUse.value;
    state.targetUse = els.targetUse.value;
    state.alteration = els.alteration.checked;
  }

  function bindEvents() {
    els.form.addEventListener('input', function (ev) {
      var t = ev.target;
      if (t === els.areaM2) {
        var v = parseFloat(String(t.value).replace(/,/g, ''));
        setAreaM2(v, 'm2');
      } else if (t === els.areaPyeong) {
        var py = parseFloat(String(t.value).replace(/,/g, ''));
        if (isFinite(py)) setAreaM2(round2(py * PY_PER_M2), 'pyeong');
        else setAreaM2(0, 'pyeong');
      } else if (t === els.alteration) {
        state.alteration = t.checked;
      } else if (t && t.name === 'region') {
        state.region = t.value;
      } else if (t && t.name === 'floor') {
        state.floor = t.value;
      } else if (t === els.currentUse || t === els.targetUse) {
        // change 이벤트에서도 처리
      }
      readStateFromInputs();
      render();
    });
    els.form.addEventListener('change', function (ev) {
      var t = ev.target;
      if (t === els.currentUse || t === els.targetUse) {
        readStateFromInputs();
        render();
      }
    });
    els.form.addEventListener('submit', function (e) { e.preventDefault(); });

    els.areaChips.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('button[data-area]') : null;
      if (!b) return;
      setAreaM2(parseFloat(b.getAttribute('data-area')), 'chip');
      readStateFromInputs();
      render();
    });

    els.areaSwap.addEventListener('click', function () {
      els.areaM2.focus();
      els.areaM2.select && els.areaM2.select();
    });

    $('#copyBtn').addEventListener('click', copySummary);
    $('#printBtn').addEventListener('click', function () { window.print(); });
    $('#resetBtn').addEventListener('click', function () {
      state = { region: 'seoul', currentUse: 'type2', targetUse: 'cafe', areaM2: 80, floor: 'ground', alteration: false };
      syncInputsFromState();
      render();
      showToast('입력값을 초기화했습니다.');
    });

    // chevron click on number input: select all for quick replace
    [els.areaM2, els.areaPyeong].forEach(function (inp) {
      inp.addEventListener('focus', function () { try { inp.select(); } catch (e) {} });
    });
  }

  function copySummary() {
    if (!lastResult || !lastResult.valid) return;
    var text = buildSummaryText(lastResult);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { showToast('진단 결과를 복사했습니다.'); }, fallbackCopy);
    } else {
      fallbackCopy();
    }
    function fallbackCopy() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
        showToast('진단 결과를 복사했습니다.');
      } catch (e) { showToast('복사가 차단되었습니다. 직접 선택해 복사해 주세요.'); }
    }
  }

  var toastTimer = null;
  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.remove('is-show'); }, 2600);
  }

  /* ------------------------------ Render ------------------------------ */
  function render() {
    var input = {
      region: state.region, currentUse: state.currentUse, targetUse: state.targetUse,
      areaM2: state.areaM2, floor: state.floor, alteration: state.alteration
    };
    var r = diagnose(input);
    lastResult = r;
    els.regionNote.textContent = (REGIONS[state.region] || REGIONS.seoul).note;
    writeQuery();

    if (!r.valid) {
      els.resultRoot.innerHTML = '<div class="result-head"><div class="result-head-top"><span class="step-tag">STEP 2</span></div><h2>진단 결과</h2><div class="verdict verdict--amber"><span class="verdict-badge">입력 확인</span><h3 class="verdict-title">면적을 입력해 주세요</h3><p class="verdict-desc">' + esc(r.message) + '</p></div></div>';
      return;
    }
    els.resultRoot.innerHTML = renderResult(r);
  }

  function quickCard(label, value, sub, cls) {
    return '<div class="quick-card ' + cls + '"><small>' + esc(label) + '</small><strong>' + esc(value) + '</strong><span>' + esc(sub) + '</span></div>';
  }

  function checklistCard(item) {
    var cls = item.key === 'apply' ? 'apply' : (item.key === 'check' ? 'check' : (item.key === 'info' ? 'info' : 'ok'));
    var h = '<div class="check-item check-item--' + cls + '">' +
      '<div class="check-head"><span class="check-badge">' + esc(item.badge) + '</span><h4>' + esc(item.title) + '</h4></div>';
    if (item.calc) h += '<div class="calc-result">' + esc(item.calc) + '</div>';
    h += '<ul>' + item.lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul></div>';
    return h;
  }

  function renderResult(r) {
    var m = r.procedureMeta;
    var areaStr = fmtNum(r.input.areaM2) + '㎡';
    var pyeongStr = fmtNum(round2(r.input.areaM2 / PY_PER_M2)) + '평';
    var floorStr = r.input.floor === 'b1' ? '지하층' : r.input.floor === 'ground' ? '1층' : '2층 이상';

    /* --- header --- */
    var h = '';
    h += '<div class="result-head">';
    h += '<div class="result-head-top"><span class="step-tag">STEP 2</span><span class="updated">실시간 진단</span></div>';
    h += '<h2>진단 결과</h2>';

    h += '<div class="verdict verdict--' + m.tone + '">';
    h += '<span class="verdict-badge">' + esc(m.badge) + '</span>';
    h += '<h3 class="verdict-title">' + esc(m.title) + '</h3>';
    h += '<p class="verdict-desc">' + esc(m.summary) + '</p>';
    h += '<div class="verdict-arrow">';
    h += '<div class="flow-box"><small>현재 용도</small><strong>' + esc(r.cur.label) + '</strong><span>' + r.cur.group + '군 · ' + esc(r.cur.groupName) + '</span></div>';
    h += '<span class="arrow" aria-hidden="true">→</span>';
    h += '<div class="flow-box"><small>변경 후 (' + areaStr + ' · ' + floorStr + ')</small><strong>' + esc(r.tgt.legalName) + '</strong><span>' + r.tgt.group + '군 · ' + esc(r.tgt.groupName) + '</span></div>';
    h += '</div></div>';

    /* quick cards */
    var parkValue = '추가 ' + r.parking.additional + '대';
    var parkSub = r.parking.levelLabel;
    var parkCls = r.parking.additional >= 1 ? 'q-danger' : (r.parking.diffRaw > 0 ? 'q-warn' : 'q-good');
    var designCls = r.design.tone === 'danger' ? 'q-danger' : (r.design.tone === 'info' ? 'q-info' : 'q-good');
    var approvalCls = r.approval.tone === 'danger' ? 'q-danger' : (r.approval.tone === 'info' ? 'q-info' : 'q-good');
    var multiCls = r.multi.key === 'apply' ? 'q-danger' : (r.multi.key === 'check' ? 'q-warn' : 'q-good');
    h += '<div class="quick-grid">' +
      quickCard('추가 주차대수', parkValue, parkSub, parkCls) +
      quickCard('건축사 설계', r.design.status, r.design.status === '필수' ? '허가 + 500㎡ 이상' : '허가 + 500㎡ 이상 시 필수', designCls) +
      quickCard('사용승인', r.approval.status, '허가·신고 + 100㎡ 이상', approvalCls) +
      quickCard('다중이용업소', r.multi.badge, '음식점 100㎡ · 지하 66㎡', multiCls) +
      '</div>';
    h += '</div>'; // result-head

    /* --- 01 procedure --- */
    h += '<article class="result-card">';
    h += '<header class="card-head"><span class="card-no">01</span><div><h3>건축법상 용도변경 절차</h3><p>건축법 제19조 · 시행령 제14조 시설군 9분류 기준</p></div></header>';
    h += '<dl class="kv-list">';
    h += '<div><dt>판정 근거</dt><dd>' + esc(r.reason) + '</dd></div>';
    h += '<div><dt>법적 근거</dt><dd>' + esc(m.basis) + '</dd></div>';
    h += '<div><dt>용도 분류</dt><dd>현재 <strong>' + esc(r.cur.label) + '</strong> (' + r.cur.group + '군 ' + esc(r.cur.groupName) + ') → 변경 후 <strong>' + esc(r.tgt.legalName) + '</strong> (' + esc(r.tgt.clause) + ' · ' + r.tgt.group + '군 ' + esc(r.tgt.groupName) + ')</dd></div>';
    h += '<div><dt>처리 흐름</dt><dd><div class="steps-inline">' + m.flow.map(function (s, i) { return (i ? '<i>›</i>' : '') + '<span>' + esc(s) + '</span>'; }).join('') + '</div></dd></div>';
    h += '<div><dt>필요 서류</dt><dd>' + esc(m.docs) + '</dd></div>';
    h += '<div><dt>기간·통지</dt><dd>' + esc(m.timing) + '</dd></div>';
    h += '</dl>';

    if (r.tgt.boundary) {
      h += '<div class="note note--blue"><strong>면적에 따른 분류</strong> — ' + esc(r.tgt.boundary) + '. 같은 건축물 안에 같은 용도가 여러 곳이면 바닥면적 합계로 판단하므로, 실제로는 임대 호실 면적보다 클 수 있습니다.</div>';
    }
    if (r.tgt.note) {
      h += '<div class="note">' + esc(r.tgt.note) + '</div>';
    }
    if (r.cur.note) {
      h += '<div class="note">현재 용도 참고: ' + esc(r.cur.note) + '</div>';
    }
    if (r.procedure === 'exempt' || r.procedure === 'register') {
      h += '<div class="note"><strong>기재내용 변경 특례(시행령 제14조 제4항)</strong> — 같은 시설군 안의 용도변경은 원칙적으로 기재내용 변경 신청 대상입니다. 별표1의 같은 호 상호 간, 용도제한에 적합한 제1·2종 근린생활시설 상호 간 변경은 신청을 생략할 수 있으나, 목욕장·의원 등(제3호라목)·공연장·게임제공업소·학원·교습소·골프연습장·놀이형시설·단란주점·안마시술소·노래연습장·주문배송시설·생활숙박시설·위락시설 등으로 변경하는 경우는 제외됩니다.</div>';
    }
    h += '</article>';

    /* --- 02 design / approval / supervision --- */
    h += '<article class="result-card">';
    h += '<header class="card-head"><span class="card-no">02</span><div><h3>건축사 설계 · 사용승인 · 감리</h3><p>건축법 제19조 제5·6항, 제23조, 제25조</p></div></header>';
    h += '<div class="tile-grid">';
    h += tile('건축사 설계', r.design.status, r.design.text, r.design.tone);
    h += tile('사용승인 준용', r.approval.status, r.approval.text, r.approval.tone);
    h += tile('공사감리', r.supervision.status, r.supervision.text, r.supervision.tone);
    h += '</div>';
    h += '<div class="note">500㎡ 이상 허가 대상은 건축사 설계가 필수이고, 100㎡ 이상 허가·신고 대상은 사용승인 절차를 준용합니다(500㎡ 미만이고 대수선 공사가 없으면 제외). 용도변경 자체는 공사감리 지정 대상이 아니지만, 대수선·증축을 함께 하거나 지자체 허가 조건이 있으면 감리·구조 검토가 추가될 수 있습니다.</div>';
    h += '</article>';

    /* --- 03 parking --- */
    var p = r.parking;
    var diffSign = p.diffRaw > 0 ? '+' : '';
    h += '<article class="result-card">';
    h += '<header class="card-head"><span class="card-no">03</span><div><h3>부설주차장 추가 산정 위험도</h3><p>주차장법 시행령 제6조 제4항 · 별표1 비고5~7 (2026.8.28 시행)</p></div></header>';
    h += '<div class="parking-banner parking-banner--' + p.level + '">';
    h += '<div class="parking-big"><small>추가로 필요한 주차대수</small><strong>' + p.additional + '<span>대</span></strong></div>';
    h += '<div class="parking-risk"><span class="risk-badge">위험도 ' + esc(p.levelLabel) + '</span><p>' + esc(p.riskText) + '</p></div>';
    h += '</div>';
    h += '<div class="math-grid">';
    h += '<div class="math-box"><small>변경 전 기준 (' + esc(r.cur.label) + ')</small><strong>' + p.beforeDivisor + '㎡당 1대</strong><code>' + fmtNum(r.input.areaM2) + ' ÷ ' + p.beforeDivisor + ' = ' + fmt2(p.beforeRaw) + '대</code></div>';
    h += '<div class="math-box"><small>변경 후 기준 (' + esc(r.tgt.legalName) + ')</small><strong>' + p.afterDivisor + '㎡당 1대</strong><code>' + fmtNum(r.input.areaM2) + ' ÷ ' + p.afterDivisor + ' = ' + fmt2(p.afterRaw) + '대</code></div>';
    h += '<div class="math-box"><small>차이 · 반올림</small><strong>' + diffSign + fmt2(p.diffRaw) + '대 → 추가 ' + p.additional + '대</strong><code>' + esc(p.roundingRule) + '</code></div>';
    h += '</div>';
    h += '<div class="note note--blue"><strong>' + esc(p.regionName) + ' 조례 안내</strong> — ' + esc(p.regionNote) + '</div>';
    if (p.diffRaw > 0) {
      h += '<div class="note note--amber"><strong>추가 확보가 면제될 수 있는 경우 (2026.8.28 시행 주차장법 시행령 제6조 제4항 단서)</strong><ul>' +
        '<li>사용승인 후 5년이 지난 연면적 1,000㎡ 미만 건축물의 용도변경 (단, 문화 및 집회시설 중 공연장·집회장·관람장, 위락시설, 주택 중 다세대·다가구주택으로 변경하는 경우 제외)</li>' +
        '<li>같은 건축물 안에서 용도 상호간 변경 (단, 부설주차장 설치기준이 높은 용도의 면적이 증가하는 경우 제외)</li>' +
        '</ul>내 건물의 사용승인일·연면적·기존 용도 구성을 건축물대장에서 확인하고, 관할 구청 주차 담당 부서에서 면제 여부를 확인하세요.</div>';
    }
    h += '<div class="note">기준이 강화되는 대표 전환: 창고시설(400㎡/대)·공장(350㎡/대) → 판매시설·업무시설·의료시설(150㎡/대) 또는 근린생활시설·음식점(200㎡/대). 반대로 판매시설·업무시설(150㎡/대) → 근생(200㎡/대)은 시행령상 기준이 완화되지만, 지자체 조례로 강화된 기준을 적용하면 결과가 달라질 수 있습니다. 주차 확보 비용(기계식 주차장 설치·인근 주차장 임차 등)은 계약 전에 임대인과 부담 주체를 정하세요.</div>';
    h += '</article>';

    /* --- 04 checklist --- */
    h += '<article class="result-card">';
    h += '<header class="card-head"><span class="card-no">04</span><div><h3>소방 · 다중이용업소 · 정화조 · 장애인 편의시설 체크리스트</h3><p>다중이용업소법 시행령 제2조 · 하수도법 · 편의증진법 시행령 별표1</p></div></header>';
    h += '<div class="check-grid">' + checklistCard(r.multi) + checklistCard(r.sprinkler) + checklistCard(r.septic) + checklistCard(r.convenience) + '</div>';
    h += '</article>';

    /* --- 05 actions --- */
    h += '<article class="result-card">';
    h += '<header class="card-head"><span class="card-no">05</span><div><h3>지금 할 일</h3><p>진단 결과를 바탕으로 순서대로 확인하세요</p></div></header>';
    h += '<ol class="action-list">' + r.actions.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ol>';
    h += '</article>';

    h += '<div class="result-disclaimer"><strong>면책 안내</strong> — 이 결과는 2026년 12월 현행 법령(건축법 시행령 별표1·제14조, 주차장법 시행령 제6조·별표1, 다중이용업소법 시행령 제2조, 하수도법 시행령 제24조·시행규칙 별표12, 편의증진법 시행령 별표1)을 기준으로 한 간이 자가진단입니다. 지자체 조례, 용도지역·지구단위계획, 기존 건축물의 적법성·위반건축물 여부, 실제 바닥면적 합계와 공용면적 배분에 따라 결과가 달라질 수 있습니다. 최종 인허가 전에는 관할 구청 사전협의와 건축사사무소 확인을 권장합니다.</div>';

    return h;
  }

  function tile(title, status, text, tone) {
    var cls = tone === 'danger' ? 'danger' : (tone === 'warn' ? 'warn' : (tone === 'info' ? 'info' : 'good'));
    return '<div class="tile tile--' + cls + '"><span class="tile-badge">' + esc(status) + '</span><h4>' + esc(title) + '</h4><p>' + esc(text) + '</p></div>';
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
