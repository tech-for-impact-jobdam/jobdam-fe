export type AuthMode = "demo" | "api";
export type Challenge = {
  phoneVerificationId: string;
  expiresAt: string;
  resendAvailableAt: string;
};
export type Verification =
  { result: "SIGNED_IN" } | { result: "REGISTRATION_REQUIRED" };
export type AuthResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: {
        code: string;
        message: string;
        resendAvailableAt?: string;
      };
    };
export function challengeRemaining(challenge: Challenge, now: number) {
  return {
    valid: Math.max(
      0,
      Math.ceil((Date.parse(challenge.expiresAt) - now) / 1000),
    ),
    resend: Math.max(
      0,
      Math.ceil((Date.parse(challenge.resendAvailableAt) - now) / 1000),
    ),
  };
}

export function validSeniorPhone(phone: string, allowTestPhones = false) {
  return (
    /^010\d{8}$/.test(phone) ||
    (allowTestPhones && validAuthPhone(phone, "SENIOR"))
  );
}

/** Only team-reserved login/signup-preview ranges are accepted besides 010. BE still verifies the account and OTP. */
export function validAuthPhone(
  phone: string,
  role: "SENIOR" | "ORG_STAFF" | "BUSINESS",
) {
  const prefix = { SENIOR: "1", ORG_STAFF: "2", BUSINESS: "3" }[role];
  return (
    /^010\d{8}$/.test(phone) ||
    new RegExp(`^0000000${prefix}[01]0[0-9]$`).test(phone)
  );
}
