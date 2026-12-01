import test from "node:test";
import assert from "node:assert/strict";
import {
  createAgencyWorkspace,
  ORG_STORAGE_KEY,
} from "../org-workspace/workspace-engine.mjs";

const business = (options = {}) => {
  const { guest, ...rest } = options;
  return createAgencyWorkspace(null, {
    audience: "business",
    savedState: guest
      ? undefined
      : JSON.parse(rest.storage?.getItem(ORG_STORAGE_KEY) || "null") ||
        memberState(),
    ...rest,
  });
};
const form = {
  company: "가상 나눔식당",
  "contact-name": "가상 담당자",
  "contact-phone": "01000000000",
  "contact-email": "demo@example.com",
  "inquiry-body": "오전 방문객 안내 업무",
  "inquiry-consent": true,
};
function memory() {
  const map = new Map();
  return {
    getItem: (k) => map.get(k) || null,
    setItem: (k, v) => map.set(k, v),
  };
}
function memberState() {
  const s = createAgencyWorkspace(null, { audience: "business" }).getState();
  s.businessAccounts["01000000000"] = {
    company: "가상 기업 A",
    name: "가상 담당 A",
    phone: "01000000000",
    email: "a@example.com",
    consents: { terms: true, privacy: true, marketing: false },
  };
  s.authSessions.business = {
    phone: "01000000000",
    verified: true,
    signedIn: true,
    sentAt: 0,
    failures: 0,
  };
  return s;
}

