import styles from "./jobs.module.css";

export function EmptyJobs() {
  return (
    <section className={styles.emptyCatalog}>
      <svg aria-hidden="true" viewBox="0 0 64 64">
        <rect x="12" y="19" width="40" height="33" rx="6" />
        <path d="M23 19v-8h18v8 M12 32h40 M25 32v7h14v-7" />
      </svg>
      <h2>아직 등록된 일자리가 없어요</h2>
      <p>
        새로운 일자리를 준비하고 있어요.
        <br />
        조금 뒤에 다시 살펴봐 주세요.
      </p>
    </section>
  );
}
