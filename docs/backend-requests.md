# FE 서버에서 BE 호출하기

`lib/server/be-fetch.ts`의 `beFetch`를 사용한다. 이 모듈은 `server-only`로 보호하므로 Client Component에서 직접 가져오면 Next.js 빌드가 실패한다. 공통 함수 자체에는 `"use server"`를 붙이지 않는다. 브라우저가 호출하는 Server Action이 필요할 때는 기능별 Action 안에서 이 함수를 사용하고 사용자 권한을 확인한다.

## 환경별 연결

| 환경 | BE_BASE_URL | DEV_API_KEY |
|---|---|---|
| 개발자 PC의 Next.js | `https://jobdam-api-dev.duckdns.org/api` | 필요. `X-Dev-Api-Key` 헤더로 전송 |
| EC2의 Next.js | `http://backend:4000/api` | 불필요. 헤더를 보내지 않음 |

Dev 주소는 `jobdam-infra/compose.dev.yaml`이 실행 시 주입한다. 두 값은 `NEXT_PUBLIC_` 변수나 `next.config`의 `env` 설정에 넣지 않는다. 이미지 빌드에는 키가 필요 없고 `.dockerignore`가 `.env*`를 제외한다. 요청 시 환경변수를 읽으므로 같은 이미지를 환경별 설정으로 실행할 수 있다.

현재 함수는 위 두 BE 주소만 허용한다. 다른 BE 환경을 추가하려면 허용 주소와 환경 안내를 함께 수정한다. 문자열만 바꿔 임의 서버로 개발용 키를 전송하지 않도록 한 제한이다.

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

호출은 기본 10초 제한, `cache: "no-store"`, `redirect: "error"`를 사용한다. 호출자가 `signal`을 전달하면 취소 신호도 함께 적용한다. 리다이렉트로 키가 다른 서버에 전달되지 않으며 호출자가 준 `X-Dev-Api-Key`는 서버 설정으로 대체하거나 내부 요청에서 제거한다. HTTP 오류는 상태 코드가 있는 `BeHttpError`로 전달하고 upstream 응답 본문이나 비밀값은 오류 메시지에 포함하지 않는다. 성공한 응답 내용은 각 기능에서 스키마 검증 후 사용한다.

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
