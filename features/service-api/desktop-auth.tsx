"use client";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { safeReturnPath } from "./return-path";
import { useState, useRef, useEffect } from "react";
import {
  sendDesktopOtp,
  verifyDesktopOtp,
  registerDesktop,
} from "../auth/desktop-actions";
import { useDesktopApi } from "./desktop-context";
import { useMutation } from "./client";
import { challengeRemaining, type Challenge } from "../auth/contracts";
import { formatOtpTime } from "../senior/otp";
export function DesktopAuth() {
  const ctx = useDesktopApi(),
    router = useRouter(),
    path = usePathname(),
    destination = safeReturnPath(useSearchParams().get("next"), ctx.audience),
    business = ctx.audience === "business",
    join = path.includes("/join") || path.includes("/terms"),
    name = business ? "민간 수요처" : "중개기관";
  const [phone, setPhone] = useState(""),
    [code, setCode] = useState(""),
    [challenge, setChallenge] = useState<Challenge | null>(null),
    [registration, setRegistration] = useState(ctx.registrationPending),
    [contact, setContact] = useState(""),
    [company, setCompany] = useState(""),
    [email, setEmail] = useState(""),
    [terms, setTerms] = useState(false),
    [privacy, setPrivacy] = useState(false),
    [marketing, setMarketing] = useState(false),
    [failures, setFailures] = useState(0);
  const mutation = useMutation(),
    retry = useRef<{ signature: string; key: string } | null>(null);
  const [now, setNow] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const remaining = challenge
    ? challengeRemaining(challenge, now)
    : { valid: 0, resend: Math.max(0, Math.ceil((resendAt - now) / 1000)) };
  useEffect(() => {
    if (!challenge && !resendAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [challenge, resendAt]);
  function sendFailure(error: { message: string; resendAvailableAt?: string }) {
    if (error.resendAvailableAt) {
      setResendAt(Date.parse(error.resendAvailableAt));
      setNow(Date.now());
      setChallenge((current) =>
        current
          ? { ...current, resendAvailableAt: error.resendAvailableAt! }
          : null,
      );
    }
    throw Error(error.message);
  }
  function finish() {
    router.replace(destination);
    router.refresh();
  }
  return (
    <div className="screen desktop auth-desktop">
      <header className="auth-header">
        <strong className="brand">JOB담</strong>
        <small>{name} 서비스</small>
      </header>
      <div className="auth-layout">
        <aside className="auth-aside">
          <p className="eyebrow">JOBDAM / {ctx.audience}</p>
          <h2>
            {business
              ? "경험 있는 인재와 새로운 가능성을."
              : "시니어의 경험을 일자리로."}
          </h2>
          <p>
            {business
              ? "필요한 업무를 함께 할 인재를 살펴보고 중개기관과 고용을 연결하세요."
              : "경험과 수행조건을 이해하고 기관의 상담·배치 판단을 지원합니다."}
          </p>
        </aside>
        <main className="screen-body">
          <h2>
            {name} {registration ? "회원가입" : join ? "회원가입" : "로그인"}
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              mutation.run(async () => {
                if (registration) {
                  if (!terms || !privacy)
                    throw Error("두 가지 필수 약관에 동의해 주세요.");
                  const payload = {
                    name: contact,
                    contactName: contact,
                    ...(business
                      ? { companyName: company }
                      : { organizationName: company }),
                    email: email || null,
                    consents: { terms, privacy, marketing },
                  };
                  const signature = JSON.stringify(payload);
                  if (retry.current?.signature !== signature)
                    retry.current = { signature, key: crypto.randomUUID() };
                  const result = await registerDesktop(ctx.audience, {
                    ...payload,
                    idempotencyKey: retry.current.key,
                  });
                  if (!result.ok) {
                    if (
                      [
                        "SIGNUP_VERIFICATION_INVALIDATED",
                        "VERIFICATION_EXPIRED",
                      ].includes(result.error.code)
                    ) {
                      setRegistration(false);
                      setChallenge(null);
                    }
                    throw Error(result.error.message);
                  }
                  finish();
                  return;
                }
                if (challenge) {
                  const result = await verifyDesktopOtp(ctx.audience, {
                    phoneVerificationId: challenge.phoneVerificationId,
                    code,
                  });
                  if (!result.ok) {
                    if (result.error.code === "OTP_INVALID") {
                      setFailures((n) => n + 1);
                      throw Error(
                        `인증번호가 맞지 않아요. (${failures + 1}/5회)`,
                      );
                    }
                    if (
                      ["OTP_INVALIDATED", "VERIFICATION_EXPIRED"].includes(
                        result.error.code,
                      )
                    ) {
                      setChallenge(null);
                      setCode("");
                      if (
                        failures >= 4 &&
                        result.error.code === "OTP_INVALIDATED"
                      )
                        throw Error(
                          "5회 실패하여 인증번호가 무효화되었습니다. 다시 받아주세요.",
                        );
                    }
                    throw Error(result.error.message);
                  }
                  if (result.data.result === "SIGNED_IN") finish();
                  else {
                    setRegistration(true);
                    setChallenge(null);
                  }
                  return;
                }
                const result = await sendDesktopOtp(ctx.audience, {
                  phone: phone.replace(/\D/g, ""),
                  authType: join ? "SIGNUP" : "LOGIN",
                });
                if (!result.ok) return sendFailure(result.error);
                setChallenge(result.data);
                setResendAt(Date.parse(result.data.resendAvailableAt));
                setNow(Date.now());
                setFailures(0);
              });
            }}
          >
            <fieldset className="choice-field" disabled={mutation.pending}>
              {registration ? (
                <>
                  <label className="field">
                    {business ? "기업·기관명" : "소속 기관명"} (필수)
                    <input
                      maxLength={100}
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      required
                    />
                  </label>
                  <label className="field">
                    담당자 이름 (필수)
                    <input
                      maxLength={50}
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      required
                    />
                  </label>
                  <label className="field">
                    업무 이메일 (선택)
                    <input
                      type="email"
                      maxLength={100}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={terms}
                      onChange={(e) => setTerms(e.target.checked)}
                    />
                    [필수] {name} 서비스 이용약관에 동의합니다
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={privacy}
                      onChange={(e) => setPrivacy(e.target.checked)}
                    />
                    [필수] 개인정보 수집·이용에 동의합니다
                  </label>
                  <details className="terms-detail">
                    <summary>{name} 서비스 이용약관 보기</summary>
                    <p>
                      {business
                        ? "공개에 동의한 업무 프로필을 열람하고 고용 문의를 남길 수 있습니다. 기관에서 실제 고용 연계를 안내합니다."
                        : "소속 기관의 상담·선발·배정 지원 업무를 위해 서비스를 이용합니다. 담당자는 인력과 일자리 정보를 관리하고 배정 제안을 보냅니다."}
                    </p>
                  </details>
                  <details className="terms-detail">
                    <summary>개인정보 수집·이용 내용 보기</summary>
                    <p>
                      {business
                        ? "기업·기관명, 담당자 이름과 인증 연락처는 계정 관리 및 고용 문의 연결에 이용합니다."
                        : "소속 기관, 담당자 이름과 인증 연락처는 기관 회원가입 및 계정 관리에 이용합니다."}
                    </p>
                  </details>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={marketing}
                      onChange={(e) => setMarketing(e.target.checked)}
                    />
                    [선택] 서비스 소식·혜택 안내
                  </label>
                </>
              ) : (
                <>
                  <label className="field">
                    휴대전화 번호
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        setChallenge(null);
                        setResendAt(0);
                        setCode("");
                      }}
                      required
                    />
                  </label>
                  {challenge && (
                    <>
                      <label className="field">
                        인증번호 6자리
                        <input
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          value={code}
                          onChange={(e) =>
                            setCode(e.target.value.replace(/\D/g, ""))
                          }
                          required
                        />
                      </label>
                      <p>
                        {remaining.valid
                          ? "유효시간 " + formatOtpTime(remaining.valid)
                          : "인증 시간이 지났습니다. 다시 받아주세요."}
                      </p>
                      <button
                        type="button"
                        className="button"
                        disabled={mutation.pending || remaining.resend > 0}
                        onClick={() =>
                          mutation.run(async () => {
                            const result = await sendDesktopOtp(ctx.audience, {
                              phone: phone.replace(/\D/g, ""),
                              authType: join ? "SIGNUP" : "LOGIN",
                            });
                            if (!result.ok) return sendFailure(result.error);
                            setChallenge(result.data);
                            setResendAt(
                              Date.parse(result.data.resendAvailableAt),
                            );
                            setNow(Date.now());
                            setCode("");
                            setFailures(0);
                          })
                        }
                      >
                        인증번호 다시 받기
                        {remaining.resend > 0
                          ? ` (${remaining.resend}초 후)`
                          : ""}
                      </button>
                    </>
                  )}
                </>
              )}
              <div className="actions">
                <button
                  className="button primary"
                  disabled={
                    mutation.pending ||
                    (!registration && !challenge && remaining.resend > 0)
                  }
                >
                  {mutation.pending
                    ? "처리 중…"
                    : registration
                      ? "동의하고 가입 완료"
                      : challenge
                        ? "인증번호 확인"
                        : remaining.resend > 0
                          ? `인증번호 받기 (${remaining.resend}초 후)`
                          : "인증번호 받기"}
                </button>
              </div>
              {mutation.message && (
                <p role="alert" className="notice">
                  {mutation.message}
                </p>
              )}
            </fieldset>
          </form>
          <div className="actions">
            <Link
              className="button quiet"
              href={
                "/" +
                ctx.audience +
                (join ? "/login" : "/join") +
                "?next=" +
                encodeURIComponent(destination)
              }
            >
              {join
                ? "로그인으로 돌아가기"
                : "아직 계정이 없으신가요? 회원가입"}
            </Link>
          </div>
        </main>
      </div>
    </div>
  );
}
