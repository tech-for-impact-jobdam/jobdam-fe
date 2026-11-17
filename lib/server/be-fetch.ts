import "server-only";

export type BeFetchOptions = Omit<
  RequestInit,
  "cache" | "redirect" | "credentials"
>;

export class BeHttpError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`BE 요청 실패 (HTTP ${status})`);
    this.name = "BeHttpError";
    this.status = status;
  }
}

/** Call from a request-time Server Component, Server Action or Route Handler. */
export async function beFetch(
  path: string,
  options: BeFetchOptions = {},
): Promise<Response> {
  // Read at request time, so the same image can use different runtime settings.
  const base = process.env.BE_BASE_URL?.replace(/\/+$/, "");
  let baseUrl: URL;
  try {
    if (!base || /[\\\s]/.test(base)) throw new Error();
    baseUrl = new URL(base);
    if (
      !["http:", "https:"].includes(baseUrl.protocol) ||
      baseUrl.username ||
      baseUrl.password ||
      baseUrl.search ||
      baseUrl.hash
    )
      throw new Error();
  } catch {
    throw new Error(
      "BE_BASE_URL에 인증정보·쿼리·fragment 없는 HTTP(S) 주소를 설정하세요.",
    );
  }

  if (!path.startsWith("/") || path.startsWith("//") || /[\\\s#]/.test(path)) {
    throw new Error(
      "BE 요청은 /health처럼 /로 시작하는 상대 경로를 사용하세요.",
    );
  }
  const url = new URL(path.slice(1), `${base}/`);
  const basePath = `${baseUrl.pathname.replace(/\/+$/, "")}/`;
  if (url.origin !== baseUrl.origin || !url.pathname.startsWith(basePath)) {
    throw new Error("BE 요청 경로가 설정된 기본 경로를 벗어났습니다.");
  }

  const headers = new Headers(options.headers);
  // Runtime configuration selects authentication independently of NODE_ENV.
  headers.delete("X-Dev-Api-Key");
  const key = process.env.DEV_API_KEY;
  if (key) {
    if (baseUrl.protocol !== "https:") {
      throw new Error("개발용 API 키를 전송할 BE_BASE_URL은 HTTPS여야 합니다.");
    }
    if (!/^[0-9a-f]{64}$/.test(key)) {
      throw new Error("DEV_API_KEY는 64자리 소문자 16진수여야 합니다.");
    }
    headers.set("X-Dev-Api-Key", key);
  }

  const timeout = AbortSignal.timeout(10_000);
  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      signal: options.signal
        ? AbortSignal.any([options.signal, timeout])
        : timeout,
      cache: "no-store",
      redirect: "error",
      credentials: "omit",
    });
  } catch {
    // Do not expose URLs, headers or upstream error bodies in a client response.
    throw new Error(
      "BE에 연결하지 못했습니다. 연결 상태와 서버 설정을 확인하세요.",
    );
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new BeHttpError(response.status);
  }
  return response;
}
