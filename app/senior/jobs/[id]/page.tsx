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
        <p>{job.summary}</p>
      </div>
      <aside className={styles.notice}>
        실제 모집 공고가 아닌 가상 예시예요. 인원·시간·활동비는 확정된 정보가
        아니에요.
      </aside>
      <section className={styles.card}>
        <h2>일하는 조건을 살펴보세요</h2>
        <dl className={styles.facts}>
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
            <dd>{job.compensation} (예시)</dd>
          </div>
          <div>
            <dt>배치 가능 인원</dt>
            <dd>{job.capacity}명 (예시)</dd>
          </div>
        </dl>
      </section>
      <section className={styles.card}>
        <h2>어떤 일을 하나요?</h2>
        <ul className={styles.bullets}>
          {job.tasks.map((task) => (
            <li key={task}>{task}</li>
          ))}
        </ul>
      </section>
      <section className={styles.card}>
        <h2>담당자와 함께 확인해요</h2>
        <ul className={styles.bullets}>
          {job.conditions.map((condition) => (
            <li key={condition}>{condition}</li>
          ))}
        </ul>
        <p>공식 사업 참여 자격과 실제 작업 조건은 담당 기관에서 확인해요.</p>
      </section>
      <section className={styles.card}>
        <h2>해보고 싶은 일인가요?</h2>
        <p>
          관심 표시는 담당자의 배치 검토에 참고하는 정보예요.
          <br />
          참여 신청이나 채용 확정은 아니에요.
        </p>
        <InterestButton id={job.id} title={job.title} />
        <p className={styles.localNote}>
          관심 목록은 이 브라우저에만 저장돼요.
        </p>
      </section>
    </>
  );
}
