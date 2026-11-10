import type { Metadata } from "next";
import { JobList } from "@/features/jobs/job-list";
import styles from "@/features/jobs/jobs.module.css";

export const metadata: Metadata = { title: "일자리 살펴보기 | JOB담" };

export default function JobsPage() {
  return (
    <>
      <div className={styles.intro}>
        <p className={styles.eyebrow}>나에게 맞는 일 찾기</p>
        <h1>어떤 일이 있을까요?</h1>
        <p>
          해보고 싶은 일을 천천히 살펴보세요.
          <br />
          마음에 드는 일은 관심 목록에 담아둘 수 있어요.
        </p>
      </div>
      <aside className={styles.notice}>
        화면 확인을 위한 예시 일자리예요. 실제 모집 공고가 아니며, 관심 목록은
        이 브라우저에만 저장돼요.
      </aside>
      <JobList />
    </>
  );
}
