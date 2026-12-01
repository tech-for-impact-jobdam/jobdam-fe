"use client";
import { useState } from "react";
import s from "./senior.module.css";

/** Visual voice flow only. Audio capture and transcription are not connected. */
export function VoicePanel() {
  const [listening, setListening] = useState(false);
  return (
    <div
      className={`${s.voicePanel} ${s.voiceSurface} ${listening ? s.voiceListening : ""}`}
    >
      <p role="status" aria-live="polite">
        {listening
          ? "말씀을 듣고 있어요"
          : "마이크 버튼을 누르고 말씀해 주세요"}
      </p>
      <button
        type="button"
        className={s.voiceControl}
        aria-label={listening ? "말하기 완료" : "말하기 시작"}
        aria-pressed={listening}
        onClick={() => setListening((previous) => !previous)}
      >
        <span className={s.microphone}>
          {listening ? (
            <span className={s.voiceStop} />
          ) : (
            <svg aria-hidden="true" viewBox="0 0 32 32" fill="none">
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
          )}
        </span>
        <span>{listening ? "말하기 완료" : "말하기 시작"}</span>
      </button>
      {listening && (
        <>
          <div className={s.voiceWave} aria-hidden="true">
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <i key={i} style={{ animationDelay: `${i * 90}ms` }} />
            ))}
          </div>
          <button
            type="button"
            className={s.textButton}
            onClick={() => setListening(false)}
          >
            취소
          </button>
        </>
      )}
    </div>
  );
}
