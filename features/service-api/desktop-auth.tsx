"use client";
import Link from "next/link";
import { DesktopTerms } from "../auth/desktop-terms";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { safeReturnPath } from "./return-path";
import { useState, useRef, useEffect } from "react";
import {
  sendDesktopOtp,
  verifyDesktopOtp,
  registerDesktop,
} from "../auth/desktop-actions";
import { useDesktopApi, useDesktopSignupDraft } from "./desktop-context";
import { useMutation } from "./client";
import { challengeRemaining, type Challenge } from "../auth/contracts";
import { formatOtpTime } from "../senior/otp";
export function DesktopAuth() {
  const { draft, setDraft } = useDesktopSignupDraft();
  const ctx = useDesktopApi(),
    router = useRouter(),
    path = usePathname(),
    destination = safeReturnPath(useSearchParams().get("next"), ctx.audience),
    business = ctx.audience === "business",
    join = path.includes("/join") || path.includes("/terms"),
    termsPage = path.includes("/terms"),
    name = business ? "민간 수요처" : "중개기관";
  const [phone, setPhone] = useState(join ? draft.phone : ""),
    [code, setCode] = useState(""),
    [challenge, setChallenge] = useState<Challenge | null>(null),
    [registrationReady, setRegistration] = useState(draft.verified),
    [contact, setContact] = useState(draft.contact),
    [company, setCompany] = useState(draft.company),
    [email, setEmail] = useState(draft.email),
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
  const registration = join && registrationReady;
  const missingBasic = termsPage && (!company.trim() || !contact.trim());
  function rememberSignup(verified = registration) {
    setDraft({ company, contact, email, phone, verified });
  }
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
    setDraft({
      company: "",
      contact: "",
      email: "",
      phone: "",
      verified: false,
    });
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
          <p className="eyebrow">
            JOBDAM / {business ? "BUSINESS" : "PARTNER"}
          </p>
          <h2>
            {business ? (
              <>
                경험 있는 인재와
                <br />
                새로운 가능성을.
              </>
            ) : (
              "중개기관"
            )}
          </h2>
          {business && (
            <p>
              필요한 업무를 함께 할 인재를 살펴보고 중개기관과 고용을
              연결하세요.
            </p>
          )}
          {business && (
            <div className="auth-aside-steps">
              <span>01　공개 인재 탐색</span>
              <span>02　업무 역량 살펴보기</span>
              <span>03　기관에 고용 문의</span>
            </div>
          )}
        </aside>
        <main className="screen-body">
          <h2>
            {name} {termsPage ? "약관 동의" : join ? "회원가입" : "로그인"}
          </h2>
          <p className="muted">
            {termsPage
              ? "필수 항목을 확인하면 가입을 마칠 수 있습니다."
              : join
                ? `${name} 계정에 필요한 기본정보를 입력해 주세요.`
                : business
                  ? "공개 인재를 탐색하고 담당 기관과 연결하세요."
                  : "담당 시니어와 일자리 연결을 한곳에서 관리하세요."}
          </p>
          {join && (
            <div className="stepper">
              <span className={!termsPage ? "on" : ""}>1. 기본정보</span>
              <span className={termsPage ? "on" : ""}>2. 약관 동의</span>
            </div>
          )}
          {missingBasic ? (
            <div role="alert" className="notice">
              <p>
                가입 기본정보를 확인할 수 없습니다. 기본정보를 다시 입력해
                주세요.
              </p>
              <Link
                className="button"
                href={`/${ctx.audience}/join?next=${encodeURIComponent(destination)}`}
              >
                기본정보 입력으로
              </Link>
            </div>
          ) : (
            <form
              noValidate
              className="auth-methods"
              onSubmit={(e) => {
                e.preventDefault();
                if (!e.currentTarget.checkValidity()) {
                  const invalid =
                    e.currentTarget.querySelector<HTMLInputElement>(
                      "input:invalid",
                    );
                  mutation.setMessage(
                    invalid?.validationMessage ||
                      "필수 입력 항목을 확인해 주세요.",
                  );
                  invalid?.focus();
                  return;
                }
                mutation.run(async () => {
                  if (registration && !termsPage) {
                    if (!company.trim() || !contact.trim())
                      throw Error("소속과 담당자 이름을 입력해 주세요.");
                    rememberSignup(true);
                    router.push(
                      "/" +
                        ctx.audience +
                        "/terms?next=" +
                        encodeURIComponent(destination),
                    );
                    return;
                  }
                  if (registration && termsPage) {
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
                        setDraft((old) => ({ ...old, verified: false }));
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
                      rememberSignup(true);
                      setChallenge(null);
                      if (!join)
                        router.push(
                          "/" +
                            ctx.audience +
                            "/join?next=" +
                            encodeURIComponent(destination),
                        );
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
              <fieldset className="auth-fields" disabled={mutation.pending}>
                {termsPage && registration ? (
                  <>
                    <section className="box">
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
                      <DesktopTerms business={business} />
                    </section>
                    <section className="box">
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={marketing}
                          onChange={(e) => setMarketing(e.target.checked)}
                        />
                        [선택] 서비스 소식·혜택 안내
                      </label>
                      <small>
                        선택 항목에 동의하지 않아도 서비스를 이용할 수 있어요.
                      </small>
                    </section>
                  </>
                ) : (
                  <>
                    {join && (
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
                      </>
                    )}
                    <label className="field">
                      휴대전화 번호
                      <input
                        type="tel"
                        readOnly={
                          registration &&
                          draft.verified &&
                          !!draft.phone &&
                          phone === draft.phone
                        }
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
                    {registration && <p className="pill">본인 인증 완료</p>}
                    {challenge && !registration && (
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
                              const result = await sendDesktopOtp(
                                ctx.audience,
                                {
                                  phone: phone.replace(/\D/g, ""),
                                  authType: join ? "SIGNUP" : "LOGIN",
                                },
                              );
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
                    style={!registration ? { width: "100%" } : undefined}
                    disabled={
                      mutation.pending ||
                      (!registration && !challenge && remaining.resend > 0)
                    }
                  >
                    {mutation.pending
                      ? "처리 중…"
                      : registration
                        ? termsPage
                          ? "동의하고 가입 완료"
                          : "다음 · 약관 확인"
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
          )}
          <div className="actions">
            <Link
              className="button quiet"
              href={
                "/" +
                ctx.audience +
                (termsPage ? "/join" : join ? "/login" : "/join") +
                "?next=" +
                encodeURIComponent(destination)
              }
            >
              {termsPage
                ? "이전 · 기본정보 수정"
                : join
                  ? "로그인으로 돌아가기"
                  : "아직 계정이 없으신가요? 회원가입"}
            </Link>
          </div>
        </main>
      </div>
    </div>
  );
}
