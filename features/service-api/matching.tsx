"use client";
import Link from "next/link";
import { useState } from "react";
import { label, LoadState, useService } from "./client";
import { Pager, useCursor } from "./senior";
type JobType = "TYPE_1" | "TYPE_2" | "TYPE_3";
export function ApiMatching() {
  const [type, setType] = useState<JobType>("TYPE_1");
  return (
    <>
      <h2>일괄 최적 매칭 결과</h2>
      <div
        className="match-type-tabs"
        role="group"
        aria-label="매칭할 일자리 유형"
      >
        {(["TYPE_1", "TYPE_2", "TYPE_3"] as const).map((value) => (
          <button
            type="button"
            key={value}
            className={`button${value === type ? " primary" : ""}`}
            aria-pressed={value === type}
            onClick={() => setType(value)}
          >
            {label(value)}
          </button>
        ))}
      </div>
      <ol className="match-steps" aria-label="매칭 진행 단계">
        {[
          "대상 선택",
          "필수조건 판정",
          "가배정 결과 확인",
          "일괄 제안",
          "응답·다음 회차",
        ].map((name, index) => (
          <li
            key={name}
            className={index === 0 ? "active" : undefined}
            aria-current={index === 0 ? "step" : undefined}
          >
            <span>{index + 1}</span>
            {name}
          </li>
        ))}
      </ol>
      <p className="notice" role="status">
        현재는 대상 조회만 가능해요. 매칭 실행 API가 아직 배포되지 않아 필수조건
        검사·가배정·일괄 제안은 사용할 수 없습니다.
      </p>
      <div className="match-setup-grid" key={type}>
        <MatchingPeople type={type} />
        <MatchingJobs type={type} />
      </div>
      <div className="actions">
        <button className="button primary" disabled>
          필수조건 검사
        </button>
        <Link className="button quiet" href="/org/talents">
          선발 정보 관리
        </Link>
      </div>
    </>
  );
}
function MatchingPeople({ type }: { type: JobType }) {
  const cursor = useCursor();
  const query = useService("orgSeniors", {
    query: {
      participationType: type,
      profileState: "COMPLETE",
      applicationStatus: "SELECTED",
      assignmentStatus: "UNASSIGNED",
      limit: 10,
      ...(cursor.cursor ? { cursor: cursor.cursor } : {}),
    },
  });
  return (
    <section className="box" id="match-setup-people">
      <h3>대상 시니어</h3>
      <LoadState {...query} retry={query.refresh} />
      {query.data && (
        <>
          <div className="match-pick-list">
            {query.data.items.length ? (
              query.data.items.map((person) => (
                <div className="row" key={person.seniorId}>
                  <span>
                    {person.name}
                    <br />
                    <small>{person.seniorId}</small>
                  </span>
                  <Link
                    className="button"
                    href={`/org/talents/${person.seniorId}`}
                  >
                    열람
                  </Link>
                </div>
              ))
            ) : (
              <p>조건에 맞는 인력이 없습니다.</p>
            )}
          </div>
          <Pager
            {...cursor}
            nextCursor={query.data.nextCursor}
            count={query.data.items.length}
          />
        </>
      )}
    </section>
  );
}
function MatchingJobs({ type }: { type: JobType }) {
  const cursor = useCursor();
  const query = useService("orgJobs", {
    query: {
      jobType: type,
      hasVacancy: true,
      limit: 10,
      ...(cursor.cursor ? { cursor: cursor.cursor } : {}),
    },
  });
  const jobs = query.data?.items.filter((job) => job.status === "OPEN") || [];
  return (
    <section className="box" id="match-setup-jobs">
      <h3>잔여 정원이 있는 일자리</h3>
      <LoadState {...query} retry={query.refresh} />
      {query.data && (
        <>
          <div className="match-pick-list">
            {jobs.length ? (
              jobs.map((job) => (
                <div className="row" key={job.id}>
                  <span>
                    {job.title}
                    <br />
                    <small>
                      {job.id} · 잔여 정원 {job.remaining}명
                    </small>
                  </span>
                  <Link className="button" href={`/org/jobs/${job.id}`}>
                    열람
                  </Link>
                </div>
              ))
            ) : (
              <p>잔여 정원이 있는 일자리가 없습니다.</p>
            )}
          </div>
          <Pager
            {...cursor}
            nextCursor={query.data.nextCursor}
            count={jobs.length}
            unit="곳"
          />
        </>
      )}
    </section>
  );
}
