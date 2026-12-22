# 상권리서치랩 계산기 허브 (web-tools)

건축·상가·세무·금융 숫자를 계약 전에 먼저 확인하는 **무료 웹 계산기 허브**입니다. 모든 계산기는 빌드가 필요 없는 정적 파일(HTML/CSS/JS)이며 GitHub Pages(`main` / root)로 서비스됩니다.

**라이브:** https://leeyeonghwan27.github.io/web-tools/

## 무료 계산기 6종

| 카테고리 | 계산기 | 주소 |
|---|---|---|
| 상가·임대 | 상가·오피스텔 임대수익률 & DSCR 계산기 | https://leeyeonghwan27.github.io/web-tools/commercial-yield-calculator/ |
| 세금·취득 | 부동산 취득세·중개보수·등기비용 통합 계산기 | https://leeyeonghwan27.github.io/web-tools/real-estate-tax-calculator/ |
| 인테리어·공사 | 상가·사무실 인테리어 평당 자동 견적 & 공정 기간 계산기 | https://leeyeonghwan27.github.io/web-tools/interior-quote-calculator/ |
| 대출·금융 | 대출 DSR & 원리금균등·원금균등 상환 비교 계산기 | https://leeyeonghwan27.github.io/web-tools/dsr-loan-calculator/ |
| 급여·퇴직 | 2026 연봉 실수령액 & 퇴직금 자동 계산기 | https://leeyeonghwan27.github.io/web-tools/severance-salary-calculator/ |
| 상가·인허가 | 상가 용도변경·주차대수·인허가 3초 자가진단기 | https://leeyeonghwan27.github.io/web-tools/building-use-calculator/ |

## 사이트 구성

```
/
├── index.html                     계산기 허브 (카테고리 필터)
├── about.html                     사이트 소개
├── privacy.html                   개인정보처리방침 (AdSense 필수)
├── contact.html                   문의 안내
├── sitemap.xml / robots.txt       검색엔진 색인용 (루트)
├── assets/                        공용 CSS·JS·favicon·OG 이미지
├── commercial-yield-calculator/
├── real-estate-tax-calculator/
├── interior-quote-calculator/
├── dsr-loan-calculator/
├── severance-salary-calculator/
└── building-use-calculator/       기존 자가진단기 (자체 CSS 유지)
```

각 계산기 페이지에는 계산 공식·원리, 2026년 법령·공식 기준표, 자주 묻는 질문(FAQ + FAQPage JSON-LD), 면책 안내, 공유 버튼, AdSense 광고 슬롯(`.ad-slot`, 기본 숨김)이 포함됩니다.

## Google AdSense 활성화 방법

1. 각 `index.html`의 `<head>` 주석 처리된 AdSense 스크립트를 풀고 `ca-pub-XXXXXXXXXXXXXXXX`를 본인 게시자 ID로 교체합니다.
2. `assets/common.js` 상단 `SITE.adsEnabled = true`로 변경하면 페이지의 `.ad-slot`이 표시됩니다.
3. 각 `.ad-slot` 안의 `<ins class="adsbygoogle" ...>` 코드에 `data-ad-slot` 값을 넣습니다.
4. 루트 `ads.txt`에 `google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0` 한 줄을 추가하면 됩니다(게시자 ID 확정 후).

## 제휴 배너·링크 슬롯 (쿠팡 파트너스)

- 현재 켜짐(`assets/common.js`의 `SITE.affiliateEnabled: true`). 쿠팡 파트너스 다이나믹 배너(`id: 1070557`, `trackingCode: AF2837274`, template `carousel`, height `140`)를 `https://ads-partners.coupang.com/widgets.html` iframe으로 각 페이지의 `.affiliate-slot`에 표시합니다.
- 배너 폭은 데스크톱 `affiliateBannerMaxWidth: 680` 기준이며, 모바일에서는 컨테이너 실제 폭에 맞춰 `280~680px`로 자동 조정됩니다(리사이즈 시 재계산).
- 배너 아래에는 공정위 대가성 문구(`SITE.affiliateDisclosure`: "이 게시물은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.")가 항상 함께 표시됩니다.
- 텍스트 제휴 링크를 추가하려면 `SITE.affiliateItems`에 `{ slot: 'all', label, note, url }` 형식으로 넣습니다(`rel="sponsored noopener"`).
- 슬롯을 끄려면 `affiliateEnabled: false`로 바꾸면 어떤 제휴 배너·링크도 노출되지 않습니다.
- `building-use-calculator/`는 자체 `app.js`의 `SITE_CONFIG`에 같은 설정이 있습니다.

## 크몽 상품 링크 (2026-12-22 기준)

- 판매 중: `#920576` 용도변경 건축법규 사전검토 리포트(5,000원~) · `#919725` 창업 입지 분석 리포트(5,000원~) · `#920617` CAD 도면 DWG 변환(5,000원~) · `#955423` 구글시트·엑셀 반복 업무 자동화(15,000원~)
- 크몽 심사 중(승인 후 링크 교체): `#942441` 상가 용도변경·인테리어 건축법규 점검표(19,000원 예정) · `#949763` 상가/사무실 인테리어 자동견적·공정표·정산 엑셀 키트(39,000원 예정)

## 기준일

- 2026년 12월 20일 기준 (지방세법 2026.7.1 시행 / 소득세법 2026.1.1 시행 / 2026년 4대보험 요율 / 스트레스 DSR 3단계 / 상가건물 임대차보호법 2026.5.12 시행 / 주택도시기금법 시행령 별표 2025.8.26 개정).
- 계산 결과는 참고용 추정이며 세무·법률·대출·투자 자문이 아닙니다.

## 운영

- 운영: 상권리서치랩 (크몽: https://kmong.com/@상권리서치랩)
- 문의: girldeck@naver.com
