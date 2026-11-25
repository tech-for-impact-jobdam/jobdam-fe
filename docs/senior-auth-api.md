# 시니어 로그인 API 연결 안내

2026-11-25 · API 작업 브랜치 `codex/senior-auth-api` · 화면 보관 브랜치 `fix/senior-interview-resume`

## 지금 준비한 범위

시니어 휴대전화 인증번호 발송·재발송, 번호 확인 후 기존 회원/신규 가입 분기, 이름·필수 동의로 가입 완료, 서버의 로그인 쿠키 설정을 준비했다. 기관·민간의 기존 시연 로그인은 변경하지 않았다. 실제 BE는 아직 배포 전이므로, 준비된 코드는 BE 배포 후 실제 문자 발송과 세션을 통합 검증해야 한다.

## 버튼을 누르면 일어나는 일

1. 사용자가 휴대전화 번호를 입력하고 **인증번호 받기**를 누른다.
2. 화면이 Next.js 서버의 `sendSeniorOtp`를 호출한다. 서버는 `beFetch("/v1/auth/otp-challenges")`로 `{ phone, role: "SENIOR" }`를 BE에 보낸다. 시니어는 `authType`을 보내지 않는다.
3. BE가 SOLAPI에 실제 문자 발송을 요청한다. FE는 인증번호 정답을 생성하거나 응답으로 받지 않는다.
4. 발송 접수 성공 응답의 `phoneVerificationId`, `expiresAt`, `resendAvailableAt`을 화면이 보관한다. 만료·재발송 타이머는 서버 시각을 기준으로 계산한다. 재발송이 성공했을 때만 최신 ID와 두 시각을 교체한다.
5. 사용자가 문자로 받은 번호를 입력한다. 화면은 최신 발송 ID와 숫자 6자리 **문자열** `code`를 `verifySeniorOtp`에 보낸다. 앞자리 0을 보존한다.
6. Next.js가 `/v1/auth/otp-verifications`를 호출한다. 결과가 `SIGNED_IN`이면 서버가 로그인 쿠키를 설정한다. `initialProfileCompleted`가 true면 홈, false면 인터뷰로 이동한다.
7. 결과가 `REGISTRATION_REQUIRED`이면 서버가 가입 전용 쿠키를 설정하고, 화면은 이름과 이용약관·개인정보 개별 동의를 받는다. 아직 로그인 계정이 생긴 것은 아니다.
8. 가입 버튼을 누르면 서버가 가입 쿠키의 `signupToken`과 이름·두 동의를 `/v1/auth/registrations/seniors`로 보낸다. 같은 입력으로 재시도할 때는 같은 `Idempotency-Key`를 유지하고, 입력을 바꾸면 새 키를 쓴다. 자동 재전송은 하지 않는다.
9. 가입 성공 시 로그인 쿠키를 설정하고 가입 쿠키를 삭제한다. 화면은 최초 인터뷰로 이동한다.

## API 키와 로그인 증명의 차이

- `DEV_API_KEY`: 로컬 Next.js 서버가 공용 개발 BE에 접근할 때 쓰는 팀 개발용 키. 기존 `beFetch`가 서버에서 헤더에 붙인다. 사용자 로그인 여부를 증명하지 않는다.
- `signupToken`: 번호 인증 후 신규 가입을 마무리하는 24시간·1회용 증명. 브라우저 JavaScript에 전달하지 않는다.
- `sessionId`: BE가 로그인 성공 시 발급하는 증명. 브라우저 JavaScript나 localStorage에 저장하지 않는다.

Next.js가 `__Host-jobdam_signup` 및 `__Host-jobdam_session`을 HttpOnly·Secure·SameSite=Lax·Path=/ 쿠키로 설정한다. Domain은 지정하지 않는다. 가입 쿠키는 24시간으로 설정한다. 세션 유효기간은 명세에 없으므로 임의의 장기 유효기간을 만들지 않고 브라우저 세션 쿠키로 설정했다. 실제 만료·갱신 정책은 BE와 추가 확인해야 한다. localhost에서의 Secure 쿠키 설정·새로고침 유지도 별도 가상 BE 검증으로 확인한다.

## 로컬에서 켜는 방법

`.env.local`에 기존 주소와 키를 보존한 채 다음 설정을 둔다.

```ini
SENIOR_AUTH_MODE=api
```

- `api`: 실제 BE 호출을 시도하는 시니어 인증 화면. BE가 없거나 실패하면 오류를 안내한다. 정해진 가짜 번호를 입력했다고 성공시키지 않는다.
- `demo` 또는 미설정: 기존 화면 시연 방식. API를 자동 호출하지 않는다.