test("all seven business screens render and anonymous settings show login", () => {
  const app = business({ guest: true });
  for (const id of [
    "BUS-01",
    "BUS-02",
    "BUS-03",
    "BUS-LOGIN",
    "BUS-JOIN",
    "BUS-TERMS",
    "BUS-SETTINGS",
  ]) {
    app.show(id);
    assert.ok(app.renderToString().length > 100, id);
  }
  assert.match(app.renderToString(), /민간 수요처 로그인/);
  const signed = business({ savedState: memberState() });
  signed.show("BUS-SETTINGS");
  assert.match(signed.renderToString(), /가상 기업 A/);
});
test("public projection never renders private profile fields and unpublished records", () => {
  const app = business(),
    s = app.getState(),
    p = s.profiles["S-101"];
  Object.assign(p.values, {
    name: "비공개이름123",
    phone: "01098765432",
    birthday: "1950-01-01",
    address: "비공개상세주소",
    medical: "비공개건강정보",
    interview: "비공개인터뷰원문",
  });
  s.profiles["S-999"] = {
    ...structuredClone(p),
    id: "S-999",
    values: { ...p.values, role: "미동의업무" },
  };
  for (const id of ["BUS-01", "BUS-02"]) {
    app.show(id);
    const html = app.renderToString();
    for (const text of [
      "비공개이름123",
      "01098765432",
      "1950-01-01",
      "비공개상세주소",
      "비공개건강정보",
      "비공개인터뷰원문",
      "미동의업무",
    ])
      assert.ok(!html.includes(text), text);
  }
});
test("per-field publication and withdrawal apply to direct detail and pending inquiry", () => {
  const app = business(),
    s = app.getState();
  s.publications = {
    "S-101": { consent: true, career: false, skills: true, wishes: false },
  };
  app.updatePath("/business/talents/P-101");
  let html = app.renderToString();
  assert.ok(!html.includes("경력·경험 요약"));
  assert.ok(html.includes("업무 역량"));
  assert.ok(!html.includes("근무 희망조건"));
  app.dispatch("inquire:P-101");
  s.publications["S-101"].consent = false;
  assert.match(app.dispatch("submitInquiry", form), /공개가 종료/);
  assert.equal(app.getState().inquiries.length, 0);
  app.updatePath("/business/talents/P-101");
  assert.match(app.renderToString(), /공개되지 않은 프로필/);
});
test("member inquiry requires body and consent; contact data always comes from account", () => {
  const app = business();
  app.dispatch("generalInquiry");
  for (const bad of [{ "inquiry-consent": false }, { "inquiry-body": "  " }])
    assert.match(
      app.dispatch("submitInquiry", { ...form, ...bad }),
      /문의 내용과 문의 동의/,
    );
  assert.equal(app.getState().inquiries.length, 0);
});
test("member submission links the chosen talent to the agency inbox and prevents duplicate submit", () => {
  const storage = memory(),
    org = createAgencyWorkspace(null, { storage }),
    app = business({ storage, savedState: memberState() });
  app.dispatch("inquire:P-101");
  assert.equal(app.dispatch("submitInquiry", form), "");
  assert.equal(app.getState().inquiries[0].seniorId, "S-101");
  assert.match(app.renderToString(), /고용 문의가 접수되었습니다/);
  app.dispatch("submitInquiry", form);
  assert.equal(app.getState().inquiries.length, 1);
  org.show("ORG-09");
  org.dispatch("inquiries:전체");
  assert.match(org.renderToString(), /가상 기업 A/);
  assert.match(org.renderToString(), /P-101/);
  assert.equal(org.getState().inquiries[0].status, "신규");
  const restored = business({ storage, path: "/business/inquiry" });
  assert.match(restored.renderToString(), /고용 문의가 접수되었습니다/);
});
test("business submission preserves agency job changes made in an already open tab", () => {
  const storage = memory(),
    app = business({ storage }),
    org = createAgencyWorkspace(null, { storage });
  org.show("ORG-05");
  org.dispatch("draftJob", { "job-title": "기관의 새 초안" });
  app.dispatch("generalInquiry");
  app.dispatch("submitInquiry", form);
  const saved = JSON.parse(storage.getItem(ORG_STORAGE_KEY));
  assert.equal(saved.jobDrafts.new["job-title"], "기관의 새 초안");
  assert.equal(saved.inquiries.length, 1);
});
test("storage failure rolls back submission and preserves the filled inquiry", () => {
  const app = business({
    storage: {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    },
  });
  app.dispatch("generalInquiry");
  assert.match(app.dispatch("submitInquiry", form), /저장하지 못/);
  assert.equal(app.getState().inquiries.length, 0);
  assert.equal(app.getState().drafts["BUS-03"].company, form.company);
});
test("member inquiry contacts are read-only and ignore forged form contact fields", () => {
  const app = business({ savedState: memberState() });
  app.dispatch("generalInquiry");
  assert.match(app.renderToString(), /가상 기업 A/);
  assert.match(app.renderToString(), /inquiry-account-details/);
  assert.doesNotMatch(
    app.renderToString(),
    /<input[^>]+name="(?:company|contact-name|contact-phone|contact-email)"/,
  );
  app.dispatch("submitInquiry", form);
  assert.equal(
    app.getState().businessAccounts["01000000000"].company,
    "가상 기업 A",
  );
  assert.equal(app.getState().inquiries[0].company, "가상 기업 A");
});
test("logout clears inquiry contact drafts without changing the agency session", () => {
  const s = memberState();
  s.authSessions.org = { signedIn: true, verified: true, phone: "01011111111" };
  const app = business({ savedState: s });
  app.dispatch("generalInquiry");
  app.getState().drafts["BUS-03"] = { ...form };
  app.show("BUS-SETTINGS");
  app.dispatch("auth-logout");
  assert.deepEqual(app.getState().drafts["BUS-03"], {});
  assert.equal(app.getState().authSessions.org.signedIn, true);
  app.dispatch("generalInquiry");
  assert.ok(!app.renderToString().includes("가상 기업 A"));
});
test("another phone is not logged in based on a different account or agency consent", () => {
  const s = memberState();
  s.authSessions.business = {
    verified: false,
    signedIn: false,
    sentAt: 0,
    phone: "",
    failures: 0,
  };
  s.accountConsents.business = { terms: true, privacy: true };
  s.authSessions.org = { verified: true, signedIn: true };
  const app = business({ savedState: s });
  app.show("BUS-LOGIN");
  app.dispatch("auth-send-code", { phone: "01022222222" });
  app.dispatch("auth-verify-code", { phone: "01022222222", otp: "123456" });
  assert.equal(app.getState().authSessions.business.signedIn, false);
  assert.match(app.renderToString(), /민간 수요처 회원가입/);
});
test("returning member login restores only their own account and settings", () => {
  const s = memberState();
  s.authSessions.business = {
    verified: false,
    signedIn: false,
    sentAt: 0,
    phone: "",
    failures: 0,
  };
  const app = business({ savedState: s });
  app.show("BUS-LOGIN");
  app.dispatch("auth-send-code", { phone: "01000000000" });
  app.dispatch("auth-verify-code", { phone: "01000000000", otp: "123456" });
  assert.equal(app.getState().authSessions.business.signedIn, true);
  app.show("BUS-SETTINGS");
  assert.match(app.renderToString(), /가상 기업 A/);
  app.dispatch("auth-save-consents", { marketing: true });
  assert.equal(
    app.getState().businessAccounts["01000000000"].consents.marketing,
    true,
  );
  assert.equal(app.getState().accountConsents.org, undefined);
});
test("expired and repeatedly failed OTPs cannot authenticate", () => {
  const app = business();
  app.show("BUS-LOGIN");
  app.dispatch("auth-send-code", { phone: "01000000000" });
  assert.match(
    app.dispatch("auth-send-code", { phone: "01000000000" }),
    /60초/,
  );
  for (let n = 0; n < 5; n++)
    app.dispatch("auth-verify-code", { phone: "01000000000", otp: "000000" });
  app.dispatch("auth-verify-code", { phone: "01000000000", otp: "123456" });
  assert.equal(app.getState().authSessions.business.verified, false);
});
test("business controls cannot mutate private agency administrative fields", () => {
  const app = business(),
    before = structuredClone(app.getState().profiles["S-101"].agency);
  app.dispatch("saveAdministration", {
    "selection-score": "0",
    eligibility: "미충족",
  });
  assert.deepEqual(app.getState().profiles["S-101"].agency, before);
});
test("search empty state and escaped public content handle arbitrary input safely", () => {
  const app = business();
  app.getState().profiles["S-101"].values.role = "<img src=x onerror=alert(1)>";
  let html = app.renderToString();
  assert.ok(html.includes("&lt;img"));
  assert.ok(!html.includes("<img src=x"));
  app.dispatch("searchTalent", { "talent-query": "존재하지않는직무" });
  assert.match(app.renderToString(), /조건에 맞는 공개 인재가 없습니다/);
});

