"use client";
import { useState } from "react";
import s from "./senior.module.css";
export function AnswerDetail({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [voice, setVoice] = useState(true);
  const [notice, setNotice] = useState(false);
  return (
    <section className={s.card}>
      <h2>하고 싶은 일을 더 알려주세요.</h2>
      <p className={s.muted}>
        추가로 알려주실 내용이 있다면 답해 주세요. 선택 항목이에요.
      </p>
      <div className={s.tabs} role="tablist" aria-label="추가 답변 방법">
        <button role="tab" aria-selected={voice} onClick={() => setVoice(true)}>
          말로 하기
        </button>
        <button
          role="tab"
          aria-selected={!voice}
          onClick={() => setVoice(false)}
        >
          직접 쓰기
        </button>
      </div>
      {voice ? (
        <div className={s.voicePanel}>
          <button
            className={s.microphone}
            aria-label="추가 답변 말하기 시작"
            onClick={() => setNotice(true)}
          >
            <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <rect
                x="11"
                y="3"
                width="10"
                height="17"
                rx="5"
                stroke="currentColor"
                strokeWidth="2.5"
              />
              <path
                d="M6 15v2a10 10 0 0020 0v-2M16 27v4M10 31h12"
                stroke="currentColor"
                strokeWidth="2.5"
              />
            </svg>
          </button>
          <strong>누르면 말하기 시작</strong>
          {notice && (
            <p role="status" className={s.muted}>
              음성 연결을 준비 중이에요. 지금은 직접 쓰기로 답할 수 있어요.
            </p>
          )}
          {value && (
            <p className={s.muted}>
              직접 쓴 답변이 있어요. 직접 쓰기에서 확인할 수 있어요.
            </p>
          )}
        </div>
      ) : (
        <label className={s.field}>
          하고 싶은 일 추가 답변
          <textarea value={value} onChange={(e) => onChange(e.target.value)} />
        </label>
      )}
    </section>
  );
}
