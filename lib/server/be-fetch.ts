import "server-only";

const PUBLIC_BE = "https://jobdam-api-dev.duckdns.org/api";
const INTERNAL_BE = "http://backend:4000/api";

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
  if (base !== PUBLIC_BE && base !== INTERNAL_BE) {
    throw new Error("BE_BASE_URL에 공용 Dev API 또는 Docker 내부 BE 주소를 설정하세요.");
  }

  if (!path.startsWith("/") || path.startsWith("//") || /[\\\s#]/.test(path)) {
    throw new Error("BE 요청은 /health처럼 /로 시작하는 상대 경로를 사용하세요.");
  }
  const url = new URL(path.slice(1), `${base}/`);
  const baseUrl = new URL(base);
  if (url.origin !== baseUrl.origin || !url.pathname.startsWith(`${baseUrl.pathname}/`)) {
    throw new Error("BE 요청 경로가 /api 범위를 벗어났습니다.");
  }

  const headers = new Headers(options.headers);
  // Callers cannot override the infrastructure key or forward one internally.
  headers.delete("X-Dev-Api-Key");
  if (base === PUBLIC_BE) {
    const key = process.env.DEV_API_KEY;
    if (!key || !/^[0-9a-f]{64}$/.test(key)) {
      throw new Error("공용 Dev BE 호출에는 서버 환경변수 DEV_API_KEY가 필요합니다.");
    }
    headers.set("X-Dev-Api-Key", key);
  }

  const timeout = AbortSignal.timeout(10_000);
  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      signal: options.signal ? AbortSignal.any([options.signal, timeout]) : timeout,
      cache: "no-store",
      redirect: "error",
      credentials: "omit",
    });
  } catch {
    // Do not expose URLs, headers or upstream error bodies in a client response.
    throw new Error("BE에 연결하지 못했습니다. 연결 상태와 서버 설정을 확인하세요.");
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new BeHttpError(response.status);
  }
  return response;
}