test("an account change in another tab cannot submit the old account’s inquiry contacts", () => {
  const storage = memory(),
    s = memberState();
  storage.setItem(ORG_STORAGE_KEY, JSON.stringify(s));
  const app = business({ storage });
  app.dispatch("generalInquiry");
  const external = JSON.parse(storage.getItem(ORG_STORAGE_KEY));
  external.businessAccounts["01022222222"] = {
    company: "가상 기업 B",
    name: "담당 B",
    phone: "01022222222",
    email: "b@example.com",
    consents: { terms: true, privacy: true },
  };
  external.authSessions.business = {
    phone: "01022222222",
    verified: true,
    signedIn: true,
  };
  storage.setItem(ORG_STORAGE_KEY, JSON.stringify(external));
  assert.match(app.dispatch("submitInquiry", form), /로그인 계정이 변경/);
  assert.equal(app.getState().inquiries.length, 0);
  assert.deepEqual(app.getState().drafts["BUS-03"], {});
});
test("switching phone clears the previous account’s optional consent draft", () => {
  const s = memberState();
  s.drafts["BUS-SETTINGS"] = { marketing: true };
  const app = business({ savedState: s });
  app.show("BUS-LOGIN");
  app.dispatch("auth-send-code", { phone: "01022222222" });
  assert.deepEqual(app.getState().drafts["BUS-SETTINGS"], {});
});

test("isolated signup model requires both consents and persists only the business account", () => {
  const app = business({ storage: memory(), guest: true });
  app.show("BUS-JOIN");
  app.dispatch("auth-send-code", { phone: "01000000000" });
  app.dispatch("auth-verify-code", { phone: "01000000000", otp: "123456" });
  app.dispatch("auth-join-next", {
    company: "가상 기업",
    name: "가상 담당",
    email: "demo@example.com",
  });
  assert.match(
    app.dispatch("auth-complete", { terms: true, privacy: false }),
    /필수 약관/,
  );
  assert.equal(Object.keys(app.getState().businessAccounts).length, 0);
  app.dispatch("auth-complete", {
    terms: true,
    privacy: true,
    marketing: false,
  });
  const s = app.getState();
  assert.equal(s.businessAccounts["01000000000"].company, "가상 기업");
  assert.equal(s.businessAccounts["01000000000"].consents.privacy, true);
  assert.equal(s.authSessions.business.signedIn, true);
  assert.equal(s.authSessions.org, undefined);
  assert.match(app.renderToString(), /경험 있는 인재를 만나보세요/);
});

