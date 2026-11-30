# 서비스 API 연결 준비 현황

## 2026년 11월 30일 프로필 완성도 계약 갱신

BE [PR #17](https://github.com/tech-for-impact-jobdam/jobdam-be/pull/17)의 최신 커밋 `056ceed`와 이전 연결 기준 `308e9fa`를 비교했다. 변경된 계약은 프로필 완성도의 `percent`(0~100 정수), `requiredCount`(필수 기본정보 + 입력 가능한 필수 문항), `completedCount` 세 필드이며 요청 경로·본문에는 변경이 없다. 아래 11월 29일의 ‘퍼센트 계산 계약 없음’은 당시 기록이다.

홈과 내 정보의 공통 완성도 표시에서 BE의 퍼센트·항목 수를 그대로 사용한다. FE에서 퍼센트나 분모를 계산하거나 19로 고정하지 않는다. 프로필 조회 및 기본정보·지역·답변·경험 저장/삭제, 인터뷰 상태 등 `completeness`를 반환하는 8개 응답 스키마/타입에 반영했다.

확인 당시 PR은 OPEN이며 [Dev Swagger](https://jobdam-api-dev.duckdns.org/docs)의 프로필 완성도에는 아직 세 필드가 없다. 배포 전후 호환을 위해 FE에서 새 필드만 선택적으로 받는다. 구버전 응답에는 기존 완료 여부·남은 항목만 표시하며 퍼센트를 임의로 만들지 않는다. 새 응답이 오면 진행 막대와 필수정보 N개 중 M개 완료를 자동으로 표시한다. 값이 음수·100 초과·소수이면 기존 서버 응답 검증에서 실패 처리한다.

검증: API/인증/프로필 테스트 49개 통과(8개 응답의 신규 필드 보존, 배포된 구버전 응답 호환, 잘못된 퍼센트 거부 포함), lint·타입 검사 통과. 실제 계정의 프로필을 변경하는 테스트는 수행하지 않았다. AI·음성·OCR·증빙 API는 이번 후속 커밋에도 추가되지 않았다.

## 2026년 11월 29일 프로필 API 연결 추가

로컬 `codex/frontend-api-integration`에 BE [PR #17](https://github.com/tech-for-impact-jobdam/jobdam-be/pull/17) 커밋 `308e9fa` 기준의 시니어 프로필 API 13개를 추가했습니다. 현재 카탈로그는 업무·인증 합계 48개이며, 아래 11월 28일의 35개/미작성 18개 설명은 당시 확인 기록입니다. 프로필 13개의 실제 경로·요청·응답은 성공 배포 후 공개 Swagger와 모두 일치함을 확인했습니다. 실제 계정 호출 성공 여부와는 별도입니다.

요청·응답 타입은 `features/service-api/profile-contracts.ts`, 입력 스키마와 응답 제한은 기존 `catalog.json`에 포함됩니다. 서버 전용 `beFetch`·세션 쿠키·개발 키 처리 경로를 그대로 사용합니다. 날짜·지역 배타·중복 항목·유형별 경험 필드는 추가 검증합니다. API 모드에서 `profile.tsx`, `profile-interview.tsx`, `profile-experience.tsx`가 실제 저장을 수행하며 demo 저장소로 성공 처리하지 않습니다.

홈·내 정보는 BE의 `isComplete`, `missingBasicInfo`, `missingFields`를 사용합니다. 퍼센트 계산 계약은 없어 임의 퍼센트를 출력하지 않습니다. 질문·보기는 서버 메타데이터로 구성하며, 복수 선택은 해당 질문의 모든 항목을 0/1로 전송합니다. 부모 답변이 0이면 딸린 질문과 이전 작업 답변을 제외합니다. 기존 저장 응답은 건너뛰고, 직접 쓴 인터뷰 원문은 명시적 AI 동의를 받은 뒤 저장합니다. 최종 프로필 공개는 별도로 선택하며 기존 공개 동의를 자동 철회하거나 부여하지 않습니다.

원문 저장·경험 추가에는 서버가 멱등 키를 지원하지 않으므로 불확실한 실패 후 바로 같은 요청을 반복하지 않고 저장 상태/목록 확인으로 안내합니다. 경험 수정은 변경 필드만 PATCH하며 기존 유형·출처·인터뷰 연결을 전송하지 않습니다.

AI 꼬리질문·추출, 증빙 업로드·OCR·파일 열기, 실제 음성 녹음/전사는 이번 PR에 없어 연결하지 않습니다. 사용자 계정 검증은 개발 키와 테스트 계정 준비 후 [전체 테스트 목록](local-api-test-checklist.md)의 36~48번으로 수행합니다.

2026-11-29 로컬 통합: 최신 화면과 이 API 코드를 `codex/frontend-api-integration`에 병합했습니다. 아래의 브랜치 분리 설명은 11월 28일 작업 기록입니다. 현재 테스트 순서와 준비 조건은 [로컬 API 통합 테스트 목록](local-api-test-checklist.md)을 따릅니다.

2026-11-28 · 로컬 `codex/api-integration` 브랜치. `최신-화면-수정` 브랜치와 분리해서 작업한다.

사용자 요청에 따라 실제 API 호출, 문자 발송, 계정 생성, 문의 접수, 배정 응답, 브라우저 통합 테스트, 테스트 계정 검증은 수행하지 않았다. 코드 작성과 정적 검사·컴파일만 수행했다. 아래의 연결은 실서버 동작 확인 완료를 뜻하지 않는다.

## 연결 코드를 작성한 범위

2026-11-28 공용 Swagger 스냅샷과 최신 Notion 개별 상세 문서의 서비스 API 35개를 대조했다. 이전에 전달받은 /api/v1/auth 예시 문서는 휴지통에 있는 구버전이므로 최신 목록에서 연결되는 /v1 문서를 기준으로 삼았다. 상태 확인용 `/api/health`, `/api/health/db`는 이 숫자에서 제외한다.

| 분야                       |   개수 | 연결 위치·동작                                                           |
| -------------------------- | -----: | ------------------------------------------------------------------------ |
| 공통 인증·역할별 가입·세션 |      7 | 기존 시니어 인증 유지, 기관·민간 인증/가입 추가, 서버 쿠키 전달·로그아웃 |
| 시니어 일자리·관심         |      4 | 목록/상세, 관심 필터, 등록·취소, 서버의 남은 정원 표시                   |
| 시니어 홈·배정             |      3 | 홈 요약, 본인 제안 상세, 근무조건 확인 후 수락·사유 입력 후 거절         |
| 약관·동의                  |      3 | 현재 동의 조회, 마케팅 동의 저장·철회, 이력 커서 페이지                  |
| 민간 수요처                |      4 | 내 계정, 공개 인재 검색/상세, 계정 연락처를 이용한 문의 접수와 결과 요약 |
| 기관 일자리                |      4 | 검색·유형·잔여 정원 필터, 상세, 등록/수정·모집 종료                      |
| 기관 계정·인력풀           |      5 | 계정, 대시보드, 인력풀 조회, 상세 4탭, 신청·자격 상태 저장               |
| 기관 문의                  |      5 | 상태 집계·목록/상세, 최초 읽음 기록, 상담 메모, 처리 상태 변경           |
| **합계**                   | **35** | 업무 API 28개 + 인증 API 7개                                             |

## 아직 화면 전체가 완료된 것은 아닌 항목

- 시니어 프로필 조회·저장, 인터뷰, 경력·교육·자격, OCR, 지역/질문 보기 목록, 매칭은 현재 Swagger 스냅샷에 없다. 임의의 요청·응답 형식을 만들지 않았다. API 모드에서는 시연 값으로 성공 처리하지 않는다.
- 프로필 화면의 API 모드는 현재 약관·동의와 로그아웃을 연결한다. 기존 답변 복원, 프로필 편집, 프로필 공개 설정은 Notion의 별도 프로필 문서와 현행 서버 계약을 추가로 대조·연결해야 한다. 문서 자체가 없다는 의미는 아니다. 홈에 로컬 예시 완성도를 표시하지 않는다. 기존 프로필·인터뷰 시연 구현은 demo 모드에 남아 있다.
- 수행조건 상세는 답변의 항목 ID와 단계만 반환한다. 질문·보기 메타데이터가 없어 임의로 질문을 매핑하지 않는다. 현재 API 화면에는 답변 개수와 안내를 표시한다. 전체 질문·보기 표시 연결은 남아 있다.
- 기관의 행정·선발 저장 API는 신청 상태와 자격 상태만 지원한다. 공식 선발 점수·행정서류·기타 행정 필드를 지원한다고 가정해 전송하지 않는다.
- 일자리 등록의 지역 선택은 공개 일자리에서 실제로 받은 지역 이름/ID만 사용한다. 전체 지역 목록 연동 전에는 노출되지 않은 지역이나 최초 일자리의 지역을 선택할 수 없다. 수정은 기존 지역을 유지할 수 있다.
- 일자리의 질문별 필수조건 선택은 항목/보기 목록을 받아야 연결할 수 있다. 수정 요청에서 기존 requirements를 생략해 유지한다. 기존 숨겨진 필드를 빈 값으로 덮어쓰지 않는다.
- 제출서류 API에는 증빙 사진 열기 경로가 없다. 출처·목록만 표시하며 이미지 열기나 OCR를 가짜로 성공 처리하지 않는다.
- 민간 승인 정책은 BE의 403 응답을 따른다. 가입 성공을 승인 완료로 간주하지 않는다.
- API 모드의 React 화면은 연결 작업용이다. 최신 와이어프레임 브랜치와 아직 합치지 않았으며, 최종 화면 병합과 시각/동작 검증은 별도 단계다.

## 파일 구조

- `features/service-api/catalog.json`: Swagger에서 가져와 Notion 상세 문서와 대조한 업무 API 28개의 경로·요청·응답 스키마. 예시 데이터와 문구는 제거했다.
- `features/service-api/contracts.ts`: 해당 스키마의 TypeScript 입력·응답 타입.
- `features/service-api/server.ts`: 고정된 작업만 허용하는 서버 요청 처리. 경로·쿼리·본문을 검증하고, 서버 세션 쿠키와 필요한 재시도 키를 붙여 beFetch를 호출한다. 응답도 문서 형식에 맞는지 확인한 뒤 알려진 필드만 화면에 반환한다.
- `features/service-api/actions.ts`, `client.tsx`: 서버 함수와 화면의 조회/저장 상태·오류 처리. 실패 시 demo 데이터로 대체하지 않는다.
- `features/service-api/senior.tsx`, `desktop.tsx`: API 모드 화면과 버튼 연결.
- `features/service-api/desktop-boundary.tsx`, `desktop-auth.tsx`, `features/auth/desktop-actions.ts`: 기관·민간 모드 분리와 인증 연결.

## 모드와 설정

```ini
SENIOR_AUTH_MODE=api
ORG_AUTH_MODE=api
BUSINESS_AUTH_MODE=api
```

각 모드는 서버 환경변수로 독립 선택한다. `.env.example`은 세 모드 모두 demo를 기본으로 유지한다. 이번 작업에서 비밀값이나 실제 `.env.local` 설정은 변경하지 않았다. 서버 설정을 바꾸면 재시작이 필요하다. 실제 배포에서는 변수 전달 경로도 별도로 연결해야 한다.

기존 BE_BASE_URL과 DEV_API_KEY를 유지한다. `/api` 기본 경로는 헬스체크용으로 두고 `/v1/...` 업무 요청에는 기존 beFetch의 `pathBase: origin` 옵션을 사용한다. 키·세션·가입 증명을 브라우저 JavaScript나 API 화면 저장소에 넣지 않는다.

가입·문의 접수·제안 수락/거절은 동일 본문 재시도에 같은 Idempotency-Key를 사용한다. 일자리 등록은 해당 헤더를 지원하지 않으므로 결과가 불확실한 서버 오류 후 바로 반복 등록하지 않고 목록을 먼저 확인하도록 한다. 조회·저장 중 중복 클릭과 오래된 조회 응답 덮어쓰기를 막는다.

## 다음 순서

1. 명세가 부족한 위 항목을 확정하고 화면 브랜치와 합친다.
2. 개발 키 설정 후 역할별 테스트 계정으로 실서버 통합 검증한다.
3. 문의·일자리 저장·배정 응답은 실제 데이터에 영향을 주므로 시연 데이터/담당자와 범위를 정한 뒤 확인한다.
4. 로컬 검증 뒤 별도로 합의한 브랜치를 업로드·배포한다. 이번 작업에서는 업로드·배포·main 반영하지 않았다.

참고: [현재 Swagger](https://jobdam-api-dev.duckdns.org/docs), [API 명세](https://app.notion.com/p/API-423d5c59d5e680358f16e21cb2f5d959), [인증/인가](https://app.notion.com/p/425d5c59d5e68086b687c69f74f90c46).

## 개별 상세 문서 대조 결과 · 2026-11-28

이번에는 목록 설명만 읽은 것이 아니라 각 API의 최신 상세 페이지에서 호출 시점, 역할/쿠키, 입력·응답 필드, 오류 및 화면 처리 규칙을 확인했다. 아래는 **문서 대조 범위**이며 실서버 검증 완료 목록이 아니다.

| 분야           | 확인한 method + path                                                                                                                                                                      |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 인증           | POST /v1/auth/otp-challenges · POST /v1/auth/otp-verifications                                                                                                                            |
| 가입           | POST /v1/seniors/auth/registrations · POST /v1/org/auth/registrations · POST /v1/business/auth/registrations                                                                              |
| 세션           | GET /v1/auth/session · DELETE /v1/auth/session                                                                                                                                            |
| 시니어 일자리  | GET /v1/jobs · GET /v1/jobs/{jobId} · PUT /v1/seniors/me/interests/{jobId} · DELETE /v1/seniors/me/interests/{jobId}                                                                      |
| 시니어 홈·제안 | GET /v1/seniors/me/summary · GET /v1/seniors/me/offers/{offerId} · PUT /v1/seniors/me/offers/{offerId}/response                                                                           |
| 동의           | GET /v1/seniors/me/consents · PATCH /v1/me/consents · GET /v1/me/consent-events                                                                                                           |
| 민간           | GET /v1/business/me · GET /v1/public/talents · GET /v1/public/talents/{publicId} · POST /v1/business/inquiries                                                                            |
| 기관 계정·인력 | GET /v1/org/me · GET /v1/org/dashboard · GET /v1/org/seniors · GET /v1/org/seniors/{seniorId} · PATCH /v1/org/seniors/{seniorId}/selection                                                |
| 기관 일자리    | GET /v1/org/jobs · POST /v1/org/jobs · GET /v1/org/jobs/{jobId} · PATCH /v1/org/jobs/{jobId}                                                                                              |
| 기관 문의      | GET /v1/org/inquiries · GET /v1/org/inquiries/{inquiryId} · PATCH /v1/org/inquiries/{inquiryId} · PUT /v1/org/inquiries/{inquiryId}/read · POST /v1/org/inquiries/{inquiryId}/transitions |

### 이번에 바로잡은 연결 동작

- 기관·수요처 OTP: 429 OTP_RESEND_TOO_SOON의 resendAvailableAt을 실제 대기 타이머에 반영한다. 재발송 실패 시 기존 발송 ID·코드를 보존한다.
- 제안 응답: 누락했던 Idempotency-Key 전달을 연결했다. 같은 대상·본문을 재시도하면 같은 키를 쓴다. 404/409 뒤에는 제안·홈을 다시 조회한다.
- 문의 상태: 신규에서 종료, 완료·종료에서 다시 처리(IN_PROGRESS)를 지원한다. 신규에서 완료로 바로 전환하지 않는다. 전환 충돌 시 상세와 목록을 다시 조회한다.
- 일자리 수정: 바뀐 필드만 PATCH한다. 기존 미분류 jobType을 빈 값으로 전송하지 않는다. 요구조건을 임의로 빈 배열로 보내지 않는다.
- 일자리 초안: 임시저장은 API를 호출하지 않는다. 현재 로그인 세션과 일자리별 localStorage에 저장·불러오며, 정식 저장 성공 후 해당 초안만 제거한다. 실패 시 초안을 보존한다.
- 업무 오류: ACTIVE_ASSIGNMENT, INVALID_TRANSITION, OFFER_ALREADY_CLOSED, TALENT_NOT_AVAILABLE, NO_RECEIVING_ORG 등을 허용한 오류 코드로만 전달하고 직접 작성한 안내를 표시한다. 서버의 원문 message/details를 노출하지 않는다.
- 세션 무효: 업무 요청의 401이면 남은 서버 쿠키를 만료시키고 해당 서비스 로그인 화면으로 이동한다.

### 대조 후에도 남은 범위·제약

- 프로필·인터뷰·경력·OCR·매칭의 별도 문서는 이번 35개 대조/연결 완료 범위에 포함하지 않는다. 특히 해당 명세가 Notion에 없다고 해석하지 않는다.
- 일자리 전체 지역/질문 정의 목록 연결은 아직 남아 있다. 공개 일자리에서 수집한 지역만 선택하는 임시 제약이 유지된다.
- 초안 소유자는 API가 반환하는 담당자 고유 ID가 없어 현재 로그인 세션의 단방향 해시로 분리한다. 원본 세션 값은 브라우저 코드/저장소에 전달하지 않는다. 같은 담당자라도 로그아웃 후 새 세션으로 로그인하면 이전 초안을 자동 복구하지 못한다. 장기적인 담당자별 초안 복원은 안정적인 담당자 ID 계약이 필요하다.
- 가입 직후 민간 계정은 미승인일 수 있으며, 가입 성공이 인재풀 열람·문의 접수 권한을 뜻하지 않는다.
- 일반 문의는 모든 클럽이 같은 행을 공유한다. 읽음과 상담 메모·처리 상태도 공유된다. FE에서 기관별 독립 문의로 복제하지 않는다.
- 기관의 행정 저장은 applicationStatus·eligibilityStatus만 수정한다. 공식 점수·행정서류 심사·참여 유형 지정은 지원한다고 가정하지 않는다.
- 최신 화면 브랜치는 변경하거나 합치지 않았다. 실제 API 호출·브라우저 검증·푸시·배포는 수행하지 않았다.

최신 상세 문서 예:
[인증번호 발송](https://app.notion.com/p/v1-auth-otp-challenges-fa8d5c59d5e682cba61e016c72f6465f),
[인증번호 확인](https://app.notion.com/p/v1-auth-otp-verifications-d58d5c59d5e68232a5d0810dd14daf2a),
[기관 가입](https://app.notion.com/p/v1-org-auth-registrations-4a9d5c59d5e68237863a81ee61e1bc8d),
[민간 가입](https://app.notion.com/p/v1-business-auth-registrations-7dfd5c59d5e68288a96e01bbca53f0af),
[문의 접수](https://app.notion.com/p/v1-business-inquiries-62cd5c59d5e68260bc7c01c437f8634d).
나머지 상세 페이지는 위 API 명세 목록의 해당 행에서 열 수 있다.

## 남은 API 문서 재확인 · 브랜치 정리 이후

현재 브랜치는 `codex/api-integration`이다. 이전 이름은 `codex/senior-auth-api`이며, 세부 명세 대조 수정은 로컬 커밋 `90336e3`으로 보관했다. GitHub 업로드·PR·배포는 하지 않았다.

### 프로필 계열 18개: 상세 본문 미작성

다음 개별 Notion 페이지를 실제로 열었으나 속성(경로·메서드·설명·화면) 아래에는 빈 페이지 안내만 있다. 요청 필드, 성공 응답 구조, 실패 코드, 예제가 없어 연결 계약을 확정할 수 없다. 공개 Swagger 명세 파일도 다시 읽었으며 전체 37개(업무·인증 35 + 헬스 2)이고 아래 경로는 아직 없다. 문서 파일 조회만 했으며 업무 API 호출은 하지 않았다.

- GET /v1/profile-questions
- GET /v1/regions
- GET /v1/seniors/me/profile
- PATCH /v1/seniors/me/basic-info
- PUT /v1/seniors/me/consents
- PUT /v1/seniors/me/regions
- PUT /v1/seniors/me/answers
- GET /v1/seniors/me/interview
- POST /v1/seniors/me/interview/follow-up
- POST /v1/seniors/me/interviews
- POST /v1/seniors/me/interviews/extract
- GET /v1/seniors/me/experiences
- POST /v1/seniors/me/experiences
- PATCH /v1/seniors/me/experiences/{id}
- DELETE /v1/seniors/me/experiences/{id}
- POST /v1/seniors/me/evidence-files
- POST /v1/seniors/me/evidence-files/{fileKey}/ocr
- GET /v1/seniors/me/experiences/{id}/file

연결에 필요한 자료는 각 API의 요청·응답 JSON 예시와 필수·nullable·허용값, 오류 코드다. 특히 프로필 완성도/미응답 질문 ID/이어하기 위치, 항목과 보기 ID·필수 여부, AI 후보와 확정 저장의 구분, 업로드 파일 형식·크기·multipart 필드명·파일 응답 형식을 확인해야 한다. 화면만 보고 이 값들을 만들어 보내지 않는다. 서버 미배포 자체가 선연결을 막는 것은 아니며, 요청·응답 계약 미확정이 현재 장애물이다.

### 매칭: 최신 화면과 설계안의 차이

매칭 대상·계산·전체 승인 상세 문서는 본문이 있지만 스스로 설계안이라고 명시한다. 최신 와이어프레임은 변경 이력의 2026-11-27 정리본을 기준으로 재확인했다.

| 항목        | 최신 와이어프레임                                   | 현재 매칭 상세 명세                                     | 필요한 확정                            |
| ----------- | --------------------------------------------------- | ------------------------------------------------------- | -------------------------------------- |
| 유형별 작업 | 유형1/2/3 선택·결과·회차를 독립 보관                | 대상 조회는 recruitmentId 필수, 유형별 계약 미확정      | 유형 전달값, 회차 생성/조회·복원 방식  |
| 대상 페이지 | 각 목록 10개, 검색/페이지와 무관하게 전체 대상 선택 | 기본20, seniorCursor/jobCursor 입력 이름은 BE 확인 대상 | 확정 커서·전체 선택 범위·전체 건수     |
| 필수조건    | 완성한 필수 프로필만, 가능/불가 두 상태             | FEASIBLE/REVIEW/INFEASIBLE, 이동조건 판정               | REVIEW 제거 및 필수정보 완성 판정      |
| 동점 처리   | 동점 순번 제거                                      | 공식 점수·동점 순번 누락/중복 검증                      | 동점 순번 없는 요청·계산 계약          |
| 전체 승인   | 전체 배치안 확인 → 전체 승인                        | 개인별 확인 기록 필수, UNREVIEWED_ASSIGNMENTS 오류      | 전체 확인을 저장·검증하는 요청과 응답  |
| 적합도      | 역량·선호·지역 40:25:25 정규화                      | 이동/통근 및 별도 근거가 남은 설계                      | 최신 입력 항목과 점수 응답             |
| 결과·이력   | 요약 우선, 직전 계산 비교/업무 변경이력 제거        | previousRunId·이전 결과 비교 설계 존재                  | 화면에 필요한 현재 결과 요약·명단 응답 |

구버전 계약을 호출하기 위해 최신 화면에 개인별 확인·동점 순번·통근 입력을 되살리지 않는다. 매칭을 완료로 표시하거나 시연 데이터를 실제 서버 계산 결과처럼 보여주지 않는다.

### 이번에 추가로 반영한 확정된 화면 흐름

민간 서비스는 로그인·가입 후 요청했던 화면과 선택 인재로 돌아간다. API 화면의 로그인 진입에 next를 보존하고, 로그인/가입 전환과 인증 완료에도 유지한다. 외부 URL·다른 역할·로그인 화면으로 돌아가는 값은 사용하지 않는다. 화면 브랜치 자체는 그대로 보존한다.

프로필/인터뷰 미응답 이어하기와 최신 매칭 화면은 `최신-화면-수정`에 보관되어 있다. 이후 확정 API를 붙일 때 그 흐름을 기준으로 하며, 현재의 임시 API 화면을 최종 화면이라고 간주하지 않는다.

참고: [최신 화면 변경 이력](https://jobdam-wireframe.vercel.app/change-history.html), [API 목록](https://app.notion.com/p/API-423d5c59d5e680358f16e21cb2f5d959).
