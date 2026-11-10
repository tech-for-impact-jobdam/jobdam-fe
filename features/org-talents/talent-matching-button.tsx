"use client";
import { useRef } from "react";
import styles from "@/features/org-jobs/org-jobs.module.css";
export function TalentMatchingButton() {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <div className={styles.matchingAction}>
        <button
          type="button"
          className={styles.primaryButton}
          onClick={() => dialog.current?.showModal()}
        >
          선발 인력 매칭 검토
        </button>
      </div>
      <dialog
        ref={dialog}
        className={styles.matchingDialog}
        aria-labelledby="talent-matching-title"
      >
        <h2 id="talent-matching-title">매칭 검토 화면을 준비 중입니다</h2>
        <p>
          공식 선발이 완료된 인력을 대상으로 확보한 일자리와의 배치안을 검토하는
          기능을 연결할 예정입니다.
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