test("fresh business login clears stale challenges and five failures reset the form", () => {
  const saved = business().getState();
  saved.authSessions.business = {
    phone: "01000000000",
    sentAt: Date.now(),
    verified: false,
    failures: 3,
  };
  saved.drafts["BUS-LOGIN"] = { phone: "01000000000", otp: "000000" };
  const app = business({ savedState: saved, path: "/business/login" });
  assert.doesNotMatch(
    app.renderToString(),
    /인증번호 다시 받기|인증번호 6자리/,
  );
  assert.match(
    app.renderToString(),
    /button primary[^>]*data-action="auth-send-code"|data-action="auth-send-code"[^>]*primary/,
  );
  app.dispatch("auth-send-code", { phone: "01000000000" });
  for (let n = 1; n < 5; n++) {
    // Error messages are rendered separately from toast return values.
    app.dispatch("auth-verify-code", { phone: "01000000000", otp: "000000" });
    assert.equal(app.getState().authSessions.business.failures, n);
  }
  app.dispatch("auth-verify-code", { phone: "01000000000", otp: "000000" });
  assert.equal(app.getState().authSessions.business.sentAt, 0);
  assert.doesNotMatch(app.renderToString(), /인증번호 6자리/);
  app.dispatch("auth-verify-code", { phone: "01000000000", otp: "123456" });
  assert.equal(app.getState().authSessions.business.verified, false);
  app.dispatch("auth-send-code", { phone: "01000000000" });
  assert.equal(app.getState().authSessions.business.failures, 0);
});

test("inquiry navigation preserves receipt; only new inquiry starts a new form", () => {
  const app = business();
  app.dispatch("generalInquiry");
  app.dispatch("submitInquiry", form);
  const receipt = app.getState().inquirySent;
  assert.match(app.renderToString(), /지원사업 문의가 접수되었습니다/);
  assert.match(app.renderToString(), new RegExp(receipt));
  assert.equal(
    app.getState().inquiries.find((q) => q.id === receipt).company,
    "가상 기업 A",
  );
  assert.equal(
    app.getState().inquiries.find((q) => q.id === receipt).body,
    "오전 방문객 안내 업무",
  );
  app.updatePath("/business");
  app.updatePath("/business/inquiry");
  assert.equal(app.getState().inquirySent, receipt);
  assert.match(app.renderToString(), /새 문의 작성/);
  app.dispatch("newInquiry");
  assert.doesNotMatch(app.renderToString(), /지원사업 문의가 접수되었습니다/);
  assert.equal(app.getState().inquiries.length, 1);
});

test("anonymous talent, inquiry and settings entries show login and cannot submit", () => {
  for (const path of [
    "/business",
    "/business/talents/P-101",
    "/business/inquiry",
    "/business/settings",
  ]) {
    const app = business({ guest: true, path });
    assert.match(app.renderToString(), /민간 수요처 로그인/);
    assert.doesNotMatch(
      app.renderToString(),
      /공개 인재 P-101|가입 없이 인재풀/,
    );
    app.dispatch("submitInquiry", form);
    assert.equal(app.getState().inquiries.length, 0);
  }
});
test("login returns to the requested inquiry and contact overrides cannot escape account values", () => {
  const saved = memberState();
  saved.authSessions.business = {
    phone: "",
    signedIn: false,
    verified: false,
    sentAt: 0,
    failures: 0,
  };
  const app = business({ savedState: saved, path: "/business/inquiry" });
  app.dispatch("auth-send-code", { phone: "01000000000" });
  app.dispatch("auth-verify-code", { phone: "01000000000", otp: "123456" });
  assert.match(app.renderToString(), /지원사업 문의/);
  assert.doesNotMatch(
    app.renderToString(),
    /name="company"|name="contact-phone"/,
  );
  app.dispatch("generalInquiry");
  app.dispatch("submitInquiry", {
    ...form,
    company: "위조",
    "contact-phone": "01099999999",
  });
  const q = app.getState().inquiries[0];
  assert.equal(q.company, "가상 기업 A");
  assert.equal(q.phone, "01000000000");
  assert.equal(q.kind, "support");
});
