"use client";
import { useSeniorAuth } from "../auth/senior-context";
import { ApiHome } from "../service-api/senior";
import Link from "next/link";
import { useSenior } from "./store";
import { remainingQuestions } from "./questions";
import { completion } from "./completion";
import { Assignment } from "./assignment";
import { seniorJobs } from "./jobs-data";
import s from "./senior.module.css";
export function Home() {
  return useSeniorAuth().mode === "api" ? <ApiHome /> : <DemoHome />;
}
function DemoHome() {
  const store = useSenior();
  if (!store.ready) return <p role="status">정보를 불러오고 있어요.</p>;
  if (store.error)
    return (
      <p role="alert" className={s.error}>
        {store.error}
      </p>
    );
  const d = store.data,
    progress = completion(d, store.organizationState),
    state =
      d.homeState === "incomplete" && progress.percent === 100
        ? "ready"
        : d.homeState;
  const name = d.answers.name;
  const job = seniorJobs.find((j) => j.id === d.proposal?.jobId);
  return (
    <>
      <h1>{name ? `${name}님, 안녕하세요.` : "나의 JOB담"}</h1>
      {state === "incomplete" ? (
        <>
          <section className={`${s.card} ${s.highlight}`}>
            <p className={s.warning}>
              <span aria-hidden="true">⚠</span> 아직 일자리에 지원할 수 없어요
            </p>
            <h2>프로필 작성 중</h2>

            <p>
              필수정보를 모두 채우면
              <br />
              일자리에 지원할 수 있어요.
            </p>
            <div className={s.progress}>
              <span>필수정보 완성도</span>
              <strong>{progress.percent}%</strong>
            </div>
            <progress
              aria-label="내 프로필 완성도"
              max={100}
              value={progress.percent}
            />
            <Link
              className={s.button}
              href={
                remainingQuestions(d.answers).length || d.draft
                  ? "/senior/interview"
                  : "/senior/profile"
              }
            >
              프로필 완성하러 가기
            </Link>
          </section>
        </>
      ) : state === "ready" ? (
        <>
          <section className={s.card}>
            <h2>경력정보를 추가해 볼까요?</h2>
            <p>
              해오신 일을 더 알려주시면
              <br />
              알맞은 일자리를 찾는 데 도움이 돼요.
            </p>
            <Link className={s.button} href="/senior/experience">
              경력정보 추가하기
            </Link>
          </section>
          <section className={`${s.card} ${s.highlight}`}>
            <p className={s.eligible}>
              <span aria-hidden="true">✓</span> 일자리 지원 가능
            </p>
            <h2>필수 프로필 작성 완료</h2>
            <div className={s.progress}>
              <span>필수정보 완성도</span>
              <strong>100%</strong>
            </div>
            <progress aria-label="내 프로필 완성도" value={100} max={100} />
            <Link className={s.button} href="/senior/jobs">
              일자리 살펴보기
            </Link>
            <Link className={s.secondary} href="/senior/profile">
              내 프로필 보기
            </Link>
          </section>
        </>
      ) : state === "screening" ? (
        <section className={`${s.card} ${s.highlight}`}>
          <span className={s.badge}>심사 중</span>
          <h2>지원 내용을 확인하고 있어요.</h2>
          <p>
            담당 기관에서 심사하고 있어요.
            <br />
            일자리가 배정되면 알려드릴게요.
          </p>
          <Link className={s.secondary} href="/senior/jobs">
            일자리 살펴보기
          </Link>
        </section>
      ) : state === "pending" ? (
        <Assignment embedded />
      ) : (
        <section className={`${s.card} ${s.highlight}`}>
          <p className={s.eligible}>일자리 확정</p>
          <h2>일자리가 확정됐어요</h2>
          <h3>{job?.title || "확정한 일자리"}</h3>
          {job && (
            <dl>
              <dt>장소</dt>
              <dd>{job.region}</dd>
              <dt>요일·시간</dt>
              <dd>{job.schedule}</dd>
              <dt>하는 일</dt>
              <dd>{job.tasks.join(" · ")}</dd>
            </dl>
          )}
          <Link className={s.button} href="/senior/assignment">
            일자리 자세히 보기
          </Link>
        </section>
      )}
      {d.proposal?.status === "REJECTED" && (
        <p className={s.notice}>
          거절 의사를 전달했어요. 담당 기관에서 재배정을 검토해요.
        </p>
      )}
    </>
  );
}
