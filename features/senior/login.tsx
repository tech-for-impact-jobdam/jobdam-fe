"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { useSeniorAuth } from "../auth/senior-context";
import {
  registerSenior,
  resetSeniorSignup,
  sendSeniorOtp,
  verifySeniorOtp,
} from "../auth/senior-actions";
import {
  validSeniorPhone,
  challengeRemaining,
  type AuthResult,
  type Challenge,
} from "../auth/contracts";
import { DemoLogin } from "./demo-login";
import { formatOtpTime } from "./otp";
import { emptyData, useSenior } from "./store";
import { PrivacyConsent, ServiceTerms } from "./policies";
import s from "./senior.module.css";
export function Login() {
  return useSeniorAuth().mode === "api" ? <ApiLogin /> : <DemoLogin />;
}
function ApiLogin() {
  const auth = useSeniorAuth(),
    store = useSenior(),
    router = useRouter();
  const [phone, setPhone] = useState(""),
    [code, setCode] = useState(""),
    [name, setName] = useState("");
  const [terms, setTerms] = useState(false),
    [privacy, setPrivacy] = useState(false);
  const [registration, setRegistration] = useState(auth.registrationPending);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [resendAt, setResendAt] = useState(0),
    [now, setNow] = useState(0);
  const [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [tries, setTries] = useState(0);
  const [pending, startTransition] = useTransition();
  const busy = useRef(false);
  const submission = useRef<{ payload: string; key: string } | null>(null);
  const remaining = challenge
    ? challengeRemaining(challenge, now)
    : { valid: 0, resend: Math.max(0, Math.ceil((resendAt - now) / 1000)) };
  useEffect(() => {
    if (!challenge && !resendAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [challenge, resendAt]);
  function perform(work: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setError("");
    setNotice("");
    startTransition(async () => {
      try {
        await work();
      } catch {
        setError("요청 결과를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.");
      } finally {
        busy.current = false;
      }
    });
  }
  function showFailure<T>(result: AuthResult<T>) {
    if (result.ok) return false;
    setError(result.error.message);
    if (result.error.resendAvailableAt) {
      const at = Date.parse(result.error.resendAvailableAt);
      setNow(Date.now());
      setResendAt(at);
      if (challenge)
        setChallenge({
          ...challenge,
          resendAvailableAt: result.error.resendAvailableAt,
        });
    }
    return true;
  }
  function enter(registered = false) {
    const at = new Date().toISOString();
    // This cache is isolated from demo accounts. It is not proof of login and
    // will be replaced with server profile data when that API is available.
    store.save({
      ...emptyData,
      phone,
      answers: { phone, ...(registered ? { name: name.trim() } : {}) },
      signedIn: true,
      interviewSaved: false,
      ...(registered
        ? {
            termsAt: at,
            privacyAt: at,
            consentHistory: [
              { subject: "필수 이용약관", value: "동의", at },
              { subject: "필수 개인정보 이용", value: "동의", at },
            ],
          }
        : {}),
    });
    router.replace(registered ? "/senior/interview" : "/senior/home");
    router.refresh();
  }
  function send() {
    if (!validSeniorPhone(phone, auth.allowTestPhones)) {
      setError("휴대전화 번호를 확인해 주세요.");
      return;
    }
    const nextAt = challenge
      ? Date.parse(challenge.resendAvailableAt)
      : resendAt;
    if (Date.now() < nextAt) {
      setError("잠시 후 인증번호를 다시 받을 수 있어요.");
      return;
    }
    perform(async () => {
      const result = await sendSeniorOtp({ phone });
      if (showFailure(result) || !result.ok) return;
      setChallenge(result.data);
      setResendAt(Date.parse(result.data.resendAvailableAt));
      setNow(Date.now());
      setCode("");
      setTries(0);
      submission.current = null;
      setNotice(
        auth.allowTestPhones && phone.startsWith("000")
          ? "테스트 인증 요청을 만들었어요. 팀 안내의 인증번호를 입력해 주세요."
          : "인증번호 발송을 요청했어요. 도착한 문자를 확인해 주세요.",
      );
    });
  }
  function verify() {
    if (!challenge || Date.now() >= Date.parse(challenge.expiresAt)) {
      setError("인증 시간이 지났어요. 인증번호를 다시 받아주세요.");
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      setError("인증번호 6자리를 입력해 주세요.");
      return;
    }
    perform(async () => {
      const result = await verifySeniorOtp({
        phoneVerificationId: challenge.phoneVerificationId,
        code,
      });
      if (!result.ok) {
        showFailure(result);
        if (result.error.code === "OTP_INVALID") {
          const count = tries + 1;
          setTries(count);
          setError("인증번호가 맞지 않아요. (" + count + "/5회)");
        }
        if (
          ["OTP_INVALIDATED", "VERIFICATION_EXPIRED"].includes(
            result.error.code,
          )
        ) {
          setChallenge(null);
          setCode("");
          if (result.error.code === "OTP_INVALIDATED" && tries >= 4)
            setError(
              "5회 실패하여 인증번호가 무효화되었습니다. 다시 받아주세요.",
            );
        }
        return;
      }
      if (result.data.result === "SIGNED_IN") enter();
      else {
        setRegistration(true);
        setChallenge(null);
        setCode("");
        submission.current = null;
      }
    });
  }
  function register() {
    if (!name.trim()) {
      setError("이름을 입력해 주세요.");
      return;
    }
    if (!terms || !privacy) {
      setError("이용약관과 개인정보 이용에 모두 동의해 주세요.");
      return;
    }
    perform(async () => {
      const payload = { name: name.trim(), consents: { terms, privacy } };
      const signature = JSON.stringify(payload);
      if (submission.current?.payload !== signature)
        submission.current = { payload: signature, key: crypto.randomUUID() };
      const result = await registerSenior({
        ...payload,
        idempotencyKey: submission.current.key,
      });
      if (!result.ok) {
        if (result.error.code === "DEV_SIGNUP_PREVIEW") {
          setNotice(result.error.message);
          return;
        }
        showFailure(result);
        if (result.error.code === "IDEMPOTENCY_KEY_CONFLICT")
          submission.current = null;
        if (
          [
            "SIGNUP_VERIFICATION_INVALIDATED",
            "VERIFICATION_EXPIRED",
            "ROLE_CONFLICT",
            "ACCOUNT_ALREADY_EXISTS",
          ].includes(result.error.code)
        ) {
          setRegistration(false);
          setChallenge(null);
          setCode("");
          setTerms(false);
          setPrivacy(false);
        }
        return;
      }
      enter(true);
    });
  }
  function restart() {
    perform(async () => {
      await resetSeniorSignup();
      setRegistration(false);
      setChallenge(null);
      setCode("");
      setName("");
      setTerms(false);
      setPrivacy(false);
      submission.current = null;
    });
  }
  return (
    <>
      <h1>{registration ? "처음 오셨네요." : "로그인하기"}</h1>
      <p>
        {registration
          ? "이름과 서비스 이용 동의를 확인해 주세요."
          : "휴대전화 번호를 입력해 주세요."}
      </p>
      <form
        aria-busy={pending}
        onSubmit={(event) => {
          event.preventDefault();
          if (registration) register();
          else if (challenge) verify();
          else send();
        }}
      >
        {registration ? (
          <>
            <p>
              {phone
                ? "인증한 휴대전화 " + phone
                : "휴대전화 인증을 완료했어요."}
            </p>
            <label className={s.field}>
              이름 (필수)
              <input
                autoComplete="name"
                maxLength={50}
                disabled={pending}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className={s.check}>
              <input
                type="checkbox"
                disabled={pending}
                checked={terms}
                onChange={(e) => setTerms(e.target.checked)}
              />
              <span>[필수] 이용약관에 동의합니다</span>
            </label>
            <label className={s.check}>
              <input
                type="checkbox"
                disabled={pending}
                checked={privacy}
                onChange={(e) => setPrivacy(e.target.checked)}
              />
              <span>[필수] 개인정보 이용에 동의합니다</span>
            </label>
            <details>
              <summary>어르신 서비스 이용약관 보기</summary>
              <ServiceTerms />
            </details>
            <details>
              <summary>개인정보 수집·이용 내용 보기</summary>
              <PrivacyConsent />
            </details>
            <button className={s.button} disabled={pending}>
              {pending ? "처리 중이에요…" : "동의하고 시작하기"}
            </button>
            <button
              type="button"
              className={s.textButton}
              disabled={pending}
              onClick={restart}
            >
              다른 번호로 인증하기
            </button>
          </>
        ) : (
          <>
            <label className={s.field}>
              휴대전화 번호
              <input
                type="tel"
                autoComplete="tel"
                inputMode="numeric"
                placeholder="01012345678"
                disabled={pending}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value.replace(/\D/g, ""));
                  setChallenge(null);
                  setCode("");
                  setError("");
                  setNotice("");
                  setTries(0);
                }}
              />
            </label>
            <button
              type="button"
              className={challenge ? s.secondary : s.button}
              disabled={pending || remaining.resend > 0}
              onClick={send}
            >
              {challenge ? "인증번호 다시 받기" : "인증번호 받기"}
              {remaining.resend > 0 ? " (" + remaining.resend + "초 후)" : ""}
            </button>
            {challenge && (
              <>
                <p>문자로 받은 인증번호 6자리를 입력해 주세요.</p>
                <label className={s.field}>
                  인증번호 6자리
                  <input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    aria-describedby="senior-otp-expiry"
                    maxLength={6}
                    disabled={pending}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  />
                </label>
                <p
                  id="senior-otp-expiry"
                  className={s.timer}
                  role={remaining.valid > 0 ? "timer" : "alert"}
                >
                  {remaining.valid > 0
                    ? `유효시간 ${formatOtpTime(remaining.valid)}`
                    : "인증 시간이 지났어요. 인증번호를 다시 받아주세요."}
                </p>
                <button
                  className={s.button}
                  disabled={pending || remaining.valid === 0}
                >
                  {pending ? "확인 중이에요…" : "인증번호 확인"}
                </button>
              </>
            )}
          </>
        )}
        {pending && <p role="status">요청을 처리하고 있어요.</p>}
        {notice && (
          <p role="status" className={s.notice}>
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className={s.error}>
            {error}
          </p>
        )}
      </form>
    </>
  );
}
