import "server-only";
import { beFetch, BeHttpError } from "../../lib/server/be-fetch.ts";
import {
  validAuthPhone,
  type AuthResult,
  type Challenge,
  type Verification,
} from "./contracts.ts";

export const SESSION_COOKIE = "__Host-jobdam_session";
export const SIGNUP_COOKIE = "__Host-jobdam_signup";
export type CookieOptions = {
  httpOnly: true;
  secure: true;
  sameSite: "lax";
  path: "/";
  maxAge?: number;
};
export type AuthCookies = {
  get(name: string): { value: string } | undefined;
  set(name: string, value: string, options: CookieOptions): unknown;
};
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
};
const texts: Record<string, string> = {
  DEV_SIGNUP_PREVIEW:
    "가입 입력을 정상적으로 확인했어요. 테스트 번호이므로 계정은 만들지 않았어요.",
  DEV_ACCOUNT_MISSING:
    "개발용 테스트 계정이 준비되지 않았어요. 담당자에게 확인해 주세요.",
  OTP_INVALID: "인증번호가 맞지 않아요. 다시 확인해 주세요.",
  OTP_INVALIDATED: "인증번호가 만료되었거나 무효화되었어요. 다시 받아주세요.",
  OTP_RESEND_TOO_SOON: "잠시 후 인증번호를 다시 받을 수 있어요.",
  OTP_RATE_LIMITED: "인증번호 요청이 너무 많아요. 잠시 후 다시 시도해 주세요.",
  SMS_DELIVERY_UNAVAILABLE:
    "인증 문자를 발송하지 못했어요. 잠시 후 다시 시도해 주세요.",
  ROLE_CONFLICT:
    "다른 유형으로 가입된 번호예요. 가입한 서비스의 로그인 화면을 이용해 주세요.",
  ACCOUNT_ALREADY_EXISTS:
    "이미 가입한 번호예요. 휴대전화 인증으로 로그인해 주세요.",
  SIGNUP_VERIFICATION_INVALIDATED:
    "가입 인증이 만료되었어요. 휴대전화 번호를 다시 인증해 주세요.",
  IDEMPOTENCY_KEY_CONFLICT:
    "가입 요청이 변경되었어요. 내용을 확인하고 다시 눌러주세요.",
  VALIDATION_FAILED: "입력한 정보와 필수 동의를 확인해 주세요.",
};
function fail<T>(code: string, message: string): AuthResult<T> {
  return { ok: false, error: { code, message } };
}
function failure<T>(error: unknown): AuthResult<T> {
  if (error instanceof BeHttpError) {
    const code = error.code;
    if (code && texts[code])
      return {
        ok: false,
        error: {
          code,
          message: texts[code],
          ...(code === "OTP_RESEND_TOO_SOON" && error.resendAvailableAt
            ? { resendAvailableAt: error.resendAvailableAt }
            : {}),
        },
      };
    if (error.status === 404 || error.status >= 500)
      return fail(
        "AUTH_UNAVAILABLE",
        "로그인 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.",
      );
    if (error.status === 410)
      return fail(
        "VERIFICATION_EXPIRED",
        "인증이 만료되었어요. 휴대전화 번호를 다시 인증해 주세요.",
      );
    if (error.status === 429)
      return fail("OTP_RATE_LIMITED", texts.OTP_RATE_LIMITED);
  }
  return fail(
    "AUTH_UNAVAILABLE",
    "로그인 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.",
  );
}
function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
function token(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= 2048 &&
    !/[\s;,\r\n]/.test(value)
  );
}
function timestamp(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length < 64 &&
    /(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}
export function createSeniorAuth(
  cookies: AuthCookies,
  request: typeof beFetch = beFetch,
  role: "SENIOR" | "ORG_STAFF" | "BUSINESS" = "SENIOR",
) {
  function clearSignup() {
    cookies.set(SIGNUP_COOKIE, "", { ...cookieOptions, maxAge: 0 });
  }
  function establishSession(id: string) {
    cookies.set(SESSION_COOKIE, id, cookieOptions);
    clearSignup();
  }
  async function post(
    path: string,
    body: unknown,
    expectedStatus: number,
    idempotencyKey?: string,
    signupToken?: string,
  ) {
    const response = await request(path, {
      pathBase: "origin",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
        ...(signupToken ? { Cookie: SIGNUP_COOKIE + "=" + signupToken } : {}),
      },
      body: JSON.stringify(body),
    });
    if (response.status !== expectedStatus)
      throw new Error("Unexpected auth response");
    return object(await response.json());
  }
  return {
    async send(input: unknown): Promise<AuthResult<Challenge>> {
      const { phone, authType } = object(input);
      if (typeof phone !== "string" || !validAuthPhone(phone, role))
        return fail("VALIDATION_FAILED", "휴대전화 번호를 확인해 주세요.");
      if (role !== "SENIOR" && !["LOGIN", "SIGNUP"].includes(String(authType)))
        return fail(
          "VALIDATION_FAILED",
          "로그인 또는 가입 화면에서 다시 요청해 주세요.",
        );
      try {
        const data = await post(
          "/v1/auth/otp-challenges",
          { phone, role, ...(role !== "SENIOR" ? { authType } : {}) },
          201,
        );
        if (
          !token(data.phoneVerificationId) ||
          !timestamp(data.expiresAt) ||
          !timestamp(data.resendAvailableAt) ||
          Date.parse(data.expiresAt) <= Date.parse(data.resendAvailableAt)
        )
          throw new Error("Invalid challenge response");
        clearSignup();
        return {
          ok: true,
          data: {
            phoneVerificationId: data.phoneVerificationId,
            expiresAt: data.expiresAt,
            resendAvailableAt: data.resendAvailableAt,
          },
        };
      } catch (error) {
        return failure(error);
      }
    },
    async verify(input: unknown): Promise<AuthResult<Verification>> {
      const { phoneVerificationId, code } = object(input);
      if (
        !token(phoneVerificationId) ||
        typeof code !== "string" ||
        !/^\d{6}$/.test(code)
      )
        return fail(
          "VALIDATION_FAILED",
          "문자로 받은 인증번호 6자리를 입력해 주세요.",
        );
      try {
        const data = await post(
          "/v1/auth/otp-verifications",
          { phoneVerificationId, code },
          200,
        );
        if (
          (data.result === undefined || data.result === "SIGNED_IN") &&
          token(data.sessionId)
        ) {
          establishSession(data.sessionId);
          return {
            ok: true,
            data: {
              result: "SIGNED_IN",
            },
          };
        }
        if (
          data.result === "REGISTRATION_REQUIRED" &&
          token(data.signupToken)
        ) {
          cookies.set(SESSION_COOKIE, "", { ...cookieOptions, maxAge: 0 });
          cookies.set(SIGNUP_COOKIE, data.signupToken, {
            ...cookieOptions,
            maxAge: 86400,
          });
          return { ok: true, data: { result: "REGISTRATION_REQUIRED" } };
        }
        throw new Error("Invalid verification response");
      } catch (error) {
        return failure(error);
      }
    },
    async register(input: unknown): Promise<AuthResult<null>> {
      const data = object(input),
        consents = object(data.consents),
        registrationName = role === "SENIOR" ? data.name : data.contactName;
      if (
        typeof registrationName !== "string" ||
        !registrationName.trim() ||
        registrationName.trim().length > 50 ||
        consents.terms !== true ||
        consents.privacy !== true
      )
        return fail(
          "VALIDATION_FAILED",
          "이름과 두 가지 필수 동의를 확인해 주세요.",
        );
      if (
        typeof data.idempotencyKey !== "string" ||
        !/^[a-zA-Z0-9-]{16,100}$/.test(data.idempotencyKey)
      )
        return fail("VALIDATION_FAILED", "가입 요청을 다시 시도해 주세요.");
      if (role !== "SENIOR") {
        const businessName =
          role === "ORG_STAFF" ? data.organizationName : data.companyName;
        if (
          typeof data.contactName !== "string" ||
          !data.contactName.trim() ||
          data.contactName.trim().length > 50 ||
          typeof businessName !== "string" ||
          !businessName.trim() ||
          businessName.trim().length > 100 ||
          (data.email != null &&
            data.email !== "" &&
            (typeof data.email !== "string" ||
              data.email.length > 100 ||
              !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)))
        )
          return fail(
            "VALIDATION_FAILED",
            "소속 이름·담당자·이메일을 확인해 주세요.",
          );
      }
      const signupToken = cookies.get(SIGNUP_COOKIE)?.value;
      if (!token(signupToken))
        return fail(
          "SIGNUP_VERIFICATION_INVALIDATED",
          texts.SIGNUP_VERIFICATION_INVALIDATED,
        );
      try {
        const result = await post(
          role === "SENIOR"
            ? "/v1/seniors/auth/registrations"
            : role === "ORG_STAFF"
              ? "/v1/org/auth/registrations"
              : "/v1/business/auth/registrations",
          {
            ...(role === "SENIOR"
              ? { name: registrationName.trim() }
              : {
                  contactName: String(data.contactName).trim(),
                  [role === "ORG_STAFF" ? "organizationName" : "companyName"]:
                    String(
                      role === "ORG_STAFF"
                        ? data.organizationName
                        : data.companyName,
                    ).trim(),
                  ...(data.email ? { email: data.email } : {}),
                }),
            consents: {
              terms: true,
              privacy: true,
              ...(role !== "SENIOR"
                ? { marketing: consents.marketing === true }
                : {}),
            },
          },
          201,
          data.idempotencyKey,
          signupToken,
        );
        if (!token(result.sessionId))
          throw new Error("Invalid registration response");
        establishSession(result.sessionId);
        return { ok: true, data: null };
      } catch (error) {
        if (
          error instanceof BeHttpError &&
          (error.status === 410 ||
            error.code === "ROLE_CONFLICT" ||
            error.code === "ACCOUNT_ALREADY_EXISTS")
        )
          clearSignup();
        return failure(error);
      }
    },
    async session(
      expectedRole?: "ORG_STAFF" | "BUSINESS",
    ): Promise<AuthResult<boolean>> {
      const id = cookies.get(SESSION_COOKIE)?.value;
      if (!token(id)) return { ok: true, data: false };
      try {
        const response = await request("/v1/auth/session", {
          pathBase: "origin",
          headers: { Cookie: SESSION_COOKIE + "=" + id },
        });
        if (response.status !== 204)
          throw new Error("Unexpected session response");
        if (expectedRole) {
          try {
            const account = await request(
              expectedRole === "ORG_STAFF" ? "/v1/org/me" : "/v1/business/me",
              {
                pathBase: "origin",
                headers: { Cookie: SESSION_COOKIE + "=" + id },
              },
            );
            if (account.status !== 200)
              throw new Error("Unexpected account response");
          } catch (error) {
            // Another service's valid session is not a login for this service.
            // Preserve its cookie so opening this page does not log it out.
            if (
              error instanceof BeHttpError &&
              [401, 403].includes(error.status)
            )
              return { ok: true, data: false };
            throw error;
          }
        }
        return { ok: true, data: true };
      } catch (error) {
        if (error instanceof BeHttpError && error.status === 401)
          return { ok: true, data: false };
        return failure(error);
      }
    },
    async logout(): Promise<AuthResult<null>> {
      const id = cookies.get(SESSION_COOKIE)?.value;
      if (token(id)) {
        try {
          const response = await request("/v1/auth/session", {
            pathBase: "origin",
            method: "DELETE",
            headers: { Cookie: SESSION_COOKIE + "=" + id },
          });
          if (response.status !== 204)
            throw new Error("Unexpected logout response");
        } catch (error) {
          if (!(error instanceof BeHttpError && error.status === 401))
            return failure(error);
        }
      }
      cookies.set(SESSION_COOKIE, "", { ...cookieOptions, maxAge: 0 });
      clearSignup();
      return { ok: true, data: null };
    },
    clearSignup,
  };
}
