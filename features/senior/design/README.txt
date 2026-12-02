JOB담 어르신 UI 디자인 키트 v0.2 · 2026-12-02

바로 적용하기
1. ZIP을 풀고 senior-design-example.html을 브라우저에서 엽니다.
   홈 / 내 정보 / 일자리 이동, 입력·선택, 상태 안내를 확인할 수 있습니다.
   서체 로드를 포함해 확인하려면 폴더에서 python3 -m http.server 8080을 실행하고
   http://localhost:8080/senior-design-example.html을 엽니다.
2. 두 CSS 파일과 assets/fonts/koddiud 폴더를 같은 상대 경로로 복사합니다.
3. 토큰 CSS 다음에 컴포넌트 CSS를 불러옵니다. 순서를 유지하세요.
   <link rel="stylesheet" href="senior-design-tokens.css">
   <link rel="stylesheet" href="senior-design-components.css">
4. 앱 상위 요소에 sd-scope 클래스를 넣고 예제 HTML을 필요한 화면에 옮깁니다.
   <div class="sd-scope"><button class="sd-button primary" type="button">저장하기</button></div>
   React에서는 class를 className으로 바꾸고 앱 라우터와 상태에 연결합니다.
   CSS를 번들러로 import하는 프로젝트는 두 파일을 같은 순서로 import하고,
   토큰 CSS의 상대 폰트 URL이 최종 배포 경로에서도 정상 응답하는지 확인하세요.

포함 파일
- senior-design-tokens.css: 색상, 원본 웹폰트, 글자 크기, 여백, 라운드, 버튼 높이
- senior-design-components.css: 버튼, 입력, 선택, 카드, 안내, 상태 안내, 하단 메뉴
- senior-design-example.html: 별도 패키지 설치 없이 실행하는 적용 예제
- assets/fonts/koddiud/: 온고딕 원본 WOFF2 3종, LICENSE.txt, source.json
- README.txt: 이 적용 안내

2026-12-02 확정 디자인
- 카드·큰 상자: --sd-radius-card, 2rem (기본 32px)
- 입력·선택·안내·피드백: --sd-radius-control, 1.5rem (기본 24px)
- 행동 버튼: --sd-radius-pill, 999px (캡슐형)
- 홈 상태 안내: 둥근 사각형 24px + 2px solid var(--sd-ink)
  ‘아직 일자리에 지원할 수 없어요’처럼 짧은 상태 문구도 안내입니다.
  검정색 토큰 --sd-ink는 #171A1F입니다.
- 하단 메뉴: ‘홈 / 내 정보 / 일자리’ 글자만 표시합니다. 홈 아이콘은 없습니다.
- 본문 20px, 보조 18px, 일반 조작 높이 56px, 주요 버튼 높이 64px
  rem 단위를 유지하고 사용자의 글자 확대를 허용하세요.

클래스별 적용
sd-button                일반 버튼. primary / warning / danger / disabled 상태
sd-field                 label과 input/select/textarea를 감싸는 입력 영역
sd-choice                radio 또는 checkbox와 문구를 감싸는 label
sd-card                  카드·상자
sd-alert                 아이콘·제목·설명이 있는 안내. warning / success / danger
sd-status                짧은 상태 안내. warning / success / info
sd-bottom-nav            하단 nav. 자식 링크에 sd-button, 현재 링크에 aria-current="page"
sd-badge                 보조 분류 배지. 홈 상태 안내에는 sd-status를 사용합니다.

상태 안내 예제
<p class="sd-status warning">아직 일자리에 지원할 수 없어요</p>
<p class="sd-status success">일자리 지원 가능</p>
<p class="sd-status info">지원 완료</p>

안내와 피드백 예제
<div class="sd-alert warning">
  <span aria-hidden="true">!</span>
  <p><strong>12월 7일까지</strong>프로필을 완성해 주세요.</p>
</div>
일반 안내 피드백은 warning 검정 / success 초록 / danger 빨강 테두리를 사용합니다.
홈 상태 안내 sd-status는 상태에 관계없이 2px 검정 테두리를 유지합니다.
새 안내가 동적으로 표시될 때만 필요에 따라 role="status" 또는 라이브 영역을 연결하세요.

하단 메뉴 예제
<nav class="sd-bottom-nav" aria-label="시니어 메뉴">
  <a class="sd-button" href="/home" aria-current="page">홈</a>
  <a class="sd-button" href="/profile">내 정보</a>
  <a class="sd-button" href="/jobs">일자리</a>
</nav>
실제 앱 경로로 href를 바꾸고 현재 경로에 맞춰 aria-current를 한 링크에만 둡니다.
바깥 앱은 display:flex; flex-direction:column; height:100dvh로 구성하고,
본문에 flex:1; min-height:0; overflow-y:auto를 적용합니다.
nav는 본문의 형제 요소로 배치합니다. 본문만 스크롤하고 메뉴는 아래에 남습니다.
안전 영역과 320px 화면 대응은 CSS에 포함되어 있습니다.
인터뷰·로그인처럼 메뉴가 없는 화면은 앱의 화면 조건에 따라 nav를 렌더링하지 않습니다.

기존 v0.1에서 바꾸기
- 두 CSS를 함께 교체하고 서비스 워커·정적 리소스 캐시 버전을 갱신합니다.
- 상태 메시지에 sd-badge나 캡슐형 버튼 클래스를 사용했다면 sd-status로 바꿉니다.
- 메뉴의 ‘⌂ 홈’을 ‘홈’으로 바꾸고 새 sd-bottom-nav 스타일을 적용합니다.
- 기존 CSS가 컴포넌트를 덮어쓰는 경우 개발자 도구의 계산 스타일로 확인합니다.
- 기존 와이어프레임용 .home-status-label / .bottom-nav 스타일도 시안에서 같은
  컴포넌트 CSS를 사용합니다. 새 앱은 공개 클래스인 sd-status / sd-bottom-nav를 사용하세요.

개발 연결 범위
키트는 CSS와 HTML 예제입니다. 인증, API, 프로필 저장, 유효성 검사, 실제 메뉴 경로는
제품 코드에서 연결합니다. 예제는 입력 데이터를 저장하거나 외부로 보내지 않습니다.
카드 본문은 고정 높이로 잘라내지 말고, 긴 문구와 200% 글자 확대를 확인하세요.
사용 환경에서 입력 오류 안내, 키보드 포커스, 대화상자 포커스 복원을 구현해야 합니다.

서체
한국장애인개발원 KoddiUD 온고딕 공식 원본 WOFF2를 변경 없이 포함합니다.
assets/fonts/koddiud/LICENSE.txt와 source.json의 출처·사용 조건을 함께 전달하세요.

프로젝트 유지보수
저장소 루트에서 python3 scripts/build-senior-design-kit.py를 실행하면 최신 원본으로
assets/design-system/jobdam-senior-ui-v0.2.zip을 다시 만듭니다.
키트의 폰트 경로와 두 CSS 파일을 항상 함께 배포하세요.
