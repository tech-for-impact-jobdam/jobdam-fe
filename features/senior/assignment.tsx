"use client";
import { useSeniorAuth } from "../auth/senior-context";
import { ApiAssignment } from "../service-api/senior";
import Link from "next/link";
import { useState, useRef } from "react";
import { useSenior } from "./store";
import { DeadlineNotice } from "./deadline-notice";
import { canAccept } from "./completion";
import { seniorJobs } from "./jobs-data";
import s from "./senior.module.css";
export function Assignment(props: { embedded?: boolean }) {
  return useSeniorAuth().mode === "api" ? (
    <ApiAssignment />
  ) : (
    <DemoAssignment {...props} />
  );
}
function DemoAssignment({ embedded = false }: { embedded?: boolean }) {
  const store = useSenior(),
    [checked, setChecked] = useState(false),
    [reason, setReason] = useState(""),
    [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  if (!store.ready) return <p role="status">정보를 불러오고 있어요.</p>;
  if (store.error)
    return (
      <p role="alert" className={s.error}>
        {store.error}
      </p>
    );
  const proposal = store.data.proposal,
    job = seniorJobs.find((j) => j.id === proposal?.jobId);
  if (!job || !proposal || proposal.status === "REJECTED")
    return (
      <>
        <h1>배정 제안</h1>
        <p>현재 수락을 기다리는 배정 제안이 없어요.</p>
        <Link href="/senior/home" className={s.button}>
          홈으로
        </Link>
      </>
    );
  function respond(accept: boolean) {
    if (!proposal) return;
    if (accept && !canAccept(proposal.status, checked)) {
      setError("근무조건을 먼저 확인해 주세요.");
      return;
    }
    if (!accept && !reason.trim()) {
      setError("거절 사유를 입력해 주세요.");
      return;
    }
    const at = new Date().toISOString();
    if (
      !store.save({
        homeState: accept ? "confirmed" : "screening",
        proposal: {
          ...proposal,
          status: accept ? "ACCEPTED" : "REJECTED",
          reason: accept ? null : reason.trim(),
          respondedAt: at,
        },
      })
    ) {
      setError("응답을 저장하지 못했어요. 다시 시도해 주세요.");
      return;
    }
    setError("");
    dialog.current?.close();
  }
  return (
    <>
      {embedded ? <h2>{job.title}</h2> : <h1>{job.title}</h1>}
      <p className={`${s.eyebrow} ${s.proposalIntro}`}>
        담당 기관이 제안한 일자리
      </p>
      <span
        className={`${s.badge} ${proposal.status === "PENDING" ? s.pendingBadge : ""}`}
      >
        {proposal.status === "ACCEPTED" ? "일자리 확정" : "수락 대기"}
      </span>
      {proposal.status === "PENDING" && (
        <DeadlineNotice proposal value={proposal.responseDeadline} />
      )}
      <section className={s.card}>
        <h2>하는 일</h2>
        <p>{job.tasks.join(" · ")}</p>
      </section>
      <details className={s.proposalDetails}>
        <summary>자세히 보기</summary>
        <section className={s.card} aria-label="제안 일자리 근무 정보">
          <dl className={s.jobFacts}>
            <div>
              <dt>근무지역</dt>
              <dd>{job.region}</dd>
            </div>
            <div>
              <dt>근무장소</dt>
              <dd>{job.workplace}</dd>
            </div>
            <div>
              <dt>요일·시간</dt>
              <dd>{job.schedule}</dd>
            </div>
            <div>
              <dt>보수</dt>
              <dd>{job.compensation} (가상 예시)</dd>
            </div>
            <div>
              <dt>사업 유형</dt>
              <dd>{job.category}</dd>
            </div>
          </dl>
        </section>
        <section className={s.card}>
          <h2>근무조건</h2>
          {job.requirements.length ? (
            <dl className={s.jobRequirements}>
              {job.requirements.map((requirement) => (
                <div key={requirement.question}>
                  <dt>{requirement.question}</dt>
                  <dd>{requirement.answer}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <ul>
              {job.conditions.map((condition) => (
                <li key={condition}>{condition}</li>
              ))}
            </ul>
          )}
          <dl className={`${s.jobFacts} ${s.jobSupport}`}>
            <div>
              <dt>받을 수 있는 지원</dt>
              <dd>{job.support}</dd>
            </div>
          </dl>
        </section>
        {proposal.note?.trim() && (
          <section className={s.card}>
            <h2>담당자 안내</h2>
            <p>{proposal.note}</p>
          </section>
        )}
      </details>
      {proposal.status === "PENDING" ? (
        <>
          <label className={s.check}>
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
            />
            <span>근무조건을 확인했어요</span>
          </label>
          <div className={s.nav}>
            <button
              className={s.secondary}
              onClick={() => {
                setError("");
                dialog.current?.showModal();
              }}
            >
              거절하기
            </button>
            <button
              className={s.button}
              disabled={!checked}
              onClick={() => respond(true)}
            >
              수락하기
            </button>
          </div>
        </>
      ) : (
        <p role="status" className={s.notice}>
          배정 제안을 수락했어요. 담당 기관의 안내를 기다려 주세요.
        </p>
      )}
      {error && (
        <p role="alert" className={s.error}>
          {error}
        </p>
      )}
      <dialog ref={dialog} className={s.dialog} aria-labelledby="reject-title">
        <h2 id="reject-title">배정을 거절하시겠어요?</h2>
        <p>
          거절한 일자리는 다시 제안하지 않으며, 다음 회차의 재배정은 보장되지
          않아요.
        </p>
        <label>
          거절 사유
          <textarea
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className={s.error}>
            {error}
          </p>
        )}
        <div className={s.nav}>
          <button
            className={s.secondary}
            onClick={() => {
              dialog.current?.close();
              setError("");
            }}
          >
            취소
          </button>
          <button className={s.danger} onClick={() => respond(false)}>
            거절하기
          </button>
        </div>
      </dialog>
    </>
  );
}
