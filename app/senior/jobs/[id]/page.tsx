import Link from "next/link";
import { notFound } from "next/navigation";
import { jobs } from "@/features/jobs/data";
import { InterestButton } from "@/features/jobs/interest-button";
import styles from "@/features/jobs/jobs.module.css";

export function generateStaticParams() {
  return jobs.map(({ id }) => ({ id }));
}

export default async function JobDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const job = jobs.find((item) => item.id === id);
  if (!job) notFound();

  return (
    <>
      <Link className={styles.backLink} href="/senior/jobs">
        ← 일자리 목록으로
      </Link>
      <div className={styles.intro}>
        <p className={styles.eyebrow}>{job.category}</p>
        <h1>{job.title}</h1>
        <p className={styles.jobSource}>{job.region} · 기관이 확보한 일자리</p>
      </div>
      <section className={`${styles.card} ${styles.taskCard}`}>
        <h2>어떤 일을 하나요?</h2>
        <ol className={styles.taskList}>
          {job.tasks.map((task, index) => (
            <li key={task}>
              <span aria-hidden="true" className={styles.taskNumber}>
                {index + 1}
              </span>
              <span>{task}</span>
            </li>
          ))}
        </ol>
      </section>
      <section className={styles.card}>
        <h2>일하는 조건</h2>
        <dl className={styles.detailFacts}>
          <div>
            <dt>지역</dt>
            <dd>{job.region}</dd>
          </div>
          <div>
            <dt>요일·시간</dt>
            <dd>{job.schedule}</dd>
          </div>
          <div>
            <dt>활동비·보수</dt>
            <dd>{job.compensation}</dd>
          </div>
          <div>
            <dt>배치 가능 인원</dt>
            <dd>{job.capacity}명</dd>
          </div>
        </dl>
      </section>
      <section className={styles.card}>
        <h2>함께 확인할 조건</h2>
        <ul className={styles.conditionList}>
          {job.conditions.map((condition) => (
            <li key={condition}>{condition}</li>
          ))}
        </ul>
        <p className={styles.qualificationNote}>
          공식 참여 자격은 담당 기관에서 확인합니다.
        </p>
      </section>
      <aside className={styles.participationNote}>
        관심 등록은 참여 신청이 아니에요.
        <br />
        최종 배치는 기관 담당자와 함께 확인해요.
      </aside>
      <div className={styles.detailActions}>
        <InterestButton id={job.id} title={job.title} detail />
        <Link href="/senior/jobs" className={styles.listButton}>
          목록으로 돌아가기
        </Link>
      </div>
    </>
  );
}
