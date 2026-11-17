"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { useSenior, emptyData } from "./store";
import s from "./senior.module.css";
import { ServiceTerms, PrivacyConsent } from "./policies";
import { otpRemaining, formatOtpTime } from "./otp";
export function Login() {
  const store = useSenior(),
    router = useRouter();
  const [phone, setPhone] = useState(""),
    [termsConsent, setTermsConsent] = useState(false),
    [privacyConsent, setPrivacyConsent] = useState(false),
    [sent, setSent] = useState(false),
    [code, setCode] = useState(""),
    [error, setError] = useState(""),
    [tries, setTries] = useState(0),
    [issuedAt, setIssuedAt] = useState(0),
    [now, setNow] = useState(0);
  const remaining = otpRemaining(issuedAt, now);
  useEffect(() => {
    if (!sent) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [sent]);
  function send() {
    if (!/^01[016789]\d{7,8}$/.test(phone)) {
      setError("휴대전화 번호를 확인해 주세요.");
      return;
    }
    if (!termsConsent || !privacyConsent) {
      setError("이용약관과 개인정보 수집·이용에 모두 동의해 주세요.");
      return;
    }
    const current = Date.now();
    const cooldown = otpRemaining(issuedAt, current).resend;
    if (issuedAt && cooldown > 0) {
      setError("resend");
      return;
    }
    setSent(true);
    setTries(0);
    setIssuedAt(current);
    setNow(current);
    setCode("");
    setError("");
  }
  function verify() {
    if (otpRemaining(issuedAt, Date.now()).valid <= 0) {
      setError("인증 시간이 지났어요. 인증번호를 다시 받아주세요.");
      return;
    }
    if (tries >= 5) {
      setError("5회 틀렸어요. 인증번호를 다시 받아주세요.");
      return;
    }
    if (!termsConsent || !privacyConsent) {
      setError("이용약관과 개인정보 수집·이용에 모두 동의해 주세요.");
      return;
    }
    if (code !== "123456") {
      setTries(tries + 1);
      setError(
        tries + 1 >= 5
          ? "5회 틀렸어요. 인증번호를 다시 받아주세요."
          : "인증번호가 맞지 않아요.",
      );
      return;
    }
    if (store.error) {
      setError(store.error);
      return;
    }
    let next = store.data;
    try {
      const accounts = JSON.parse(
        localStorage.getItem("jobdam:demo:senior-accounts:v1") ?? "{}",
      );
      if (next.phone) accounts[next.phone] = next;
      if (next.phone !== phone)
        next = accounts[phone] ?? { ...emptyData, phone, answers: { phone } };
      localStorage.setItem(
        "jobdam:demo:senior-accounts:v1",
        JSON.stringify(accounts),
      );
    } catch {
      setError("로그인 정보를 저장하지 못했어요.");
      return;
    }
    if (
      !store.save({
        ...next,
        phone,
        termsAt: new Date().toISOString(),
        privacyAt: new Date().toISOString(),
        consentVersion: "local-draft-2026-11-16",
        consentHistory: [
          ...(next.consentHistory ?? []),
          {
            subject: "필수 이용약관",
            value: "동의",
            at: new Date().toISOString(),
            version: "local-draft-2026-11-16",
          },
          {
            subject: "필수 개인정보 수집·이용",
            value: "동의",
            at: new Date().toISOString(),
            version: "local-draft-2026-11-16",
          },
        ],
      })
    ) {
      setError("저장하지 못했어요. 다시 시도해 주세요.");
      return;
    }
    router.push(next.interviewSaved ? "/senior/home" : "/senior/interview");
  }
  return (
    <>
      <h1>로그인하기</h1>
      <p className={s.notice}>
        화면 검토용 인증이에요. 실제 문자는 발송하지 않아요.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (sent) verify();
          else send();
        }}
      >
        <label className={s.field}>
          휴대전화 번호
          <input
            type="tel"
            autoComplete="tel"
            inputMode="numeric"
            value={phone}
            placeholder="01012345678"
            onChange={(e) => {
              setPhone(e.target.value.replace(/\D/g, ""));
              setSent(false);
              setCode("");
              setError("");
            }}
          />
        </label>
        <label className={s.check}>
          <input
            type="checkbox"
            checked={termsConsent}
            onChange={(e) => setTermsConsent(e.target.checked)}
          />
          <span>[필수] 이용약관에 동의합니다</span>
        </label>
        <details>
          <summary>어르신 서비스 이용약관 보기</summary>
          <ServiceTerms />
        </details>
        <label className={s.check}>
          <input
            type="checkbox"
            checked={privacyConsent}
            onChange={(e) => setPrivacyConsent(e.target.checked)}
          />
          <span>[필수] 개인정보 수집·이용에 동의합니다</span>
        </label>
        <details>
          <summary>개인정보 수집·이용 내용 보기</summary>
          <PrivacyConsent />
        </details>
        {sent && (
          <>
            <label className={s.field}>
              인증번호 6자리
              <input
                inputMode="numeric"
                maxLength={6}
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              />
            </label>
            <p className={s.notice}>
              시연 인증번호: <strong>123456</strong>
              <br />
              {remaining.valid > 0 ? (
                <>
                  남은 시간{" "}
                  <strong className={s.timer}>
                    {formatOtpTime(remaining.valid)}
                  </strong>
                </>
              ) : (
                <strong>인증 시간이 지났어요. 다시 받아주세요.</strong>
              )}
            </p>
            <button type="button" className={s.secondary} onClick={send}>
              인증번호 다시 받기
            </button>
            <p className={s.muted} aria-live="off">
              {remaining.resend > 0
                ? `${remaining.resend}초 후 다시 받을 수 있어요.`
                : "인증번호를 다시 받을 수 있어요."}
            </p>
          </>
        )}
        {error && (error !== "resend" || remaining.resend > 0) && (
          <p role="alert" className={s.error}>
            {error === "resend"
              ? `${remaining.resend}초 후 인증번호를 다시 받을 수 있어요.`
              : error}
          </p>
        )}
        <button className={s.button} disabled={!store.ready}>
          {sent ? "인증하고 시작하기" : "인증번호 받기"}
        </button>
      </form>
      <Link href="/senior" className={s.secondary}>
        방문 준비서류 안내
      </Link>
    </>
  );
}
