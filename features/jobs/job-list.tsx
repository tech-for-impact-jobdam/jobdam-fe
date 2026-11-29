"use client";
import Link from "next/link";
import { useSeniorAuth } from "../auth/senior-context";
import { ApiJobList } from "../service-api/senior";
import { useState } from "react";
import { seniorJobs } from "@/features/senior/jobs-data";
import type { Job } from "./data";
import { InterestButton } from "./interest-button";
import { useInterests } from "./use-interests";
import { EmptyJobs } from "./empty-jobs";
import styles from "./jobs.module.css";
export function JobList(props: { items?: Job[] }) {
  return useSeniorAuth().mode === "api" ? (
    <ApiJobList />
  ) : (
    <DemoJobList {...props} />
  );
}
function DemoJobList({ items = seniorJobs }: { items?: Job[] }) {
  const [onlyInterested, setOnlyInterested] = useState(false);
  const { ids } = useInterests();
  const visible = items.filter(
    (job) => !onlyInterested || ids.includes(job.id),
  );
  if (!items.length) return <EmptyJobs />;
  return (
    <>
      <fieldset className={styles.filters}>
        <legend>보고 싶은 일자리</legend>
        {[
          { label: "전체", value: false },
          { label: "관심 등록한 일자리", value: true },
        ].map((item) => (
          <label key={item.label} className={styles.filterChoice}>
            <input
              type="radio"
              name="job-filter"
              checked={onlyInterested === item.value}
              onChange={() => setOnlyInterested(item.value)}
            />
            {item.label}
          </label>
        ))}
      </fieldset>
      <p className={styles.srOnly} role="status">
        {visible.length}개의 일자리가 있어요
      </p>
      {visible.length ? (
        <ul className={styles.list}>
          {visible.map((job) => (
            <li key={job.id} className={styles.card}>
              <span className={styles.badge}>{job.category}</span>
              <h2>
                <Link href={`/senior/jobs/${job.id}`}>{job.title}</Link>
              </h2>
              <p>{job.summary}</p>
              <p>
                {job.region} · {job.schedule.replace(/\s+\d.*$/, "")}
              </p>
              <div className={styles.actions}>
                <Link
                  className={styles.detailButton}
                  href={`/senior/jobs/${job.id}`}
                >
                  업무·조건 보기
                  <span className={styles.srOnly}> · {job.title}</span>
                </Link>
                <InterestButton id={job.id} title={job.title} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <section className={styles.empty}>
          <h2>아직 관심 등록한 일자리가 없어요</h2>
          <p>마음에 드는 일자리에 관심을 표시해 보세요.</p>
          <button
            className={styles.detailLink}
            onClick={() => setOnlyInterested(false)}
          >
            전체 일자리 보기
          </button>
        </section>
      )}
    </>
  );
}
