"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, useRef } from "react";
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
        <DesktopAuth key={path} />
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
  const links = business
    ? [
        ["/business", "공개 인재풀"],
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
            <nav className="actions">
              {links.map(([url, text]) => (
                <Link key={url} href={url} className="button quiet">
                  {text}
                </Link>
              ))}
            </nav>
          </header>
        ) : (
          <aside className="sidebar">
            <Link className="brand" href="/org">
              JOB담
            </Link>
            <small>기관 업무 공간</small>
            <nav aria-label="기관 업무 메뉴">
              {links.map(([url, text]) => (
                <Link
                  key={url}
                  href={url}
                  className={"button " + (path === url ? "current" : "")}
                >
                  {text}
                </Link>
              ))}
            </nav>
          </aside>
        )}
        <section className="workspace-main">
          {!business && <header className="desk-head">기관 업무 공간</header>}
          <main className="screen-body" id="org-content">
            <DesktopPage key={path} path={path} business={business} />
          </main>
        </section>
      </div>
    </div>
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
    return (
      <>
        <h2>적합성 매칭</h2>
        <p>매칭 서비스 연결을 준비 중입니다.</p>
      </>
    );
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
                  <span>{label(offer.status)}</span>
                </div>
              ))}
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
      <LoadState {...q} retry={q.refresh} />
      {q.data && (
        <>
          <section className="box">
            <h3>{q.data.companyName}</h3>
            <p>
              {q.data.name} · {q.data.phone}
            </p>
            <p>{q.data.email || "이메일 미등록"}</p>
          </section>
          <DesktopConsents consents={q.data.consents} refresh={q.refresh} />
        </>
      )}
      <DesktopLogout />
    </>
  );
}
function OrgAccount() {
  const q = useService("orgMe", {});
  return (
    <>
      <h2>기관 계정·동의 설정</h2>
      <LoadState {...q} retry={q.refresh} />
      {q.data && (
        <>
          <section className="box">
            <h3>{q.data.organizationName}</h3>
            <p>{q.data.name}</p>
          </section>
          <DesktopConsents consents={q.data.consents} refresh={q.refresh} />
        </>
      )}
      <DesktopLogout />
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
  const m = useMutation();
  const { audience } = useDesktopApi();
  return (
    <section className="box">
      <h3>약관·동의</h3>
      <p>서비스 이용약관: {consents.terms ? "동의" : "미동의"}</p>
      <p>개인정보 수집·이용: {consents.privacy ? "동의" : "미동의"}</p>
      <label className="check">
        <input
          type="checkbox"
          checked={consents.marketing}
          disabled={m.pending}
          onChange={(e) => {
            const marketing = e.target.checked;
            m.run(async () => {
              await service("saveConsents", { body: { marketing } });
              refresh();
              m.setMessage("설정을 저장했습니다.");
            });
          }}
        />
        [선택] 서비스 소식·혜택 안내
      </label>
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
        className="button"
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
      <h2>공개 인재풀</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setFilter(text);
        }}
      >
        <label className="field">
          경력·역량 검색
          <input value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <button className="button">조회</button>
      </form>
      <TalentsPage key={filter} filter={filter} />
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
          <div className="cards">
            {q.data.items.map((p) => (
              <section className="box" key={p.publicId}>
                <h3>{p.careerSummary || "업무 프로필"}</h3>
                <p>{p.skills.join(" · ")}</p>
                <p>
                  {[
                    ...p.wishes.tasks,
                    ...p.wishes.regions,
                    ...p.wishes.timeSlots,
                  ].join(" · ")}
                </p>
                <div className="actions">
                  <Link
                    className="button"
                    href={"/business/talents/" + encodeURIComponent(p.publicId)}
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
                    이 인재에 고용 문의
                  </Link>
                </div>
              </section>
            ))}
          </div>
          {!q.data.items.length && <p>조건에 맞는 인재가 없습니다.</p>}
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
      <h2>공개 인재 프로필</h2>
      <LoadState {...q} retry={q.refresh} />
      {q.data && (
        <section className="box">
          <h3>{q.data.careerSummary}</h3>
          <p>{q.data.skills.join(" · ")}</p>
          <p>희망 업무: {q.data.wishes.tasks.join(" · ")}</p>
          <p>희망 지역: {q.data.wishes.regions.join(" · ")}</p>
          <p>희망 시간: {q.data.wishes.timeSlots.join(" · ")}</p>
          <Link
            className="button primary"
            href={"/business/inquiry?talent=" + encodeURIComponent(id)}
          >
            이 인재에 고용 문의
          </Link>
        </section>
      )}
      <Link href="/business" className="button quiet">
        인재풀로
      </Link>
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
          <p>{content}</p>
          <p>기업·기관: {account.data?.companyName}</p>
          <p>담당자: {account.data?.name}</p>
          <p>
            접수일:{" "}
            {new Date(result.createdAt).toLocaleString("ko-KR", {
              timeZone: "Asia/Seoul",
            })}
          </p>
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
            <h3>회신 연락처</h3>
            <p>
              {account.data.companyName} · {account.data.name}
            </p>
            <p>
              {account.data.phone} · {account.data.email || "이메일 미등록"}
            </p>
          </section>
        )}
        <label className="field">
          {publicId ? "필요한 업무·근무조건" : "문의 내용"} (필수)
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
          <p>{q.data.careerSummary}</p>
          <p>{q.data.skills.join(" · ")}</p>
        </>
      )}
    </section>
  );
}
function OrgSeniors() {
  const [filter, setFilter] = useState<ServiceInputs["orgSeniors"]["query"]>({
    limit: 10,
  });
  return (
    <>
      <h2>시니어 인력풀</h2>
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
      <SeniorsPage key={JSON.stringify(filter)} filter={filter} />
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
              : label(v)}
          </option>
        ))}
      </select>
    </label>
  );
}
function SeniorsPage({
  filter,
}: {
  filter: ServiceInputs["orgSeniors"]["query"];
}) {
  const c = useCursor(),
    q = useService("orgSeniors", {
      query: { ...filter, ...(c.cursor ? { cursor: c.cursor } : {}) },
    });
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
                <td>{label(p.profileState)}</td>
                <td>{label(p.assignmentStatus)}</td>
                <td>
                  <Link className="button" href={"/org/talents/" + p.seniorId}>
                    열람
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
          {!q.data.items.length && <p>검색 결과가 없습니다.</p>}
          <Pager {...c} nextCursor={q.data.nextCursor} />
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
      <div className="filters">
        {[
          ["", "전체"],
          ["RECEIVED", "신규"],
          ["IN_PROGRESS", "처리 중"],
          ["DONE", "완료"],
        ].map(([v, text]) => (
          <button
            className={"button " + (status === v ? "active" : "")}
            key={v}
            onClick={() => {
              setStatus(v);
              setSelected(null);
            }}
          >
            {text}
          </button>
        ))}
      </div>
      <InquiryPage
        key={status}
        status={status}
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
  selected,
  select,
  drafts,
  changeMemo,
}: {
  drafts: Record<string, string>;
  changeMemo: (id: string, value: string | null) => void;
  status: string;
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
          <p>
            전체 {q.data.counts.total}건 · 신규 {q.data.counts.received}건 ·
            처리 중 {q.data.counts.inProgress}건 · 완료{" "}
            {q.data.counts.completed + q.data.counts.closed}건
          </p>
          <Table heads={["기업·기관", "상태", "접수일", "상세"]}>
            {q.data.items.map((v) => (
              <tr key={v.id}>
                <td>{v.companyName}</td>
                <td>{label(v.status)}</td>
                <td>{new Date(v.createdAt).toLocaleDateString("ko-KR")}</td>
                <td>
                  <button
                    className="button"
                    disabled={m.pending}
                    onClick={() =>
                      m.run(async () => {
                        await service("readInquiry", {
                          params: { inquiryId: v.id },
                        });
                        select(v.id);
                        q.refresh();
                      })
                    }
                  >
                    열람
                  </button>
                </td>
              </tr>
            ))}
          </Table>
          <Pager {...c} nextCursor={q.data.nextCursor} />
        </>
      )}
      <Message text={m.message} />
      {selected && (
        <InquiryDetail
          key={selected}
          id={selected}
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
  refreshList,
  drafts,
  changeMemo,
}: {
  id: string;
  refreshList: () => void;
  drafts: Record<string, string>;
  changeMemo: (id: string, value: string | null) => void;
}) {
  const q = useService("inquiry", { params: { inquiryId: id } }),
    m = useMutation(),
    [memo, setMemo] = useState<string | null>(drafts[id] ?? null),
    d = q.data;
  return (
    <section className="box">
      <h3>문의 상세</h3>
      <LoadState {...q} retry={q.refresh} />
      {d && (
        <>
          <p>
            {d.companyName} · {label(d.status)}
          </p>
          <p>
            {d.contactName} · {d.contactPhone} ·{" "}
            {d.contactEmail || "이메일 미등록"}
          </p>
          <p>{d.content}</p>
          <p>지원사업 상담: {d.supportRequested ? "요청" : "미요청"}</p>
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
                  m.setMessage("메모를 저장했습니다.");
                })
              }
            >
              메모 저장
            </button>
            {d.status === "RECEIVED" ? (
              <>
                <button
                  className="button primary"
                  disabled={m.pending}
                  onClick={() => transition("IN_PROGRESS")}
                >
                  처리 시작
                </button>
                <button
                  className="button"
                  disabled={m.pending}
                  onClick={() => transition("CLOSED")}
                >
                  문의 종료
                </button>
              </>
            ) : d.status === "IN_PROGRESS" ? (
              <>
                <button
                  className="button primary"
                  disabled={m.pending}
                  onClick={() => transition("COMPLETED")}
                >
                  처리 완료
                </button>
                <button
                  className="button"
                  disabled={m.pending}
                  onClick={() => transition("CLOSED")}
                >
                  문의 종료
                </button>
              </>
            ) : (
              <button
                className="button primary"
                disabled={m.pending}
                onClick={() => transition("IN_PROGRESS")}
              >
                다시 처리하기
              </button>
            )}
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
      m.setMessage("문의 상태를 저장했습니다.");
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
      <Link className="button primary" href="/org/jobs/new">
        새 일자리 등록
      </Link>
      <form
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
  const c = useCursor(),
    q = useService("orgJobs", {
      query: { ...filter, ...(c.cursor ? { cursor: c.cursor } : {}) },
    });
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
          <Pager {...c} nextCursor={q.data.nextCursor} />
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
            <p>{[d.address, d.addressDetail].filter(Boolean).join(" ")}</p>
            <p>{schedule(d)}</p>
            <p>{pay(d)}</p>
            <p>
              정원 {d.capacity}명 · 기배치 {d.occupiedCount}명 · 수락 대기{" "}
              {d.pending}명 · 확정 {d.confirmed}명 · 남은 인원 {d.remaining}명
            </p>
          </section>
          <section className="box">
            <h3>근무조건</h3>
            <p>{d.qualificationNote || "별도 안내 없음"}</p>
            <p>{d.supportNote}</p>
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
            name="programType"
            title="사업 유형 (필수)"
            values={["PUBLIC_SERVICE", "COMPETENCY", "COMMUNITY"]}
            value={existing?.programType}
            empty="선택해 주세요"
          />
          <Select
            name="status"
            title="모집 상태"
            values={["OPEN", "CLOSED"]}
            value={existing?.status === "CLOSED" ? "CLOSED" : "OPEN"}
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
          <Input
            name="address"
            title="근무지 주소"
            value={existing?.address || ""}
            maxLength={200}
          />
          <Input
            name="addressDetail"
            title="상세 주소"
            value={existing?.addressDetail || ""}
            maxLength={100}
          />
          <Select
            name="timeSlot"
            title="시간대"
            values={["MORNING", "AFTERNOON", "EVENING"]}
            value={existing?.timeSlot || ""}
            empty="선택해 주세요"
          />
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
        <label className="field">
          자격·근무조건 안내
          <textarea
            name="qualificationNote"
            defaultValue={existing?.qualificationNote || ""}
            maxLength={500}
          />
        </label>
        <p className="muted">
          수행조건별 질문 선택은 준비 중입니다. 수정 시 기존 필수조건은
          유지됩니다.
        </p>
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
        <Input
          name="payNote"
          title="활동비·보수 안내"
          value={existing?.payNote || ""}
          maxLength={100}
        />
        <label className="field">
          지원·업무 조정 안내
          <textarea
            name="supportNote"
            defaultValue={existing?.supportNote || ""}
            maxLength={500}
          />
        </label>
        {!options.size && (
          <p role="status">
            근무지역 선택 목록을 준비하고 있습니다. 목록이 준비되면 등록할 수
            있습니다.
          </p>
        )}
        <div className="actions">
          <button
            type="button"
            className="button"
            disabled={m.pending || !draftKey}
            onClick={saveDraft}
          >
            임시저장
          </button>
          <button
            type="button"
            className="button"
            disabled={m.pending || !draftKey}
            onClick={restoreDraft}
          >
            임시저장 불러오기
          </button>
        </div>
        <button
          className="button primary"
          disabled={m.pending || !options.size || uncertain}
        >
          일자리 저장
        </button>
        <Message text={m.message} />
        <Link className="button quiet" href="/org/jobs">
          목록으로
        </Link>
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
