"use client";
import Link from "next/link";
import { offerResponseExpired } from "./offer-response-window";
import { Heart, JobRegion } from "./job-presentation";
import { DeadlineNotice } from "../senior/deadline-notice";
import { useState, useEffect, useRef } from "react";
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
  count,
  total,
  unit = "명",
}: {
  page: number;
  nextCursor: string | null;
  next: (v: string) => void;
  back: () => void;
  count?: number;
  total?: number;
  unit?: string;
}) {
  return (
    <nav className="match-pagination" aria-label="목록 페이지">
      {count !== undefined && (
        <span role="status">
          {total !== undefined
            ? `${total}${unit} 중 ${count ? (page - 1) * 10 + 1 : 0}-${count ? (page - 1) * 10 + count : 0}${unit}`
            : `이번 페이지 ${count}${unit}`}
        </span>
      )}
      <div>
        <button
          type="button"
          className="button"
          disabled={page === 1}
          onClick={back}
        >
          이전
        </button>
        <span>
          {page}
          {total !== undefined
            ? ` / ${Math.max(1, Math.ceil(total / 10))}`
            : ""}{" "}
          페이지
        </span>
        <button
          type="button"
          className="button"
          disabled={!nextCursor}
          onClick={() => nextCursor && next(nextCursor)}
        >
          다음
        </button>
      </div>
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
              <span className={s.programBadge}>{label(job.programType)}</span>
              <h2>{job.title}</h2>
              <p>{job.description}</p>
              <p>
                {[job.regionLabel, schedule(job)].filter(Boolean).join(" · ")}
              </p>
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
  detail = false,
}: {
  id: string;
  interested: boolean;
  refresh: () => void;
  detail?: boolean;
}) {
  const mutation = useMutation(),
    auth = useSeniorAuth();
  return (
    <>
      <button
        type="button"
        className={`${detail ? s.button : s.secondary} ${jobsStyle.interestButton}`}
        aria-pressed={interested}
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
        <Heart selected={interested} />
        {interested ? "관심 취소" : "관심 등록"}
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
                  <JobRegion regionId={job.regionId} />
                </dd>
              </div>
              <div>
                <dt>근무장소</dt>
                <dd>
                  {[job.address, job.addressDetail].filter(Boolean).join(" ") ||
                    "미등록"}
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
            <dl className={s.jobRequirements}>
              <div>
                <dt>근무조건</dt>
                <dd>
                  {job.qualificationNote ||
                    (job.requirements.length
                      ? "세부 조건 정보 미제공"
                      : "등록된 조건 없음")}
                </dd>
              </div>
              {job.scheduleNote && (
                <div>
                  <dt>일정 안내</dt>
                  <dd>{job.scheduleNote}</dd>
                </div>
              )}
              <div className={s.jobSupport}>
                <dt>받을 수 있는 지원</dt>
                <dd>{job.supportNote || "미등록"}</dd>
              </div>
            </dl>
          </section>
          <ApiInterest
            detail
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
  const profile = useService("seniorProfile", {}),
    definitions = useService("profileQuestions", {}),
    query = useService("seniorSummary", {}),
    data = query.data;
  const error = query.error || profile.error || definitions.error;
  return (
    <>
      <LoadState
        loading={
          !error && (query.loading || profile.loading || definitions.loading)
        }
        error={error}
        retry={() => {
          [query, profile, definitions]
            .filter((q) => q.error)
            .forEach((q) => q.refresh());
        }}
      />
      {data && profile.data && (
        <>
          <h1>
            {data.displayName
              ? `${data.displayName}님, 안녕하세요.`
              : "나의 JOB담"}
          </h1>
          {data.offer ? (
            <Offer
              key={data.offer.id}
              id={data.offer.id}
              refreshSummary={query.refresh}
              embedded
            />
          ) : data.homeState === "UNDER_REVIEW" ? (
            <section className={`${s.card} ${s.highlight}`}>
              <span className={s.homeStatus}>지원 완료</span>
              <h2>심사 중입니다</h2>
              <p>
                담당 기관에서
                <br />
                일자리 지원 대상인지 확인하고 있어요.
              </p>
              <p className={s.muted}>결과가 나오면 알려드릴게요.</p>
            </section>
          ) : (
            <>
              {!profile.data.completeness.isComplete && <DeadlineNotice />}
              <CompletionStatus
                value={profile.data.completeness}
                fields={definitions.data?.fields}
                home
              />
            </>
          )}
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
  embedded = false,
}: {
  id: string;
  refreshSummary: () => void;
  embedded?: boolean;
}) {
  const query = useService("seniorOffer", { params: { offerId: id } }),
    mutation = useMutation(),
    [read, setRead] = useState(false),
    [reason, setReason] = useState("");
  const rejectDialog = useRef<HTMLDialogElement>(null);
  const [fallbackJob, setFallbackJob] = useState<
    ServiceData["seniorJob"] | null
  >(null);
  const offer = query.data,
    job = offer?.jobSnapshot || fallbackJob;
  const [responseNow, setResponseNow] = useState(Date.now);
  useEffect(() => {
    if (!offer?.responseDeadline) return;
    const timer = setInterval(() => setResponseNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [offer?.responseDeadline]);
  const responseExpired = offerResponseExpired(
    offer?.responseDeadline,
    responseNow,
  );
  async function respond(accept: boolean) {
    await mutation.run(async (key) => {
      if (offerResponseExpired(offer?.responseDeadline))
        throw Error("일자리 응답 기한이 지났어요. 담당 기관에 문의해 주세요.");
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
          [404, 409, 410].includes(error.status)
        ) {
          query.refresh();
          refreshSummary();
        }
        throw error;
      }
      rejectDialog.current?.close();
      query.refresh();
      refreshSummary();
    });
  }
  return (
    <>
      <LoadState {...query} retry={query.refresh} />
      {offer && (
        <>
          {embedded ? (
            <h2>{job?.title || "배정 제안"}</h2>
          ) : (
            <h1>{job?.title || "배정 제안"}</h1>
          )}
          <p className={`${s.eyebrow} ${s.proposalIntro}`}>
            담당 기관이 제안한 일자리
          </p>
          <span
            className={`${s.badge} ${offer.status === "PROPOSED" ? s.pendingBadge : ""}`}
          >
            {offer.status === "PROPOSED" ? "수락 대기" : label(offer.status)}
          </span>
          {offer.status === "PROPOSED" && (
            <DeadlineNotice
              proposal
              value={offer.responseDeadline ?? undefined}
            />
          )}
          {!offer.jobSnapshot && !fallbackJob && (
            <OfferJobLookup id={offer.jobId} ready={setFallbackJob} />
          )}
          {job ? (
            <>
              <section className={s.card}>
                <h2>하는 일</h2>
                <p>{job.description}</p>
              </section>
              <details className={s.proposalDetails}>
                <summary>자세히 보기</summary>
                <section className={s.card} aria-label="제안 일자리 근무 정보">
                  <dl className={s.jobFacts}>
                    <div>
                      <dt>근무장소</dt>
                      <dd>
                        {[job.address, job.addressDetail]
                          .filter(Boolean)
                          .join(" ") || "담당 기관 확인"}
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
                  </dl>
                </section>
                <section className={s.card}>
                  <h2>근무조건</h2>
                  <dl className={s.jobFacts}>
                    <div>
                      <dt>받을 수 있는 지원</dt>
                      <dd>{job.supportNote || "담당 기관 확인"}</dd>
                    </div>
                  </dl>
                </section>
                {offer.proposalNote && (
                  <section className={s.card}>
                    <h2>담당 기관 안내</h2>
                    <p>{offer.proposalNote}</p>
                  </section>
                )}
              </details>
            </>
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
              <div className={s.nav}>
                <button
                  className={s.secondary}
                  disabled={mutation.pending || responseExpired}
                  onClick={() => rejectDialog.current?.showModal()}
                >
                  거절하기
                </button>
                <button
                  className={s.button}
                  disabled={
                    mutation.pending || responseExpired || !read || !job
                  }
                  onClick={() => respond(true)}
                >
                  수락하기
                </button>
              </div>
              <dialog
                ref={rejectDialog}
                className={s.dialog}
                aria-labelledby="reject-title"
              >
                <h2 id="reject-title">배정을 거절하시겠어요?</h2>
                <p>
                  거절한 일자리는 다시 제안하지 않으며, 다음 회차의 재배정은
                  보장되지 않아요.
                </p>
                <label className={s.field}>
                  거절 사유
                  <textarea
                    maxLength={255}
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
                {mutation.message && (
                  <p role="alert" className={s.error}>
                    {mutation.message}
                  </p>
                )}
                <div className={s.nav}>
                  <button
                    className={s.secondary}
                    disabled={mutation.pending}
                    onClick={() => rejectDialog.current?.close()}
                  >
                    취소
                  </button>
                  <button
                    className={s.danger}
                    disabled={mutation.pending || responseExpired}
                    onClick={() => respond(false)}
                  >
                    거절하기
                  </button>
                </div>
              </dialog>
            </>
          )}
          {mutation.message && <p role="alert">{mutation.message}</p>}
          {!embedded && (
            <Link href="/senior/home" className={s.secondary}>
              홈으로
            </Link>
          )}
        </>
      )}
    </>
  );
}
export function ApiProfile() {
  return <ApiProfileContent />;
}
export function Consents() {
  const query = useService("seniorConsents", {});
  return (
    <section className={s.card}>
      <details>
        <summary>약관·동의</summary>
        <LoadState {...query} retry={query.refresh} />
        {query.data && (
          <>
            <div className={s.consentRow}>
              <span>이용약관</span>
              <span className={s.badge}>
                {query.data.consents.terms ? "동의 완료" : "미동의"}
              </span>
            </div>
            <div className={s.consentRow}>
              <span>개인정보 이용</span>
              <span className={s.badge}>
                {query.data.consents.privacy ? "동의 완료" : "미동의"}
              </span>
            </div>
            <details>
              <summary>어르신 서비스 이용약관 보기</summary>
              <p>
                본인의 경험·희망조건을 작성하고 일자리를 살펴볼 수 있습니다.
                관심 등록은 지원이나 배치 확정과 구분됩니다.
              </p>
            </details>
            <details>
              <summary>개인정보 수집·이용 내용 보기</summary>
              <p>
                이름과 인증 연락처는 계정 관리에 이용합니다. 프로필은 본인과
                담당 기관이 확인합니다. 업무 정보의 외부 공개는 별도 동의를
                받습니다.
              </p>
            </details>
            <ConsentHistory />
          </>
        )}
      </details>
    </section>
  );
}
export function ConsentHistory({ purpose }: { purpose?: string } = {}) {
  const query = useService("consentEvents", { query: { limit: 10 } });
  const count = query.data?.items.filter((event) =>
    purpose ? event.purpose === purpose : event.purpose !== "PUBLIC_PROFILE",
  ).length;
  return (
    <details>
      <summary>
        {purpose ? "프로필 공개 동의 이력" : "동의 변경 이력"}
        {count !== undefined
          ? ` (${count}${query.data?.nextCursor ? "+" : ""})`
          : ""}
      </summary>
      <ConsentEvents purpose={purpose} excludePublic={!purpose} />
    </details>
  );
}
export function ConsentEvents({
  purpose,
  excludePublic = false,
}: { purpose?: string; excludePublic?: boolean } = {}) {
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
            (event) =>
              (!purpose || event.purpose === purpose) &&
              (!excludePublic || event.purpose !== "PUBLIC_PROFILE"),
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
