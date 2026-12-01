"use client";

import Link from "next/link";
import { useState } from "react";
import { useTalentReviews } from "./review-store";
import styles from "@/features/org-jobs/org-jobs.module.css";
import talentStyles from "./talents.module.css";

type Filters = {
  query: string;
  selection: string;
  verification: string;
  region: string;
};
const empty: Filters = {
  query: "",
  selection: "",
  verification: "",
  region: "",
};

export function TalentTable() {
  const { talents, ready, error } = useTalentReviews();
  const [filters, setFilters] = useState(empty);
  const [applied, setApplied] = useState(empty);
  const filtered = talents.filter(
    (talent) =>
      (!applied.selection || talent.selection === applied.selection) &&
      (!applied.verification || talent.verification === applied.verification) &&
      (!applied.region || talent.region === applied.region) &&
      [talent.name, talent.experience, talent.preferredWork, ...talent.skills]
        .join(" ")
        .includes(applied.query.trim()),
  );
  const update = (key: keyof Filters, value: string) =>
    setFilters((current) => ({ ...current, [key]: value }));
  if (!ready) return <p role="status">인력풀을 불러오는 중입니다.</p>;
  if (error)
    return (
      <p role="alert" className={styles.formError}>
        {error}
      </p>
    );
  return (
    <>
      <form
        className={`${styles.filters} ${talentStyles.filters}`}
        aria-label="시니어 검색과 필터"
        onSubmit={(event) => {
          event.preventDefault();
          setApplied(filters);
        }}
      >
        <label>
          이름·경력 검색
          <input
            type="search"
            value={filters.query}
            onChange={(event) => update("query", event.target.value)}
            placeholder="이름, 경력, 희망 업무 검색"
          />
        </label>
        <label>
          공식 선발 상태
          <select
            value={filters.selection}
            onChange={(event) => update("selection", event.target.value)}
          >
            <option value="">전체</option>
            <option>선발 완료</option>
            <option>대기</option>
            <option>심사 중</option>
          </select>
        </label>
        <label>
          정보 확인 상태
          <select
            value={filters.verification}
            onChange={(event) => update("verification", event.target.value)}
          >
            <option value="">전체</option>
            <option>추가 확인 필요</option>
            <option>기관 확인 완료</option>
            <option>미검토</option>
          </select>
        </label>
        <label>
          희망 지역
          <select
            value={filters.region}
            onChange={(event) => update("region", event.target.value)}
          >
            <option value="">전체</option>
            {[...new Set(talents.map((talent) => talent.region))].map(
              (region) => (
                <option key={region}>{region}</option>
              ),
            )}
          </select>
        </label>
        <button type="submit" className={styles.primaryButton}>
          조건으로 조회
        </button>
      </form>
      <section className={styles.tablePanel}>
        <div className={styles.tableHeading}>
          <h2>담당 시니어</h2>
          <p role="status">
            총 <strong>{filtered.length}</strong>명
          </p>
          {Object.values(applied).some(Boolean) && (
            <button
              type="button"
              className={styles.clearFilters}
              onClick={() => {
                setFilters(empty);
                setApplied(empty);
              }}
            >
              전체 인력 보기
            </button>
          )}
        </div>
        <div className={styles.tableScroll}>
          <table className={`${styles.table} ${talentStyles.table}`}>
            <caption className={styles.srOnly}>
              기관 담당 시니어의 경험·희망조건과 공식 선발·정보 확인 상태
            </caption>
            <thead>
              <tr>
                <th scope="col">이름</th>
                <th scope="col">경험·희망</th>
                <th scope="col">공식 선발</th>
                <th scope="col">정보 확인</th>
                <th scope="col">상세</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((talent) => (
                <tr key={talent.id}>
                  <td>
                    <Link
                      className={styles.jobTitle}
                      href={`/org/talents/${talent.id}`}
                    >
                      {talent.name}
                    </Link>
                    <span className={styles.subText}>
                      {talent.id.toUpperCase()}
                    </span>
                  </td>
                  <td>
                    {talent.experience}
                    <span className={styles.subText}>
                      {talent.preferredWork} · {talent.schedule}
                    </span>
                  </td>
                  <td>
                    <span
                      className={
                        talent.selection === "선발 완료"
                          ? styles.goodBadge
                          : styles.warningBadge
                      }
                    >
                      {talent.selection}
                    </span>
                  </td>
                  <td>
                    <span
                      className={
                        talent.verification === "기관 확인 완료"
                          ? styles.goodBadge
                          : talent.verification === "미검토"
                            ? talentStyles.neutralBadge
                            : styles.warningBadge
                      }
                    >
                      {talent.verification}
                    </span>
                  </td>
                  <td>
                    <Link
                      href={`/org/talents/${talent.id}`}
                      className={styles.rowLink}
                      aria-label={`${talent.name} 상세 열람`}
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
            <h3>조건에 맞는 시니어가 없습니다</h3>
            <p>검색어 또는 선발·정보 확인 상태를 변경해 주세요.</p>
          </div>
        )}
      </section>
    </>
  );
}
