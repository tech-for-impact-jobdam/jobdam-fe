"use client";
import Link from "next/link";
import { ApiMatching } from "./matching";
import { JobRegion } from "./job-presentation";
import { DesktopTerms } from "../auth/desktop-terms";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Fragment, useState, useEffect, useRef } from "react";
import { useDesktopApi } from "./desktop-context";
import { DesktopAuth } from "./desktop-auth";
import { safeReturnPath } from "./return-path";
import { logoutDesktop } from "../auth/desktop-actions";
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
import { useCursor, Pager, ConsentEvents } from "./senior";
import { seniorPoolCounts, jobPoolCounts } from "./pool-counts";
import { useCompleteList } from "./complete-list";
import { InstitutionConnection } from "./institution-connection";
import type { ServiceData, ServiceInputs } from "./contracts";

export function ApiDesktop() {
  const ctx = useDesktopApi(),
    path = usePathname(),
    search = useSearchParams().toString(),
    router = useRouter(),
    business = ctx.audience === "business",
    login = /\/(login|join|terms)$/.test(path);
  useEffect(() => {
    if (!ctx.hasSession && !login && !ctx.sessionError)
      router.replace(
        "/" +
          ctx.audience +
          "/login?next=" +
          encodeURIComponent(
            safeReturnPath(path + (search ? "?" + search : ""), ctx.audience),
          ),
      );
  }, [
    ctx.hasSession,
    ctx.sessionError,
    ctx.audience,
    login,
    router,
    path,
    search,
  ]);
  if (login)
    return (
      <div
        className={"org-workspace" + (business ? " business-workspace" : "")}
      >
        <DesktopAuth />
      </div>
    );
  if (ctx.sessionError)
    return (
      <div role="alert">
        <p>{ctx.sessionError}</p>
        <button onClick={() => window.location.reload()}>다시 확인</button>
      </div>
    );
  if (!ctx.hasSession)
    return <p role="status">로그인 정보를 확인하고 있습니다.</p>;
  return <DesktopShell path={path} business={business} />;
}
function DesktopShell({ path, business }: { path: string; business: boolean }) {
  const links = business
    ? [
        ["/business", "공개 인력풀"],
        ["/business/inquiry", "문의"],
        ["/business/settings", "계정·동의 설정"],
      ]
    : [
        ["/org", "대시보드"],
        ["/org/talents", "시니어 인력풀"],
        ["/org/jobs", "일자리풀"],
        ["/org/matching", "적합성 매칭"],
        ["/org/inquiries", "민간 수요처 문의"],
        ["/org/settings", "계정·동의 설정"],
      ];
  return (
    <div className={"org-workspace" + (business ? " business-workspace" : "")}>
      <div className={"screen desktop" + (business ? " public" : "")}>
        {business ? (
          <header className="app-head">
            <strong className="brand">JOB담</strong>
            <nav aria-label="민간 수요처 메뉴">
              {links.map(([url, text]) => (
                <Link key={url} href={url} className="button quiet">
                  {text}
                </Link>
              ))}
            </nav>
          </header>
        ) : (
          <aside className="sidebar">
            <div className="sidebar-content">
              <Link className="brand" href="/org">
                JOB담
              </Link>
              <OrgIdentity />
              <nav aria-label="기관 업무 메뉴">
                {links.map(([url, text]) => (
                  <Fragment key={url}>
                    {url === "/org/settings" && <hr />}
                    <Link
                      key={url}
                      href={url}
                      className={"button " + (path === url ? "current" : "")}
                    >
                      {text}
                    </Link>
                  </Fragment>
                ))}
              </nav>
            </div>
          </aside>
        )}
        {business ? (
          <main className="screen-body" id="org-content">
            <DesktopPage key={path} path={path} business />
          </main>
        ) : (
          <section className="workspace-main">
            <OrgHeading path={path} />
            <main className="screen-body" id="org-content">
              <DesktopPage key={path} path={path} business={false} />
            </main>
          </section>
        )}
      </div>
    </div>
  );
}
function OrgIdentity() {
  const query = useService("orgMe", {});
  return <small>{query.data?.organizationName || "기관 업무 공간"}</small>;
}
function OrgHeading({ path }: { path: string }) {
  const query = useService("orgMe", {});
  const title =
    path === "/org"
      ? "대시보드"
      : path.includes("talents")
        ? "시니어 인력풀"
        : path.includes("jobs")
          ? "일자리풀"
          : path.includes("matching")
            ? "적합성 매칭"
            : path.includes("inquiries")
              ? "민간 수요처 문의"
              : "계정·동의 설정";
  return (
    <header className="desk-head">
      <span>기관 업무 공간 / {title}</span>
      <span>{query.data ? `${query.data.name} 실무자` : ""}</span>
    </header>
  );
}
function DesktopPage({ path, business }: { path: string; business: boolean }) {
  if (business) {
    if (path === "/business/settings") return <Account business />;
    if (path === "/business/inquiry") return <BusinessInquiry />;
    const match = path.match(/^\/business\/talents\/([^/]+)$/);
    return match ? (
      <TalentDetail id={decodeURIComponent(match[1])} />
    ) : (
      <TalentList />
    );
  }
  if (path === "/org/settings") return <Account />;
  if (path === "/org/inquiries") return <Inquiries />;
  if (path === "/org/matching" || path.startsWith("/org/matching/"))
    return <ApiMatching />;
  if (path === "/org/jobs/new") return <JobEditor />;
  const job = path.match(/^\/org\/jobs\/([^/]+)(\/edit)?$/);
  if (job)
    return job[2] ? (
      <JobEditor id={decodeURIComponent(job[1])} />
    ) : (
      <OrgJob id={decodeURIComponent(job[1])} />
    );
  const senior = path.match(/^\/org\/talents\/([^/]+)$/);
  if (senior) return <OrgSenior id={decodeURIComponent(senior[1])} />;
  if (path === "/org/jobs") return <OrgJobs />;
  if (path === "/org/talents") return <OrgSeniors />;
  return <Dashboard />;
}
function Table({
  heads,
  children,
}: {
  heads: string[];
  children: React.ReactNode;
}) {
  return (
    <div className="table-wrap">
      <table>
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
function Message({ text }: { text: string }) {
  return text ? (
    <p className="notice" role="status">
      {text}
    </p>
  ) : null;
}
function Dashboard() {
  const q = useService("dashboard", {}),
    d = q.data;
  return (
    <>
      <h2>오늘 확인할 업무</h2>
      <LoadState {...q} retry={q.refresh} />
      {d && (
        <>
          <p>{d.organization.name}</p>
          <div className="stats">
            {[
              ["배정 확정", d.assignments?.confirmed ?? "-"],
              ["수락 대기", d.assignments?.pending ?? "-"],
              ["미배정", d.assignments?.unassigned ?? "-"],
              ["남은 정원", d.jobs.remaining],
            ].map(([name, n]) => (
              <div className="stat" key={name}>
                <small>{name}</small>
                <strong>{n}</strong>
              </div>
            ))}
          </div>
          <div className="split">
            <section className="box">
              <h3>배정 진행 현황</h3>
              {d.recentOffers.map((offer, i) => (
                <div className="row" key={i}>
                  <span>{offer.name}</span>
                  <span className="pill">{label(offer.status)}</span>
                </div>
              ))}
              <Link className="button" href="/org/talents">
                인력풀에서 확인
              </Link>
            </section>
            <section className="box">
              <h3>민간 수요처 문의</h3>
              <div
                className="inquiry-summary compact"
                aria-label="문의 상태별 건수"
              >
                {[
                  ["전체 문의", d.inquiries.total],
                  ["신규", d.inquiries.received],
                  ["처리 중", d.inquiries.inProgress],
                  ["완료", d.inquiries.completed + d.inquiries.closed],
                ].map(([title, count]) => (
                  <Link
                    key={title}
                    href="/org/inquiries"
                    className="inquiry-stat"
                  >
                    <span>{title}</span>
                    <strong>
                      {count}
                      <small>건</small>
                    </strong>
                  </Link>
                ))}
              </div>
              <Link href="/org/inquiries" className="button">
                전체 문의 관리
              </Link>
            </section>
          </div>
        </>
      )}
    </>
  );
}
function Account({ business = false }: { business?: boolean }) {
  return business ? <BusinessAccount /> : <OrgAccount />;
}
function BusinessAccount() {
  const q = useService("businessMe", {});
  return (
    <>
      <h2>기업 계정·동의 설정</h2>
      <p>계정 정보와 서비스 이용 동의를 관리합니다.</p>
      <LoadState {...q} retry={q.refresh} />
      {q.data && (
        <div className="split">
          <section>
            <section className="box">
              <h3>계정 정보</h3>
              {[
                ["계정 유형", "민간 수요처"],
                ["기업·기관명", q.data.companyName],
                ["담당자", q.data.name],
                ["인증 연락처", q.data.phone],
                ["업무 이메일", q.data.email || "미등록"],
              ].map(([name, value]) => (
                <div className="row" key={name}>
                  <div>{name}</div>
                  <div>{value}</div>
                </div>
              ))}
            </section>
            <div className="actions">
              <Link className="button" href="/business">
                서비스 홈
              </Link>
              <DesktopLogout />
            </div>
          </section>
          <section>
            <DesktopConsents consents={q.data.consents} refresh={q.refresh} />
          </section>
        </div>
      )}
    </>
  );
}
function OrgAccount() {
  const q = useService("orgMe", {});
  return (
    <>
      <h2>중개기관 계정·동의 설정</h2>
      <p>계정 정보와 서비스 이용 동의를 관리합니다.</p>
      <LoadState {...q} retry={q.refresh} />
      {q.data && (
        <div className="split">
          <section>
            <section className="box">
              <h3>계정 정보</h3>
              {[
                ["계정 유형", "중개기관"],
                ["소속 기관", q.data.organizationName],
                ["담당자", q.data.name],
              ].map(([name, value]) => (
                <div className="row" key={name}>
                  <div>{name}</div>
                  <div>{value}</div>
                </div>
              ))}
            </section>
            <div className="actions">
              <Link className="button" href="/org">
                서비스 홈
              </Link>
              <DesktopLogout />
            </div>
          </section>
          <section>
            <DesktopConsents consents={q.data.consents} refresh={q.refresh} />
          </section>
        </div>
      )}
    </>
  );
}
function DesktopConsents({
  consents,
  refresh,
}: {
  consents: { terms: boolean; privacy: boolean; marketing: boolean };
  refresh: () => void;
}) {
  const m = useMutation(),
    { audience } = useDesktopApi(),
    [marketing, setMarketing] = useState(consents.marketing);
  return (
    <section className="box">
      <h3>약관·동의</h3>
      <div className="row">
        <div>서비스 이용약관</div>
        <div>
          <span className="pill">
            {consents.terms ? "동의 완료" : "미동의"}
          </span>
        </div>
      </div>
      <div className="row">
        <div>개인정보 수집·이용</div>
        <div>
          <span className="pill">
            {consents.privacy ? "동의 완료" : "미동의"}
          </span>
        </div>
      </div>
      <DesktopTerms business={audience === "business"} />
      <label className="check">
        <input
          type="checkbox"
          checked={marketing}
          disabled={m.pending}
          onChange={(event) => setMarketing(event.target.checked)}
        />
        [선택] 서비스 소식·혜택 안내를 받겠습니다
      </label>
      <div className="actions">
        <button
          className="button primary"
          disabled={m.pending}
          onClick={() =>
            m.run(async () => {
              await service("saveConsents", { body: { marketing } });
              refresh();
              m.setMessage("선택 동의를 저장했습니다.");
            })
          }
        >
          선택 동의 저장
        </button>
      </div>
      <Message text={m.message} />
      {audience !== "org" && (
        <details>
          <summary>동의 변경 이력</summary>
          <ConsentEvents />
        </details>
      )}
    </section>
  );
}
function DesktopLogout() {
  const ctx = useDesktopApi(),
    router = useRouter(),
    m = useMutation();
  return (
    <>
      <button
        className="button quiet"
        disabled={m.pending}
        onClick={() =>
          m.run(async () => {
            const r = await logoutDesktop(ctx.audience);
            if (!r.ok) throw Error(r.error.message);
            router.replace("/" + ctx.audience + "/login");
            router.refresh();
          })
        }
      >
        로그아웃
      </button>
      <Message text={m.message} />
    </>
  );
}
function TalentList() {
  const [text, setText] = useState(""),
    [filter, setFilter] = useState("");
  return (
    <>
      <h2>공개 인력풀</h2>
      <form
        className="talent-search"
        onSubmit={(event) => {
          event.preventDefault();
          setFilter(text);
        }}
      >
        <label className="field">
          업무·경험·지역 검색
          <input
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        <button className="button primary">인재 찾기</button>
      </form>
      <TalentsPage key={filter} filter={filter} />
      <div className="actions">
        <Link className="button quiet" href="/business/inquiry">
          지원사업 문의
        </Link>
      </div>
    </>
  );
}
function TalentsPage({ filter }: { filter: string }) {
  const c = useCursor(),
    q = useService("talents", {
      query: {
        q: filter,
        limit: 10,
        ...(c.cursor ? { cursor: c.cursor } : {}),
      },
    });
  return (
    <>
      <LoadState {...q} retry={q.refresh} />
      {q.data && (
        <>
          {!q.data.items.length ? (
            <div className="empty">조건에 맞는 공개 인재가 없습니다.</div>
          ) : (
            <div className="cards">
              {q.data.items.map((p) => (
                <section className="box" key={p.publicId}>
                  <small>공개 인재 {p.publicId}</small>
                  <h3>
                    {p.careerSummary || p.skills.join(" · ") || "업무 프로필"}
                  </h3>
                  {!!p.skills.length && <p>{p.skills.join(" · ")}</p>}
                  <p className="muted">
                    {[...p.wishes.regions, ...p.wishes.timeSlots].join(" · ")}
                  </p>
                  <div className="actions">
                    <Link
                      className="button"
                      href={
                        "/business/talents/" + encodeURIComponent(p.publicId)
                      }
                    >
                      공개 프로필 보기
                    </Link>
                    <Link
                      className="button primary"
                      href={
                        "/business/inquiry?talent=" +
                        encodeURIComponent(p.publicId)
                      }
                    >
                      인재 문의
                    </Link>
                  </div>
                </section>
              ))}
            </div>
          )}
          <Pager {...c} nextCursor={q.data.nextCursor} />
        </>
      )}
    </>
  );
}
function TalentDetail({ id }: { id: string }) {
  const q = useService("talent", { params: { publicId: id } });
  return (
    <>
      <h2>공개 인재 {id}</h2>
      <LoadState {...q} retry={q.refresh} />
      {q.data && (
        <>
          {q.data.careerSummary && (
            <section className="box">
              <h3>경력·경험 요약</h3>
              <p>{q.data.careerSummary}</p>
            </section>
          )}
          {!!q.data.skills.length && (
            <section className="box">
              <h3>업무 역량</h3>
              <p>{q.data.skills.join(" · ")}</p>
            </section>
          )}
          <section className="box">
            <h3>근무 희망조건</h3>
            <p>
              {[
                ...q.data.wishes.tasks,
                ...q.data.wishes.regions,
                ...q.data.wishes.timeSlots,
              ].join(" · ")}
            </p>
          </section>
          <div className="actions">
            <Link
              className="button primary"
              href={"/business/inquiry?talent=" + encodeURIComponent(id)}
            >
              인재 문의
            </Link>
            <Link className="button quiet" href="/business">
              인재풀로
            </Link>
          </div>
        </>
      )}
    </>
  );
}
function BusinessInquiry() {
  const search = useSearchParams(),
    id = search.get("talent");
  return <InquiryForm key={id || "general"} publicId={id} />;
}
function InquiryForm({ publicId }: { publicId: string | null }) {
  const account = useService("businessMe", {}),
    m = useMutation(),
    [content, setContent] = useState(""),
    [consent, setConsent] = useState(false),
    [support, setSupport] = useState(!publicId),
    [result, setResult] = useState<ServiceData["createInquiry"] | null>(null),
    router = useRouter();
  if (result)
    return (
      <>
        <h2>
          {result.inquiryType === "TARGETED"
            ? "고용 문의가 접수되었습니다."
            : "지원사업 문의가 접수되었습니다."}
        </h2>
        <section className="box">
          <dl className="inquiry-account-details">
            <div>
              <dt>문의번호</dt>
              <dd>{result.id}</dd>
            </div>
            <div>
              <dt>문의 유형</dt>
              <dd>
                {result.inquiryType === "TARGETED"
                  ? "고용 문의"
                  : "지원사업 문의"}
              </dd>
            </div>
            {result.publicId && (
              <div>
                <dt>관심 인재</dt>
                <dd>{result.publicId}</dd>
              </div>
            )}
            <div>
              <dt>진행 상태</dt>
              <dd>{label(result.status)}</dd>
            </div>
          </dl>
        </section>
        <div className="actions">
          <Link className="button primary" href="/business">
            인재풀로
          </Link>
          <button
            className="button"
            onClick={() => {
              if (publicId) router.replace("/business/inquiry");
              else {
                setResult(null);
                setContent("");
                setConsent(false);
                setSupport(true);
              }
            }}
          >
            새 문의 작성
          </button>
        </div>
      </>
    );
  return (
    <>
      <h2>{publicId ? "고용 문의" : "지원사업 문의"}</h2>
      <LoadState {...account} retry={account.refresh} />
      {publicId && <InquiryTalent id={publicId} />}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          m.run(async (key) => {
            if (!account.data) throw Error("계정 연락처를 먼저 확인해 주세요.");
            const body = {
              publicId,
              content: content.trim(),
              contactConsent: consent,
              supportRequested: publicId ? support : true,
            };
            const reply = await service("createInquiry", {
              body: body as ServiceInputs["createInquiry"]["body"],
              idempotencyKey: key(JSON.stringify(body)),
            });
            setResult(reply);
          });
        }}
      >
        {account.data && (
          <section className="box">
            <h3>문의 담당자 정보</h3>
            <dl className="inquiry-account-details">
              {[
                ["기업·기관명", account.data.companyName],
                ["담당자명", account.data.name],
                ["전화번호", account.data.phone],
                ["이메일", account.data.email || "미등록"],
              ].map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        <label className="field">
          {publicId ? "필요한 업무·근무조건" : "지원사업 문의 내용"} (필수)
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            required
          />
        </label>
        {publicId && (
          <label className="check">
            <input
              type="checkbox"
              checked={support}
              onChange={(e) => setSupport(e.target.checked)}
            />
            고용지원사업 상담도 받고 싶습니다
          </label>
        )}
        <label className="check">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />
          [필수] 문의 대응을 위한 연락처 수집·이용에 동의합니다
        </label>
        <button
          className="button primary"
          disabled={m.pending || !account.data || !consent}
        >
          기관에 문의 접수
        </button>
        <Message text={m.message} />
      </form>
    </>
  );
}
function InquiryTalent({ id }: { id: string }) {
  const q = useService("talent", { params: { publicId: id } });
  return (
    <section className="box soft">
      <h3>문의할 인재</h3>
      <LoadState {...q} retry={q.refresh} />
      {q.data && (
        <>
          <div className="row">
            <div>공개 인재 번호</div>
            <div>{id}</div>
          </div>
          {[
            ["경력·경험", q.data.careerSummary],
            ["업무 역량", q.data.skills.join(" · ")],
            [
              "희망조건",
              [
                ...q.data.wishes.tasks,
                ...q.data.wishes.regions,
                ...q.data.wishes.timeSlots,
              ].join(" · "),
            ],
          ]
            .filter(([, value]) => value)
            .map(([name, value]) => (
              <div className="row" key={name}>
                <div>{name}</div>
                <div>{value}</div>
              </div>
            ))}
        </>
      )}
    </section>
  );
}
function OrgSeniors() {
  const [revision, setRevision] = useState(0);
  const [filter, setFilter] = useState<ServiceInputs["orgSeniors"]["query"]>({
    limit: 10,
  });
  return (
    <>
      <h2>시니어 인력풀</h2>
      <div className="pool-actions">
        <InstitutionConnection
          onSaved={() => setRevision((value) => value + 1)}
        />
        <PoolSummary operation="orgSeniors" revision={revision} />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget);
          setFilter({
            limit: 10,
            ...Object.fromEntries([...d.entries()].filter(([, v]) => v)),
          } as ServiceInputs["orgSeniors"]["query"]);
        }}
      >
        <div className="fields">
          <label className="field">
            이름·경력 검색
            <input name="q" />
          </label>
          <Select
            name="participationType"
            title="참여 가능 유형"
            values={["TYPE_1", "TYPE_2", "TYPE_3"]}
            empty="전체"
          />
          <Select
            name="applicationStatus"
            title="공식 선발 상태"
            values={[
              "NOT_APPLIED",
              "RECEIVED",
              "SCREENING",
              "SELECTED",
              "WAITLISTED",
              "REJECTED",
            ]}
            empty="전체"
          />
          <Select
            name="profileState"
            title="프로필 작성 상태"
            values={["COMPLETE", "INCOMPLETE"]}
            empty="전체"
          />
          <Select
            name="assignmentStatus"
            title="배정 상태"
            values={["UNASSIGNED", "PENDING", "CONFIRMED"]}
            empty="전체"
          />
        </div>
        <button className="button">시니어 조회</button>
      </form>
      <SeniorsPage
        key={JSON.stringify(filter)}
        filter={filter}
        revision={revision}
      />
    </>
  );
}
function Select({
  name,
  title,
  values,
  empty,
  value,
}: {
  name: string;
  title: string;
  values: string[];
  empty?: string;
  value?: string;
}) {
  return (
    <label className="field">
      {title}
      <select name={name} defaultValue={value || ""}>
        {empty && <option value="">{empty}</option>}
        {values.map((v) => (
          <option key={v} value={v}>
            {v === "REJECTED" && name === "applicationStatus"
              ? "탈락"
              : v === "CLOSED" && name === "status"
                ? "모집 종료"
                : label(v)}
          </option>
        ))}
      </select>
    </label>
  );
}
function SeniorsPage({
  filter,
  revision = 0,
}: {
  filter: ServiceInputs["orgSeniors"]["query"];
  revision?: number;
}) {
  const q = useCompleteList("orgSeniors", filter, revision);
  return (
    <>
      <LoadState {...q} retry={q.refresh} />
      {q.data && (
        <>
          <Table
            heads={[
              "시니어",
              "참여 가능 유형",
              "경험·희망",
              "공식 선발",
              "프로필 작성",
              "배정 상태",
              "상세",
            ]}
          >
            {q.data.items.map((p) => (
              <tr key={p.seniorId}>
                <td>{p.name}</td>
                <td>{label(p.participationType)}</td>
                <td>{p.experienceSummary}</td>
                <td>
                  {p.applicationStatus === "REJECTED"
                    ? "탈락"
                    : label(p.applicationStatus)}
                </td>
                <td>
                  <span
                    className={`pill${p.profileState === "INCOMPLETE" ? " warn" : ""}`}
                  >
                    {label(p.profileState)}
                  </span>
                </td>
                <td>
                  <span
                    className={`pill${p.assignmentStatus === "PENDING" ? " warn" : ""}`}
                  >
                    {label(p.assignmentStatus)}
                  </span>
                </td>
                <td>
                  <Link className="button" href={"/org/talents/" + p.seniorId}>
                    열람
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
          {!q.data.items.length && <p>검색 결과가 없습니다.</p>}
          <Pager
            {...q}
            nextCursor={q.data.nextCursor}
            count={q.data.items.length}
            total={q.data.total}
          />
        </>
      )}
    </>
  );
}
function OrgSenior({ id }: { id: string }) {
  const [tab, setTab] = useState<
    "WORK_PROFILE" | "CONDITIONS" | "ADMIN" | "EVIDENCE"
  >("WORK_PROFILE");
  const q = useService("orgSenior", {
      params: { seniorId: id },
      query: { section: tab },
    }),
    d = q.data;
  return (
    <>
      <h2>시니어 상세</h2>
      <div className="filters" role="tablist" aria-label="시니어 정보">
        {(
          [
            ["WORK_PROFILE", "업무 프로필"],
            ["CONDITIONS", "수행조건"],
            ["ADMIN", "행정·선발"],
            ["EVIDENCE", "제출서류·출처"],
          ] as const
        ).map(([v, text]) => (
          <button
            role="tab"
            aria-selected={tab === v}
            className={"button " + (tab === v ? "active" : "")}
            key={v}
            onClick={() => setTab(v)}
          >
            {text}
          </button>
        ))}
      </div>
      <LoadState {...q} retry={q.refresh} />
      {d &&
        ("documents" in d ? (
          <>
            <h3>제출서류</h3>
            {d.documents.length ? (
              <Table heads={["이름", "구분", "출처"]}>
                {d.documents.map((doc, i) => (
                  <tr key={i}>
                    <td>{doc.title}</td>
                    <td>
                      {
                        {
                          CAREER: "경력",
                          LIFE: "생활 경험",
                          EDUCATION: "교육",
                          LICENSE: "자격",
                        }[doc.experienceType]
                      }
                    </td>
                    <td>{label(doc.source)}</td>
                  </tr>
                ))}
              </Table>
            ) : (
              <p>제출한 서류가 없습니다.</p>
            )}
            <p>등록된 정보 출처 {d.sources.length}건</p>
          </>
        ) : d.section === "WORK_PROFILE" ? (
          <section className="box">
            <h3>{d.name}</h3>
            <p>참여 가능 유형: {label(d.participationType)}</p>
            {d.experiences.map((exp, i) => (
              <article key={i}>
                <h4>{exp.title}</h4>
                <p>{exp.description}</p>
                <p>{exp.skills}</p>
              </article>
            ))}
            <p>희망 업무: {d.preferredTaskNote || "미입력"}</p>
            <p>
              {d.regionAny
                ? "근무지역 상관없음"
                : `희망 근무지역 ${d.regionIds.length}곳`}
            </p>
          </section>
        ) : d.section === "CONDITIONS" ? (
          <section className="box">
            <h3>수행조건</h3>
            <p>등록된 답변 {d.answers.length}개</p>
            <p>항목별 질문과 보기 안내를 준비 중입니다.</p>
          </section>
        ) : (
          <Selection data={d} refresh={q.refresh} />
        ))}
      <Link href="/org/talents" className="button quiet">
        인력풀로
      </Link>
    </>
  );
}
function Selection({
  data,
  refresh,
}: {
  data: Extract<ServiceData["orgSenior"], { section: "ADMIN" }>;
  refresh: () => void;
}) {
  const m = useMutation();
  return (
    <form
      key={JSON.stringify(data)}
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        m.run(async () => {
          await service("saveSelection", {
            params: { seniorId: data.seniorId },
            body: {
              applicationStatus: d.get(
                "applicationStatus",
              ) as ServiceInputs["saveSelection"]["body"]["applicationStatus"],
              eligibilityStatus: d.get(
                "eligibilityStatus",
              ) as ServiceInputs["saveSelection"]["body"]["eligibilityStatus"],
            },
          });
          refresh();
          m.setMessage("행정·선발 정보를 저장했습니다.");
        });
      }}
    >
      <h3>{data.name}</h3>
      <p>참여 가능 유형: {label(data.participationType)}</p>
      <p>사업 유형: {label(data.programType)}</p>
      <p>
        선발 점수:{" "}
        {data.seniorSelection == null ? "미등록" : `${data.seniorSelection}점`}
      </p>
      <Select
        name="applicationStatus"
        title="현재 신청 상태"
        values={[
          "NOT_APPLIED",
          "RECEIVED",
          "SCREENING",
          "SELECTED",
          "WAITLISTED",
          "REJECTED",
        ]}
        value={data.applicationStatus}
      />
      <Select
        name="eligibilityStatus"
        title="공식 참여 자격"
        values={["UNCHECKED", "ELIGIBLE", "INELIGIBLE"]}
        value={data.eligibilityStatus}
      />
      <button className="button primary" disabled={m.pending}>
        행정·선발 정보 저장
      </button>
      <Message text={m.message} />
    </form>
  );
}
function InquiryBadge({ status }: { status: string }) {
  const text =
    status === "RECEIVED"
      ? "신규"
      : status === "IN_PROGRESS"
        ? "처리 중"
        : "완료";
  return (
    <span
      className={`pill${status === "RECEIVED" ? " warn" : status === "IN_PROGRESS" ? " blue" : ""}`}
    >
      {text}
    </span>
  );
}
function Inquiries() {
  const [memoDrafts, setMemoDrafts] = useState<Record<string, string>>({});
  function changeMemo(id: string, value: string | null) {
    setMemoDrafts((previous) => {
      const next = { ...previous };
      if (value === null) delete next[id];
      else next[id] = value;
      return next;
    });
  }
  const [status, setStatus] = useState(""),
    [selected, setSelected] = useState<string | null>(null);
  return (
    <>
      <h2>민간 수요처 문의 관리</h2>
      <InquiryPage
        key={status}
        status={status}
        changeStatus={(value) => {
          setStatus(value);
          setSelected(null);
        }}
        selected={selected}
        select={setSelected}
        drafts={memoDrafts}
        changeMemo={changeMemo}
      />
    </>
  );
}
function InquiryPage({
  status,
  changeStatus,
  selected,
  select,
  drafts,
  changeMemo,
}: {
  drafts: Record<string, string>;
  changeMemo: (id: string, value: string | null) => void;
  status: string;
  changeStatus: (value: string) => void;
  selected: string | null;
  select: (id: string | null) => void;
}) {
  const c = useCursor(),
    q = useService("inquiries", {
      query: {
        limit: 10,
        ...(status
          ? { status: status as "RECEIVED" | "IN_PROGRESS" | "DONE" }
          : {}),
        ...(c.cursor ? { cursor: c.cursor } : {}),
      },
    }),
    m = useMutation();
  return (
    <>
      <LoadState {...q} retry={q.refresh} />
      {q.data && (
        <>
          <div className="inquiry-summary" aria-label="문의 상태별 건수">
            {[
              ["", "전체 문의", q.data.counts.total],
              ["RECEIVED", "신규", q.data.counts.received],
              ["IN_PROGRESS", "처리 중", q.data.counts.inProgress],
              ["DONE", "완료", q.data.counts.completed + q.data.counts.closed],
            ].map(([value, title, count]) => (
              <button
                type="button"
                key={value}
                className={`inquiry-stat${status === value ? " active" : ""}`}
                aria-pressed={status === value}
                onClick={() => changeStatus(String(value))}
              >
                <span>{title}</span>
                <strong>
                  {count}
                  <small>건</small>
                </strong>
              </button>
            ))}
          </div>
          <Table
            heads={[
              "접수번호·접수일",
              "기업·기관",
              "관심 인재",
              "상태",
              "상세",
            ]}
          >
            {q.data.items.map((v) => (
              <tr key={v.id}>
                <td>
                  {v.id}
                  <br />
                  <small>
                    {new Date(v.createdAt).toLocaleString("ko-KR", {
                      timeZone: "Asia/Seoul",
                    })}
                  </small>
                </td>
                <td>{v.companyName}</td>
                <td>{v.seniorProfileId || "-"}</td>
                <td>
                  <InquiryBadge status={v.status} />
                </td>
                <td>
                  <button
                    className="button"
                    disabled={m.pending}
                    onClick={() => {
                      select(v.id);
                      m.run(async () => {
                        await service("readInquiry", {
                          params: { inquiryId: v.id },
                        });
                        q.refresh();
                      });
                    }}
                  >
                    {selected === v.id ? "선택됨" : "보기"}
                  </button>
                </td>
              </tr>
            ))}
          </Table>
          <Pager
            {...c}
            nextCursor={q.data.nextCursor}
            count={q.data.items.length}
            total={
              status === "RECEIVED"
                ? q.data.counts.received
                : status === "IN_PROGRESS"
                  ? q.data.counts.inProgress
                  : status === "DONE"
                    ? q.data.counts.completed + q.data.counts.closed
                    : q.data.counts.total
            }
            unit="건"
          />
        </>
      )}
      <Message text={m.message} />
      {(selected || q.data?.items[0]?.id) && (
        <InquiryDetail
          key={selected || q.data?.items[0]?.id}
          id={(selected || q.data?.items[0]?.id)!}
          focus={!!selected}
          refreshList={q.refresh}
          drafts={drafts}
          changeMemo={changeMemo}
        />
      )}
    </>
  );
}
function InquiryDetail({
  id,
  focus = false,
  refreshList,
  drafts,
  changeMemo,
}: {
  id: string;
  focus?: boolean;
  refreshList: () => void;
  drafts: Record<string, string>;
  changeMemo: (id: string, value: string | null) => void;
}) {
  const q = useService("inquiry", { params: { inquiryId: id } }),
    m = useMutation(),
    [memo, setMemo] = useState<string | null>(drafts[id] ?? null),
    d = q.data;
  const detail = useRef<HTMLElement>(null);
  const ready = !!d;
  useEffect(() => {
    if (focus && ready) {
      detail.current?.scrollIntoView({ block: "start", behavior: "smooth" });
      detail.current?.focus({ preventScroll: true });
    }
  }, [focus, ready, id]);
  return (
    <section className="box" ref={detail} tabIndex={-1} aria-label="문의 상세">
      <div className="inquiry-detail-heading">
        <h3>문의 상세 · {id}</h3>
        {d && <InquiryBadge status={d.status} />}
      </div>
      <LoadState {...q} retry={q.refresh} />
      {d && (
        <>
          {[
            ["기업·기관", d.companyName],
            ["문의 담당자", d.contactName],
            ["회신 연락처", d.contactPhone],
            ["이메일", d.contactEmail || "없음"],
            ["문의 유형", d.seniorProfileId ? "고용 문의" : "지원사업 문의"],
            ["문의 내용", d.content],
            ["지원사업 상담", d.supportRequested ? "요청" : "미요청"],
            [
              "접수일",
              new Date(d.createdAt).toLocaleString("ko-KR", {
                timeZone: "Asia/Seoul",
              }),
            ],
          ].map(([name, value]) => (
            <div className="row" key={name}>
              <span>{name}</span>
              <span>{value}</span>
            </div>
          ))}
          {d.seniorProfileId && (
            <div className="actions">
              <Link
                className="button"
                href={"/org/talents/" + d.seniorProfileId}
              >
                관심 인재의 기관 프로필
              </Link>
            </div>
          )}
          <label className="field">
            연락·상담 메모
            <textarea
              value={memo ?? d.memo ?? ""}
              onChange={(e) => {
                setMemo(e.target.value);
                changeMemo(id, e.target.value);
              }}
            />
          </label>
          <div className="actions">
            <button
              className={`button${d.status === "RECEIVED" || d.status === "IN_PROGRESS" ? " primary" : ""}`}
              disabled={m.pending}
              onClick={() =>
                transition(
                  d.status === "IN_PROGRESS" ? "COMPLETED" : "IN_PROGRESS",
                )
              }
            >
              {d.status === "RECEIVED"
                ? "처리 시작"
                : d.status === "IN_PROGRESS"
                  ? "처리 완료"
                  : "다시 처리"}
            </button>
            <button
              className="button"
              disabled={m.pending}
              onClick={() =>
                m.run(async () => {
                  await service("saveInquiryMemo", {
                    params: { inquiryId: id },
                    body: { memo: (memo ?? d.memo)?.trim() || null },
                  });
                  changeMemo(id, null);
                  setMemo(null);
                  q.refresh();
                })
              }
            >
              메모 저장
            </button>
          </div>
          <Message text={m.message} />
        </>
      )}
    </section>
  );
  function transition(status: "IN_PROGRESS" | "COMPLETED" | "CLOSED") {
    m.run(async () => {
      try {
        await service("transitionInquiry", {
          params: { inquiryId: id },
          body: { status },
        });
      } catch (error) {
        if (error instanceof ServiceError && error.status === 409) {
          q.refresh();
          refreshList();
        }
        throw error;
      }
      q.refresh();
      refreshList();
    });
  }
}
function OrgJobs() {
  const [filter, setFilter] = useState<ServiceInputs["orgJobs"]["query"]>({
    limit: 10,
  });
  return (
    <>
      <h2>일자리풀</h2>
      <div className="pool-actions">
        <Link className="button primary" href="/org/jobs/new">
          새 일자리 등록
        </Link>
        <PoolSummary operation="orgJobs" />
      </div>
      <form
        onChange={(event) => {
          if (
            event.target instanceof HTMLSelectElement &&
            event.target.name === "jobType"
          )
            event.currentTarget.requestSubmit();
        }}
        onSubmit={(e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget);
          setFilter({
            limit: 10,
            ...(d.get("q") ? { q: String(d.get("q")) } : {}),
            ...(d.get("jobType")
              ? { jobType: d.get("jobType") as "TYPE_1" | "TYPE_2" | "TYPE_3" }
              : {}),
            ...(d.get("hasVacancy")
              ? { hasVacancy: d.get("hasVacancy") === "true" }
              : {}),
          });
        }}
      >
        <div className="fields job-pool-filters">
          <label className="field">
            일자리·업무 검색
            <input name="q" />
          </label>
          <Select
            name="jobType"
            title="일자리 유형"
            values={["TYPE_1", "TYPE_2", "TYPE_3"]}
            empty="전체"
          />
          <label className="field">
            남은 인원
            <select name="hasVacancy">
              <option value="">전체</option>
              <option value="true">있음</option>
              <option value="false">없음</option>
            </select>
          </label>
        </div>
        <button className="button">일자리 조회</button>
      </form>
      <OrgJobsPage key={JSON.stringify(filter)} filter={filter} />
    </>
  );
}
function OrgJobsPage({
  filter,
}: {
  filter: ServiceInputs["orgJobs"]["query"];
}) {
  const q = useCompleteList("orgJobs", filter);
  return (
    <>
      <LoadState {...q} retry={q.refresh} />
      {q.data && (
        <>
          <Table
            heads={[
              "일자리",
              "유형",
              "요일·시간",
              "정원",
              "기배치",
              "수락 대기",
              "확정",
              "남은 인원",
              "상세",
            ]}
          >
            {q.data.items.map((j) => (
              <tr key={j.id}>
                <td>{j.title}</td>
                <td>{label(j.jobType)}</td>
                <td>{schedule(j)}</td>
                <td>{j.capacity}</td>
                <td>{j.occupiedCount}</td>
                <td>{j.pending}</td>
                <td>{j.confirmed}</td>
                <td>{j.remaining}</td>
                <td>
                  <Link href={"/org/jobs/" + j.id} className="button">
                    열람
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
          {!q.data.items.length && <p>일자리가 없습니다.</p>}
          <Pager
            {...q}
            nextCursor={q.data.nextCursor}
            count={q.data.items.length}
            total={q.data.total}
            unit="건"
          />
        </>
      )}
    </>
  );
}
function OrgJob({ id }: { id: string }) {
  const q = useService("orgJob", { params: { jobId: id } }),
    d = q.data;
  return (
    <>
      <LoadState {...q} retry={q.refresh} />
      {d && (
        <>
          <h2>{d.title}</h2>
          <p>
            일자리 유형: {label(d.jobType)} · {label(d.status)}
          </p>
          <section className="box">
            <h3>하는 일</h3>
            <p>{d.description}</p>
          </section>
          <section className="box">
            <div className="row">
              <span>근무지역</span>
              <span>
                <JobRegion regionId={d.regionId} />
              </span>
            </div>
            <div className="row">
              <span>근무장소</span>
              <span>
                {[d.address, d.addressDetail].filter(Boolean).join(" ") ||
                  "미등록"}
              </span>
            </div>
            <div className="row">
              <span>요일·시간</span>
              <span>{schedule(d)}</span>
            </div>
            <div className="row">
              <span>보수</span>
              <span>{pay(d)}</span>
            </div>
            <div className="row">
              <span>사업 유형</span>
              <span>{label(d.programType)}</span>
            </div>
            <div className="row">
              <span>남은 인원</span>
              <span>{d.remaining}명</span>
            </div>
            <div className="row">
              <span>정원·배정 현황</span>
              <span>
                정원 {d.capacity}명 · 기배치 {d.occupiedCount}명 · 수락 대기{" "}
                {d.pending}명 · 확정 {d.confirmed}명
              </span>
            </div>
          </section>
          <section className="box">
            <h3>근무조건</h3>
            <div className="row">
              <span>근무조건</span>
              <span>
                {d.qualificationNote ||
                  (d.requirements.length
                    ? "세부 조건 정보 미제공"
                    : "등록된 조건 없음")}
              </span>
            </div>
            {d.scheduleNote && (
              <div className="row">
                <span>일정 안내</span>
                <span>{d.scheduleNote}</span>
              </div>
            )}
            <div className="row">
              <span>받을 수 있는 지원</span>
              <span>{d.supportNote || "미등록"}</span>
            </div>
          </section>
          <Link className="button primary" href={`/org/jobs/${id}/edit`}>
            요구조건 수정
          </Link>
        </>
      )}
      <Link href="/org/jobs" className="button quiet">
        목록으로
      </Link>
    </>
  );
}
function JobEditor({ id }: { id?: string }) {
  return id ? <ExistingJobEditor id={id} /> : <JobForm />;
}
function ExistingJobEditor({ id }: { id: string }) {
  const q = useService("orgJob", { params: { jobId: id } });
  return (
    <>
      <LoadState {...q} retry={q.refresh} />
      {q.data && <JobForm key={q.data.updatedAt} existing={q.data} />}
    </>
  );
}
function JobForm({ existing }: { existing?: ServiceData["orgJob"] }) {
  const [uncertain, setUncertain] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const { draftScope } = useDesktopApi();
  const draftKey = draftScope
    ? "jobdam:job-draft:" + draftScope + ":" + (existing?.id || "new")
    : null;
  function clearDraft() {
    try {
      if (draftKey) localStorage.removeItem(draftKey);
    } catch {
      // A browser storage failure must not turn a successful API save into a retry.
    }
  }
  function saveDraft() {
    m.run(async () => {
      if (!draftKey || !form.current)
        throw Error("로그인 정보를 확인해 주세요.");
      localStorage.setItem(
        draftKey,
        JSON.stringify([...new FormData(form.current).entries()]),
      );
      m.setMessage("이 브라우저에 임시저장했습니다.");
    });
  }
  function restoreDraft() {
    m.run(async () => {
      const raw = draftKey && localStorage.getItem(draftKey);
      if (!raw || !form.current) throw Error("저장한 초안이 없습니다.");
      const entries: unknown = JSON.parse(raw);
      if (
        !Array.isArray(entries) ||
        !entries.every(
          (v) =>
            Array.isArray(v) &&
            v.length === 2 &&
            v.every((x) => typeof x === "string"),
        )
      )
        throw Error("저장한 초안을 읽지 못했습니다.");
      const values = new Map<string, string[]>();
      for (const [name, value] of entries as [string, string][])
        values.set(name, [...(values.get(name) || []), value]);
      for (const el of Array.from(form.current.elements)) {
        if (el instanceof HTMLInputElement && el.type === "checkbox")
          el.checked = !!values.get(el.name)?.includes(el.value);
        else if (
          el instanceof HTMLInputElement ||
          el instanceof HTMLSelectElement ||
          el instanceof HTMLTextAreaElement
        )
          el.value = values.get(el.name)?.[0] || "";
      }
      m.setMessage("임시저장한 내용을 불러왔습니다.");
    });
  }
  const regions = useService("seniorJobs", { query: { limit: 100 } }),
    router = useRouter(),
    m = useMutation();
  const options = new Map(
    (regions.data?.items || []).map((j) => [j.regionId, j.regionLabel]),
  );
  if (existing && !options.has(existing.regionId))
    options.set(existing.regionId, existing.address || "현재 근무지역");
  return (
    <>
      <h2>{existing ? "일자리 수정" : "새 일자리 등록"}</h2>
      <div className="actions">
        <button
          type="button"
          className="button quiet"
          disabled={m.pending || !draftKey}
          onClick={restoreDraft}
        >
          임시저장 불러오기
        </button>
      </div>
      <form
        ref={form}
        onSubmit={(e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget);
          m.run(async () => {
            const body: ServiceInputs["createJob"]["body"] = {
              title: String(d.get("title") || "").trim(),
              jobType: d.get("jobType") as "TYPE_1" | "TYPE_2" | "TYPE_3",
              programType: d.get("programType") as
                "PUBLIC_SERVICE" | "COMPETENCY" | "COMMUNITY",
              regionId: String(d.get("regionId") || ""),
              workDays: d.getAll(
                "workDays",
              ) as ServiceInputs["createJob"]["body"]["workDays"],
              capacity: Number(d.get("capacity")),
              occupiedCount: Number(d.get("occupiedCount")),
              status: d.get("status") as "OPEN" | "CLOSED",
              description: String(d.get("description") || "").trim() || null,
              address: String(d.get("address") || "").trim() || null,
              addressDetail:
                String(d.get("addressDetail") || "").trim() || null,
              timeSlot: (d.get("timeSlot") ||
                null) as ServiceInputs["createJob"]["body"]["timeSlot"],
              workStartTime: d.get("workStartTime")
                ? String(d.get("workStartTime")) + ":00"
                : null,
              workEndTime: d.get("workEndTime")
                ? String(d.get("workEndTime")) + ":00"
                : null,
              payType: d.get("payType") as "MONTHLY" | "HOURLY",
              payAmount: d.get("payAmount") ? Number(d.get("payAmount")) : null,
              payNote: String(d.get("payNote") || "").trim() || null,
              supportNote: String(d.get("supportNote") || "").trim() || null,
              qualificationNote:
                String(d.get("qualificationNote") || "").trim() || null,
            };
            if (!body.workDays.length)
              throw Error("근무 요일을 선택해 주세요.");
            if (body.occupiedCount! > body.capacity)
              throw Error("기배치 인원은 정원보다 클 수 없습니다.");
            if (
              body.workStartTime &&
              body.workEndTime &&
              body.workStartTime >= body.workEndTime
            )
              throw Error("근무 시작·종료 시간을 확인해 주세요.");
            if (!options.has(body.regionId))
              throw Error("근무지역을 선택해 주세요.");
            if (existing) {
              const changed = Object.fromEntries(
                Object.entries(body).filter(([key, value]) => {
                  if (key === "jobType" && !value && existing.jobType === null)
                    return false;
                  const previous = existing[key as keyof typeof existing];
                  if (
                    ["workStartTime", "workEndTime"].includes(key) &&
                    typeof value === "string" &&
                    typeof previous === "string"
                  )
                    return value.slice(0, 5) !== previous.slice(0, 5);
                  if (key === "workDays")
                    return (
                      JSON.stringify([...(value as string[])].sort()) !==
                      JSON.stringify([...existing.workDays].sort())
                    );
                  return JSON.stringify(value) !== JSON.stringify(previous);
                }),
              ) as ServiceInputs["saveJob"]["body"];
              if (!Object.keys(changed).length) {
                m.setMessage("변경한 내용이 없습니다.");
                return;
              }
              await service("saveJob", {
                params: { jobId: existing.id },
                body: changed,
              });
              clearDraft();
              router.push("/org/jobs/" + existing.id);
            } else {
              try {
                const r = await service("createJob", { body });
                clearDraft();
                router.push("/org/jobs/" + r.id);
              } catch (error) {
                if (error instanceof ServiceError && error.status >= 500) {
                  setUncertain(true);
                  throw Error(
                    "저장 결과를 확인하지 못했습니다. 중복 등록을 막기 위해 목록에서 등록 여부를 먼저 확인해 주세요.",
                  );
                }
                throw error;
              }
            }
          });
        }}
      >
        <div className="fields">
          <Input
            name="title"
            title="일자리명 (필수)"
            value={existing?.title}
            required
            maxLength={100}
          />
          <Select
            name="jobType"
            title="일자리 유형 (필수)"
            values={["TYPE_1", "TYPE_2", "TYPE_3"]}
            value={existing?.jobType || ""}
            empty="선택해 주세요"
          />
          <Select
            name="status"
            title="모집 상태"
            values={["OPEN", "CLOSED"]}
            value={existing?.status === "CLOSED" ? "CLOSED" : "OPEN"}
          />
          <div>
            <Input
              name="address"
              title="근무지·상세 주소"
              value={existing?.address || ""}
              maxLength={200}
            />
            <Input
              name="addressDetail"
              title="상세 주소"
              value={existing?.addressDetail || ""}
              maxLength={100}
            />
          </div>
          <Select
            name="programType"
            title="사업 유형 (필수)"
            values={["PUBLIC_SERVICE", "COMPETENCY", "COMMUNITY"]}
            value={existing?.programType}
            empty="선택해 주세요"
          />
          <label className="field">
            근무지역 (필수)
            <select
              name="regionId"
              defaultValue={existing?.regionId || ""}
              required
            >
              <option value="">선택해 주세요</option>
              {[...options].map(([v, text]) => (
                <option key={v} value={v}>
                  {text}
                </option>
              ))}
            </select>
          </label>
          <Select
            name="timeSlot"
            title="근무 시간대"
            values={["MORNING", "AFTERNOON", "EVENING"]}
            value={existing?.timeSlot || ""}
            empty="선택해 주세요"
          />
          <fieldset className="job-time-range">
            <legend>상세 시간</legend>
            <div>
              <Input
                name="workStartTime"
                title="시작 시간"
                type="time"
                value={existing?.workStartTime?.slice(0, 5)}
              />
              <Input
                name="workEndTime"
                title="종료 시간"
                type="time"
                value={existing?.workEndTime?.slice(0, 5)}
              />
            </div>
          </fieldset>
          <Input
            name="capacity"
            title="총 정원 (필수)"
            type="number"
            value={existing?.capacity ?? 1}
            required
            min={0}
          />
          <Input
            name="occupiedCount"
            title="기배치 인원"
            type="number"
            value={existing?.occupiedCount ?? 0}
            min={0}
          />
        </div>
        <fieldset className="choice-field">
          <legend>근무 요일</legend>
          <div className="chips">
            {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((day) => (
              <label key={day}>
                <input
                  type="checkbox"
                  name="workDays"
                  value={day}
                  defaultChecked={existing?.workDays.includes(
                    day as ServiceData["orgJob"]["workDays"][number],
                  )}
                />
                {label(day)}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="field">
          구체적인 수행 작업
          <textarea
            name="description"
            defaultValue={existing?.description || ""}
          />
        </label>
        <section className="box">
          <h3>직무 필수조건</h3>
          <p className="muted">
            조건별 선택 항목을 확인할 수 없어 안내 내용으로 입력합니다. 기존에
            등록한 조건은 유지됩니다.
          </p>
          <label className="field">
            자격·근무조건 안내
            <textarea
              name="qualificationNote"
              defaultValue={existing?.qualificationNote || ""}
              maxLength={500}
            />
          </label>
        </section>
        <label className="field">
          제공 가능한 지원·업무 조정
          <textarea
            name="supportNote"
            defaultValue={existing?.supportNote || ""}
            maxLength={500}
          />
        </label>
        <Input
          name="payNote"
          title="활동비·보수 안내"
          value={existing?.payNote || ""}
          maxLength={100}
        />
        <details className="job-pay-details">
          <summary>보수 기준·금액</summary>
          <div className="fields">
            <Select
              name="payType"
              title="보수 기준"
              values={["MONTHLY", "HOURLY"]}
              value={existing?.payType || "MONTHLY"}
            />
            <Input
              name="payAmount"
              title="보수 금액"
              type="number"
              value={existing?.payAmount ?? ""}
              min={0}
            />
          </div>
        </details>
        {!options.size && (
          <p role="status">
            근무지역 선택 목록을 준비하고 있습니다. 목록이 준비되면 등록할 수
            있습니다.
          </p>
        )}
        <div className="actions job-editor-actions">
          <button
            className="button primary"
            disabled={m.pending || !options.size || uncertain}
          >
            일자리 저장
          </button>
          <button
            type="button"
            className="button"
            disabled={m.pending || !draftKey}
            onClick={saveDraft}
          >
            임시저장
          </button>
          <Link className="button quiet" href="/org/jobs">
            목록
          </Link>
        </div>
        <Message text={m.message} />
      </form>
    </>
  );
}
function Input({
  name,
  title,
  value,
  type = "text",
  ...props
}: {
  name: string;
  title: string;
  value?: string | number;
  type?: string;
  required?: boolean;
  maxLength?: number;
  min?: number;
}) {
  return (
    <label className="field">
      {title}
      <input name={name} type={type} defaultValue={value} {...props} />
    </label>
  );
}

function PoolSummary({
  operation,
  revision = 0,
}: {
  operation: "orgSeniors" | "orgJobs";
  revision?: number;
}) {
  const query = useCompleteList(operation, {}, revision);
  if (!query.allItems)
    return (
      <LoadState
        loading={query.loading}
        error={query.error}
        retry={query.refresh}
      />
    );
  const counts =
    operation === "orgSeniors"
      ? seniorPoolCounts(query.allItems as ServiceData["orgSeniors"]["items"])
      : jobPoolCounts(query.allItems as ServiceData["orgJobs"]["items"]);
  const unit = operation === "orgSeniors" ? "명" : "개";
  return (
    <dl
      className="pool-summary"
      aria-label={
        operation === "orgSeniors"
          ? "전체 시니어 인력풀 현황"
          : "전체 일자리풀 현황"
      }
    >
      {counts.map(([title, count]) => (
        <div key={title}>
          <dt>{title}</dt>
          <dd>
            {count.toLocaleString("ko-KR")}
            {unit}
          </dd>
        </div>
      ))}
    </dl>
  );
}
