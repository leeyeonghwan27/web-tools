# 상가 용도변경·주차대수·인허가 3초 자가진단기

상가(사무실·근린생활시설 등)의 **용도변경 허가/신고 여부, 건축물대장 기재내용 변경·면제 특례, 건축사 설계·사용승인·감리, 부설주차장 추가 대수, 소방·다중이용업소·정화조·장애인 편의시설**을 무료로 자가진단하는 정적 웹앱입니다. 빌드 도구 없이 정적 파일만으로 GitHub Pages 등에 바로 배포할 수 있습니다.

- 기준일: **2026-12-19**
- 반영 법령: 건축법 제19조 · 시행령 제14조·별표1 / 주차장법 시행령 제6조·별표1(2026.8.28 시행 개정 반영) / 다중이용업소법 시행령 제2조(2026.7.1 시행) / 하수도법 시행령 제24조·시행규칙 별표12 / 편의증진법 시행령 별표1
- 문의·모객 연결: 크몽 `상권리서치랩`

## 파일 구성

| 파일 | 설명 |
|---|---|
| `index.html` | 페이지 본문·SEO 메타(OG, Twitter, JSON-LD WebApplication+FAQPage)·AdSense 슬롯 주석 |
| `styles.css` | 반응형 디자인(PC 2단 / 모바일 1단), 인쇄 스타일 포함 |
| `app.js` | 진단 로직(`CalcEngine`) + DOM 렌더링 + URL 쿼리 동기화 + 복사/인쇄 |
| `og-image.png` | OpenGraph 공유 이미지 (1200×630) |
| `favicon.svg` | 파비콘 |
| `robots.txt` / `sitemap.xml` | 검색엔진용 (배포 후 `__SITE_URL__` 치환 필요) |
| `README.md` | 이 문서 |

## 로컬에서 확인

```bash
cd web-tools/building-use-calculator
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080/ 열기
```

파일을 직접 열어(`file://`)도 동작하지만, URL 쿼리 동기화·canonical 자동 치환은 http(s)에서만 동작합니다.

## GitHub Pages 배포

### 방법 A — `web-tools` 저장소 안 하위 폴더로 배포 (권장)

1. GitHub에 `web-tools` 저장소(Public)를 만들고 이 폴더를 `building-use-calculator/` 경로로 푸시합니다.
2. 저장소 → **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/ (root)`** 저장.
3. 잠시 후 `https://<아이디>.github.io/web-tools/building-use-calculator/` 로 열립니다.

### 방법 B — 별도 저장소로 배포

1. 저장소 이름을 `building-use-calculator`로 만들고 이 폴더 **안의 파일들**을 저장소 루트에 푸시합니다.
2. Settings → Pages → `main` / `/ (root)`.
3. 주소는 `https://<아이디>.github.io/building-use-calculator/`.

### 배포 직후 필수: `__SITE_URL__` 치환

`index.html`, `robots.txt`, `sitemap.xml`의 `__SITE_URL__`을 실제 배포 주소(끝 `/` 없이)로 바꿉니다.

```bash
cd web-tools/building-use-calculator
SITE_URL="https://<아이디>.github.io/web-tools/building-use-calculator"
sed -i "s|__SITE_URL__|${SITE_URL}|g" index.html robots.txt sitemap.xml
git add -A && git commit -m "site url" && git push
```

- `index.html`의 canonical·og:url·og:image·JSON-LD가 올바른 절대 주소가 됩니다.
- (브라우저에서 열면 JS가 `__SITE_URL__`을 현재 주소로 자동 치환하지만, 검색·SNS 크롤러는 정적 HTML을 읽으므로 반드시 정적 치환을 해 주세요.)

## 수익화 설정

### 1) 크몽 CTA 링크 — `app.js` 상단 `SITE_CONFIG.links`

```js
links: {
  profile: 'https://kmong.com/@%EC%83%81%EA%B6%8C%EB%A6%AC%EC%84%9C%EC%B9%98%EB%9E%A9', // 상권리서치랩 프로필
  reviewReport: 'https://kmong.com/gig/920576',   // 용도변경 건축법규 사전검토 리포트 — 판매 중 (5,000원~)
  kitChecklist: '...',   // 크몽 심사 중 #942441 점검표(19,000원 예정) 승인 후 https://kmong.com/gig/942441 로 교체
  kitIntegrated: '...'   // 크몽 심사 중 #949763 통합 엑셀 키트(39,000원 예정) 승인 후 실제 상품 URL로 교체
}
```

- 승인 전 상품은 프로필 주소로 연결해 두었습니다. 승인되면 `kitChecklist` / `kitIntegrated`만 바꾸면 전체 CTA에 반영됩니다.
- 제휴 슬롯(쿠팡 파트너스): `SITE_CONFIG.affiliateEnabled: true`, `affiliatePartnerId: 'AF2837274'`, `affiliateBannerId: 1070557`일 때 `widgets.html` iframe 배너(모바일 폭 자동 조정)와 공정위 대가성 문구(`affiliateDisclosure`)가 `.affiliate-slot`에 표시됩니다. 텍스트 링크는 `affiliateItems`에 추가합니다.

