"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { useSenior, emptyData, type SeniorData } from "./store";
import s from "./senior.module.css";
import { ServiceTerms, PrivacyConsent } from "./policies";
import { otpRemaining, formatOtpTime } from "./otp";
export function DemoLogin() {
  const store = useSenior(),
    router = useRouter();
  const [phone, setPhone] = useState(""),
    [name, setName] = useState("");
  const [termsConsent, setTermsConsent] = useState(false),
    [privacyConsent, setPrivacyConsent] = useState(false);
  const [sent, setSent] = useState(false),
    [code, setCode] = useState(""),
    [error, setError] = useState("");
  const [tries, setTries] = useState(0),
    [issuedAt, setIssuedAt] = useState(0),
    [now, setNow] = useState(0);
  const [registration, setRegistration] = useState<SeniorData | null>(null);
  const remaining = otpRemaining(issuedAt, now);
  useEffect(() => {
    if (!sent) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [sent]);
  function reset() {
    setRegistration(null);
    setSent(false);
    setCode("");
    setName("");
    setTermsConsent(false);
    setPrivacyConsent(false);
    setError("");
  }
  function send() {
    if (!/^01[016789]\d{7,8}$/.test(phone)) {
      setError("휴대전화 번호를 확인해 주세요.");
      return;
    }
    const current = Date.now();
    if (issuedAt && otpRemaining(issuedAt, current).resend > 0) {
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
  function enter(next: SeniorData) {
    if (!store.save({ ...next, signedIn: true })) {
      setError("저장하지 못했어요. 다시 시도해 주세요.");
      return;
    }
    router.push(next.interviewSaved ? "/senior/home" : "/senior/interview");
  }
  function verify() {
    if (!sent || otpRemaining(issuedAt, Date.now()).valid <= 0) {
      setError("인증 시간이 지났어요. 인증번호를 다시 받아주세요.");
      return;
    }
    if (tries >= 5) {
      setError("5회 실패하여 인증번호가 무효화되었습니다. 다시 받아주세요.");
      return;
    }
    if (code !== "123456") {
      const count = tries + 1;
      setTries(count);
      if (count >= 5) {
        setSent(false);
        setIssuedAt(0);
      }
      setError(
        count >= 5
          ? "5회 실패하여 인증번호가 무효화되었습니다. 다시 받아주세요."
          : `인증번호가 맞지 않아요. (${count}/5회)`,
      );
      return;
    }
    if (store.error) {
      setError(store.error);
      return;
    }
    try {
      const accounts = JSON.parse(
        localStorage.getItem("jobdam:demo:senior-accounts:v1") ?? "{}",
      );
      if (store.data.phone) accounts[store.data.phone] = store.data;
      const next: SeniorData =
        store.data.phone === phone
          ? store.data
          : (accounts[phone] ?? { ...emptyData, phone, answers: { phone } });
      localStorage.setItem(
        "jobdam:demo:senior-accounts:v1",
        JSON.stringify(accounts),
      );
      setError("");
      setSent(false);
      if (next.termsAt && (next.privacyAt || next.termsAt)) enter(next);
      else {
        setRegistration(next);
        setName(String(next.answers.name || ""));
      }
    } catch {
      setError("로그인 정보를 저장하지 못했어요.");
    }
  }
  function register() {
    if (!registration || registration.phone !== phone) {
      setError("휴대전화 인증을 먼저 완료해 주세요.");
      return;
    }
    if (!name.trim()) {
      setError("이름을 입력해 주세요.");
      return;
    }
    if (!termsConsent || !privacyConsent) {
      setError("이용약관과 개인정보 이용에 모두 동의해 주세요.");
      return;
    }
    const at = new Date().toISOString();
    enter({
      ...registration,
      answers: { ...registration.answers, name: name.trim(), phone },
      termsAt: at,
      privacyAt: at,
      consentVersion: "local-draft-2026-11-16",
      consentHistory: [
        ...(registration.consentHistory ?? []),
        { subject: "필수 이용약관", value: "동의", at },
        { subject: "필수 개인정보 이용", value: "동의", at },
      ],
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
        onSubmit={(e) => {
          e.preventDefault();
          if (registration) register();
          else if (sent) verify();
          else send();
        }}
      >
        {registration ? (
          <>
            <p>인증한 휴대전화 {phone}</p>
            <label className={s.field}>
              이름 (필수)
              <input
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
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
              <span>[필수] 개인정보 이용에 동의합니다</span>
            </label>
            <details>
              <summary>개인정보 수집·이용 내용 보기</summary>
              <PrivacyConsent />
            </details>
            <button className={s.button}>동의하고 시작하기</button>
            <button type="button" className={s.secondary} onClick={reset}>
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
                value={phone}
                placeholder="01012345678"
                onChange={(e) => {
                  setPhone(e.target.value.replace(/\D/g, ""));
                  reset();
                  setIssuedAt(0);
                }}
              />
            </label>
            <button
              type="button"
              className={sent ? s.secondary : s.button}
              disabled={!store.ready}
              onClick={send}
            >
              {sent ? "인증번호 다시 받기" : "인증번호 받기"}
            </button>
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
                  화면 확인용 인증번호: 123456 · 실제 문자는 발송하지 않아요.
                  <br />
                  {remaining.valid > 0
                    ? `유효시간 ${formatOtpTime(remaining.valid)}`
                    : "인증 시간이 지났어요. 다시 받아주세요."}
                </p>
                <button className={s.button}>인증번호 확인</button>
              </>
            )}
          </>
        )}
        {error && (
          <p role="alert" className={s.error}>
            {error === "resend"
              ? `${remaining.resend}초 후 인증번호를 다시 받을 수 있어요.`
              : error}
          </p>
        )}
      </form>
      <Link href="/senior" className={s.secondary}>
        방문 준비서류 안내
      </Link>
    </>
  );
}
