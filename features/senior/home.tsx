"use client";
import { useSeniorAuth } from "../auth/senior-context";
import { ApiHome } from "../service-api/senior";
import Link from "next/link";
import { useSenior } from "./store";
import { remainingQuestions } from "./questions";
import { DeadlineNotice } from "./deadline-notice";
import { publishedOutcome } from "./home-outcome";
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
    outcome = publishedOutcome(store.organizationState, d.phone),
    progress = completion(d, store.organizationState),
    state =
      outcome && !["PENDING", "ACCEPTED"].includes(d.proposal?.status || "")
        ? "unassigned"
        : ["incomplete", "ready"].includes(d.homeState)
          ? progress.complete
            ? "ready"
            : "incomplete"
          : d.homeState;
  const additional = remainingQuestions(d.answers);
  const allComplete = progress.complete && !additional.length;
  const name = d.answers.name;
  const job = seniorJobs.find((j) => j.id === d.proposal?.jobId);
  return (
    <>
      <h1>{name ? `${name}님, 안녕하세요.` : "나의 JOB담"}</h1>
      {state === "incomplete" ? (
        <>
          <DeadlineNotice value={d.profileRegistrationDeadline} />
          <section className={`${s.card} ${s.highlight}`}>
            <p className={s.warning}>아직 일자리에 지원할 수 없어요</p>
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
          {!allComplete && (
            <section className={s.card}>
              <h2>
                {d.experiences.length
                  ? "추가정보를 채워볼까요?"
                  : "경력정보를 추가해 볼까요?"}
              </h2>
              <p>
                {d.experiences.length ? (
                  <>
                    추가정보도 작성하면
                    <br />
                    프로필을 모두 완성할 수 있어요.
                  </>
                ) : (
                  <>
                    해오신 일을 더 알려주시면
                    <br />
                    알맞은 일자리를 찾는 데 도움이 돼요.
                  </>
                )}
              </p>
              <Link
                className={s.button}
                href={
                  d.experiences.length
                    ? "/senior/interview"
                    : "/senior/experience"
                }
              >
                {d.experiences.length
                  ? "추가정보 작성하기"
                  : "경력정보 추가하기"}
              </Link>
            </section>
          )}
          <section className={`${s.card} ${s.highlight}`}>
            <p className={s.eligible}>
              <span aria-hidden="true">✓</span> 일자리 지원 가능
            </p>
            <h2>
              {allComplete ? "프로필 작성 완료" : "필수 프로필 작성 완료"}
            </h2>
            <div className={s.progress}>
              <span>{allComplete ? "프로필 완성도" : "필수정보 완성도"}</span>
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
      ) : state === "unassigned" ? (
        <section className={`${s.card} ${s.highlight}`}>
          <p className={s.eyebrow}>이번 회차 미배정</p>
          {outcome?.reasonCode === "NO_LONGER_WILLING" ? (
            <>
              <h2>참여 의사를 철회하셨어요</h2>
              <p>
                참여 의사를 철회하여
                <br />
                이번 배정에서 제외되었어요.
              </p>
              <p className={s.muted}>
                다시 참여하려면
                <br />
                담당 기관에 문의해 주세요.
              </p>
            </>
          ) : (
            <>
              <h2>현재 적합한 일자리가 없습니다</h2>
              <p>
                이번 배정에서는
                <br />
                일자리를 연결하지 못했어요.
              </p>
              <p>
                추후 재배정 과정에서
                <br />
                알맞은 일자리가 생기면
                <br />
                배정받을 수 있어요.
              </p>
              <p className={s.muted}>
                일자리 조건과 남은 정원에 따라
                <br />
                배정 여부가 달라질 수 있어요.
              </p>
            </>
          )}
          <Link className={s.textButton} href="/senior/profile">
            내 프로필 보기
          </Link>
        </section>
      ) : state === "screening" ? (
        <section className={`${s.card} ${s.highlight}`}>
          <span className={s.homeStatus}>지원 완료</span>
          <h2>심사 중입니다</h2>
          <p>
            담당 기관에서
            <br />
            일자리 지원 대상인지 확인하고 있어요.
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
            <dl className={s.jobFacts}>
              <div>
                <dt>장소</dt>
                <dd>{job.workplace || job.region}</dd>
              </div>
              <div>
                <dt>요일</dt>
                <dd>{job.schedule.split(" ")[0]}</dd>
              </div>
              <div>
                <dt>시간</dt>
                <dd>{job.schedule.split(" ").slice(1).join(" ")}</dd>
              </div>
              <div>
                <dt>하는 일</dt>
                <dd>{job.tasks.join(" · ")}</dd>
              </div>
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