### 2) Google AdSense

1. `index.html` 상단 주석(`Google AdSense (선택)`) 안의 `<script async src="...adsbygoogle.js?client=ca-pub-XXXX">`를 `</head>`에 넣고 게시자 ID를 채웁니다.
2. `app.js`의 `SITE_CONFIG.adsEnabled = true`로 바꾸면 `#ad-slot-top` / `#ad-slot-mid` 영역이 표시됩니다.
3. 각 `.ad-slot` 안의 주석 처리된 `<ins class="adsbygoogle" ...>` 코드를 넣고 `data-ad-client` / `data-ad-slot`을 채웁니다. (반응형 `data-ad-format="auto" data-full-width-responsive="true"`)

## 법령 로직 메모 (수정 시 참고)

- **시설군 9분류** (건축법 제19조 제2~3항, 시행령 제14조 제5항): 번호가 작을수록 상위군 → 허가, 클수록 하위군 → 신고, 같은 군 → 건축물대장 기재내용 변경.
- **기재변경 면제 특례** (시행령 제14조 제4항): 별표1 같은 호 상호 간 / 용도제한에 적합한 제1·2종 근생 상호 간. 단서 예외(목욕장·의원 등·공연장·게임제공업소·학원·교습소·골프연습장·놀이형시설·단란주점·안마시술소·노래연습장·주문배송시설·생활숙박시설·위락시설 등)는 제외.
- **면적 경계** (별표1): 휴게음식점·제과점 300㎡(제1종↔제2종), 학원·사무소·체육도장 500㎡, 소매점 1,000㎡, 단란주점 150㎡, 사무소 30㎡.
- **설계·사용승인** (건축법 제19조 제5·6항): 허가 + 변경면적 500㎡ 이상 → 건축사 설계 필수. 허가·신고 + 100㎡ 이상 → 사용승인 준용(500㎡ 미만이고 대수선 공사 없으면 제외).
- **부설주차장** (주차장법 시행령 제6조 제4항·별표1): 변경 부분만 전·후 기준 차이 산정. 0.5 이상 올림(비고6), 1대 미만은 0대(비고7). **2026.8.28 시행** 개정으로 ① 사용승인 후 5년 경과 연면적 1,000㎡ 미만 건축물 ② 같은 건축물 안 용도 상호 간 변경(주차기준 높은 용도 면적 증가 시 제외)은 추가 확보 면제.
- **다중이용업소** (시행령 제2조): 휴게음식점·제과점·일반음식점 영업장 100㎡ 이상(지하층 66㎡ 이상). 지상 1층·지상 직접 접하는 층에 주된 출입구가 외부 지면과 직접 연결되면 제외(내부계단 복층구조 제외). 단란주점·유흥주점은 면적 무관.
- **정화조** (하수도법 시행령 제24조·시행규칙 별표12): 일반음식점 N=0.175×A, 사무소 0.075×A, 숙박시설 0.080×A. 유효용량 1.5㎥ + 5명 초과 시 5명당 0.5㎥(3인 이하 1.0㎥). 그 밖의 용도는 고시 별표.
- **편의시설** (편의증진법 시행령 별표1): 소매점·휴게·제과·일반음식점·미용원 50㎡ 이상, 학원(500㎡ 미만)·의원(면적 무관)·판매시설 1,000㎡ 이상·업무시설 500㎡ 이상·운동시설 500㎡ 이상·종교집회장 500㎡ 이상 등.
- 지자체 조례(주차장 설치 조례 등)로 기준이 달라질 수 있어 결과 화면에 면책·조례 확인 안내를 항상 표시합니다.

## 검증(테스트) 스크립트

`build/web-calculator/test_page.py`가 로컬 HTTP 서버 + Playwright(Chromium)로 다음을 자동 검증합니다.

- HTML 메타·JSON-LD 파싱, 콘솔/페이지 오류 0건
- `CalcEngine.diagnose()` 로직 50여 케이스(절차·면적 경계·주차 반올림·정화조·편의시설·다중이용업소)
- DOM 상호작용(셀렉트 변경, ㎡↔평 환산·칩, 층수·대수선, 잘못된 면적, URL 쿼리 동기화, 초기화)
- 모바일·데스크톱 가로 오버플로 없음
- 스크린샷 저장: `downloads/web-calculator-preview.png`(메인), `-hero.png`, `-full.png`, `-result.png`, `-kit.png`, `-mobile.png`, `-mobile-full.png`

실행 예시(이 작업 환경 기준):

```bash
S=/workspace/build/web-calculator/sysroot
LD_LIBRARY_PATH=$S/usr/lib/x86_64-linux-gnu:$S/lib/x86_64-linux-gnu \
PYTHONPATH=/workspace/build/web-calculator/pylib \
PLAYWRIGHT_BROWSERS_PATH=/workspace/build/web-calculator/pw-browsers \
python3 build/web-calculator/test_page.py
```

## 변경 이력

- 2026-12-19: 최초 제작 (무료 모객용 웹 계산기 1호)
