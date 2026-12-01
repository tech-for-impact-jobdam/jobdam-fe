"use client";
import { useState } from "react";
import { useTalentReviews } from "./review-store";
import styles from "@/features/org-jobs/org-jobs.module.css";
import talentStyles from "./talents.module.css";

export function ReviewForm({
  talentId,
  section,
}: {
  talentId: string;
  section: string;
}) {
  const reviews = useTalentReviews();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const records = reviews.records
    .filter((record) => record.talentId === talentId)
    .slice()
    .reverse();
  function save(action: "confirmed" | "needs-review") {
    const failed = reviews.save({ talentId, section, action, note });
    setError(failed ?? "");
    setMessage("");
    if (failed) {
      document.getElementById("talent-review-note")?.focus();
      return;
    }
    setNote("");
    setMessage(
      action === "confirmed"
        ? "기관 확인 기록을 저장했습니다."
        : "보완 필요로 기록했습니다.",
    );
  }
  return (
    <section className={`${styles.panel} ${talentStyles.reviewPanel}`}>
      <h2>검토 메모·수정 근거</h2>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save("confirmed");
        }}
      >
        <label className={styles.formField} htmlFor="talent-review-note">
          검토 내용 (필수)
        </label>
        <textarea
          id="talent-review-note"
          className={talentStyles.reviewNote}
          rows={4}
          value={note}
          onChange={(event) => {
            setNote(event.target.value);
            setError("");
            setMessage("");
          }}
          placeholder="확인한 내용, 추가 확인 사항 또는 수정 근거를 입력해 주세요."
          aria-invalid={!!error}
          aria-describedby={
            error ? "review-note-help review-note-error" : "review-note-help"
          }
        />
        <p id="review-note-help" className={styles.note}>
          프로필 검토 상태와 근거를 기록합니다. 공식 선발 결과와 항목별
          출처·증빙 상태는 변경하지 않습니다.
        </p>
        {(error || reviews.error) && (
          <p id="review-note-error" role="alert" className={styles.formError}>
            {error || reviews.error}
          </p>
        )}
        <p role="status" className={talentStyles.reviewMessage}>
          {message}
        </p>
        <div className={talentStyles.reviewActions}>
          <button
            type="submit"
            className={styles.primaryButton}
            disabled={!reviews.ready || !!reviews.error}
          >
            기관 확인 기록 저장
          </button>
          <button
            type="button"
            className={styles.outlineButton}
            disabled={!reviews.ready || !!reviews.error}
            onClick={() => save("needs-review")}
          >
            보완 필요로 기록
          </button>
        </div>
      </form>
      {records.length > 0 && (
        <div className={talentStyles.reviewHistory}>
          <h3>
            기관 검토 이력 <span>{records.length}건</span>
          </h3>
          <ol>
            {records.map((record) => (
              <li key={record.id}>
                <div className={talentStyles.historyHeading}>
                  <span
                    className={
                      record.action === "confirmed"
                        ? styles.goodBadge
                        : styles.warningBadge
                    }
                  >
                    {record.action === "confirmed"
                      ? "기관 확인 완료"
                      : "보완 필요"}
                  </span>
                  <span>
                    {record.section} · {record.reviewer}
                  </span>
                  <time dateTime={record.createdAt}>
                    {new Intl.DateTimeFormat("ko-KR", {
                      timeZone: "Asia/Seoul",
                      year: "numeric",
                      month: "2-digit",
                      day: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    }).format(new Date(record.createdAt))}
                  </time>
                </div>
                <p>{record.note}</p>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
