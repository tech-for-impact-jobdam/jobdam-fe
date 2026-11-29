# JOB담 FE

시니어의 경험·역량을 정리하고 중개기관의 일자리 배치 검토를 지원하는 웹 서비스입니다.
Next.js 기반으로 어르신 일자리 탐색을 가상 데이터로 구현하고 있습니다.

## Jobdam BE 연결

BE 요청은 `lib/server/be-fetch.ts`의 서버 전용 `beFetch`를 사용합니다. 로컬 환경변수 설정, Dev 내부 주소, 호출 예시와 연결 확인은 [BE 요청 안내](docs/backend-requests.md)를 참고하세요. 로컬 비밀값은 `.env.local`에만 저장하며 Git과 Docker 이미지에서 제외됩니다.

## 개발 환경

- Node.js 22 (기존 Docker 환경과 동일한 주 버전)
- pnpm 11.11.0 (`package.json`의 `packageManager` 기준)
- Next.js App Router, React, TypeScript, Tailwind CSS

## 처음 실행하기

Node.js 22와 pnpm 11.11.0을 준비한 뒤 저장소 폴더에서 실행합니다.

```bash
pnpm install --frozen-lockfile
pnpm dev
```

브라우저에서 <http://localhost:3000>을 엽니다. 현재 기본 화면은 Next.js 예제입니다.
일자리 탐색은 <http://localhost:3000/senior/jobs>에서 확인합니다. 실제 인증·API는 아직 연결하지 않았습니다.
시연 화면만 확인할 때는 환경변수가 필요하지 않습니다. 실제 BE 연결 확인은 아래 로컬 설정을 먼저 진행합니다.

### 기관용 데스크톱 시연

