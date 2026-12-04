"use client";
import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { label, LoadState, service, useMutation, useService } from "./client";
import type { MatchingData } from "./matching-contracts";
import {
  canReviewMatching,
  matchingDeadline,
  matchingExclusion,
  matchingCandidateGroups,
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
  const targets = useService("matchingTargets", {});
  const search = useSearchParams();
  const raw = search.get("runId");
  const runId = raw && /^[1-9]\d*$/.test(raw) ? raw : null;
  return (
    <>
      <h2>일괄 최적 매칭 결과</h2>
      <LoadState {...targets} retry={targets.refresh} />
      {targets.data &&
        (runId ? (
          <ExistingRunTargets
            key={runId}
            runId={runId}
            overview={targets.data}
          />
        ) : (
          <RecruitmentTargets
            overview={targets.data}
            initialRecruitmentId={search.get("recruitmentId") ?? undefined}
            initialType={matchingTypes.find(
              (type) => type === search.get("type"),
            )}
          />
        ))}
    </>
  );
}
function ExistingRunTargets({
  runId,
  overview,
}: {
  runId: string;
  overview: Targets;
}) {
  const run = useService("matchingRun", { params: { runId } });
  return (
    <>
      <LoadState {...run} retry={run.refresh} />
      {run.data && (
        <RecruitmentTargets
          key={runId}
          overview={overview}
          initialRecruitmentId={run.data.recruitmentId}
        />
      )}
    </>
  );
}
const typePrograms = {
  TYPE_1: "PUBLIC_SERVICE",
  TYPE_2: "COMPETENCY",
  TYPE_3: "COMMUNITY",
} as const;
type MatchingType = keyof typeof typePrograms;
const matchingTypes = Object.keys(typePrograms) as MatchingType[];

function matchingSetupPath(recruitmentId: string | null, type?: MatchingType) {
  if (recruitmentId)
    return "/org/matching?recruitmentId=" + encodeURIComponent(recruitmentId);
  return type ? "/org/matching?type=" + type : "/org/matching";
}

