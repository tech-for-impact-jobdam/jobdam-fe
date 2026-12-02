"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { label, LoadState, service, useMutation, useService } from "./client";
import type { MatchingData } from "./matching-contracts";
import {
  canReviewMatching,
  matchingDeadline,
  matchingExclusion,
  matchingPeopleSummary,
  matchingReasonLabels,
  matchingRunInput,
} from "./matching-model";

type Targets = MatchingData["matchingTargets"];
type Run = MatchingData["matchingRun"];
type Detail = { kind: "candidate" | "result"; id: string };
const stages = [
  "대상 선택",
  "필수조건 판정",
  "가배정 결과 확인",
  "일괄 제안",
  "응답·다음 회차",
];
const dateText = (value: string | null) =>
  value
    ? new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) +
      " (한국 시간)"
    : "미정";
export function ApiMatching() {
  const targets = useService("matchingTargets", { query: { limit: 100 } });
  return (
    <>
      <h2>일괄 최적 매칭 결과</h2>
      <LoadState {...targets} retry={targets.refresh} />
      {targets.data && <MatchingWorkspace targets={targets.data} />}
    </>
  );
}
function MatchingWorkspace({ targets }: { targets: Targets }) {
  const router = useRouter(),
    search = useSearchParams();
  const fromUrl = search.get("runId");
  const runId = fromUrl && /^[1-9]\d*$/.test(fromUrl) ? fromUrl : null;
  const runs = useService("matchingRuns", { query: { limit: 100 } }),
    mutation = useMutation();
  const [selectedSeniors, setSeniors] = useState<string[]>([]),
    [selectedJobs, setJobs] = useState<string[]>([]);
  const open = (id: string | null) => {
    router.replace(
      id ? "/org/matching?runId=" + encodeURIComponent(id) : "/org/matching",
      { scroll: false },
    );
    runs.refresh();
  };
  const programType =
    targets.programType === "PUBLIC_SERVICE"
      ? "TYPE_1"
      : targets.programType === "SOCIAL_SERVICE"
        ? "TYPE_2"
        : targets.programType === "MARKET"
          ? "TYPE_3"
          : null;
  return (
    <>
      <div
        className="match-type-tabs"
        role="group"
        aria-label="매칭할 일자리 유형"
      >
        {(["TYPE_1", "TYPE_2", "TYPE_3"] as const).map((type) => (
          <button
            type="button"
            className={"button" + (type === programType ? " primary" : "")}
            key={type}
            aria-pressed={type === programType}
            disabled={type !== programType || mutation.pending}
            title={
              type !== programType
                ? "현재 모집 유형의 대상만 선택할 수 있습니다."
                : undefined
            }
            onClick={() => open(null)}
          >
            {label(type)}
          </button>
        ))}
      </div>
      <div className="actions">
        <label className="field">
          최근 실행
          <select
            value={runId || ""}
            disabled={mutation.pending}
            onChange={(event) => open(event.target.value || null)}
          >
            <option value="">새 대상 선택</option>
            {runs.data?.items.map((run) => (
              <option value={run.runId} key={run.runId}>
                {run.runId} ·{" "}
                {run.operation === "CHECK"
                  ? "필수조건 판정"
                  : run.operation === "OPTIMIZE"
                    ? "가배정"
                    : "재계산"}{" "}
                · {run.status}
              </option>
            ))}
          </select>
        </label>
        <button className="button" onClick={runs.refresh}>
          실행 목록 새로고침
        </button>
      </div>
      <LoadState loading={false} error={runs.error} retry={runs.refresh} />
      {runId ? (
        <RunWorkspace
          key={runId}
          runId={runId}
          targets={targets}
          onRun={open}
        />
      ) : (
        <>
          <Steps stage={0} />
          <Stats
            values={[
              ["선택 가능 시니어", targets.selectableSeniorCount + "명"],
              ["선택 가능 일자리 정원", targets.selectableJobCapacity + "명"],
            ]}
          />
          <fieldset disabled={mutation.pending} className="match-setup-grid">
            <TargetPeople
              targets={targets}
              selected={selectedSeniors}
              onChange={setSeniors}
            />
            <TargetJobs
              targets={targets}
              selected={selectedJobs}
              onChange={setJobs}
            />
          </fieldset>
          <div className="actions">
            <button
              className="button primary"
              disabled={
                mutation.pending ||
                !selectedSeniors.length ||
                !selectedJobs.length
              }
              onClick={() =>
                mutation.run(async (key) => {
                  const body = {
                    recruitmentId: targets.recruitmentId,
                    seniorIds: selectedSeniors,
                    jobIds: selectedJobs,
                    operation: "CHECK" as const,
                    parentRunId: null,
                  };
                  const run = await service("createMatchingRun", {
                    body,
                    idempotencyKey: key(JSON.stringify(body)),
                  });
                  open(run.runId);
                })
              }
            >
              필수조건 검사
            </button>
            <Link className="button quiet" href="/org/talents">
              선발 정보 관리
            </Link>
          </div>
          {mutation.message && (
            <p role="alert" className="notice error">
              {mutation.message}
            </p>
          )}
        </>
      )}
    </>
  );
}
function Steps({ stage }: { stage: number }) {
  return (
    <ol className="match-steps" aria-label="매칭 진행 단계">
      {stages.map((name, i) => (
        <li
          key={name}
          className={stage === i ? "active" : undefined}
          aria-current={stage === i ? "step" : undefined}
        >
          <span>{i + 1}</span>
          {name}
        </li>
      ))}
    </ol>
  );
}
function Stats({ values }: { values: [string, string][] }) {
  return (
    <div
      className={
        "stats match-stats" + (values.length === 2 ? " match-stats-two" : "")
      }
    >
      {values.map(([name, value]) => (
        <div className="stat" key={name}>
          <small>{name}</small>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
function toggle(items: string[], id: string) {
  return items.includes(id) ? items.filter((v) => v !== id) : [...items, id];
}
function PageRows<T>({
  rows,
  children,
}: {
  rows: T[];
  children: (rows: T[]) => React.ReactNode;
}) {
  const [page, setPage] = useState(0),
    max = Math.max(0, Math.ceil(rows.length / 10) - 1),
    current = Math.min(page, max);
  return (
    <>
      {children(rows.slice(current * 10, current * 10 + 10))}
      <div className="pager">
        <span>
          {rows.length}건 중 {rows.length ? current * 10 + 1 : 0}–
          {Math.min(rows.length, (current + 1) * 10)}건
        </span>
        <div className="actions">
          <button
            className="button"
            disabled={!current}
            onClick={() => setPage(current - 1)}
          >
            이전
          </button>
          <span>
            {current + 1} / {max + 1} 페이지
          </span>
          <button
            className="button"
            disabled={current === max}
            onClick={() => setPage(current + 1)}
          >
            다음
          </button>
        </div>
      </div>
    </>
  );
}
function TargetPeople({
  targets,
  selected,
  onChange,
}: {
  targets: Targets;
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const [q, setQ] = useState("");
  const rows = targets.seniors.filter((row) =>
    [row.name, row.employeeNumber].join(" ").includes(q),
  );
  return (
    <section className="box" id="match-setup-people">
      <h3>대상 시니어</h3>
      <label className="field">
        이름·인력 번호 검색
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <PageRows rows={rows}>
        {(items) => (
          <div className="match-pick-list">
            {items.map((row) => (
              <label className="check" key={row.id}>
                <input
                  type="checkbox"
                  disabled={!row.selectable}
                  checked={selected.includes(row.id)}
                  onChange={() => onChange(toggle(selected, row.id))}
                />
                <span>
                  {row.name}{" "}
                  <small>
                    {row.employeeNumber} · 선발 {row.officialScore ?? "미등록"}
                    점
                  </small>
                </span>
              </label>
            ))}
            {!items.length && <p>조건에 맞는 인력이 없습니다.</p>}
          </div>
        )}
      </PageRows>
      <div className="actions">
        <button
          className="button"
          onClick={() =>
            onChange(
              targets.seniors
                .filter((row) => row.selectable)
                .map((row) => row.id),
            )
          }
        >
          전체선택
        </button>
        <button className="button" onClick={() => onChange([])}>
          전체해제
        </button>
        <span className="pill">{selected.length}명 선택됨</span>
      </div>
    </section>
  );
}
function TargetJobs({
  targets,
  selected,
  onChange,
}: {
  targets: Targets;
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const [q, setQ] = useState("");
  const rows = targets.jobs.filter((row) =>
    [row.title, row.jobNumber].join(" ").includes(q),
  );
  return (
    <section className="box" id="match-setup-jobs">
      <h3>잔여 정원이 있는 일자리</h3>
      <label className="field">
        일자리명·번호 검색
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <PageRows rows={rows}>
        {(items) => (
          <div className="match-pick-list">
            {items.map((row) => (
              <label className="check" key={row.id}>
                <input
                  type="checkbox"
                  disabled={!row.selectable || !row.remainingCapacity}
                  checked={selected.includes(row.id)}
                  onChange={() => onChange(toggle(selected, row.id))}
                />
                <span>
                  {row.title}{" "}
                  <small>
                    {row.jobNumber} · 잔여 정원 {row.remainingCapacity}명
                  </small>
                </span>
              </label>
            ))}
            {!items.length && <p>잔여 정원이 있는 일자리가 없습니다.</p>}
          </div>
        )}
      </PageRows>
      <div className="actions">
        <button
          className="button"
          onClick={() =>
            onChange(
              targets.jobs
                .filter((row) => row.selectable && row.remainingCapacity > 0)
                .map((row) => row.id),
            )
          }
        >
          전체선택
        </button>
        <button className="button" onClick={() => onChange([])}>
          전체해제
        </button>
        <span className="pill">{selected.length}곳 선택됨</span>
      </div>
    </section>
  );
}
function RunWorkspace({
  runId,
  targets,
  onRun,
}: {
  runId: string;
  targets: Targets;
  onRun: (id: string | null) => void;
}) {
  const run = useService("matchingRun", { params: { runId } }),
    [polls, setPolls] = useState(0);
  const refreshRun = run.refresh;
  const pending = run.data && ["QUEUED", "RUNNING"].includes(run.data.status);
  useEffect(() => {
    if (!pending || polls >= 30) return;
    const timer = setTimeout(() => {
      setPolls((n) => n + 1);
      refreshRun();
    }, 2000);
    return () => clearTimeout(timer);
  }, [pending, polls, refreshRun]);
  return (
    <>
      <LoadState
        {...run}
        retry={() => {
          setPolls(0);
          run.refresh();
        }}
      />
      {pending && (
        <p role="status">
          {polls < 30
            ? "매칭 결과를 계산하고 있습니다."
            : "계산이 진행 중입니다. 잠시 후 다시 확인해 주세요."}
        </p>
      )}
      {run.data?.status === "FAILED" && (
        <p role="alert">
          계산을 완료하지 못했습니다. 대상을 다시 선택해 주세요.
        </p>
      )}
      {run.data?.status === "COMPLETED" && (
        <CompletedRun run={run.data} targets={targets} onRun={onRun} />
      )}
      <div className="actions">
        <button className="button quiet" onClick={() => onRun(null)}>
          대상 선택으로
        </button>
        {pending && (
          <button
            className="button"
            onClick={() => {
              setPolls(0);
              run.refresh();
            }}
          >
            실행 상태 다시 확인
          </button>
        )}
      </div>
    </>
  );
}
function CompletedRun({
  run,
  targets,
  onRun,
}: {
  run: Run;
  targets: Targets;
  onRun: (id: string | null) => void;
}) {
  const params = { runId: run.runId };
  const candidates = useService("matchingCandidates", {
      params,
      query: { limit: 100 },
    }),
    results = useService("matchingResults", { params, query: { limit: 100 } }),
    offers = useService("matchingOffers", { params, query: { limit: 100 } }),
    mutation = useMutation();
  const [detail, setDetail] = useState<Detail | null>(null),
    [dirty, setDirty] = useState(false),
    [deadline, setDeadline] = useState(""),
    [note, setNote] = useState(""),
    [reviewed, setReviewed] = useState(false);
  const isCheck = run.operation === "CHECK",
    offered =
      !!offers.data &&
      offers.data.summary.proposed +
        offers.data.summary.accepted +
        offers.data.summary.rejected >
        0,
    approved = !!offers.data?.summary.pendingApproval;
  const stage = offered ? 4 : approved ? 3 : isCheck ? 1 : 2;
  const refresh = () => {
    candidates.refresh();
    results.refresh();
    offers.refresh();
  };
  const busy = mutation.pending;
  const inherited = useInheritedExclusions(run);
  const exclusionConflict = !!results.data?.items.some(
    (row) => row.job && inherited.pairs.has(row.senior.id + ":" + row.job.id),
  );
  const incomplete =
    !!candidates.data?.nextCursor ||
    !!results.data?.nextCursor ||
    !!offers.data?.nextCursor;
  const blocked =
    dirty ||
    exclusionConflict ||
    incomplete ||
    inherited.loading ||
    !!inherited.error;
  const ready = !!candidates.data && !!results.data && !!offers.data;
  const recalc = (operation: "OPTIMIZE" | "RECOMPUTE") =>
    mutation.run(async (key) => {
      if (
        operation === "OPTIMIZE" &&
        candidates.data?.items.some((row) => row.isExcluded)
      )
        throw Error(
          "현재 서버는 검사 단계의 제외를 가배정에 이어주지 않습니다. 제외를 해제한 뒤 계산하고, 가배정 결과에서 제외해 주세요.",
        );
      const body = matchingRunInput(run, operation);
      const created = await service("createMatchingRun", {
        body,
        idempotencyKey: key(JSON.stringify(body)),
      });
      onRun(created.runId);
    });
  return (
    <>
      <Steps stage={stage} />

      <LoadState
        loading={candidates.loading || results.loading || offers.loading}
        error={candidates.error || results.error || offers.error}
        retry={refresh}
      />
      {ready && (
        <>
          {isCheck ? (
            <CandidateList
              rows={candidates.data!.items}
              targets={targets}
              onDetail={(id) => setDetail({ kind: "candidate", id })}
            />
          ) : offered ? (
            <OfferList data={offers.data!} />
          ) : (
            <>
              <Stats
                values={[
                  ["가배정", results.data!.summary.assigned + "명"],
                  ["미배정", results.data!.summary.unassigned + "명"],
                ]}
              />
              <section className="box">
                <h3>일자리별 배정 현황</h3>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        {["일자리", "가배정", "정원", "잔여"].map((s) => (
                          <th key={s}>{s}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {results.data!.summary.jobTotals.map((row) => (
                        <tr key={row.jobId}>
                          <td>{row.title}</td>
                          <td>{row.assigned}명</td>
                          <td>{row.capacity}명</td>
                          <td>{row.remaining}명</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              <ResultList
                data={results.data!}
                disabled={busy || approved}
                onDetail={(id) => setDetail({ kind: "result", id })}
                onConfirm={(id) =>
                  mutation.run(async (key) => {
                    await service("confirmMatchingResult", {
                      params: { ...params, resultId: id },
                      body: {},
                      idempotencyKey: key("confirm:" + run.runId + ":" + id),
                    });
                    results.refresh();
                  })
                }
              />
              <details className="match-candidates">
                <summary>후보 조합·제외한 조합</summary>
                <CandidateList
                  rows={candidates.data!.items}
                  targets={targets}
                  onDetail={(id) => setDetail({ kind: "candidate", id })}
                />
              </details>
            </>
          )}
          {exclusionConflict && (
            <p role="alert" className="notice warn">
              서버 재계산 결과에 제외한 조합이 남아 있습니다. 제외가 반영되기
              전에는 승인·제안을 할 수 없습니다.
            </p>
          )}
          {incomplete && (
            <p role="alert">
              아직 모든 결과를 불러오지 못했습니다. 전체 결과를 확인하기 전에는
              승인·제안을 할 수 없습니다.
            </p>
          )}
          {inherited.error && <p role="alert">{inherited.error}</p>}
          {dirty && (
            <p className="notice warn" role="status">
              제외 변경사항은 재계산 대기 중입니다. 전체 재계산 후 배치안을 다시
              확인해 주세요.
            </p>
          )}
          <div className="actions">
            {isCheck && (
              <button
                className="button primary"
                disabled={busy}
                onClick={() => recalc("OPTIMIZE")}
              >
                전체 최적 가배정 계산
              </button>
            )}
            {!isCheck && !offered && (
              <button
                className="button"
                disabled={busy || approved}
                onClick={() => recalc("RECOMPUTE")}
              >
                전체 재계산
              </button>
            )}
            {!isCheck && !approved && !offered && (
              <>
                <button
                  className="button"
                  disabled={
                    busy || blocked || !canReviewMatching(results.data!.items)
                  }
                  onClick={() =>
                    mutation.run(async (key) => {
                      await service("reviewMatchingRun", {
                        params,
                        body: {},
                        idempotencyKey: key("review:" + run.runId),
                      });
                      setReviewed(true);
                      results.refresh();
                    })
                  }
                >
                  확인 완료
                </button>
                <button
                  className="button primary"
                  disabled={
                    busy ||
                    blocked ||
                    !reviewed ||
                    !canReviewMatching(results.data!.items)
                  }
                  onClick={() =>
                    mutation.run(async (key) => {
                      await service("approveMatchingRun", {
                        params,
                        body: {},
                        idempotencyKey: key("approve:" + run.runId),
                      });
                      offers.refresh();
                    })
                  }
                >
                  전체 배치안 승인
                </button>
              </>
            )}
          </div>
          {approved && !offered && (
            <section className="box">
              <h3>일괄 제안</h3>
              <label className="field">
                응답 기한 (한국 시간)
                <input
                  type="datetime-local"
                  value={deadline}
                  disabled={busy}
                  onChange={(e) => setDeadline(e.target.value)}
                />
              </label>
              <label className="field">
                제안 안내
                <textarea
                  maxLength={2000}
                  value={note}
                  disabled={busy}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
              <button
                className="button primary"
                disabled={busy || blocked || !deadline}
                onClick={() =>
                  mutation.run(async (key) => {
                    const body = {
                      responseDeadline: matchingDeadline(deadline),
                      proposalNote: note.trim() || null,
                    };
                    if (
                      !window.confirm("승인한 전체 배치안을 일괄 제안할까요?")
                    )
                      return;
                    await service("sendMatchingOffers", {
                      params,
                      body,
                      idempotencyKey: key(
                        JSON.stringify({ runId: run.runId, ...body }),
                      ),
                    });
                    offers.refresh();
                  })
                }
              >
                일괄 제안 보내기
              </button>
            </section>
          )}
          {offered && (
            <section className="box">
              <h3>다음 회차 재배정</h3>
              <p>
                응답 기한:{" "}
                {dateText(offers.data!.items[0]?.responseDeadline || null)}
              </p>
              <NextRoundButton
                rows={offers.data!.items}
                busy={busy}
                onStart={() => recalc("RECOMPUTE")}
              />
              <button className="button" onClick={offers.refresh}>
                응답 현황 새로고침
              </button>
            </section>
          )}
          {detail && (
            <MatchingDetail
              key={detail.kind + detail.id}
              detail={detail}
              runId={run.runId}
              targets={targets}
              editable={!offered && !approved}
              onClose={() => setDetail(null)}
              onChange={() => {
                setDirty(true);
                setReviewed(false);
                refresh();
              }}
            />
          )}
        </>
      )}
      {mutation.message && (
        <p role="alert" className="notice error">
          {mutation.message}
        </p>
      )}
    </>
  );
}
function CandidateList({
  rows,
  targets,
  onDetail,
}: {
  rows: MatchingData["matchingCandidates"]["items"];
  targets: Targets;
  onDetail: (id: string) => void;
}) {
  const [q, setQ] = useState(""),
    [filter, setFilter] = useState("ALL");
  const counts = matchingPeopleSummary(rows);
  const name = (id: string) =>
      targets.seniors.find((row) => row.id === id)?.name || id,
    job = (id: string) =>
      targets.jobs.find((row) => row.id === id)?.title || id;
  const filtered = rows.filter(
    (row) =>
      (filter === "ALL" || row.feasibility === filter) &&
      [name(row.seniorId), row.seniorId, job(row.jobId)].join(" ").includes(q),
  );
  return (
    <section className="box">
      <h3>필수조건 판정</h3>
      <Stats
        values={[
          ["배치 가능", counts.feasible + "명"],
          ["검토 필요", counts.review + "명"],
          ["배치 불가", counts.infeasible + "명"],
        ]}
      />
      <div className="match-detail-filters">
        <label className="field">
          이름·인력 번호·일자리 검색
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <label className="field">
          판정
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="ALL">전체</option>
            <option value="FEASIBLE">배치 가능</option>
            <option value="REVIEW">검토 필요</option>
            <option value="INFEASIBLE">배치 불가</option>
          </select>
        </label>
      </div>
      <PageRows rows={filtered}>
        {(items) => (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {["시니어", "일자리", "필수조건", "제외", "상세"].map((s) => (
                    <th key={s}>{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.candidateId}>
                    <td>{name(row.seniorId)}</td>
                    <td>{job(row.jobId)}</td>
                    <td>
                      <span className="pill">
                        {row.feasibility === "FEASIBLE"
                          ? "배치 가능"
                          : row.feasibility === "REVIEW"
                            ? "검토 필요"
                            : "배치 불가"}
                      </span>
                    </td>
                    <td>
                      {row.isExcluded
                        ? matchingReasonLabels[
                            row.exclusionReason as keyof typeof matchingReasonLabels
                          ] || "제외됨"
                        : "—"}
                    </td>
                    <td>
                      <button
                        className="button"
                        onClick={() => onDetail(row.candidateId)}
                      >
                        조건·추천 상세
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!items.length && <p>조건에 맞는 후보가 없습니다.</p>}
          </div>
        )}
      </PageRows>
    </section>
  );
}
function ResultList({
  data,
  disabled,
  onDetail,
  onConfirm,
}: {
  data: MatchingData["matchingResults"];
  disabled: boolean;
  onDetail: (id: string) => void;
  onConfirm: (id: string) => void;
}) {
  const [filter, setFilter] = useState("ALL"),
    [q, setQ] = useState(""),
    [job, setJob] = useState("");
  const rows = data.items.filter(
    (row) =>
      (filter === "ALL" || filter === row.outcome) &&
      (!job || row.job?.id === job) &&
      [row.senior.name, row.senior.employeeNumber].join(" ").includes(q),
  );
  return (
    <section className="box">
      <h3>전체 배치안 확인</h3>
      <div className="actions">
        {[
          ["ALL", "전체"],
          ["ASSIGNED", "가배정"],
          ["UNASSIGNED", "미배정"],
        ].map(([value, text]) => (
          <button
            className={"button" + (filter === value ? " primary" : "")}
            aria-pressed={filter === value}
            key={value}
            onClick={() => setFilter(value)}
          >
            {text}
          </button>
        ))}
      </div>
      <div className="match-detail-filters">
        <label className="field">
          이름·인력 번호 검색
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <label className="field">
          일자리
          <select value={job} onChange={(e) => setJob(e.target.value)}>
            <option value="">전체</option>
            {data.summary.jobTotals.map((row) => (
              <option key={row.jobId} value={row.jobId}>
                {row.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <PageRows rows={rows}>
        {(items) => (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {["시니어", "가배정 일자리", "적합도", "확인", "상세"].map(
                    (s) => (
                      <th key={s}>{s}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.resultId}>
                    <td>{row.senior.name}</td>
                    <td>{row.job?.title || "미배정"}</td>
                    <td>{row.score ?? "—"}</td>
                    <td>
                      {row.isReviewed ? (
                        <span className="pill">확인 완료</span>
                      ) : row.outcome === "ASSIGNED" ? (
                        <button
                          className="button"
                          disabled={disabled}
                          onClick={() => onConfirm(row.resultId)}
                        >
                          확인
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      <button
                        className="button"
                        onClick={() => onDetail(row.resultId)}
                      >
                        {row.outcome === "ASSIGNED"
                          ? "가배정 상세"
                          : "미배정 사유"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!items.length && <p>해당 결과가 없습니다.</p>}
          </div>
        )}
      </PageRows>
    </section>
  );
}
function OfferList({ data }: { data: MatchingData["matchingOffers"] }) {
  return (
    <>
      <Stats
        values={[
          ["수락 대기", data.summary.proposed + "명"],
          ["배정 확정", data.summary.accepted + "명"],
          ["거절", data.summary.rejected + "명"],
        ]}
      />
      <section className="box">
        <h3>제안 응답 현황</h3>
        <PageRows rows={data.items}>
          {(items) => (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      "시니어",
                      "제안 일자리",
                      "응답",
                      "응답 기한",
                      "응답 내용",
                    ].map((s) => (
                      <th key={s}>{s}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => (
                    <tr key={row.assignmentId}>
                      <td>{row.senior.name}</td>
                      <td>{row.job.title}</td>
                      <td>
                        <span className="pill">
                          {
                            {
                              PROPOSED: "수락 대기",
                              PENDING_APPROVAL: "승인 대기",
                              ACCEPTED: "배정 확정",
                              REJECTED: "거절",
                              CANCELED: "취소",
                            }[row.status]
                          }
                        </span>
                      </td>
                      <td>{dateText(row.responseDeadline)}</td>
                      <td>{row.rejectReason || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PageRows>
      </section>
    </>
  );
}
function MatchingDetail({
  detail,
  runId,
  targets,
  editable,
  onClose,
  onChange,
}: {
  detail: Detail;
  runId: string;
  targets: Targets;
  editable: boolean;
  onClose: () => void;
  onChange: () => void;
}) {
  return (
    <section className="box" id="matching-detail">
      <div className="row">
        <h3>
          {detail.kind === "candidate" ? "조건·추천 상세" : "가배정 결과 상세"}
        </h3>
        <button className="button quiet" onClick={onClose}>
          닫기
        </button>
      </div>
      {detail.kind === "candidate" ? (
        <CandidateDetail
          id={detail.id}
          runId={runId}
          targets={targets}
          editable={editable}
          onChange={onChange}
        />
      ) : (
        <ResultDetail
          id={detail.id}
          runId={runId}
          targets={targets}
          editable={editable}
          onChange={onChange}
        />
      )}
    </section>
  );
}
function Reasons({
  detail,
}: {
  detail: MatchingData["matchingCandidate"]["detail"];
}) {
  return (
    <>
      {[
        ["추천 근거", detail?.reasons],
        ["미충족 조건", detail?.unmet],
        ["확인할 사항", detail?.toCheck],
      ].map(([title, values]) => (
        <section key={title as string}>
          <h4>{title}</h4>
          {(values as string[] | undefined)?.length ? (
            (values as string[]).map((text, i) => (
              <p key={i}>
                {text === "mock response" ? "예시 판정 결과입니다." : text}
              </p>
            ))
          ) : (
            <p>별도 안내 없음</p>
          )}
        </section>
      ))}
    </>
  );
}
function CandidateDetail({
  id,
  runId,
  targets,
  editable,
  onChange,
}: {
  id: string;
  runId: string;
  targets: Targets;
  editable: boolean;
  onChange: () => void;
}) {
  const query = useService("matchingCandidate", {
    params: { runId, candidateId: id },
  });
  return (
    <>
      <LoadState {...query} retry={query.refresh} />
      {query.data && (
        <>
          <p>
            {targets.seniors.find((row) => row.id === query.data!.seniorId)
              ?.name || query.data.seniorId}{" "}
            →{" "}
            {targets.jobs.find((row) => row.id === query.data!.jobId)?.title ||
              query.data.jobId}
          </p>
          <p>적합도: {query.data.fitScore ?? "미평가"}</p>
          <Reasons detail={query.data.detail} />
          {query.data.commute && (
            <p>예상 통근: {query.data.commute.durationMinutes ?? "미등록"}분</p>
          )}
          <ExcludePair
            candidateId={id}
            runId={runId}
            excluded={query.data.isExcluded}
            editable={editable}
            onChange={() => {
              query.refresh();
              onChange();
            }}
          />
        </>
      )}
    </>
  );
}
function ResultDetail({
  id,
  runId,
  targets,
  editable,
  onChange,
}: {
  id: string;
  runId: string;
  targets: Targets;
  editable: boolean;
  onChange: () => void;
}) {
  const query = useService("matchingResult", {
      params: { runId, resultId: id },
    }),
    [candidateOpen, setCandidateOpen] = useState(false);
  return (
    <>
      <LoadState {...query} retry={query.refresh} />
      {query.data && (
        <>
          <p>
            {query.data.senior.name} → {query.data.job?.title || "미배정"}
          </p>
          <p>적합도: {query.data.score ?? "미평가"}</p>
          {query.data.scoreBreakdown && (
            <section>
              <h4>공식 선발과 적합도</h4>
              {Object.entries(query.data.scoreBreakdown).map(([key, value]) => (
                <p key={key}>
                  {
                    {
                      skill: "역량",
                      preference: "직무 선호",
                      region: "희망 근무지역",
                    }[key]
                  }
                  : {value ?? "미평가"}
                </p>
              ))}
            </section>
          )}
          <Reasons detail={query.data.detail} />
          {query.data.candidateId && (
            <>
              <button
                className="button"
                onClick={() => setCandidateOpen((v) => !v)}
              >
                조건·추천 상세
              </button>
              {candidateOpen && (
                <CandidateDetail
                  id={query.data.candidateId}
                  runId={runId}
                  targets={targets}
                  editable={editable}
                  onChange={onChange}
                />
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
function ExcludePair({
  candidateId,
  runId,
  excluded,
  editable,
  onChange,
}: {
  candidateId: string;
  runId: string;
  excluded: boolean;
  editable: boolean;
  onChange: () => void;
}) {
  const mutation = useMutation(),
    [reason, setReason] = useState(""),
    [note, setNote] = useState("");
  return (
    <fieldset disabled={!editable || mutation.pending}>
      <legend>조합 제외</legend>
      {!excluded && (
        <>
          <label className="field">
            제외 사유
            <select value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="">선택해 주세요</option>
              {Object.entries(matchingReasonLabels).map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          </label>
          {reason === "OTHER" && (
            <label className="field">
              구체적인 사유 (필수)
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
          )}
        </>
      )}
      {excluded && <p>제외된 조합입니다.</p>}
      <button
        className="button"
        onClick={() =>
          mutation.run(async (key) => {
            const body = matchingExclusion(!excluded, reason, note);
            await service("patchMatchingCandidate", {
              params: { runId, candidateId },
              body,
              idempotencyKey: key(
                JSON.stringify({ runId, candidateId, ...body }),
              ),
            });
            onChange();
          })
        }
      >
        {excluded ? "제외 해제" : "이 조합 제외"}
      </button>
      {mutation.message && <p role="alert">{mutation.message}</p>}
    </fieldset>
  );
}

function useInheritedExclusions(run: Run) {
  const [state, setState] = useState<{
    runId: string;
    loading: boolean;
    error: string;
    pairs: Set<string>;
  }>({ runId: "", loading: true, error: "", pairs: new Set() });
  useEffect(() => {
    let active = true;
    async function load() {
      const pairs = new Set<string>(),
        visited = new Set<string>();
      let parent = run.parentRunId;
      while (parent) {
        if (visited.has(parent) || visited.size >= 50)
          throw Error("이전 실행의 제외 사항을 확인하지 못했습니다.");
        visited.add(parent);
        const [previous, rows] = await Promise.all([
          service("matchingRun", { params: { runId: parent } }),
          service("matchingCandidates", {
            params: { runId: parent },
            query: { limit: 100 },
          }),
        ]);
        if (rows.nextCursor)
          throw Error("이전 실행의 제외 사항을 모두 확인하지 못했습니다.");
        rows.items
          .filter((row) => row.isExcluded)
          .forEach((row) => pairs.add(row.seniorId + ":" + row.jobId));
        parent = previous.parentRunId;
      }
      if (active)
        setState({ runId: run.runId, loading: false, error: "", pairs });
    }
    load().catch((error) => {
      if (active)
        setState({
          runId: run.runId,
          loading: false,
          error:
            error instanceof Error
              ? error.message
              : "제외 사항을 확인하지 못했습니다.",
          pairs: new Set(),
        });
    });
    return () => {
      active = false;
    };
  }, [run.runId, run.parentRunId]);
  return state.runId === run.runId
    ? state
    : { loading: true, error: "", pairs: new Set<string>() };
}

function NextRoundButton({
  rows,
  busy,
  onStart,
}: {
  rows: MatchingData["matchingOffers"]["items"];
  busy: boolean;
  onStart: () => void;
}) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <button
      className="button"
      disabled={
        busy ||
        !rows.length ||
        rows.some(
          (row) =>
            !row.responseDeadline || Date.parse(row.responseDeadline) > now,
        )
      }
      onClick={() => {
        if (
          rows.every(
            (row) =>
              row.responseDeadline &&
              Date.parse(row.responseDeadline) <= Date.now(),
          )
        )
          onStart();
      }}
    >
      다음 회차 시작
    </button>
  );
}
