# FE 서버에서 BE 호출하기

`lib/server/be-fetch.ts`의 `beFetch`를 사용한다. 이 모듈은 `server-only`로 보호하므로 Client Component에서 직접 가져오면 Next.js 빌드가 실패한다. 공통 함수 자체에는 `"use server"`를 붙이지 않는다. 브라우저가 호출하는 Server Action이 필요할 때는 기능별 Action 안에서 이 함수를 사용하고 사용자 권한을 확인한다.

## 환경별 연결

| 환경                                     | BE_BASE_URL                                             | DEV_API_KEY                             |
| ---------------------------------------- | ------------------------------------------------------- | --------------------------------------- |
| 로컬 `pnpm dev` (`NODE_ENV=development`) | `.env.local`의 `https://jobdam-api-dev.duckdns.org/api` | 필수. `X-Dev-Api-Key` 헤더로 전송       |
| EC2의 Next.js (`NODE_ENV=production`)    | GitHub Secret의 `http://backend:4000/api`               | 설정하지 않음. 내부 통신에는 키 불필요  |
| 로컬 `pnpm build` / `pnpm start`         | `.env.local`의 `https://jobdam-api-dev.duckdns.org/api` | 필수. production 모드에서도 헤더로 전송 |

Dev 주소는 FE 레포의 Actions Secret `BE_BASE_URL`에 저장한다. FE workflow가 이 값을 EC2의 `deploy-fe.sh`에 전달하면 Compose가 컨테이너 실행 환경변수로 주입한다. 성공한 설정은 EC2의 `/opt/jobdam/.frontend.env`에 보관하므로 BE·infra 재배포와 인증서 갱신에서도 유지된다. 배포 실패 시 FE 이미지와 주소를 함께 복원한다. Secret 변경은 다음 FE 배포 때 반영된다.

함수 안에는 PUBLIC_BE·INTERNAL_BE 주소 상수를 두지 않고 `BE_BASE_URL` 하나를 읽는다. HTTP(S) URL 형식과 기본 경로 범위만 검사하므로 서버 주소나 경로가 바뀌어도 환경변수만 바꾸면 된다. 주소에는 계정·비밀번호·쿼리·fragment를 넣지 않는다. `DEV_API_KEY`에 값이 있으면 실행 모드와 관계없이 키를 전송하며 HTTPS 주소와 64자리 소문자 16진수 키를 요구한다. 키가 없거나 빈 문자열이면 헤더를 보내지 않는다. 공개 API 주소에서 키를 빠뜨리면 Nginx가 401로 거절한다.

두 값은 `NEXT_PUBLIC_` 변수나 `next.config`의 `env` 설정에 넣지 않는다. 이미지 빌드에는 주소와 키가 필요 없고 `.dockerignore`가 `.env*`를 제외한다. 서버에서 요청 시 값을 읽는다.

공용 Dev라는 배포 환경 이름과 Next.js의 development 모드는 다르다. EC2와 로컬 `pnpm start`는 모두 production 모드지만, API 키 전송은 `NODE_ENV`가 아닌 `DEV_API_KEY` 설정 여부로 결정한다. 로컬 `.env.local`은 `pnpm dev`와 `pnpm build` / `pnpm start` 모두에서 사용된다. `NODE_ENV`를 임의로 `dev`나 `staging`으로 설정하지 않는다.

## 환경이나 변수가 늘어날 때

현재 Dev 하나는 FE 레포의 `Settings → Secrets and variables → Actions`에 있는 Repository Secret을 사용한다. 추후 Dev·Staging·Production을 나누면 GitHub의 `Settings → Environments`에 각 환경을 만들고 같은 이름의 `BE_BASE_URL` Secret에 환경별 값을 저장할 수 있다. workflow의 배포 job에 `environment: dev` 또는 해당 환경 이름을 지정하면 선택된 환경의 Secret을 사용한다. 환경별 EC2·ECR·AWS 권한도 함께 분리해야 하며 현재는 Dev 배포만 구성되어 있다.

새 변수 이름을 추가할 때는 로컬 `.env.example`·`.env.local`, GitHub Secret, workflow 전달, EC2 배포 스크립트·Compose 주입, 서버 코드의 `process.env.변수명`을 함께 연결한다. GitHub에 Secret만 생성한다고 컨테이너에 자동으로 생기지는 않는다. 비밀이 아닌 설정은 GitHub Variables로 관리해도 되며 현재 주소는 요청대로 Secret을 사용한다.

[GitHub 환경별 Secret 공식 안내](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets)

## Windows 로컬 설정

