"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSenior, emptyData } from "./store";
import s from "./senior.module.css";
export function Login() {
  const store = useSenior(),
    router = useRouter();
  const [phone, setPhone] = useState(""),
    [consent, setConsent] = useState(false),
    [sent, setSent] = useState(false),
    [code, setCode] = useState(""),
    [error, setError] = useState(""),
    [tries, setTries] = useState(0),
    [expires, setExpires] = useState(0);
  function send() {
    if (!/^01[016789]\d{7,8}$/.test(phone)) {
      setError("휴대전화 번호를 확인해 주세요.");
      return;
    }
    if (!consent) {
      setError("필수 약관에 동의해 주세요.");
      return;
    }
    setSent(true);
    setTries(0);
    setExpires(Date.now() + 180000);
    setError("");
  }
  function verify() {
    if (Date.now() > expires) {
      setError("인증 시간이 지났어요. 인증번호를 다시 받아주세요.");
      return;
    }
    if (tries >= 5) {
      setError("5회 틀렸어요. 인증번호를 다시 받아주세요.");
      return;
    }
    if (code !== "123456") {
      setTries(tries + 1);
      setError("인증번호가 맞지 않아요.");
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
        termsAt: next.termsAt ?? new Date().toISOString(),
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
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />
          <span>[필수] 이용약관·개인정보 이용에 동의합니다</span>
        </label>
        <details>
          <summary>어르신 서비스 이용약관 보기</summary>
          <p>
            시연용 안내입니다. 경험과 희망조건을 등록하고 기관의 일자리 연계를
            받을 수 있어요. 정식 약관은 서비스 제공 전 확정합니다.
          </p>
        </details>
        <details>
          <summary>개인정보 수집·이용 내용 보기</summary>
          <p>
            이 시연은 입력한 정보를 이 브라우저에만 보관해요. 실제 개인정보 대신
            가상 정보를 입력해 주세요. 정식 서비스의 수집 항목·보유 기간은 추후
            확정합니다.
          </p>
        </details>
        {sent && (
          <>
            <label className={s.field}>
              인증번호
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
              3분 안에 입력해 주세요.
            </p>
            <button type="button" className={s.textButton} onClick={send}>
              인증번호 다시 받기
            </button>
          </>
        )}
        {error && (
          <p role="alert" className={s.error}>
            {error}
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