function RecruitmentTargets({
  overview,
  initialRecruitmentId,
  initialType,
}: {
  overview: Targets;
  initialRecruitmentId?: string;
  initialType?: MatchingType;
}) {
  const router = useRouter();
  const recruitments =
    overview.recruitments ||
    (overview.recruitmentId
      ? [
          {
            id: overview.recruitmentId,
            code: "",
            name: label(overview.programType),
            programType: overview.programType || "PUBLIC_SERVICE",
          },
        ]
      : []);
  const initial =
    recruitments.find((r) => r.id === initialRecruitmentId) ??
    (initialType ? undefined : recruitments[0]);
  const chosenType =
    matchingTypes.find((type) => typePrograms[type] === initial?.programType) ??
    initialType ??
    "TYPE_1";
  const choices = recruitments.filter(
    (r) => r.programType === typePrograms[chosenType],
  );
  const recruitmentId = initial?.id ?? choices[0]?.id ?? "";
  return (
    <>
      <div
        className="match-type-tabs"
        role="group"
        aria-label="매칭할 일자리 유형"
      >
        {matchingTypes.map((type) => (
          <button
            key={type}
            className={"button" + (type === chosenType ? " primary" : "")}
            aria-pressed={type === chosenType}
            onClick={() => {
              const nextRecruitment =
                recruitments.find((r) => r.programType === typePrograms[type])
                  ?.id ?? null;
              router.replace(matchingSetupPath(nextRecruitment, type), {
                scroll: false,
              });
            }}
          >
            {label(type)}
          </button>
        ))}
      </div>
      {choices.length > 0 && (
        <label className="field">
          모집
          <select
            value={recruitmentId}
            onChange={(e) =>
              router.replace(matchingSetupPath(e.target.value), {
                scroll: false,
              })
            }
          >
            {choices.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {recruitmentId ? (
        <>
          <RecentMatchingRuns recruitmentId={recruitmentId} />
          <FilteredMatchingTargets
            key={recruitmentId}
            recruitmentId={recruitmentId}
          />
        </>
      ) : (
        <>
          <p className="notice">선택한 유형의 모집이 없습니다.</p>
          <MatchingWorkspace
            key={chosenType}
            targets={{
              ...overview,
              recruitmentId: null,
              programType: typePrograms[chosenType],
              selectableSeniorCount: 0,
              selectableJobCapacity: 0,
              seniors: [],
              jobs: [],
            }}
          />
        </>
      )}
    </>
  );
}
function RecentMatchingRuns({ recruitmentId }: { recruitmentId: string }) {
  const runs = useService("matchingRuns", { query: { limit: 100 } });
  const router = useRouter(),
    search = useSearchParams();
  const rows =
    runs.data?.items.filter((row) => row.recruitmentId === recruitmentId) || [];
  return (
    <>
      <LoadState {...runs} retry={runs.refresh} />
      {rows.length > 0 && (
        <label className="field">
          최근 실행
          <select
            value={search.get("runId") || ""}
            onChange={(event) =>
              router.replace(
                event.target.value
                  ? "/org/matching?runId=" +
                      encodeURIComponent(event.target.value)
                  : matchingSetupPath(recruitmentId),
                { scroll: false },
              )
            }
          >
            <option value="">새 대상 선택</option>
            {rows.map((row) => (
              <option key={row.runId} value={row.runId}>
                {label(row.operation)} · 실행 {row.runId}
                {row.createdAt ? " · " + dateText(row.createdAt) : ""} ·{" "}
                {label(row.status)}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
function FilteredMatchingTargets({ recruitmentId }: { recruitmentId: string }) {
  const targets = useService("matchingTargets", { query: { recruitmentId } });
  return (
    <>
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
  const mutation = useMutation();
  const [selectedSeniors, setSeniors] = useState<string[]>(() =>
      targets.seniors.filter((row) => row.selectable).map((row) => row.id),
    ),
    [selectedJobs, setJobs] = useState<string[]>(() =>
      targets.jobs
        .filter((row) => row.selectable && row.remainingCapacity > 0)
        .map((row) => row.id),
    );
  const open = (id: string | null) => {
    router.replace(
      id
        ? "/org/matching?runId=" + encodeURIComponent(id)
        : matchingSetupPath(targets.recruitmentId),
      { scroll: false },
    );
  };
  const programType =
    targets.programType === "PUBLIC_SERVICE"
      ? "TYPE_1"
      : ["SOCIAL_SERVICE", "COMPETENCY"].includes(targets.programType || "")
        ? "TYPE_2"
        : ["MARKET", "COMMUNITY"].includes(targets.programType || "")
          ? "TYPE_3"
          : null;
  const chosenType = programType;
  const available = !!targets.recruitmentId;
  const displayedTargets = targets;
  return (
    <>
      <p className="muted">
        {label(chosenType)}
        {!runId && " · 새 대상 선택"}
      </p>
      {available && runId ? (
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
              [
                "선택 가능 시니어",
                displayedTargets.selectableSeniorCount + "명",
              ],
              [
                "선택 가능 일자리 정원",
                displayedTargets.selectableJobCapacity + "명",
              ],
            ]}
          />
          <fieldset disabled={mutation.pending} className="match-setup-grid">
            <TargetPeople
              targets={displayedTargets}
              selected={selectedSeniors}
              onChange={setSeniors}
            />
            <TargetJobs
              targets={displayedTargets}
              selected={selectedJobs}
              onChange={setJobs}
            />
          </fieldset>
          <div className="actions">
            <button
              className="button primary"
              disabled={
                mutation.pending ||
                !available ||
                !selectedSeniors.length ||
                !selectedJobs.length
              }
              onClick={() =>
                mutation.run(async (key) => {
                  if (
                    !available ||
                    !selectedSeniors.length ||
                    !selectedJobs.length
                  )
                    return;
                  const body = {
                    recruitmentId: targets.recruitmentId!,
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
          {mutation.pending && (
            <p role="status">
              필수조건을 검사하고 있어요. 완료될 때까지 기다려 주세요.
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
  unit = "명",
  hideSingle = false,
}: {
  hideSingle?: boolean;
  rows: T[];
  unit?: string;
  children: (rows: T[]) => React.ReactNode;
}) {
  const [page, setPage] = useState(0),
    max = Math.max(0, Math.ceil(rows.length / 10) - 1),
    current = Math.min(page, max);
  return (
    <>
      {children(rows.slice(current * 10, current * 10 + 10))}
      {(!hideSingle || rows.length > 10) && (
        <nav className="match-pagination" aria-label="목록 페이지">
          <span>
            {rows.length}
            {unit} 중 {rows.length ? current * 10 + 1 : 0}–
            {Math.min(rows.length, (current + 1) * 10)}
            {unit}
          </span>
          <div>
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
        </nav>
      )}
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
  const [q, setQ] = useState(""),
    [input, setInput] = useState("");
  const rows = targets.seniors.filter((row) =>
    [row.name, row.employeeNumber].join(" ").includes(q),
  );
  return (
    <section className="box" id="match-setup-people">
      <h3>대상 시니어</h3>
      <form
        className="match-detail-filters"
        onSubmit={(e) => {
          e.preventDefault();
          setQ(input.trim());
        }}
      >
        <label className="field">
          이름·인력 번호 검색
          <input
            type="search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        </label>
        <div className="actions">
          <button className="button">조회</button>
          <button
            type="button"
            className="button"
            onClick={() => {
              setInput("");
              setQ("");
            }}
          >
            검색 초기화
          </button>
        </div>
      </form>
      <PageRows key={q} rows={rows}>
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
        <button
          className="button"
          disabled={!selected.length}
          onClick={() => onChange([])}
        >
          전체해제
        </button>
        <span className="pill match-selection-count" role="status">
          {selected.length}명 선택됨
        </span>
      </div>
      <p className="muted match-pick-help">
        전체선택·전체해제: 검색과 관계없이 전체{" "}
        {targets.seniors.filter((row) => row.selectable).length}명
      </p>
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
  const [q, setQ] = useState(""),
    [input, setInput] = useState("");
  const rows = targets.jobs.filter((row) =>
    [row.title, row.jobNumber].join(" ").includes(q),
  );
  return (
    <section className="box" id="match-setup-jobs">
      <h3>잔여 정원이 있는 일자리</h3>
      <form
        className="match-detail-filters"
        onSubmit={(e) => {
          e.preventDefault();
          setQ(input.trim());
        }}
      >
        <label className="field">
          일자리명·번호 검색
          <input
            type="search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        </label>
        <div className="actions">
          <button className="button">조회</button>
          <button
            type="button"
            className="button"
            onClick={() => {
              setInput("");
              setQ("");
            }}
          >
            검색 초기화
          </button>
        </div>
      </form>
      <PageRows key={q} rows={rows} unit="곳">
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
        <button
          className="button"
          disabled={!selected.length}
          onClick={() => onChange([])}
        >
          전체해제
        </button>
        <span className="pill match-selection-count" role="status">
          {selected.length}개 선택됨
        </span>
      </div>
      <p className="muted match-pick-help">
        전체선택·전체해제: 검색과 관계없이 전체{" "}
        {
          targets.jobs.filter(
            (row) => row.selectable && row.remainingCapacity > 0,
          ).length
        }
        곳
      </p>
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
      {(pending || run.data?.status === "FAILED") && (
        <div className="actions">
          {(pending || run.data?.status === "FAILED") && (
            <button className="button" onClick={() => onRun(null)}>
              대상 다시 선택
            </button>
          )}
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
      )}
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
    [reviewed, setReviewed] = useState(false),
    [rosterOpen, setRosterOpen] = useState(true),
    [view, setView] = useState({ group: "ASSIGNED", job: "", reason: "" });
  const resultData = results.data?.summaryDerived
    ? {
        ...results.data,
        summary: {
          ...results.data.summary,
          jobTotals: targets.jobs
            .filter((job) => !run.jobIds || run.jobIds.includes(job.id))
            .map((job) => ({
              jobId: job.id,
              title: job.title,
              capacity: job.capacity ?? job.remainingCapacity,
              remaining: job.remainingCapacity,
              assigned: results.data!.items.filter(
                (row) => row.outcome === "ASSIGNED" && row.job?.id === job.id,
              ).length,
            })),
        },
      }
    : results.data;
  const isCheck = run.operation === "CHECK",
    offered = !!offers.data?.items.some(
      (row) => row.status !== "PENDING_APPROVAL",
    ),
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
    !!offers.data?.nextCursor ||
    !!candidates.data?.possiblyTruncated ||
    !!results.data?.possiblyTruncated ||
    !!offers.data?.possiblyTruncated ||
    (!isCheck && !!results.data && results.data.items.length < run.seniorCount);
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
      {busy && (
        <p role="status">
          매칭 요청을 처리하고 있어요. 완료될 때까지 기다려 주세요.
        </p>
      )}

      <LoadState
        loading={candidates.loading || results.loading || offers.loading}
        error={candidates.error || results.error || offers.error}
        retry={refresh}
      />
      {ready && (
        <>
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
          {isCheck ? (
            <CandidateList
              rows={candidates.data!.items}
              seniorIds={run.seniorIds}
              targets={targets}
              onDetail={(id) => setDetail({ kind: "candidate", id })}
            />
          ) : offered ? (
            <OfferList data={offers.data!} />
          ) : (
            <>
              <BatchSummary
                data={resultData!}
                candidates={candidates.data!.items}
                targets={targets}
                onView={(next) => {
                  setView(next);
                  setRosterOpen(true);
                  document
                    .getElementById("match-roster")
                    ?.scrollIntoView({ block: "start", behavior: "smooth" });
                }}
                editable={!busy && !approved}
                onRestore={(id) =>
                  mutation.run(async (key) => {
                    await service("patchMatchingCandidate", {
                      params: { ...params, candidateId: id },
                      body: matchingExclusion(false, "", ""),
                      idempotencyKey: key("restore:" + run.runId + ":" + id),
                    });
                    setDirty(true);
                    setReviewed(false);
                    refresh();
                  })
                }
              />
              <ResultList
                data={resultData!}
                targets={targets}
                view={view}
                open={rosterOpen}
                onToggle={() => setRosterOpen((old) => !old)}
                onView={setView}
                onDetail={(id) => setDetail({ kind: "result", id })}
              />
              <MatchingPolicy expanded />
            </>
          )}
          {!isCheck &&
            !offered &&
            (approved ? (
              <section className="box">
                <h3>배치안 승인 완료 · 일괄 제안</h3>
                <label className="field">
                  응답 기한 (한국 시간)
                  <input
                    type="datetime-local"
                    onClick={(event) => {
                      try {
                        event.currentTarget.showPicker?.();
                      } catch {
                        /* Keep native keyboard entry available when a picker is unsupported. */
                      }
                    }}
                    value={deadline}
                    disabled={busy}
                    onChange={(e) => setDeadline(e.target.value)}
                  />
                </label>
                <label className="field">
                  제안에 함께 전달할 안내 (선택)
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
                  {results.data!.summary.assigned}명에게 일괄 제안 보내기
                </button>
              </section>
            ) : (
              <section className="box">
                <h3>전체 배치안 확인</h3>
                <div className="row">
                  <span>전체 배치안</span>
                  <span
                    className={"pill" + (reviewed && !blocked ? "" : " warn")}
                  >
                    {blocked
                      ? "재계산 필요"
                      : reviewed
                        ? "확인 완료"
                        : "확인 전"}
                  </span>
                </div>
                <div className="actions">
                  <button
                    className="button"
                    disabled={
                      busy ||
                      blocked ||
                      reviewed ||
                      !results.data!.items.some(
                        (row) => row.outcome === "ASSIGNED",
                      )
                    }
                    onClick={() =>
                      mutation.run(async (key) => {
                        for (const row of results.data!.items.filter(
                          (row) =>
                            row.outcome === "ASSIGNED" && !row.isReviewed,
                        )) {
                          await service("confirmMatchingResult", {
                            params: { ...params, resultId: row.resultId },
                            idempotencyKey: key(
                              "confirm:" + run.runId + ":" + row.resultId,
                            ),
                          });
                        }
                        await service("reviewMatchingRun", {
                          params,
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
                          idempotencyKey: key("approve:" + run.runId),
                        });
                        offers.refresh();
                      })
                    }
                  >
                    전체 배치안 승인
                  </button>
                </div>
              </section>
            ))}
          {!offered && (
            <div className="actions">
              <button
                className={"button" + (isCheck || dirty ? " primary" : "")}
                disabled={busy || (!isCheck && approved)}
                onClick={() => recalc(isCheck ? "OPTIMIZE" : "RECOMPUTE")}
              >
                {isCheck ? "전체 최적 가배정 계산" : "전체 재계산"}
              </button>
              <button
                className="button"
                disabled={busy}
                onClick={() => onRun(null)}
              >
                대상 다시 선택
              </button>
            </div>
          )}
          {offered && (
            <section className="box">
              <h3>다음 회차 재배정</h3>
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
          {offered && <MatchingPolicy />}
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
type Candidate = MatchingData["matchingCandidates"]["items"][number];
type ResultRow = MatchingData["matchingResults"]["items"][number];
type ResultView = { group: string; job: string; reason: string };
function MatchingTable({
  heads,
  children,
  label: tableLabel,
}: {
  heads: string[];
  children: React.ReactNode;
  label?: string;
}) {
  return (
    <div className="table-wrap">
      <table aria-label={tableLabel}>
        <thead>
          <tr>
            {heads.map((head) => (
              <th key={head}>{head}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
function MatchingPolicy({ expanded = false }: { expanded?: boolean }) {
  return (
    <details className="match-policy" open={expanded || undefined}>
      <summary>배정 기준과 점수 안내</summary>
      <p>
        배정 순서: 공식 선발 점수별 배정 인원 → 전체 배정 인원 → 전체 적합도
      </p>
      <p>2회차부터는 기존 가배정 유지 여부를 적합도보다 우선합니다.</p>
      <p>필수정보를 완성한 시니어의 필수 항목만으로 판정합니다.</p>
      <p>적합도: 역량 · 직무 선호 · 희망 근무지역의 비교 점수</p>
    </details>
  );
}
function CandidateList({
  rows,
  seniorIds,
  targets,
  onDetail,
}: {
  rows: Candidate[];
  seniorIds?: string[];
  targets: Targets;
  onDetail: (id: string) => void;
}) {
  const groups = matchingCandidateGroups(rows, seniorIds);
  return (
    <>
      <Stats
        values={[
          ["배치 가능 인원", groups.feasible.length + "명"],
          ["배치 불가 인원", groups.infeasible.length + "명"],
        ]}
      />
      <CandidatePeople
        kind="feasible"
        people={groups.feasible}
        targets={targets}
        onDetail={onDetail}
      />
      <CandidatePeople
        kind="infeasible"
        people={groups.infeasible}
        targets={targets}
        onDetail={onDetail}
      />
    </>
  );
}
function CandidatePeople({
  kind,
  people,
  targets,
  onDetail,
}: {
  kind: "feasible" | "infeasible";
  people: ReturnType<typeof matchingCandidateGroups>["feasible"];
  targets: Targets;
  onDetail: (id: string) => void;
}) {
  const [input, setInput] = useState(""),
    [query, setQuery] = useState(""),
    [expanded, setExpanded] = useState<string[]>([]);
  const possible = kind === "feasible",
    title = possible ? "배치 가능 인원" : "배치 불가 인원";
  const senior = (id: string) => targets.seniors.find((row) => row.id === id);
  const rows = people.filter((person) =>
    [
      person.seniorId,
      senior(person.seniorId)?.name,
      senior(person.seniorId)?.employeeNumber,
    ]
      .join(" ")
      .toLocaleLowerCase()
      .includes(query.toLocaleLowerCase()),
  );
  return (
    <section
      className="box match-roster"
      id={"match-people-" + kind}
      tabIndex={-1}
    >
      <div className="match-section-head">
        <h3>{title} 명단</h3>
        <span className="pill">전체 {people.length}명</span>
      </div>
      <form
        className="match-detail-filters"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(input.trim());
        }}
      >
        <label className="field">
          이름·인력 번호 검색
          <input
            type="search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        </label>
        <div className="actions">
          <button className="button">조회</button>
          <button
            type="button"
            className="button"
            onClick={() => {
              setInput("");
              setQuery("");
            }}
          >
            검색 초기화
          </button>
        </div>
      </form>
      <PageRows key={query} rows={rows}>
        {(items) =>
          items.length ? (
            <MatchingTable
              label={title + " 명단"}
              heads={[
                "시니어",
                possible ? "배치 가능한 일자리" : "배치 불가 사유",
                "상세",
              ]}
            >
              {items.map((person) => {
                const open = expanded.includes(person.seniorId),
                  name = senior(person.seniorId)?.name || person.seniorId;
                return (
                  <Fragment key={person.seniorId}>
                    <tr className="match-person-row">
                      <td>
                        <strong>{name}</strong>
                        <br />
                        <small>
                          {senior(person.seniorId)?.employeeNumber ||
                            person.seniorId}
                        </small>
                      </td>
                      <td>
                        {possible
                          ? person.candidates.length + "곳"
                          : person.reasons.join(" · ") ||
                            "배치 가능한 일자리 없음"}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="button match-person-toggle"
                          aria-expanded={open}
                          aria-controls={
                            "match-person-" + kind + "-" + person.seniorId
                          }
                          onClick={() =>
                            setExpanded((old) => toggle(old, person.seniorId))
                          }
                        >
                          {open
                            ? "접기"
                            : possible
                              ? "일자리 보기"
                              : "사유 상세"}
                        </button>
                      </td>
                    </tr>
                    {open && (
                      <tr
                        className="match-person-detail"
                        id={"match-person-" + kind + "-" + person.seniorId}
                      >
                        <td colSpan={3}>
                          {person.candidates.length ? (
                            <PageRows
                              rows={person.candidates}
                              unit="곳"
                              hideSingle
                            >
                              {(candidates) => (
                                <MatchingTable
                                  heads={[
                                    possible
                                      ? "배치 가능한 일자리"
                                      : "검토한 일자리",
                                    possible ? "필수조건" : "배치 불가 사유",
                                    "상세",
                                  ]}
                                >
                                  {candidates.map((candidate) => (
                                    <tr key={candidate.candidateId}>
                                      <td>
                                        {targets.jobs.find(
                                          (job) => job.id === candidate.jobId,
                                        )?.title || candidate.jobId}
                                      </td>
                                      <td>
                                        {possible ? (
                                          <span className="pill">
                                            배치 가능
                                          </span>
                                        ) : (
                                          [
                                            ...(candidate.detail?.unmet || []),
                                            ...(candidate.detail?.toCheck ||
                                              []),
                                            ...(candidate.detail?.reasons ||
                                              []),
                                          ].join(" · ") ||
                                          (candidate.isExcluded
                                            ? "조합 제외"
                                            : candidate.feasibility === "REVIEW"
                                              ? "검토 필요"
                                              : "배치 가능한 일자리 없음")
                                        )}
                                      </td>
                                      <td>
                                        <button
                                          className="button"
                                          onClick={() =>
                                            onDetail(candidate.candidateId)
                                          }
                                        >
                                          필수조건 상세
                                        </button>
                                      </td>
                                    </tr>
                                  ))}
                                </MatchingTable>
                              )}
                            </PageRows>
                          ) : (
                            <p className="notice">후보 일자리가 없습니다.</p>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </MatchingTable>
          ) : (
            <p className="notice">
              {people.length ? "검색 결과가 없습니다." : title + "이 없습니다."}
            </p>
          )
        }
      </PageRows>
    </section>
  );
}
function resultReason(row: ResultRow) {
  return (
    [
      ...new Set([
        ...(row.detail?.reasons || []),
        ...(row.detail?.unmet || []),
        ...(row.detail?.toCheck || []),
      ]),
    ].join(" · ") || "미배정 사유 미제공"
  );
}
function BatchSummary({
  data,
  candidates,
  targets,
  onView,
  onRestore,
  editable,
}: {
  data: MatchingData["matchingResults"];
  candidates: Candidate[];
  targets: Targets;
  onView: (view: ResultView) => void;
  onRestore: (id: string) => void;
  editable: boolean;
}) {
  const total = data.summary.assigned + data.summary.unassigned,
    rate = total ? Math.round((data.summary.assigned / total) * 100) : 0;
  const totals = data.summary.jobTotals;
  const jobs = totals.map((row) => ({
    ...row,
    available: data.summaryDerived
      ? row.capacity
      : (targets.jobs.find((job) => job.id === row.jobId)?.remainingCapacity ??
        row.capacity),
  }));
  const spare = jobs.reduce(
    (sum, row) =>
      sum +
      (data.summaryDerived
        ? row.remaining
        : Math.max(0, row.available - row.assigned)),
    0,
  );
  const reasons = new Map<string, number>();
  data.items
    .filter((row) => row.outcome === "UNASSIGNED")
    .forEach((row) => {
      const reason = resultReason(row);
      reasons.set(reason, (reasons.get(reason) || 0) + 1);
    });
  const exclusions = candidates.filter((row) => row.isExcluded);
  return (
    <>
      <div className="match-batch-stats">
        <Stats
          values={[
            ["매칭 대상", total + "명"],
            ["가배정", data.summary.assigned + "명"],
            ["미배정", data.summary.unassigned + "명"],
            ["남은 배정 가능 인원", spare + "명"],
          ]}
        />
      </div>
      <div className="match-distribution">
        <div>
          <strong>전체 배정률 {rate}%</strong>
          <span>
            가배정 {data.summary.assigned}명 · 미배정 {data.summary.unassigned}
            명
          </span>
        </div>
        <div
          className="match-distribution-bar"
          role="img"
          aria-label={`전체 ${total}명 중 가배정 ${data.summary.assigned}명, 미배정 ${data.summary.unassigned}명`}
        >
          <span style={{ width: rate + "%" }} />
        </div>
      </div>
      <section className="box" id="match-jobs" tabIndex={-1}>
        <div className="match-section-head">
          <h3>일자리별 배정 현황</h3>
          <span className="pill">{jobs.length}곳</span>
        </div>
        <PageRows rows={jobs} unit="곳" hideSingle>
          {(rows) => (
            <MatchingTable
              heads={["일자리", "가배정 / 배정 가능", "남은 인원", "명단"]}
            >
              {rows.map((row) => (
                <tr key={row.jobId}>
                  <td>{row.title}</td>
                  <td>
                    <div className="match-job-fill">
                      <strong>
                        {row.assigned} / {row.available}명
                      </strong>
                      <progress
                        max={Math.max(1, row.available)}
                        value={row.assigned}
                        aria-label={row.title + " 배정 현황"}
                      />
                    </div>
                  </td>
                  <td>
                    {data.summaryDerived
                      ? row.remaining
                      : Math.max(0, row.available - row.assigned)}
                    명
                  </td>
                  <td>
                    <button
                      className="button"
                      onClick={() =>
                        onView({
                          group: "ASSIGNED",
                          job: row.jobId,
                          reason: "",
                        })
                      }
                    >
                      배정 명단
                    </button>
                  </td>
                </tr>
              ))}
            </MatchingTable>
          )}
        </PageRows>
      </section>
      <section className="box match-outcomes" id="match-outcomes">
        <div className="match-section-head">
          <h3>미배정·제외 현황</h3>
          <div className="match-outcomes-counts">
            <span className={"pill" + (data.summary.unassigned ? " warn" : "")}>
              미배정 {data.summary.unassigned}명
            </span>
            {exclusions.length > 0 && (
              <span className="pill">제외 조합 {exclusions.length}건</span>
            )}
          </div>
        </div>
        {reasons.size ? (
          <>
            <h4 className="match-outcomes-label">미배정 사유별 현황</h4>
            <div className="match-reason-grid">
              {[...reasons].map(([reason, count]) => (
                <article className="match-reason-card" key={reason}>
                  <div>
                    <h4>{reason}</h4>
                    <strong>
                      {count}
                      <small>명</small>
                    </strong>
                  </div>
                  <button
                    className="button"
                    onClick={() =>
                      onView({ group: "UNASSIGNED", job: "", reason })
                    }
                  >
                    해당 명단 보기
                  </button>
                </article>
              ))}
            </div>
          </>
        ) : (
          <p className="muted">미배정 인원이 없습니다.</p>
        )}
        {exclusions.length > 0 && (
          <details className="match-candidates" open>
            <summary>제외한 조합 {exclusions.length}건</summary>
            <PageRows rows={exclusions} unit="건">
              {(rows) => (
                <MatchingTable
                  heads={["제외한 조합", "제외 사유", "가배정 결과", "변경"]}
                >
                  {rows.map((row) => {
                    const result = data.items.find(
                      (result) => result.senior.id === row.seniorId,
                    );
                    return (
                      <tr key={row.candidateId}>
                        <td>
                          {targets.seniors.find(
                            (person) => person.id === row.seniorId,
                          )?.name || row.seniorId}{" "}
                          →{" "}
                          {targets.jobs.find((job) => job.id === row.jobId)
                            ?.title || row.jobId}
                        </td>
                        <td>
                          {matchingReasonLabels[
                            row.exclusionReason as keyof typeof matchingReasonLabels
                          ] ||
                            row.exclusionNote ||
                            "제외됨"}
                        </td>
                        <td>
                          {result?.job
                            ? result.job.id === row.jobId
                              ? "가배정"
                              : "다른 일자리 가배정"
                            : "미배정"}
                        </td>
                        <td>
                          <button
                            className="button"
                            disabled={!editable}
                            onClick={() => onRestore(row.candidateId)}
                          >
                            제외 해제
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </MatchingTable>
              )}
            </PageRows>
          </details>
        )}
      </section>
    </>
  );
}
function ResultList({
  data,
  targets,
  view,
  onView,
  onDetail,
  open,
  onToggle,
}: {
  data: MatchingData["matchingResults"];
  targets: Targets;
  view: ResultView;
  onView: (view: ResultView) => void;
  onDetail: (id: string) => void;
  open: boolean;
  onToggle: () => void;
}) {
  const [input, setInput] = useState(""),
    [query, setQuery] = useState("");
  const assigned = view.group === "ASSIGNED",
    reasons = [
      ...new Set(
        data.items
          .filter((row) => row.outcome === "UNASSIGNED")
          .map(resultReason),
      ),
    ];
  const rows = data.items.filter(
    (row) =>
      row.outcome === view.group &&
      (!assigned || !view.job || row.job?.id === view.job) &&
      (!view.reason || resultReason(row) === view.reason) &&
      [row.senior.name, row.senior.id, row.senior.employeeNumber]
        .join(" ")
        .toLocaleLowerCase()
        .includes(query.toLocaleLowerCase()),
  );
  return (
    <section className="box match-roster" id="match-roster" tabIndex={-1}>
      <div className="match-section-head">
        <h3>{assigned ? "가배정 결과 명단" : "미배정 결과 명단"}</h3>
        <button className="button" aria-expanded={open} onClick={onToggle}>
          {open ? "명단 접기" : "명단 펼치기"}
        </button>
      </div>
      {open && (
        <>
          <div
            className="match-view-tabs"
            role="group"
            aria-label="가배정 결과 구분"
          >
            {[
              ["ASSIGNED", "가배정 결과", data.summary.assigned],
              ["UNASSIGNED", "미배정 결과", data.summary.unassigned],
            ].map(([group, title, count]) => (
              <button
                key={group}
                className={"button" + (view.group === group ? " primary" : "")}
                aria-pressed={view.group === group}
                onClick={() =>
                  onView({ group: String(group), job: "", reason: "" })
                }
              >
                {title} {count}명
              </button>
            ))}
          </div>
          <form
            className="match-detail-filters"
            onSubmit={(e) => {
              e.preventDefault();
              setQuery(input.trim());
            }}
          >
            <label className="field">
              이름·인력 번호 검색
              <input
                type="search"
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
            </label>
            {assigned ? (
              <label className="field">
                가배정 일자리
                <select
                  value={view.job}
                  onChange={(e) => onView({ ...view, job: e.target.value })}
                >
                  <option value="">전체 일자리</option>
                  {data.summary.jobTotals.map((job) => (
                    <option key={job.jobId} value={job.jobId}>
                      {job.title}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="field">
                미배정 사유
                <select
                  value={view.reason}
                  onChange={(e) => onView({ ...view, reason: e.target.value })}
                >
                  <option value="">전체 사유</option>
                  {reasons.map((reason) => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="actions">
              <button className="button primary">조회</button>
              <button
                type="button"
                className="button"
                onClick={() => {
                  setInput("");
                  setQuery("");
                  onView({ ...view, job: "", reason: "" });
                }}
              >
                필터 초기화
              </button>
            </div>
          </form>
          <PageRows key={JSON.stringify([view, query])} rows={rows}>
            {(items) =>
              items.length ? (
                <MatchingTable
                  heads={
                    assigned
                      ? [
                          "시니어 / 선발 점수",
                          "가배정 일자리",
                          "적합도",
                          "배정 상태",
                          "상세",
                        ]
                      : [
                          "시니어 / 선발 점수",
                          "미배정 구분",
                          "미배정 사유",
                          "상세",
                        ]
                  }
                >
                  {items.map((row) => (
                    <tr key={row.resultId}>
                      <td>
                        {row.senior.name}
                        <br />
                        <small>
                          {row.senior.employeeNumber || row.senior.id} · 선발{" "}
                          {targets.seniors.find(
                            (person) => person.id === row.senior.id,
                          )?.officialScore ?? "미등록"}
                          점
                        </small>
                      </td>
                      {assigned ? (
                        <>
                          <td>{row.job?.title}</td>
                          <td>
                            {row.score === null
                              ? "미평가"
                              : row.score + " / 100"}
                          </td>
                          <td>
                            <span className="pill">가배정</span>
                          </td>
                          <td>
                            <button
                              className="button"
                              onClick={() => onDetail(row.resultId)}
                            >
                              가배정 상세
                            </button>
                          </td>
                        </>
                      ) : (
                        <>
                          <td>
                            <span className="pill warn">미배정</span>
                          </td>
                          <td>{resultReason(row)}</td>
                          <td>
                            <Link
                              className="button"
                              href={"/org/talents/" + row.senior.id}
                            >
                              시니어 정보
                            </Link>
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </MatchingTable>
              ) : (
                <p className="notice">
                  조건에 맞는 대상이 없습니다. 검색어나 필터를 바꿔 주세요.
                </p>
              )
            }
          </PageRows>
        </>
      )}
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
      <p className="notice">
        응답 기한:{" "}
        {dateText(
          data.items.find((row) => row.responseDeadline)?.responseDeadline ||
            null,
        )}
      </p>
      <section id="match-responses" tabIndex={-1} aria-label="제안 응답">
        <PageRows rows={data.items}>
          {(items) => (
            <MatchingTable
              heads={["시니어", "제안 일자리", "응답", "응답 내용"]}
            >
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
                  <td>
                    {row.status === "PROPOSED"
                      ? "응답을 기다리고 있습니다."
                      : row.rejectReasonNote ||
                        row.rejectReason ||
                        (row.status === "ACCEPTED"
                          ? "본인 수락"
                          : "사유 미등록")}
                  </td>
                </tr>
              ))}
            </MatchingTable>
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
          {detail.kind === "candidate" ? "필수조건 상세" : "가배정 결과 상세"}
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
                {text === "mock response"
                  ? "예시 판정 결과입니다."
                  : label(text)}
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
              ?.name ||
              query.data.senior?.name ||
              query.data.seniorId}{" "}
            →{" "}
            {targets.jobs.find((row) => row.id === query.data!.jobId)?.title ||
              query.data.job?.title ||
              query.data.jobId}
          </p>
          <p>적합도: {query.data.fitScore ?? "미평가"}</p>
          <Reasons detail={query.data.detail} />
          {query.data.commute && (
            <p>
              예상 통근:{" "}
              {query.data.commute.durationMinutes != null
                ? `${query.data.commute.durationMinutes}분`
                : label(query.data.commute.result || "확인 필요")}
            </p>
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
                      commute: "통근",
                      environment: "근무 환경",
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
        if (rows.nextCursor || rows.possiblyTruncated)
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
  const expired =
    rows.length > 0 &&
    rows.every(
      (row) => row.responseDeadline && Date.parse(row.responseDeadline) <= now,
    );
  if (!expired) return <p className="muted">응답 기한 이후 시작 가능</p>;
  return (
    <button
      className="button primary"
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
