"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useSeniorAuth } from "../auth/senior-context";
import { ApiProfileContent } from "./profile";
import { CompletionStatus } from "./profile";
import {
  ServiceError,
  service,
  useService,
  useMutation,
  LoadState,
  label,
  schedule,
  pay,
} from "./client";
import type { ServiceData } from "./contracts";
import s from "../senior/senior.module.css";
import jobsStyle from "../jobs/jobs.module.css";

export function useCursor() {
  const [pages, setPages] = useState<Array<string | undefined>>([undefined]);
  return {
    cursor: pages.at(-1),
    page: pages.length,
    next: (value: string) => setPages((p) => [...p, value]),
    back: () => setPages((p) => p.slice(0, -1)),
  };
}
export function Pager({
  page,
  nextCursor,
  next,
  back,
}: {
  page: number;
  nextCursor: string | null;
  next: (v: string) => void;
  back: () => void;
}) {
  return (
    <nav aria-label="목록 페이지">
      <button
        type="button"
        className="button"
        disabled={page === 1}
        onClick={back}
      >
        이전
      </button>
      <span> {page} 페이지 </span>
      <button
        type="button"
        className="button"
        disabled={!nextCursor}
        onClick={() => nextCursor && next(nextCursor)}
      >
        다음
      </button>
    </nav>
  );
}
export function ApiJobList() {
  const [only, setOnly] = useState(false);
  return (
    <>
      <fieldset className={jobsStyle.filters}>
        <legend>보고 싶은 일자리</legend>
        <label className={jobsStyle.filterChoice}>
          <input type="radio" checked={!only} onChange={() => setOnly(false)} />{" "}
          전체
        </label>
        <label className={jobsStyle.filterChoice}>
          <input type="radio" checked={only} onChange={() => setOnly(true)} />{" "}
          관심 등록한 일자리
        </label>
      </fieldset>
      <JobsPage key={String(only)} only={only} />
    </>
  );
}
function JobsPage({ only }: { only: boolean }) {
  const cursor = useCursor(),
    query = useService("seniorJobs", {
      query: {
        interestOnly: only,
        limit: 10,
        ...(cursor.cursor ? { cursor: cursor.cursor } : {}),
      },
    });
  return (
    <>
      <LoadState {...query} retry={query.refresh} />
      {query.data && (
        <>
          {!query.data.items.length && <p>표시할 일자리가 없어요.</p>}
          {query.data.items.map((job) => (
            <section key={job.id} className={s.card}>
              <span className={s.badge}>{label(job.programType)}</span>
              <h2>{job.title}</h2>
              <p>{job.description}</p>
              <p>
                {job.regionLabel} · {schedule(job)}
              </p>
              <p>남은 인원 {job.remaining}명</p>
              <Link className={s.button} href={`/senior/jobs/${job.id}`}>
                업무·조건 보기
              </Link>
              <ApiInterest
                id={job.id}
                interested={job.interested}
                refresh={query.refresh}
              />
            </section>
          ))}
          <Pager {...cursor} nextCursor={query.data.nextCursor} />
        </>
      )}
    </>
  );
}
function ApiInterest({
  id,
  interested,
  refresh,
}: {
  id: string;
  interested: boolean;
  refresh: () => void;
}) {
  const mutation = useMutation(),
    auth = useSeniorAuth();
  return (
    <>
      <button
        type="button"
        className={s.secondary}
        disabled={mutation.pending}
        onClick={() =>
          mutation.run(async () => {
            if (!auth.hasSession)
              throw Error("관심 등록하려면 먼저 로그인해 주세요.");
            if (interested)
              await service("removeInterest", { params: { jobId: id } });
            else
              await service("addInterest", { params: { jobId: id }, body: {} });
            refresh();
          })
        }
      >
        {interested ? "관심 취소" : "♡ 관심 등록"}
      </button>
      {mutation.message && <p role="status">{mutation.message}</p>}
    </>
  );
}
export function ApiJobDetail({ id }: { id: string }) {
  const query = useService("seniorJob", { params: { jobId: id } }),
    job = query.data;
  return (
    <>
      <LoadState {...query} retry={query.refresh} />
      {job && (
        <>
          <h1>{job.title}</h1>
          <p className={s.muted}>기관이 확보한 일자리</p>
          <section className={s.card}>
            <h2>하는 일</h2>
            <p>{job.description || "담당 기관에 문의해 주세요."}</p>
          </section>
          <section className={s.card}>
            <dl className={s.jobFacts}>
              <div>
                <dt>근무지역</dt>
                <dd>
                  {[job.address, job.addressDetail].filter(Boolean).join(" ") ||
                    "담당 기관 확인"}
                </dd>
              </div>
              <div>
                <dt>요일·시간</dt>
                <dd>{schedule(job)}</dd>
              </div>
              <div>
                <dt>보수</dt>
                <dd>{pay(job)}</dd>
              </div>
              <div>
                <dt>사업 유형</dt>
                <dd>{label(job.programType)}</dd>
              </div>
              <div>
                <dt>남은 인원</dt>
                <dd>{job.remaining}명</dd>
              </div>
            </dl>
          </section>
          <section className={s.card}>
            <h2>근무조건</h2>
            <p>
              {job.qualificationNote || "담당 기관에 근무조건을 확인해 주세요."}
            </p>
            <p>{job.scheduleNote}</p>
            <h3>받을 수 있는 지원</h3>
            <p>{job.supportNote || "담당 기관 확인"}</p>
          </section>
          <ApiInterest
            id={id}
            interested={job.interested}
            refresh={query.refresh}
          />
        </>
      )}
      <Link href="/senior/jobs" className={s.secondary}>
        목록으로
      </Link>
    </>
  );
}
export function ApiHome() {
  const profile = useService("seniorProfile", {});
  const definitions = useService("profileQuestions", {});
  const query = useService("seniorSummary", {}),
    data = query.data;
  return (
    <>
      <LoadState {...query} retry={query.refresh} />
      {data && (
        <>
          <h1>
            {data.displayName
              ? `${data.displayName}님, 안녕하세요.`
              : "나의 JOB담"}
          </h1>
          <LoadState {...profile} retry={profile.refresh} />
          {profile.data && (
            <CompletionStatus
              value={profile.data.completeness}
              fields={definitions.data?.fields}
            />
          )}
          {data.offer ? (
            <section className={`${s.card} ${s.highlight}`}>
              <span className={s.badge}>{label(data.offer.status)}</span>
              <h2>{data.offer.title}</h2>
              <Link href="/senior/assignment" className={s.button}>
                {data.offer.status === "ACCEPTED"
                  ? "일자리 자세히 보기"
                  : "배정 제안 확인하기"}
              </Link>
            </section>
          ) : (
            <section className={`${s.card} ${s.highlight}`}>
              <h2>
                {data.homeState === "CONFIRMED"
                  ? "일자리가 확정됐어요."
                  : data.homeState === "OFFERED"
                    ? "배정 제안을 확인해 주세요."
                    : data.homeState === "UNDER_REVIEW"
                      ? "지원 내용을 확인하고 있어요."
                      : data.homeState === "WAITING_ASSIGNMENT"
                        ? "일자리 배정을 기다리고 있어요."
                        : "내 프로필을 확인해 주세요."}
              </h2>
              <p>신청 상태: {label(data.applicationStatus)}</p>
              <Link href="/senior/profile" className={s.button}>
                내 정보 보기
              </Link>
            </section>
          )}
          <Link href="/senior/jobs" className={s.secondary}>
            일자리 살펴보기
          </Link>
        </>
      )}
    </>
  );
}
export function ApiAssignment() {
  const summary = useService("seniorSummary", {});
  return (
    <>
      <LoadState {...summary} retry={summary.refresh} />
      {summary.data &&
        (summary.data.offer ? (
          <Offer
            key={summary.data.offer.id}
            id={summary.data.offer.id}
            refreshSummary={summary.refresh}
          />
        ) : (
          <>
            <h1>배정 제안</h1>
            <p>현재 확인할 제안이 없어요.</p>
            <Link href="/senior/home">홈으로</Link>
          </>
        ))}
    </>
  );
}
function Offer({
  id,
  refreshSummary,
}: {
  id: string;
  refreshSummary: () => void;
}) {
  const query = useService("seniorOffer", { params: { offerId: id } }),
    mutation = useMutation(),
    [read, setRead] = useState(false),
    [rejecting, setRejecting] = useState(false),
    [reason, setReason] = useState("");
  const [fallbackJob, setFallbackJob] = useState<
    ServiceData["seniorJob"] | null
  >(null);
  const offer = query.data,
    job = offer?.jobSnapshot || fallbackJob;
  async function respond(accept: boolean) {
    await mutation.run(async (key) => {
      if (accept && !read) throw Error("근무조건을 먼저 확인해 주세요.");
      if (!accept && !reason.trim()) throw Error("거절 사유를 입력해 주세요.");
      const body: import("./contracts").ServiceInputs["respondOffer"]["body"] =
        accept
          ? { decision: "ACCEPT", conditionsRead: true }
          : { decision: "REJECT", rejectReason: reason.trim() };
      try {
        await service("respondOffer", {
          params: { offerId: id },
          body,
          idempotencyKey: key(JSON.stringify({ id, body })),
        });
      } catch (error) {
        if (
          error instanceof ServiceError &&
          [404, 409].includes(error.status)
        ) {
          query.refresh();
          refreshSummary();
        }
        throw error;
      }
      setRejecting(false);
      query.refresh();
      refreshSummary();
    });
  }
  return (
    <>
      <LoadState {...query} retry={query.refresh} />
      {offer && (
        <>
          <h1>{job?.title || "배정 제안"}</h1>
          <span className={s.badge}>{label(offer.status)}</span>
          <p>{offer.proposalNote}</p>
          {!offer.jobSnapshot && !fallbackJob && (
            <OfferJobLookup id={offer.jobId} ready={setFallbackJob} />
          )}
          {job ? (
            <section className={s.card}>
              <h2>하는 일</h2>
              <p>{job.description}</p>
              <dl>
                <dt>장소</dt>
                <dd>
                  {[job.address, job.addressDetail].filter(Boolean).join(" ") ||
                    "담당 기관 확인"}
                </dd>
                <dt>요일·시간</dt>
                <dd>{schedule(job)}</dd>
                <dt>보수</dt>
                <dd>{pay(job)}</dd>
              </dl>
              <h2>받을 수 있는 지원</h2>
              <p>{job.supportNote || "담당 기관 확인"}</p>
            </section>
          ) : (
            <p>근무조건을 불러오지 못했어요. 담당 기관에 확인해 주세요.</p>
          )}
          {offer.status === "PROPOSED" && (
            <>
              <label className={s.check}>
                <input
                  type="checkbox"
                  checked={read}
                  onChange={(e) => setRead(e.target.checked)}
                />
                근무조건을 확인했어요.
              </label>
              <button
                className={s.button}
                disabled={mutation.pending || !read || !job}
                onClick={() => respond(true)}
              >
                제안을 수락할게요
              </button>
              <button
                className={s.secondary}
                disabled={mutation.pending}
                onClick={() => setRejecting(true)}
              >
                제안을 거절할게요
              </button>
              {rejecting && (
                <section className={s.card}>
                  <label className={s.field}>
                    거절 사유
                    <textarea
                      maxLength={255}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </label>
                  <button
                    className={s.button}
                    disabled={mutation.pending}
                    onClick={() => respond(false)}
                  >
                    거절 사유 보내기
                  </button>
                  <button
                    className={s.secondary}
                    onClick={() => setRejecting(false)}
                  >
                    취소
                  </button>
                </section>
              )}
            </>
          )}
          {mutation.message && <p role="alert">{mutation.message}</p>}
          <Link href="/senior/home" className={s.secondary}>
            홈으로
          </Link>
        </>
      )}
    </>
  );
}
export function ApiProfile() {
  return <ApiProfileContent />;
}
export function Consents() {
  const query = useService("seniorConsents", {}),
    mutation = useMutation(),
    [open, setOpen] = useState(false);
  return (
    <section className={s.card}>
      <h2>약관·동의</h2>
      <LoadState {...query} retry={query.refresh} />
      {query.data && (
        <>
          <p>이용약관: {query.data.consents.terms ? "동의" : "미동의"}</p>
          <p>
            개인정보 수집·이용:{" "}
            {query.data.consents.privacy ? "동의" : "미동의"}
          </p>
          <label className={s.check}>
            <input
              type="checkbox"
              checked={query.data.consents.marketing}
              disabled={mutation.pending}
              onChange={(e) => {
                const marketing = e.target.checked;
                mutation.run(async () => {
                  await service("saveConsents", { body: { marketing } });
                  query.refresh();
                  mutation.setMessage("동의 설정을 저장했어요.");
                });
              }}
            />
            [선택] 서비스 소식·혜택 안내
          </label>
          <button className={s.textButton} onClick={() => setOpen((v) => !v)}>
            동의 변경 이력 {open ? "닫기" : "보기"}
          </button>
          {open && <ConsentEvents />}
        </>
      )}
      {mutation.message && <p role="status">{mutation.message}</p>}
    </section>
  );
}
export function ConsentEvents({ purpose }: { purpose?: string } = {}) {
  const cursor = useCursor(),
    query = useService("consentEvents", {
      query: { limit: 10, ...(cursor.cursor ? { cursor: cursor.cursor } : {}) },
    });
  const names: Record<string, string> = {
    TERMS: "이용약관",
    PRIVACY: "개인정보",
    MARKETING: "서비스 소식·혜택",
    PUBLIC_PROFILE: "프로필 공개",
  };
  return (
    <>
      <LoadState {...query} retry={query.refresh} />
      {query.data && (
        <>
          {!query.data.items.filter(
            (event) => !purpose || event.purpose === purpose,
          ).length && <p>동의 변경 기록이 없어요.</p>}
          <ul>
            {query.data.items
              .filter((event) => !purpose || event.purpose === purpose)
              .map((event, i) => (
                <li key={i}>
                  {names[event.purpose]} · {event.granted ? "동의" : "철회"} ·{" "}
                  {new Date(event.at).toLocaleString("ko-KR", {
                    timeZone: "Asia/Seoul",
                  })}{" "}
                  · {event.version}
                </li>
              ))}
          </ul>
          <Pager {...cursor} nextCursor={query.data.nextCursor} />
        </>
      )}
    </>
  );
}
export type ApiSeniorJob = ServiceData["seniorJob"];

function OfferJobLookup({
  id,
  ready,
}: {
  id: string;
  ready: (job: ServiceData["seniorJob"]) => void;
}) {
  const query = useService("seniorJob", { params: { jobId: id } });
  useEffect(() => {
    if (query.data) ready(query.data);
  }, [query.data, ready]);
  return <LoadState {...query} retry={query.refresh} />;
}
