"use client";

import Link from "next/link";
import { useState } from "react";
import { useJobStore } from "./job-store";
import styles from "./org-jobs.module.css";

export function JobTable() {
  const { jobs: orgJobs, ready, error } = useJobStore();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [applied, setApplied] = useState({ query: "", status: "" });
  const filtered = orgJobs.filter(
    (job) =>
      (!applied.status || job.status === applied.status) &&
      [job.title, job.region, ...job.tasks]
        .join(" ")
        .includes(applied.query.trim()),
  );

  function showAll() {
    setQuery("");
    setStatus("");
    setApplied({ query: "", status: "" });
  }

  if (!ready) return <p role="status">일자리 목록을 불러오는 중입니다.</p>;

  if (error)
    return (
      <p role="alert" className={styles.formError}>
        {error}
      </p>
    );
  return (
    <>
      <form
        aria-label="일자리 검색과 필터"
        className={styles.filters}
        onSubmit={(event) => {
          event.preventDefault();
          setApplied({ query, status });
        }}
      >
        <label>
          일자리·업무 검색
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="일자리명, 수행 업무, 지역 검색"
          />
        </label>
        <label>
          등록 상태
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">전체</option>
            <option>조건 확인 완료</option>
            <option>보완 필요</option>
          </select>
        </label>
        <button type="submit" className={styles.primaryButton}>
          일자리 조회
        </button>
      </form>
      <section className={styles.tablePanel}>
        <div className={styles.tableHeading}>
          <h2>등록된 일자리</h2>
          <p role="status">
            총 <strong>{filtered.length}</strong>건
          </p>
          {(applied.query.trim() || applied.status) && (
            <button
              type="button"
              className={styles.clearFilters}
              onClick={showAll}
            >
              전체 일자리 보기
            </button>
          )}
        </div>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <caption className={styles.srOnly}>
              기관이 확보한 일자리와 정원, 배치 가능 인원, 요구조건 확인 상태
            </caption>
            <thead>
              <tr>
                <th scope="col">일자리 / 사업 유형</th>
                <th scope="col">근무지역·시간</th>
                <th scope="col">정원</th>
                <th scope="col">배치 가능</th>
                <th scope="col">요구조건</th>
                <th scope="col">상세</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((job) => (
                <tr key={job.id}>
                  <td>
                    <Link
                      href={`/org/jobs/${job.id}`}
                      className={styles.jobTitle}
                    >
                      {job.title}
                    </Link>
                    <span className={styles.subText}>{job.category}</span>
                  </td>
                  <td>
                    {job.region}
                    <span className={styles.subText}>{job.schedule}</span>
                  </td>
                  <td className={styles.number}>{job.totalCapacity}명</td>
                  <td className={styles.number}>
                    <strong>{job.capacity}명</strong>
                  </td>
                  <td>
                    <span
                      className={
                        job.status === "보완 필요"
                          ? styles.warningBadge
                          : styles.goodBadge
                      }
                    >
                      {job.status}
                    </span>
                  </td>
                  <td>
                    <Link
                      className={styles.rowLink}
                      href={`/org/jobs/${job.id}`}
                      aria-label={`${job.title} 상세 열람`}
                    >
                      열람 <span aria-hidden="true">↗</span>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filtered.length && (
          <div className={styles.empty}>
            <h3>조건에 맞는 일자리가 없습니다</h3>
            <p>검색어 또는 등록 상태를 변경해 주세요.</p>
          </div>
        )}
      </section>
    </>
  );
}