AWS 조회 권한이 있다면 FE 저장소에서 실행한다. 키는 출력하지 않고 `.env.local`에 저장한다. 기본 프로필은 `jobdam`이며 `-Profile <프로필명>`으로 바꿀 수 있다. 기존 파일의 다른 변수는 보존한다.

```powershell
./scripts/setup-local-env.ps1
pnpm dev
```

AWS 권한이 없는 팀원은 다음처럼 예시 파일을 복사한 뒤 전달받은 키를 `DEV_API_KEY` 값에 넣는다. 이미 `.env.local`이 있다면 복사로 덮어쓰지 말고 필요한 두 항목만 편집한다.

```powershell
Copy-Item .env.example .env.local
```

`.env.local`은 Git에서 제외된다. 팀에는 값이 비어 있는 `.env.example`만 공유한다. 변경 후 개발 서버를 다시 시작한다.

## 호출 예시

Server Component에서 요청 시점에 실행하는 예시다. 현재 프로젝트는 Cache Components를 사용하므로 이 컴포넌트를 페이지의 `Suspense` 아래에 둔다. `connection()`은 빌드 중 실제 BE를 호출하지 않고 요청 시 환경변수를 사용하도록 한다.

```tsx
import { connection } from "next/server";
import { beFetch } from "@/lib/server/be-fetch";

export async function BackendStatus() {
  await connection();
  const response = await beFetch("/health");
  const health = await response.json();
  return <p>{health.status}</p>;
}
```

`beFetch("/health")`는 설정된 주소 뒤에 `/health`를 붙인다. `/api/health`를 넘기면 `/api/api/health`가 되므로 `/api`는 반복하지 않는다. JSON 변경 요청은 다음처럼 작성한다.

```ts
const response = await beFetch("/users", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "예시" }),
});
```

위 `/users`는 사용법 예시이며 아직 구현된 BE API가 아니다. 인증이 필요한 API는 검증한 사용자 토큰을 명시적으로 `Authorization` 등에 넣는다. 이 함수는 브라우저의 쿠키·헤더를 자동 전달하지 않는다.

호출은 기본 10초 제한, `cache: "no-store"`, `redirect: "error"`를 사용한다. 호출자가 `signal`을 전달하면 취소 신호도 함께 적용한다. 리다이렉트로 키가 다른 서버에 전달되지 않으며 호출자가 준 `X-Dev-Api-Key`는 항상 제거한 뒤 서버의 `DEV_API_KEY`에 값이 있을 때만 그 값으로 설정한다. HTTP 오류는 상태 코드가 있는 `BeHttpError`로 전달한다. 인증에서 필요한 알려진 오류 코드와 유효한 재발송 시각만 최대 16KB 안에서 읽고, upstream 메시지·임의 응답 본문·비밀값은 오류 메시지에 포함하지 않는다. 성공한 응답 내용은 각 기능에서 스키마 검증 후 사용한다.

## 연결 확인

`GET /health/backend`는 Next.js 서버가 공통 함수를 이용해 BE의 고정된 `/api/health`만 호출한다. 임의 경로나 URL을 전달받는 프록시가 아니며 DB 쿼리를 검사하지 않는다.

```powershell
Invoke-RestMethod http://localhost:3000/health/backend
Invoke-RestMethod https://jobdam-dev.duckdns.org/health/backend
```

정상이면 `{"status":"ok","service":"jobdam-fe","backend":"ok"}`가 반환된다. 실패하면 비밀값·내부 주소를 노출하지 않는 503 응답을 준다. 이 공개 상태 확인 경로가 개발용 API 키나 사용자 인증을 대신하지는 않는다.

서버 전용 보호는 이 모듈의 클라이언트 import를 막는 기능이다. 개발자가 다른 파일에서 직접 `fetch`를 작성하는 행위 전체를 차단하는 것은 아니므로 BE 요청은 이 함수로 통일한다. 브라우저는 기능별 Server Action·Route Handler만 호출하도록 구현한다.

## 검증

```powershell
pnpm test
pnpm lint
pnpm test:server-only
pnpm build
```

단위 테스트는 외부 키 전달·내부 키 제거·잘못된 경로·오류 응답의 비밀값 비노출을 확인한다. `test:server-only`는 임시 Client Component를 만들어 Next.js가 실제로 빌드를 거부하는지 확인하고 파일을 제거한다. Docker 빌드에서도 이 검사 후 정상 빌드를 수행한다.

- [Next.js 서버·클라이언트 경계](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [Next.js 환경변수](https://nextjs.org/docs/app/guides/environment-variables)
