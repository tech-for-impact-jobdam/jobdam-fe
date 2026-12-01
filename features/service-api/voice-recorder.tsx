"use client";
import { useEffect, useRef, useState } from "react";
import { createVoiceCapture, type CaptureState } from "./voice-capture";
import { transcribeVoice } from "./voice-actions";
import type { SpeakingCode } from "./profile-contracts";
import s from "../senior/senior.module.css";
export function VoiceRecorder({
  questionCode,
  beforeStart,
  onText,
  onBusyChange,
}: {
  questionCode: SpeakingCode;
  beforeStart: () => Promise<void>;
  onText: (text: string) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [state, setState] = useState<CaptureState>("idle"),
    [processing, setProcessing] = useState(false),
    [message, setMessage] = useState(""),
    [consent, setConsent] = useState(false),
    [audio, setAudio] = useState<Blob | null>(null);
  const textCallback = useRef(onText);
  useEffect(() => {
    textCallback.current = onText;
  }, [onText]);
  const capture = useRef<ReturnType<typeof createVoiceCapture> | null>(null),
    version = useRef(0),
    active = useRef(true),
    busyCallback = useRef(onBusyChange);
  useEffect(() => {
    busyCallback.current = onBusyChange;
  }, [onBusyChange]);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      capture.current?.cancel();
      busyCallback.current(false);
    };
  }, []);
  useEffect(() => {
    onBusyChange(processing || state !== "idle");
  }, [processing, state, onBusyChange]);
  function cancel() {
    version.current++;
    capture.current?.cancel();
    setProcessing(false);
    setState("idle");
    setAudio(null);
    setMessage("");
  }
  async function convert(blob: Blob) {
    const current = ++version.current;
    setProcessing(true);
    setAudio(blob);
    setMessage("");
    try {
      const form = new FormData();
      const ext = blob.type.includes("mp4")
        ? "m4a"
        : blob.type.includes("ogg")
          ? "ogg"
          : "webm";
      form.set(
        "file",
        new File([blob], "recording." + ext, { type: blob.type }),
      );
      form.set("questionCode", questionCode);
      const result = await transcribeVoice(form);
      if (!active.current || current !== version.current) return;
      if (!result.ok) throw Error(result.error.message);
      if (!result.data.text) {
        setMessage("말소리를 알아듣지 못했어요. 다시 말씀해 주세요.");
        return;
      }
      textCallback.current(result.data.text);
      setAudio(null);
    } catch (error) {
      if (active.current && current === version.current)
        setMessage(
          error instanceof Error ? error.message : "음성을 변환하지 못했어요.",
        );
    } finally {
      if (active.current && current === version.current) setProcessing(false);
    }
  }
  async function start() {
    if (!consent) return;
    setMessage("");
    setAudio(null);
    const current = ++version.current;
    setState("requesting");
    try {
      await beforeStart();
      if (!active.current || current !== version.current) return;
      if (
        !navigator.mediaDevices?.getUserMedia ||
        typeof MediaRecorder === "undefined"
      )
        throw Error(
          "이 브라우저에서는 녹음할 수 없어요. 직접 쓰기를 이용해 주세요.",
        );
      capture.current = createVoiceCapture(
        {
          state: setState,
          error: setMessage,
          complete: (blob) => {
            void convert(blob);
          },
        },
        {
          getMedia: () => navigator.mediaDevices.getUserMedia({ audio: true }),
          Recorder: MediaRecorder,
        },
      );
      await capture.current.start();
    } catch (error) {
      if (active.current && current === version.current) {
        setState("idle");
        setMessage(
          error instanceof Error ? error.message : "마이크를 사용할 수 없어요.",
        );
      }
    }
  }
  const busy = processing || state !== "idle";
  return (
    <div
      className={`${s.voicePanel} ${s.voiceSurface} ${state === "recording" ? s.voiceListening : ""}`}
    >
      <label className={s.check}>
        <input
          type="checkbox"
          checked={consent}
          disabled={busy}
          onChange={(e) => setConsent(e.target.checked)}
        />
        음성을 OpenAI로 보내 글자로 바꾸는 데 동의합니다. 녹음은 서버에 저장하지
        않아요.
      </label>
      <p role="status" aria-live="polite">
        {processing
          ? "말씀을 글자로 바꾸고 있어요"
          : state === "recording"
            ? "말씀을 듣고 있어요"
            : state === "requesting"
              ? "마이크 사용을 확인하고 있어요"
              : "마이크 버튼을 누르고 말씀해 주세요"}
      </p>
      <button
        type="button"
        className={s.voiceControl}
        disabled={!consent || processing || state === "requesting"}
        aria-pressed={state === "recording"}
        onClick={() =>
          state === "recording" ? capture.current?.stop() : void start()
        }
      >
        <span className={s.microphone}>
          {state === "recording" ? (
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
        <span>{state === "recording" ? "말하기 완료" : "말하기 시작"}</span>
      </button>
      {state === "recording" && (
        <div className={s.voiceWave} aria-hidden="true">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <i key={i} style={{ animationDelay: `${i * 90}ms` }} />
          ))}
        </div>
      )}
      {busy && (
        <button type="button" className={s.textButton} onClick={cancel}>
          취소
        </button>
      )}
      {message && (
        <p role="alert" className={s.error}>
          {message}
        </p>
      )}
      {audio && !busy && (
        <button
          type="button"
          className={s.secondary}
          onClick={() => void convert(audio)}
        >
          같은 녹음 다시 읽기
        </button>
      )}
    </div>
  );
}
