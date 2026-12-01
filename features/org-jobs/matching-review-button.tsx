"use client";

import { useRef } from "react";
import styles from "./org-jobs.module.css";

export function MatchingReviewButton() {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <div className={styles.matchingAction}>
        <button
          type="button"
          className={styles.primaryButton}
          onClick={() => dialog.current?.showModal()}
        >
          인력과 매칭 검토
        </button>
      </div>
      <dialog
        ref={dialog}
        className={styles.matchingDialog}
        aria-labelledby="matching-review-title"
      >
        <h2 id="matching-review-title">매칭 검토 화면을 준비 중입니다</h2>
        <p>
          선발된 인력과 확보한 일자리를 비교하는 기능은 다음 단계에서
          연결합니다.
        </p>
        <button
          type="button"
          className={styles.primaryButton}
          onClick={() => dialog.current?.close()}
        >
          확인
        </button>
      </dialog>
    </>
  );
}