이 변수도 서버 전용이다. 변경 후 개발 서버를 다시 시작하거나 Next.js의 환경변수 재로딩을 확인한다. `.env.example`은 기존 배포 시연을 유지하기 위해 demo를 기본으로 둔다. 배포 환경에서 api로 전환하려면 workflow→배포 스크립트→Compose까지 변수 전달이 필요하다. 로컬 `.env.local` 수정만으로 Dev 서버가 바뀌지는 않는다.

`BE_BASE_URL`에는 이미 `/api`가 있으므로 코드에서는 `/v1/auth/...`만 붙인다. API 키는 기존 `.env.local`의 `DEV_API_KEY`를 사용하고 화면이나 `NEXT_PUBLIC_` 변수에 넣지 않는다. 로컬 BE 가상 검증은 HTTP 주소와 빈 API 키를 사용하며 실제 문자나 외부 호출은 하지 않는다.

## 파일별 역할

| 파일                                | 역할                                                      |
| ----------------------------------- | --------------------------------------------------------- |
| `features/senior/login.tsx`         | API 인증 화면, 입력·타이머·오류·다음 화면 분기            |
| `features/senior/demo-login.tsx`    | 기존 가상 인증 화면 보존                                  |
| `features/auth/senior-actions.ts`   | 화면에서 호출하는 서버 함수, api 모드 확인                |
| `features/auth/senior-service.ts`   | 요청·응답 검증, beFetch 호출, 쿠키 설정, 안전한 오류 반환 |
| `features/auth/senior-boundary.tsx` | 요청 쿠키를 읽고 로그인 화면 이동에 필요한 상태만 전달    |
| `lib/server/be-fetch.ts`            | BE 주소·개발 API 키·타임아웃 등 공통 요청 처리            |
| `tests/senior-auth.test.mjs`        | 외부 호출 없는 인증 계약·쿠키·실패·재시도 검증            |

기존 beFetch는 실패 본문을 버렸지만, 인증에서 잘못된 번호·만료·발송 제한을 구분하려면 기계용 오류 코드가 필요하다. 이번에는 알려진 코드와 유효한 재발송 시각만 제한적으로 읽도록 확장했다. 서버 메시지·필드 오류의 원문·비밀값 등 임의 본문은 전달하지 않고, 읽는 크기도 제한한다.

## 아직 완료됐다고 보면 안 되는 부분

- BE 실제 배포 후 문자 발송, 실제 가입 및 서버 세션을 확인해야 한다. 명세와 같은 경로·필드가 배포된다는 조건에서 연결되는 것이며, 배포만으로 통합 검증까지 자동 완료되는 것은 아니다.
- 일부 오류 코드·세부 필드는 명세상 제안 단계다. 확정된 명세가 다르면 수정해야 한다.
- 로그인된 사용자 조회, 세션의 실제 유효성 검증·만료·갱신, BE 세션 종료 API는 아직 제공된 명세에 없다. 현재 쿠키 존재 여부는 시연 페이지 이동에만 쓰며 실제 사용자 권한의 검증을 대체하지 않는다. 앞으로의 보호된 BE 요청에서는 서버가 세션을 확인하도록 연결해야 한다.
- 시니어 프로필 조회·저장 API는 이번 작업 범위 밖이다. 로그인 응답에는 이름·기존 답변이 없어 이를 불러올 수 없다. 기존 회원의 저장된 프로필·답변을 복원하려면 해당 API가 필요하다. 지금은 서버가 주는 최초 작성 여부로 이동할 화면만 정한다.
- API 모드의 임시 화면 데이터는 `jobdam:api:senior-webapp:v1`에 별도로 둔다. 로그인 성공 시 초기화하고, 기존 demo 데이터 및 기관 시연 저장소를 가져오지 않는다. 이 캐시는 인증 증명이 아니다.
- 새로고침 후 가입 증명은 유지되지만, 작성하던 가입 입력과 메모리의 재시도 키까지 복원하는 기능은 없다.

## 명세 출처

- [인증 흐름 개요](https://app.notion.com/p/API-423d5c59d5e680358f16e21cb2f5d959)
- [인증번호 발송](https://app.notion.com/p/api-v1-auth-otp-challenges-ff7d5c59d5e68216920a81469ccdd6cf)
- [인증번호 확인](https://app.notion.com/p/api-v1-auth-otp-verifications-2efd5c59d5e68381b56f81030c6b984e)
- [시니어 가입](https://app.notion.com/p/api-v1-auth-registrations-seniors-331d5c59d5e6820091b381c0d86ec3b4)

개발 서버가 서버 함수의 인수를 자동 출력하는 기본 동작을 확인하여 `logging.serverFunctions=false`로 설정했다. 휴대전화·인증번호·가입 입력이 개발 터미널에 자동 기록되지 않도록 한다.
