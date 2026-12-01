import "server-only";

export type BeFetchOptions = Omit<
  RequestInit,
  "cache" | "redirect" | "credentials"
> & { pathBase?: "configured" | "origin"; timeoutMs?: number };

export class BeHttpError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly resendAvailableAt?: string;

  constructor(
    status: number,
    info: { code?: string; resendAvailableAt?: string } = {},
  ) {
    super(`BE 요청 실패 (HTTP ${status})`);
    this.name = "BeHttpError";
    this.status = status;
    this.code = info.code;
    this.resendAvailableAt = info.resendAvailableAt;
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
  const {
    pathBase = "configured",
    timeoutMs = 10_000,
    ...fetchOptions
  } = options;
  if (pathBase === "origin" && !path.startsWith("/v1/"))
    throw new Error("호스트 기준 요청은 /v1/ API 경로만 사용할 수 있습니다.");
  const requestBase = pathBase === "origin" ? baseUrl.origin : base;
  const url = new URL(path.slice(1), `${requestBase}/`);
  const basePath =
    pathBase === "origin" ? "/v1/" : `${baseUrl.pathname.replace(/\/+$/, "")}/`;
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

  const timeout = AbortSignal.timeout(
    Math.min(60_000, Math.max(1000, timeoutMs)),
  );
  let response: Response;
  try {
    response = await fetch(url, {
      ...fetchOptions,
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
    // Keep only documented machine codes/timestamps. Never expose upstream
    // messages, field reasons, request bodies, credentials or arbitrary details.
    const allowed = new Set([
      "DEV_SIGNUP_PREVIEW",
      "DEV_ACCOUNT_MISSING",
      "UNAUTHENTICATED",
      "INVALID_JSON",
      "VALIDATION_FAILED",
      "OTP_RESEND_TOO_SOON",
      "OTP_RATE_LIMITED",
      "SMS_DELIVERY_UNAVAILABLE",
      "OTP_INVALID",
      "OTP_INVALIDATED",
      "ACCOUNT_ALREADY_EXISTS",
      "ROLE_CONFLICT",
      "SIGNUP_VERIFICATION_INVALIDATED",
      "IDEMPOTENCY_KEY_CONFLICT",
      "FORBIDDEN",
      "NOT_FOUND",
      "VALIDATION_ERROR",
      "ACTIVE_ASSIGNMENT",
      "INVALID_TRANSITION",
      "OFFER_ALREADY_CLOSED",
      "TALENT_NOT_AVAILABLE",
      "NO_RECEIVING_ORG",
      "CONSENT_REQUIRED",
      "PROFILE_NOT_CREATED",
      "FILE_TOO_LARGE",
      "UNSUPPORTED_FILE_TYPE",
      "FILE_EXPIRED",
      "AI_UNAVAILABLE",
    ]);
    const info: { code?: string; resendAvailableAt?: string } = {};
    const reader = response.body?.getReader();
    if (reader) {
      try {
        const chunks: Uint8Array[] = [];
        let size = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > 16384) break;
          chunks.push(value);
        }
        if (size <= 16384) {
          const bytes = new Uint8Array(size);
          let offset = 0;
          for (const chunk of chunks) {
            bytes.set(chunk, offset);
            offset += chunk.length;
          }
          const body = JSON.parse(new TextDecoder().decode(bytes));
          if (allowed.has(body?.code)) info.code = body.code;
          const at = body?.details?.resendAvailableAt;
          if (
            typeof at === "string" &&
            at.length < 64 &&
            Number.isFinite(Date.parse(at))
          )
            info.resendAvailableAt = new Date(at).toISOString();
        }
      } catch {
        /* Missing/malformed error JSON keeps the status-only error. */
      } finally {
        try {
          await reader.cancel();
        } catch {
          /* Already closed. */
        }
      }
    }
    throw new BeHttpError(response.status, info);
  }
  return response;
}
