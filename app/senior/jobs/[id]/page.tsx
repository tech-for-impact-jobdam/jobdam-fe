import Link from "next/link";
import { Vacancy } from "@/features/senior/vacancy";
import { notFound } from "next/navigation";
import { seniorJobs } from "@/features/senior/jobs-data";
import { InterestButton } from "@/features/jobs/interest-button";
import s from "@/features/senior/senior.module.css";
export function generateStaticParams() {
  return seniorJobs.map(({ id }) => ({ id }));
}
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const job = seniorJobs.find((item) => item.id === id);
  if (!job) notFound();
  return (
    <>
      <h1>{job.title}</h1>
      <p className={s.muted}>기관이 확보한 일자리</p>
      <section className={s.card}>
        <h2>하는 일</h2>
        <p>{job.tasks.join(" · ")}</p>
        <dl>
          <dt>근무지역</dt>
          <dd>{job.region}</dd>
          <dt>요일·시간</dt>
          <dd>{job.schedule}</dd>
          <dt>보수</dt>
          <dd>{job.compensation} (가상 예시)</dd>
          <dt>사업 유형</dt>
          <dd>{job.category}</dd>
          <dt>남은 인원</dt>
          <dd>
            <Vacancy jobId={job.id} base={job.capacity} />
          </dd>
        </dl>
      </section>
      <section className={s.card}>
        <h2>근무조건</h2>
        {job.requirements.length ? (
          <dl>
            {job.requirements.map((r) => (
              <div key={r.question}>
                <dt>{r.question}</dt>
                <dd>{r.answer}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <ul>
            {job.conditions.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        )}
        <p>받을 수 있는 지원</p>
        <strong>{job.support}</strong>
      </section>
      <InterestButton id={job.id} title={job.title} detail />
      <Link className={s.secondary} href="/senior/jobs">
        목록으로
      </Link>
    </>
  );
}
