# FE 브랜치와 합치는 순서

한 브랜치에는 한 작업을 담습니다. 현재 브랜치는 이전 작업을 바탕으로 순서대로 만들었습니다.
모두 로컬에만 존재하며 `main`은 변경하지 않았습니다.

| 순서 | 브랜치                 | 기준 브랜치            | 작업                                         |
| ---- | ---------------------- | ---------------------- | -------------------------------------------- |
| 1    | `chore/setup-frontend` | `main`                 | 한국어 메타데이터, 포맷·검사 명령, 실행 안내 |
| 2    | `feat/common-ui`       | `chore/setup-frontend` | 공통 버튼·입력창·체크박스                    |
| 3    | `feat/senior-jobs`     | `feat/common-ui`       | 일자리 목록·검색·상세·관심 등록              |

현재 추가 브랜치: `feat/org-job-pool`은 `feat/senior-jobs`를 기준으로 만들었습니다. 공통 일자리 데이터를 사용하므로 어르신 일자리 브랜치 이후에 합칩니다.

PR은 각 기준 브랜치를 대상으로 만들면 해당 작업의 변경만 볼 수 있습니다.
합치는 순서는 위와 같습니다. 앞선 PR을 합친 뒤 다음 PR의 대상과 변경 내역을 다시 확인합니다.
Squash로 합치면 다음 브랜치의 기준도 재정리해야 중복 커밋이 남지 않습니다.
진행 중인 다음 브랜치가 이전 브랜치를 사용하므로 합친 브랜치는 후속 작업 기준을 정리한 뒤 삭제합니다.
이후 독립적인 기능은 최신 `main`에서 새 브랜치로 시작합니다.

## 일자리 탐색 코드

- `app/senior/jobs/`: 목록·상세 경로와 레이아웃·로딩·찾을 수 없음 화면
- `features/jobs/data.ts`: 가상 공고와 데이터 형태
- `features/jobs/job-list.tsx`: 검색·관심 목록 필터
- `features/jobs/interest-button.tsx`: 관심 등록·취소와 결과 안내
- `features/jobs/use-interests.ts`: 브라우저 저장과 상태 동기화
- `features/jobs/jobs.module.css`: 일자리 화면 스타일

확인 주소: <http://localhost:3000/senior/jobs>
루트 화면은 기존 Next.js 예제 그대로이며 이 기능은 별도 경로에서 검토합니다.

## 이후 연결할 부분

실제 API가 정해지면 가상 공고와 브라우저 관심 목록을 서버 데이터로 교체합니다.
현재 저장 키는 시연 전용이며 사용자 계정과 연결되어 있지 않습니다.
로그인 연동 시 브라우저 시연 데이터를 실제 계정으로 자동 전송하지 않고, 서버 관심 목록을 사용하도록 교체합니다.
프로필·경험 입력·매칭은 이번 작업에 포함하지 않았습니다.
색상과 문구는 초기 구현이며 디자인 검토 후 조정할 수 있습니다.

빈 데이터 화면 검토: <http://localhost:3000/senior/jobs/empty>
하단 홈·내 프로필은 아직 준비 안내만 제공하며, 실제 기능 구현 시 경로를 연결합니다.

## 중개기관 일자리풀

- 브랜치: `feat/org-job-pool` (기준: `feat/senior-jobs`)
- 목록: <http://localhost:3000/org/jobs>
- 상세: <http://localhost:3000/org/jobs/j-001>
- `app/org/jobs/`: 기관 레이아웃·목록·상세·로딩·찾을 수 없음 화면
- `features/org-jobs/`: 기관용 가상 상태·검색 표·전용 스타일
- 어르신 화면의 일자리 내용을 재사용하고 기관용 정원·확인 상태·선호조건을 추가합니다.
- 등록·수정·매칭과 다른 기관 메뉴는 아직 준비 중으로 비활성화했습니다.
- 실제 인증·권한·API는 연결하지 않았으며 기관명·담당자·상태·인원은 화면 검토용 데이터입니다.

## 중개기관 일자리 등록·수정

- 브랜치: `feat/org-job-editor` (기준: `feat/org-job-pool`)
- 신규: <http://localhost:3000/org/jobs/new>
- 수정: 기관 상세의 요구조건 수정 링크에서 이동 (`/org/jobs/[id]/edit`)
- 목록의 새 일자리 등록부터 저장→상세→수정→목록 흐름을 연결했습니다.
- `features/org-jobs/job-editor.tsx`: 등록·수정 폼과 오류·임시저장 안내
- `editor-model.ts`: 입력 검증·데이터 변환 (`editor-model.test.mjs`에서 검사)
- `job-store.ts`: 시연용 브라우저 저장·새로고침 복원·탭 간 변경 알림
- `job-detail.tsx`, `job-stats.tsx`: 저장 데이터를 사용하는 상세·현황
- 실제 API·인증은 미연결입니다. `jobdam:demo:org-jobs:v1` 저장 키를 사용하며 서버나 어르신 화면에는 전송하지 않습니다.
- 어르신 화면은 기존 가상 일자리를 유지합니다. 실제 API 연결 때 공통 서버 데이터로 통합합니다.
- 임시저장은 신규 1개와 각 일자리의 수정본을 별도로 보관하며 정식 저장하면 해당 임시저장을 지웁니다.
- 요구조건 미입력 또는 지원조건 ‘확인 필요’는 보완 필요로 표시합니다. 조건 확인 완료는 프로토타입의 입력 상태이며 실제 참여자 자격 검증 결과가 아닙니다.
- 저장 실패나 손상된 저장 데이터는 오류로 알리고 기존 저장 내용을 자동 덮어쓰지 않습니다.

