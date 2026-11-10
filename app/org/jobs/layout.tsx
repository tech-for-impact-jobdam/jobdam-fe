import Link from "next/link";
import styles from "@/features/org-jobs/org-jobs.module.css";

export default function OrgJobsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={styles.workspace}>
      <a className={styles.skipLink} href="#org-content">
        본문으로 건너뛰기
      </a>
      <aside className={styles.sidebar}>
        <Link href="/org/jobs" className={styles.brand}>
          JOB담
        </Link>
        <div className={styles.organization}>
          <span>중개기관 업무 공간</span>
          <strong>대전중구시니어클럽</strong>
        </div>
        <nav aria-label="기관 업무 메뉴">
          <button disabled>대시보드</button>
          <button disabled>시니어 인력풀</button>
          <Link href="/org/jobs" aria-current="page">
            일자리풀 <span aria-hidden="true">→</span>
          </Link>
          <button disabled>적합성 매칭</button>
          <button disabled>민간 수요처 문의</button>
          <button disabled>계정·동의 설정</button>
        </nav>
        <p className={styles.sidebarNote}>
          현재 일자리풀을 이용할 수 있습니다.
          <br />
          다른 업무 메뉴는 준비 중입니다.
        </p>
        <div className={styles.sidebarFooter}>JOB담 · 기관 서비스</div>
      </aside>
      <div className={styles.content}>
        <header className={styles.topbar}>
          <span>
            기관 업무 공간 <span aria-hidden="true">/</span> 일자리풀
          </span>
          <span className={styles.user}>
            <span className={styles.avatar} aria-hidden="true">
              이
            </span>{" "}
            이담당 <span>실무자</span>
          </span>
        </header>
        <main id="org-content" className={styles.main}>
          {children}
        </main>
      </div>
    </div>
  );
}
