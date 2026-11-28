"use client";
import { useSeniorAuth } from "../auth/senior-context";
import { ApiAssignment } from "../service-api/senior";
import Link from "next/link";
import { useState, useRef } from "react";
import { useSenior } from "./store";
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
        history: [
          ...store.data.history,
          {
            action: accept ? "ACCEPTED" : "REJECTED",
            reason: accept ? null : reason.trim(),
            at,
          },
        ],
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
      <p className={s.eyebrow}>담당 기관이 제안한 일자리</p>
      <span className={s.badge}>
        {proposal.status === "ACCEPTED" ? "일자리 확정" : "수락 대기"}
      </span>
      <section className={s.card}>
        <h2>하는 일</h2>
        <p>{job.tasks.join(" · ")}</p>
        <details>
          <summary>자세히 보기</summary>
          <dl>
            <dt>근무지역</dt>
            <dd>{job.region}</dd>
            <dt>요일·시간</dt>
            <dd>{job.schedule}</dd>
            <dt>보수</dt>
            <dd>{job.compensation} (가상 예시)</dd>
            <dt>사업 유형</dt>
            <dd>{job.category}</dd>
          </dl>
          <h2>근무조건</h2>
          <ul>
            {job.conditions.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <p>받을 수 있는 지원: {job.support}</p>
        </details>
      </section>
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
        <h2 id="reject-title">배정 제안을 거절할까요?</h2>
        <p>
          거절하면 배정 순위가 뒤로 밀리거나 재배정까지 시간이 걸릴 수 있어요.
        </p>
        <label>
          거절 사유 (필수)
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className={s.error}>
            {error}
          </p>
        )}
        <button className={s.danger} onClick={() => respond(false)}>
          거절 확정하기
        </button>
        <button
          className={s.secondary}
          onClick={() => {
            dialog.current?.close();
            setError("");
          }}
        >
          돌아가기
        </button>
      </dialog>
    </>
  );
}