- 대시보드: <http://localhost:3001/org>
- 로그인·가입 흐름: <http://localhost:3001/org/login> (문자 발송 없는 시연 인증번호 `123456`)
- 최신 [기관용 와이어프레임](https://jobdam-wireframe.vercel.app/#ORG)의 13개 화면을 로컬 데이터로 확인합니다.
- 인력풀·일자리·가배정·문의는 가상 예시이며, 실제 기관 인증·서버 저장·문자·AI·지도 경로는 아직 연결하지 않았습니다. 어르신 앱과의 배정 데이터도 별도입니다.
- 같은 브라우저에서 어르신 앱에 저장한 프로필은 기관 인력풀에 연결됩니다. 저장한 필드 변경 이력을 남기며 임시 입력은 제외합니다. 기존에 남지 않은 이력은 소급 복원하지 않습니다. 미완료 예시는 `/org/talents/demo-incomplete`에서 확인합니다.
- 저장 위치는 브라우저의 `jobdam:demo:org-workspace:v2`입니다. 이전 기관/어르신 저장소는 유지하며, 이전 기관 기록을 새 스키마로 자동 가져오지는 않습니다.

### 민간 수요처 데스크톱 시연

- 공개 인재풀: <http://localhost:3001/business>
- 로그인·가입: <http://localhost:3001/business/login> (실제 문자 없는 인증번호 `123456`)
- 최신 [민간 수요처 와이어프레임](https://jobdam-wireframe.vercel.app/index.html#BUS)의 7개 화면을 구현했습니다. 로그인한 민간 회원이 공개 인재를 검색하고 지원사업/고용 문의를 작성합니다. 비회원은 로그인으로 이동합니다.
- 동일 브라우저에서 문의를 접수하면 `/org/inquiries`에 나타납니다. 브라우저 저장소를 사용하는 시연이며 실제 기관 전송이나 서버 저장은 하지 않습니다.
- 기관용 저장소를 함께 사용하되 공개 화면에는 허용한 경력·역량·희망조건만 표시합니다. 이름·연락처·건강·행정정보·서류·인터뷰 원문은 공개 화면에 렌더링하지 않습니다. 실제 서비스의 권한 통제와 공개 응답 필터는 반드시 BE에서도 적용해야 합니다.
- 민간/기관 로그인 상태를 분리하고, 문의 연락처는 회원 계정 정보로 표시하며 문의 화면에서는 수정하지 않습니다. 로그아웃·계정 전환 시 이전 문의 연락처 초안을 지웁니다.

### Mac 로컬 BE 연결 준비

1. `.env.example`을 복사해 프로젝트 루트에 `.env.local`을 만듭니다. 이미 있다면 덮어쓰지 않습니다.
2. `BE_BASE_URL`은 예시의 공용 Dev HTTPS 주소를 사용하고, `DEV_API_KEY`에 팀에서 안전하게 전달받은 실제 키를 입력합니다. 실제 키는 Git·채팅·스크린샷에 공유하지 않습니다.
3. 개발 서버를 다시 켭니다. 현재 검토 서버는 `pnpm dev --port 3001`로 실행합니다.
4. 브라우저에서 <http://localhost:3001/health/backend>를 확인합니다. `status=ok`, `backend=ok`이면 FE 서버와 BE 연결이 정상입니다.

키가 비어 있는 동안 연결 확인은 실패할 수 있지만 시연 화면은 계속 사용할 수 있습니다. Windows용 `setup-local-env.ps1`은 Mac에서 실행하지 않습니다. BE 연결 확인이 성공해도 시연 로그인·프로필 저장·일자리 데이터가 실제 API로 자동 변경되지는 않습니다.

## 코드 검사

```bash
pnpm format       # 코드 정리
pnpm check        # 포맷, ESLint, TypeScript 검사
pnpm test         # BE 요청 단위 테스트
pnpm test:org     # 기관용 조건 판정·매칭·승인·저장 검증
pnpm test:business # 민간 공개 범위·계정·문의 연동 검증
pnpm test:server-only # 클라이언트에서 BE 요청 함수를 가져오지 못하는지 검사
pnpm build        # 배포용 빌드
```

`pnpm typecheck`는 Next.js 경로 타입을 생성한 뒤 타입을 검사합니다.
현재 Google 폰트를 사용하므로 첫 실행·빌드 시 폰트 다운로드를 위한 인터넷 연결이 필요합니다.

## 폴더

- `app/`: 페이지, 레이아웃, 전역 스타일
- `public/`: 정적 파일
- `.github/workflows/deploy-dev.yml`: 개발 서버 수동 배포
- `docs/worklog/`: 날짜별 작업 기록

## 작업 순서

1. 최신 `main`에서 `type/short-description` 브랜치를 만듭니다.
2. 한 브랜치에서 한 작업을 진행합니다.
3. 코드 검사와 빌드를 확인하고 변경사항을 검토합니다.
4. 커밋과 푸시 후 PR을 만들고, 검토한 뒤 `main`에 합칩니다.
5. 합친 브랜치는 삭제합니다.

커밋은 `type: what you did` 형식으로 짧게 작성합니다.
화면에 보이는 변경은 `CHANGELOG.md`에, 작업한 날의 진행 상황은 `docs/worklog/`에 기록합니다.
환경변수·API 키·설치된 패키지·빌드 결과는 커밋하지 않습니다.

브랜치별 작업과 합치는 순서는 [브랜치 안내](docs/branches.md)를 참고합니다.

## 개발 서버 배포

GitHub Actions의 `Deploy FE to dev`에서 배포할 브랜치를 선택해 수동 실행합니다.
푸시만으로 배포되지는 않습니다. 개발 서버는 공유 환경이므로 배포 전에 팀과 일정을 조율합니다.

### 시니어 실제 인증 API 준비

기존 화면 시연과 별도로 시니어 인증·가입 API 연결을 준비했습니다. `.env.local`의 `SENIOR_AUTH_MODE=api`로 켜며, 서버 미배포 시 성공시키지 않고 오류를 표시합니다. [단계별 연결 안내와 남은 확인 사항](docs/senior-auth-api.md)을 참고하세요.
