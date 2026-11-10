"use client";

import Link from "next/link";
import { EmptyJobs } from "./empty-jobs";
import { useState } from "react";
import { TextField } from "@/components/ui/text-field";
import { Checkbox } from "@/components/ui/checkbox";
import { jobs, type Job } from "./data";
import { InterestButton } from "./interest-button";
import { useInterests } from "./use-interests";
import styles from "./jobs.module.css";

export function JobList({ items = jobs }: { items?: Job[] }) {
  const [query, setQuery] = useState("");
  const [onlyInterested, setOnlyInterested] = useState(false);
  const { ids } = useInterests();
  const normalized = query.trim().toLocaleLowerCase();
  const visible = items.filter(
    (job) =>
      (!onlyInterested || ids.includes(job.id)) &&
      [
        job.title,
        job.summary,
        job.category,
        job.region,
        job.schedule,
        ...job.tasks,
      ]
        .join(" ")
        .toLocaleLowerCase()
        .includes(normalized),
  );

  if (items.length === 0) return <EmptyJobs />;

  return (
    <>
      <section className={styles.filters} aria-label="일자리 검색과 필터">
        <TextField
          label="어떤 일을 찾으세요?"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="일 이름이나 지역을 적어주세요"
        />
        <Checkbox
          checked={onlyInterested}
          onChange={(event) => setOnlyInterested(event.target.checked)}
        >
          관심 등록한 일자리만 보기
        </Checkbox>
      </section>
      <p className={styles.participationNote}>
        관심 등록은 참여 신청이 아니에요.
        <br />
        최종 배치는 기관 담당자와 함께 확인해요.
      </p>
      <p className={styles.count} role="status">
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
              <dl className={styles.facts}>
                <div>
                  <dt>지역</dt>
                  <dd>{job.region}</dd>
                </div>
                <div>
                  <dt>시간</dt>
                  <dd>{job.schedule}</dd>
                </div>
              </dl>
              <div className={styles.actions}>
                <Link
                  className={styles.detailButton}
                  href={`/senior/jobs/${job.id}`}
                >
                  어떤 일인지 보기
                  <span className={styles.srOnly}> · {job.title}</span>
                </Link>
                <InterestButton id={job.id} title={job.title} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <section className={styles.empty}>
          <h2>
            {onlyInterested && !query
              ? "아직 관심 등록한 일자리가 없어요"
              : "조건에 맞는 일자리가 없어요"}
          </h2>
          <p>다른 검색어를 입력하거나 관심 목록 선택을 해제해 보세요.</p>
          <button
            className={styles.detailLink}
            onClick={() => {
              setQuery("");
              setOnlyInterested(false);
            }}
          >
            전체 일자리 보기
          </button>
        </section>
      )}
    </>
  );
}