검증 실행 (Node.js 22):

```bash
pnpm check
node --experimental-strip-types --test features/org-jobs/editor-model.test.mjs
```

## 중개기관 시니어 인력풀

- 브랜치: `feat/org-talent-pool` (기준: `feat/org-job-editor`)
- 목록: <http://localhost:3000/org/talents>
- 상세: <http://localhost:3000/org/talents/s-001>
- `features/org-talents/data.ts`: 가상 시니어 4명의 경험·수행조건·선발·증빙 상태
- `talent-table.tsx`: 조회 버튼으로 적용하는 검색·선발·정보 확인·희망 지역 필터, 전체 인력 복원
- `talent-detail.tsx`: 업무 프로필 / 수행조건 / 행정·선발 / 증빙·검증 탭, 경험 근거 펼치기
- `app/org/layout.tsx`로 기관 레이아웃을 올려 기존 일자리 화면과 인력풀의 메뉴·상단 경로를 공유합니다.
- `features/org-workspace/navigation.tsx`: 현재 영역 표시와 인력풀·일자리풀 이동
- 공식 선발 결과 수정·원본 서류 열람은 미구현입니다. 프로필 조회와 기관 검토 메모 기록을 제공합니다.
- 실제 API·기관별 권한 제한은 미연결입니다. 데이터와 구조는 인터뷰·정보 수집 정책 확정 시 조정할 수 있습니다.

시니어 검토 기록은 `jobdam:demo:talent-reviews:v1`에 저장하며 다른 시연 데이터와 분리합니다.
기관 확인/보완 필요를 기록할 때 메모를 필수로 받고, 검토 탭·담당자·시각·근거를 이력으로 보관합니다.
마지막 기록이 프로필의 정보 확인 상태·목록 필터·현황에 반영됩니다.
공식 선발 상태와 항목별 AI/OCR 출처·본인 확인·기관 증빙 검토 상태는 자동 변경하지 않습니다.
실제 담당자 인증·서버 감사 이력은 미연결이며 현재 담당자는 시연용 이담당입니다.

## 어르신 웹앱 최신 흐름

- 브랜치: `feat/senior-webapp-flow` (기준: `feat/org-talent-pool`)
- 시작: <http://localhost:3000/senior>
- 홈: `/senior/home`, 내 정보: `/senior/profile`, 인터뷰: `/senior/interview`
- 경력·서류: `/senior/experience`, 일자리: `/senior/jobs`, 배정 제안: `/senior/assignment`
- 개발용 홈 상태 체험: `/senior/demo` (프로덕션에서는 404)
- 기존 하단 준비 안내를 실제 홈·내 정보 링크로 변경. 기관용 mock 데이터와 화면은 그대로 유지.
- 기존 문서의 '프로필 미구현' 및 하단 준비 안내 설명은 이 브랜치에서 대체됩니다.
- 실제 API 연결 전 브라우저 시연 저장만 지원. 상세 제한과 검증은 `docs/worklog/2026-11-16-senior-webapp.md` 참고.
- 사용자 요청대로 GitHub push/PR/main 반영/배포 없이 로컬에서 검토합니다.

## 로컬 BE 연결 준비

- 브랜치: `chore/local-backend-setup` (기준: `feat/senior-webapp-flow`). 화면 작업 브랜치를 보존하고 최신 `origin/main`의 서버 전용 BE 요청·검사·배포 기반을 반영합니다.
- Mac에서는 `.env.local`에 공용 Dev BE 주소와 팀에서 전달받은 개발 키를 설정합니다. 키는 Git에서 제외하며 별도로 입력합니다.
- 화면의 시연 기능은 유지하고, 연결 확인은 `/health/backend`로 구분합니다. GitHub 업로드·PR·배포는 요청 전까지 하지 않습니다.

## FE Dev 통합 브랜치

- `chore/local-backend-setup`은 전체 화면과 최신 main의 BE 연결 기반을 함께 포함하므로, 업로드할 이름을 `feat/frontend-dev-integration`으로 변경했습니다.
- 시니어 웹앱·기관 화면·공통 UI와 서버 전용 beFetch, 연결 확인 기능을 모두 포함합니다. 이전 작업별 브랜치와 커밋 이력은 보존합니다.
- 이 브랜치 업로드만으로 main 병합이나 Dev 배포는 실행되지 않습니다. PR·배포는 별도 요청 시 진행합니다.
