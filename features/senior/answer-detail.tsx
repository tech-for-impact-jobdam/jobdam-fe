"use client";
import { useState } from "react";
import { VoicePanel } from "./voice-panel";
import s from "./senior.module.css";
export function AnswerDetail({
  value,
  onChange,
  avoided = false,
  voiceAvailable = true,
}: {
  value: string;
  onChange: (value: string) => void;
  avoided?: boolean;
  voiceAvailable?: boolean;
}) {
  const [voice, setVoice] = useState(voiceAvailable);
  return (
    <section className={s.card}>
      <h2>
        {avoided
          ? "피하고 싶은 일을 더 알려주세요."
          : "하고 싶은 일을 더 알려주세요."}
      </h2>
      <div className={s.tabs} role="tablist" aria-label="추가 답변 방법">
        <button
          disabled={!voiceAvailable}
          role="tab"
          aria-selected={voice}
          onClick={() => setVoice(true)}
        >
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
        <VoicePanel />
      ) : (
        <label className={s.field}>
          {avoided ? "피하고 싶은 일 추가 답변" : "하고 싶은 일 추가 답변"}
          <textarea value={value} onChange={(e) => onChange(e.target.value)} />
        </label>
      )}
    </section>
  );
}
