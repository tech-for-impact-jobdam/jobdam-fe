"use client";
import type { RefObject } from "react";
import s from "./senior.module.css";
export function PublicConsentDialog({
  dialog,
  onDecision,
  error,
  busy = false,
  progress,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  onDecision: (shared: boolean) => void;
  error?: string;
  busy?: boolean;
  progress?: { done: number; total: number } | null;
}) {
  return (
    <dialog
      ref={dialog}
      className={`${s.dialog} ${s.publicConsentDialog}`}
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
      aria-busy={busy}
      aria-labelledby="interview-public-title"
    >
      <button
        type="button"
        className={s.dialogClose}
        disabled={busy}
        aria-label="질문으로 돌아가기"
        onClick={() => dialog.current?.close()}
      >
        ×
      </button>
      <h2 id="interview-public-title">
        민간 기업에 프로필을 공개하는 데 동의하시나요?
      </h2>
      <p>
        경력·역량·희망 근무조건이 공개됩니다.
        <br />
        이름, 전화번호 등 개인을 알아볼 수 있는 정보는 공개되지 않아요.
      </p>
      <p>
        동의하지 않아도 프로필은 저장됩니다.
        <br />
        공개 여부는 내 정보에서 바꿀 수 있어요.
      </p>
      {busy && (
        <div role="status" aria-live="polite" aria-atomic="true">
          <p>작성한 내용을 저장하고 있어요. 잠시 기다려 주세요.</p>
          {progress && (
            <p>
              {progress.total}개 중 {progress.done}개 저장 완료
            </p>
          )}
        </div>
      )}
      {error && (
        <p className={s.error} role="alert">
          {error}
        </p>
      )}
      <div className={s.nav}>
        <button
          disabled={busy}
          className={s.secondary}
          onClick={() => onDecision(false)}
        >
          동의안함
        </button>
        <button
          disabled={busy}
          className={s.button}
          onClick={() => onDecision(true)}
        >
          동의함
        </button>
      </div>
    </dialog>
  );
}
