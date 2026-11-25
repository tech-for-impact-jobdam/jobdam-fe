import {
  auditProfiles,
  profileSnapshot,
  SENIOR_STORAGE_KEY,
  syncCommittedSenior,
} from "./profile-history.mjs";
import {
  createBusinessScreens,
  BUSINESS_TITLES,
} from "../business/screens.mjs";

export const ORG_STORAGE_KEY = "jobdam:demo:org-workspace:v2";
export const ORG_ROUTES = {
  "ORG-LOGIN": "/org/login",
  "ORG-JOIN": "/org/join",
  "ORG-TERMS": "/org/terms",
  "ORG-01": "/org",
  "ORG-02": "/org/talents",
  "ORG-04": "/org/jobs",
  "ORG-05": "/org/jobs/new",
  "ORG-07": "/org/matching",
  "ORG-09": "/org/inquiries",
  "ORG-SETTINGS": "/org/settings",
};
// The React host owns routing and lifetime. All queries/listeners stay inside its root.
export function createAgencyWorkspace(root, options = {}) {
  const ENTRY = options.audience === "business" ? "business" : "org";
  let business;
  let auditBaseline;
  let profilePreview = false;
  let state,
    current = "ORG-01",
    message = "",
    storageFailed = false;
  let toastTimeout;
  const esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const go = (text, id, style = "") =>
    `<button type="button" class="button ${style}" data-go="${id}">${text}</button>`;
  const action = (text, name, style = "") =>
    `<button type="button" class="button ${style}" data-action="${name}">${text}</button>`;
  const box = (html, style = "") =>
    `<section class="box ${style}">${html}</section>`;
  const badge = (text, style = "") =>
    `<span class="pill ${style}">${esc(text)}</span>`;
  const notice = (text, style = "") =>
    `<div class="notice ${style}">${text}</div>`;
  const actions = (...items) => `<div class="actions">${items.join("")}</div>`;
  const field = (label, name, value = "", type = "text") =>
    `<label class="field">${label}<input type="${type}" name="${name}" value="${esc(value)}" ${type === "tel" ? 'inputmode="tel"' : ""}></label>`;
  const area = (label, name, value = "") =>
    `<label class="field">${label}<textarea name="${name}">${esc(value)}</textarea></label>`;
  const select = (label, name, choices, value) =>
    `<label class="field">${label}<select name="${name}">${choices.map((x) => `<option${x === value ? " selected" : ""}>${esc(x)}</option>`).join("")}</select></label>`;
  const check = (label, name, on = false) =>
    `<label class="check"><input type="checkbox" name="${name}"${on ? " checked" : ""}><span>${label}</span></label>`;
  const row = (a, b) => `<div class="row"><div>${a}</div><div>${b}</div></div>`;
  const table = (heads, rows) =>
    `<div class="table-wrap"><table><thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const tabs = (name, values, selected) =>
    `<div class="filters" role="tablist" aria-label="상세 정보" style="margin:18px 0">${values.map((x) => `<button type="button" role="tab" aria-selected="${x === selected}" class="button ${x === selected ? "active" : ""}" data-tab="${name}" data-value="${x}">${x}</button>`).join("")}</div>`;
  const intro = (title, sub = "") =>
    `<h2 tabindex="-1">${title}</h2>${sub ? `<p class="muted">${sub}</p>` : ""}`;
  const desktopChrome = () => "";
  const entryAllows = (id) =>
    id.startsWith(ENTRY === "business" ? "BUS-" : "ORG-");
  const newConversation = () => ({ question: 0, phase: "chat", voice: null });
  const authSession = (role) =>
    (state.authSessions[role] ||= {
      verified: false,
      phone: "",
      sentAt: 0,
      failures: 0,
    });
  const desktopSignedIn = (role) => !!authSession(role).signedIn;
  const nav = [
    ["ORG-01", "대시보드"],
    ["ORG-02", "시니어 인력풀"],
    ["ORG-04", "일자리풀"],
    ["ORG-07", "적합성 매칭"],
    ["ORG-09", "민간 수요처 문의"],
  ];
  const titles = {
    ...BUSINESS_TITLES,
    "ORG-01": "대시보드",
    "ORG-02": "시니어 목록",
    "ORG-03": "시니어 상세",
    "ORG-04": "일자리 목록",
    "ORG-05": "일자리 등록·수정",
    "ORG-06": "일자리 상세",
    "ORG-07": "일괄 최적 매칭·결과",
    "ORG-08": "추천 상세",
    "ORG-09": "민간 수요처 문의 관리",
    "ORG-LOGIN": "중개기관 로그인",
    "ORG-JOIN": "중개기관 회원가입",
    "ORG-TERMS": "중개기관 약관 동의",
    "ORG-SETTINGS": "기관 계정·동의 설정",
  };
  function save() {
    try {
      if (options.storageUnavailable) throw new Error("Storage unavailable");
      auditProfiles(
        auditBaseline || profileSnapshot(state.profiles),
        state.profiles,
        historyLabel,
      );
      options.storage?.setItem(ORG_STORAGE_KEY, JSON.stringify(state));
      auditBaseline = profileSnapshot(state.profiles);
      storageFailed = false;
      return true;
    } catch {
      storageFailed = true;
      toast(
        "브라우저에 저장하지 못했습니다. 저장 공간을 확인하고 새로고침 전에 내용을 보관해 주세요.",
      );
      return false;
    }
  }
  function toast(text) {
    message = text;
    options.onMessage?.(text);
    if (!root) return;
    let el = root.querySelector(".toast");
    if (!el) {
      el = root.ownerDocument.createElement("div");
      el.className = "toast";
      el.setAttribute("role", "status");
      root.append(el);
    }
    el.textContent = text;
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => el.remove(), 6500);
  }
  const authError = (text) => {
    const el = root?.querySelector("#auth-error");
    if (el) el.textContent = text;
    else toast(text);
  };
  function resolvePath(path) {
    if (business) return business.resolvePath(path);
    const clean = path.split("?")[0].replace(/\/$/, "") || "/org";
    if (clean === "/org/dashboard") return "ORG-01";
    for (const [id, url] of Object.entries(ORG_ROUTES))
      if (url === clean) {
        if (id === "ORG-05") {
          state.editJob = null;
          state.drafts["ORG-05"] = clone(state.jobDrafts?.new || {});
        }
        return id;
      }
    const person = clean.match(/^\/org\/talents\/([^/]+)$/);
    if (person) {
      const id = decodeURIComponent(person[1]);
      profilePreview = id === "demo-incomplete";
      state.orgTab = "업무 프로필";
      if (profilePreview) {
        state.selectedSenior = "S-101";
        state.drafts["ORG-03"] = {};
        return "ORG-03";
      }
      if (state.selectedSenior !== id) state.drafts["ORG-03"] = {};
      state.selectedSenior = id;
      return "ORG-03";
    }
    const job = clean.match(/^\/org\/jobs\/([^/]+)(\/edit)?$/);
    if (job) {
      state.selectedJob = decodeURIComponent(job[1]);
      if (job[2]) {
        state.editJob = state.selectedJob;
        state.drafts["ORG-05"] = clone(state.jobDrafts?.[state.editJob] || {});
        return "ORG-05";
      }
      return "ORG-06";
    }
    const candidate = clean.match(/^\/org\/matching\/([^/]+)(?:\/([^/]+))?$/);
    if (candidate) {
      state.selectedSenior = decodeURIComponent(candidate[1]);
      state.selectedMatchJob = candidate[2]
        ? decodeURIComponent(candidate[2])
        : null;
      return "ORG-08";
    }
    return null;
  }
  function targetPath(id) {
    if (business) return business.targetPath(id);
    if (id === "ORG-03" && profilePreview)
      return "/org/talents/demo-incomplete";
    if (id === "ORG-03")
      return "/org/talents/" + encodeURIComponent(state.selectedSenior);
    if (id === "ORG-06")
      return "/org/jobs/" + encodeURIComponent(state.selectedJob);
    if (id === "ORG-05" && state.editJob)
      return "/org/jobs/" + encodeURIComponent(state.editJob) + "/edit";
    if (id === "ORG-08")
      return (
        "/org/matching/" +
        encodeURIComponent(state.selectedSenior) +
        (state.selectedMatchJob
          ? "/" + encodeURIComponent(state.selectedMatchJob)
          : "")
      );
    return ORG_ROUTES[id] || "/org";
  }
  function guardScreen(id) {
    if (business) return business.guard(id);
    if (
      (root || options.enforceAuth) &&
      /^ORG-(?:0[1-9]|SETTINGS)$/.test(id) &&
      !authSession("org").signedIn
    )
      return "ORG-LOGIN";
    return id;
  }
  function navigate(id, skipCollect = false) {
    if (!entryAllows(id)) return;
    id = guardScreen(id);
    if (!skipCollect) collect();
    enterOrgScreen(id, current);
    current = id;
    state.scenario = "normal";
    save();
    const path = targetPath(id);
    render();
    options.onNavigate?.(path);
    root?.querySelector(".screen-body")?.scrollTo(0, 0);
  }
  function collect() {
    const d = state.drafts[current] || {},
      multi = new Set(),
      radios = new Set();
    root?.querySelectorAll(".screen [name]").forEach((el) => {
      if (el.type === "file") return;
      if (el.type === "radio") {
        if (!radios.has(el.name)) {
          d[el.name] = "";
          radios.add(el.name);
        }
        if (el.checked) d[el.name] = el.value;
      } else if (el.hasAttribute("data-multi")) {
        if (!multi.has(el.name)) {
          d[el.name] = [];
          multi.add(el.name);
        }
        if (el.checked) d[el.name].push(el.value);
      } else d[el.name] = el.type === "checkbox" ? el.checked : el.value;
    });
    state.drafts[current] = d;
    if (current === "ORG-05") {
      state.jobDrafts ||= {};
      state.jobDrafts[state.editJob || "new"] = clone(d);
    }
    return d;
  }
  function restoreDrafts() {
    const d = state.drafts[current] || {};
    root?.querySelectorAll(".screen [name]").forEach((el) => {
      if (!(el.name in d)) return;
      if (el.hasAttribute("data-multi"))
        el.checked = Array.isArray(d[el.name]) && d[el.name].includes(el.value);
      else if (el.type === "checkbox") el.checked = !!d[el.name];
      else el.value = d[el.name];
    });
  }

  /* Agency UI and local demonstration rules adapted from the supplied JOB담 wireframe, 2026-11-22.
   * Kept as a scoped DOM island to preserve its exact markup and matching rules.
   * No remote scripts, iframe, real authentication, or backend writes. */

  // prd-schema
  const PRD_PROFILE_SCHEMA = [
    {
      field: "신청자 식별번호",
      required: true,
      initial: true,
      input: "자동 처리",
      source: "시스템",
      section: "3.1.1.1. 인적·연락정보",
    },
    {
      field: "성명",
      required: true,
      initial: true,
      input: "직접 입력",
      source: "신청서",
      section: "3.1.1.1. 인적·연락정보",
    },
    {
      field: "생년월일",
      required: true,
      initial: false,
      input: "선택형",
      source: "신청서",
      section: "3.1.1.1. 인적·연락정보",
    },
    {
      field: "주민등록번호",
      required: false,
      initial: false,
      input: "기관 확인",
      source: "신청서",
      section: "3.1.1.1. 인적·연락정보",
    },
    {
      field: "연락처",
      required: true,
      initial: true,
      input: "직접 입력",
      source: "신청서",
      section: "3.1.1.1. 인적·연락정보",
    },
    {
      field: "주소",
      required: true,
      initial: false,
      input: "직접 입력",
      source: "신청서",
      section: "3.1.1.1. 인적·연락정보",
    },
    {
      field: "비상연락처",
      required: false,
      initial: false,
      input: "직접 입력",
      source: "신청서",
      section: "3.1.1.1. 인적·연락정보",
    },
    {
      field: "최종학력",
      required: false,
      initial: false,
      input: "선택형",
      source: "신청서",
      section: "3.1.1.1. 인적·연락정보",
    },
    {
      field: "세대구성",
      required: false,
      initial: false,
      input: "선택형",
      source: "신청서",
      section: "3.1.1.2. 가구·신청정보",
    },
    {
      field: "참여 희망 사업유형",
      required: true,
      initial: false,
      input: "선택형",
      source: "신청서",
      section: "3.1.1.2. 가구·신청정보",
    },
    {
      field: "이전 노인일자리 참여 이력",
      required: false,
      initial: false,
      input: "선택형 + 직접 입력",
      source: "평가기준",
      section: "3.1.1.2. 가구·신청정보",
    },
    {
      field: "현재 신청 상태",
      required: true,
      initial: false,
      input: "기관 확인",
      source: "시스템",
      section: "3.1.1.2. 가구·신청정보",
    },
    {
      field: "근무지역",
      required: true,
      initial: true,
      input: "선택형",
      source: "시스템",
      section: "3.1.1.3. 근무 가능조건",
    },
    {
      field: "근무일정",
      required: true,
      initial: true,
      input: "선택형",
      source: "시스템",
      section: "3.1.1.3. 근무 가능조건",
    },
    {
      field: "통근 가능조건",
      required: true,
      initial: false,
      input: "선택형 + 직접 입력",
      source: "시스템",
      section: "3.1.1.3. 근무 가능조건",
    },
    {
      field: "보행·이동",
      required: true,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.2.1. 신체활동·작업 자세",
    },
    {
      field: "작업 자세",
      required: true,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.2.1. 신체활동·작업 자세",
    },
    {
      field: "물품 운반",
      required: true,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.2.1. 신체활동·작업 자세",
    },
    {
      field: "손 작업",
      required: true,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.2.2. 감각·도구 사용",
    },
    {
      field: "시각적 확인",
      required: true,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.2.2. 감각·도구 사용",
    },
    {
      field: "의사소통·대인응대",
      required: true,
      initial: false,
      input: "선택형 + 대화형 인터뷰",
      source: "시스템",
      section: "3.1.2.3. 의사소통·대인관계",
    },
    {
      field: "협업",
      required: true,
      initial: false,
      input: "선택형 + 대화형 인터뷰",
      source: "시스템",
      section: "3.1.2.3. 의사소통·대인관계",
    },
    {
      field: "사무역량",
      required: true,
      initial: false,
      input: "선택형",
      source: "신청서",
      section: "3.1.2.4. 인지·디지털 업무",
    },
    {
      field: "정보 확인·기록",
      required: true,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.2.4. 인지·디지털 업무",
    },
    {
      field: "디지털·도구 활용",
      required: true,
      initial: false,
      input: "선택형 + 직접 입력",
      source: "시스템",
      section: "3.1.2.4. 인지·디지털 업무",
    },
    {
      field: "작업환경·조정조건",
      required: true,
      initial: false,
      input: "선택형 + 직접 입력",
      source: "시스템",
      section: "3.1.2.5. 작업환경·지원조건",
    },
    {
      field: "선호·기피 작업",
      required: true,
      initial: true,
      input: "대화형 인터뷰 + 선택형",
      source: "시스템",
      section: "3.1.3.1. 직무 선호",
    },
    {
      field: "관심 일자리",
      required: false,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.3.1. 직무 선호",
    },
    {
      field: "근무환경 선호",
      required: false,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.3.2. 근무환경 선호",
    },
    {
      field: "구직 동기",
      required: false,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.3.3. 구직 동기",
    },
    {
      field: "중요 근무조건",
      required: false,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.3.3. 구직 동기",
    },
    {
      field: "장기 근로 의향",
      required: false,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.3.3. 구직 동기",
    },
    {
      field: "새로운 업무 학습 의향",
      required: false,
      initial: false,
      input: "선택형",
      source: "시스템",
      section: "3.1.3.3. 구직 동기",
    },
    {
      field: "직장명·기관명",
      required: false,
      initial: false,
      input: "직접 입력 + 서류 등록",
      source: "신청서",
      section: "3.1.4.1. 공식 경력",
    },
    {
      field: "직무·직책",
      required: false,
      initial: true,
      input: "대화형 인터뷰",
      source: "신청서",
      section: "3.1.4.1. 공식 경력",
    },
    {
      field: "근무기간",
      required: false,
      initial: false,
      input: "선택형",
      source: "신청서",
      section: "3.1.4.1. 공식 경력",
    },
    {
      field: "담당업무",
      required: true,
      initial: true,
      input: "대화형 인터뷰",
      source: "신청서",
      section: "3.1.4.1. 공식 경력",
    },
    {
      field: "생활·비공식 경험",
      required: false,
      initial: true,
      input: "선택형 + 대화형 인터뷰",
      source: "시스템",
      section: "3.1.4.2. 생활·비공식 경험",
    },
    {
      field: "교육과정명",
      required: false,
      initial: false,
      input: "직접 입력 + 서류 등록",
      source: "신청서",
      section: "3.1.4.3. 교육·자격",
    },
    {
      field: "교육기간",
      required: false,
      initial: false,
      input: "직접 입력 + 서류 등록",
      source: "신청서",
      section: "3.1.4.3. 교육·자격",
    },
    {
      field: "교육기관",
      required: false,
      initial: false,
      input: "직접 입력 + 서류 등록",
      source: "신청서",
      section: "3.1.4.3. 교육·자격",
    },
    {
      field: "자격증·면허명",
      required: false,
      initial: false,
      input: "직접 입력 + 서류 등록",
      source: "신청서",
      section: "3.1.4.3. 교육·자격",
    },
    {
      field: "취득기관",
      required: false,
      initial: false,
      input: "직접 입력 + 서류 등록",
      source: "신청서",
      section: "3.1.4.3. 교육·자격",
    },
    {
      field: "취득연도",
      required: false,
      initial: false,
      input: "직접 입력 + 서류 등록",
      source: "신청서",
      section: "3.1.4.3. 교육·자격",
    },
    {
      field: "교육·자격",
      required: false,
      initial: false,
      input: "자동 처리 + 확인·수정",
      source: "시스템",
      section: "3.1.4.3. 교육·자격",
    },
    {
      field: "수행 경험·역량",
      required: true,
      initial: true,
      input: "자동 처리 + 확인·수정",
      source: "시스템",
      section: "3.1.4.4. 구조화된 역량",
    },
    {
      field: "사업별 참여 자격",
      required: true,
      initial: false,
      input: "기관 확인",
      source: "평가기준",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "공적연금·수급 상태",
      required: false,
      initial: false,
      input: "기관 확인 + 서류 등록",
      source: "평가기준",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "소득인정액 관련 정보",
      required: false,
      initial: false,
      input: "기관 확인",
      source: "평가기준",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "세대구성 확인",
      required: false,
      initial: false,
      input: "기관 확인 + 서류 등록",
      source: "신청서·평가기준",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "건강보험 자격 관련 정보",
      required: false,
      initial: false,
      input: "기관 확인 + 서류 등록",
      source: "신청서·행정정보",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "장기요양 관련 정보",
      required: false,
      initial: false,
      input: "기관 확인 + 서류 등록",
      source: "행정정보",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "장애 관련 정보",
      required: false,
      initial: false,
      input: "기관 확인 + 서류 등록",
      source: "평가기준",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "취업지원대상자 여부",
      required: false,
      initial: false,
      input: "기관 확인 + 서류 등록",
      source: "평가기준",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "폐지수집 노인 여부",
      required: false,
      initial: false,
      input: "기관 확인 + 서류 등록",
      source: "평가기준",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "신규참여 여부",
      required: false,
      initial: false,
      input: "기관 확인",
      source: "평가기준",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "사업별 공식 선발 결과",
      required: true,
      initial: false,
      input: "기관 확인",
      source: "시스템",
      section: "3.1.5.1. 행정·자격 확인 (SEN-02)",
    },
    {
      field: "주민등록 관련 서류",
      required: true,
      initial: false,
      input: "서류 등록",
      source: "",
      section: "3.1.5.2. 증빙서류 관리 (SEN-03)",
    },
    {
      field: "건강보험 관련 서류",
      required: false,
      initial: false,
      input: "서류 등록",
      source: "",
      section: "3.1.5.2. 증빙서류 관리 (SEN-03)",
    },
    {
      field: "연금·수급 관련 서류",
      required: false,
      initial: false,
      input: "서류 등록",
      source: "",
      section: "3.1.5.2. 증빙서류 관리 (SEN-03)",
    },
    {
      field: "장애·보훈 관련 서류",
      required: false,
      initial: false,
      input: "서류 등록",
      source: "",
      section: "3.1.5.2. 증빙서류 관리 (SEN-03)",
    },
    {
      field: "취업지원대상 관련 서류",
      required: false,
      initial: false,
      input: "서류 등록",
      source: "",
      section: "3.1.5.2. 증빙서류 관리 (SEN-03)",
    },
    {
      field: "경력증명서",
      required: false,
      initial: false,
      input: "서류 등록",
      source: "",
      section: "3.1.5.2. 증빙서류 관리 (SEN-03)",
    },
    {
      field: "교육이수증",
      required: false,
      initial: false,
      input: "서류 등록",
      source: "",
      section: "3.1.5.2. 증빙서류 관리 (SEN-03)",
    },
    {
      field: "자격증·면허증",
      required: false,
      initial: false,
      input: "서류 등록",
      source: "",
      section: "3.1.5.2. 증빙서류 관리 (SEN-03)",
    },
    {
      field: "기타 행정서류",
      required: false,
      initial: false,
      input: "서류 등록",
      source: "",
      section: "3.1.5.2. 증빙서류 관리 (SEN-03)",
    },
    {
      field: "서류 관리상태",
      required: true,
      initial: false,
      input: "자동 처리",
      source: "",
      section: "3.1.5.2. 증빙서류 관리 (SEN-03)",
    },
    {
      field: "정보 출처",
      required: true,
      initial: true,
      input: "자동 처리",
      source: "",
      section: "3.1.5.3. 정보 출처·이력 (SEN-02, SEN-03)",
    },
    {
      field: "관련 원본",
      required: false,
      initial: true,
      input: "자동 처리",
      source: "",
      section: "3.1.5.3. 정보 출처·이력 (SEN-02, SEN-03)",
    },
    {
      field: "본인 확인 상태",
      required: true,
      initial: true,
      input: "확인·수",
      source: "",
      section: "3.1.5.3. 정보 출처·이력 (SEN-02, SEN-03)",
    },
    {
      field: "수정 이력",
      required: true,
      initial: true,
      input: "자동 처리",
      source: "",
      section: "3.1.5.3. 정보 출처·이력 (SEN-02, SEN-03)",
    },
    {
      field: "필수 개인정보 처리 안내·동의 상태",
      required: true,
      initial: true,
      input: "동의",
      source: "",
      section: "3.1.5.4. 동의·공개 관리 (SEN-02)",
    },
    {
      field: "행정정보 공동이용 동의",
      required: false,
      initial: false,
      input: "동의",
      source: "",
      section: "3.1.5.4. 동의·공개 관리 (SEN-02)",
    },
    {
      field: "선택정보 수집·이용 동의",
      required: false,
      initial: false,
      input: "동의",
      source: "",
      section: "3.1.5.4. 동의·공개 관리 (SEN-02)",
    },
    {
      field: "인터뷰·AI 처리 관련 동의",
      required: false,
      initial: true,
      input: "동의",
      source: "",
      section: "3.1.5.4. 동의·공개 관리 (SEN-02)",
    },
    {
      field: "외부 인재풀 공개 동의",
      required: false,
      initial: false,
      input: "동의",
      source: "",
      section: "3.1.5.4. 동의·공개 관리 (SEN-02)",
    },
    {
      field: "공개 가능 정보",
      required: false,
      initial: false,
      input: "선택형",
      source: "",
      section: "3.1.5.4. 동의·공개 관리 (SEN-02)",
    },
    {
      field: "마케팅 정보 수신 동의",
      required: false,
      initial: false,
      input: "동의",
      source: "",
      section: "3.1.5.4. 동의·공개 관리 (SEN-02)",
    },
    {
      field: "동의 변경 이력",
      required: true,
      initial: true,
      input: "자동 처리",
      source: "",
      section: "3.1.5.4. 동의·공개 관리 (SEN-02)",
    },
  ];

  // model
  const SELF_ID = "S-SELF";
  const YES_NO = ["예", "아니오"];
  const RESPONSE_FOLLOWUPS = {
    previous: "previousDetails",
    communication: "communicationStory",
    teamwork: "teamworkStory",
    commuteLimited: "commuteDetails",
    tools: "toolsOther",
    support: "supportOther",
    preferred: "preferredDetails",
    avoided: "avoidedDetails",
  };
  const responseParent = (key) =>
    Object.keys(RESPONSE_FOLLOWUPS).find(
      (parent) => RESPONSE_FOLLOWUPS[parent] === key,
    ) || key;
  function responseFollowupActive(parent, values) {
    const value = values[parent];
    if (parent === "tools")
      return Array.isArray(value) && value.includes("기타");
    if (["support", "preferred", "avoided"].includes(parent))
      return (
        Array.isArray(value) &&
        value.some((item) => !["없음", "상관없음"].includes(item))
      );
    return value === "예";
  }
  const SCALE = ["그렇다", "보통이다", "아니다"];
  const DAYS = ["월", "화", "수", "목", "금", "토", "일"];
  const PROGRAMS = ["노인공익활동사업", "노인역량활용사업", "공동체사업단"];
  const fieldSpec = (
    key,
    label,
    group,
    type = "text",
    options = [],
    required = false,
    initial = false,
  ) => ({ key, label, group, type, options, required, initial });
  const PROFILE_FIELDS = [
    fieldSpec("name", "성명", "기본정보", "text", [], true, true),
    fieldSpec("phone", "연락처", "기본정보", "tel", [], true, true),
    fieldSpec("birthday", "생년월일", "기본정보", "date", [], true),
    fieldSpec(
      "address",
      "주소 (시·구·동·상세주소)",
      "기본정보",
      "text",
      [],
      true,
    ),
    fieldSpec("emergency", "비상연락처·관계", "기본정보"),
    fieldSpec("education", "최종학력", "기본정보", "select", [
      "초졸 이하",
      "중졸",
      "고졸",
      "전문대졸",
      "대졸",
      "대학원 이상",
    ]),
    fieldSpec("household", "세대구성", "기본정보", "select", [
      "노인 독신",
      "노인 부부",
      "경제력 없는 가족과 동거",
      "경제력 있는 가족과 동거",
      "기타",
    ]),
    fieldSpec(
      "program",
      "참여 희망 사업유형",
      "기본정보",
      "select",
      PROGRAMS,
      true,
    ),
    fieldSpec(
      "previous",
      "이전 노인일자리 참여 경험",
      "기본정보",
      "select",
      YES_NO,
    ),
    fieldSpec("previousDetails", "이전 참여 사업명·기간", "기본정보"),
    fieldSpec(
      "walking",
      "쉬지 않고 걷기 편한 시간",
      "가능한 작업",
      "select",
      ["10분 이내", "10~30분", "30분 이상"],
      true,
    ),
    ...["계단", "경사로"].map((label, i) =>
      fieldSpec(
        "movement" + i,
        label + " 이동이 가능한가요?",
        "가능한 작업",
        "select",
        YES_NO,
        true,
      ),
    ),
    ...["서기", "앉기", "허리 굽힘"].flatMap((label, i) => [
      fieldSpec(
        "posture" + i,
        label + " 자세로 작업할 수 있나요?",
        "가능한 작업",
        "select",
        YES_NO,
        true,
      ),
      fieldSpec(
        "duration" + i,
        label + " 자세를 유지할 수 있는 시간",
        "가능한 작업",
        "select",
        ["10분 이내", "10~30분", "30분 이상"],
        true,
      ),
    ]),
    fieldSpec(
      "weight",
      "운반 가능한 물품 무게",
      "가능한 작업",
      "select",
      ["운반 어려움", "3kg 이하", "3~5kg", "5kg 초과"],
      true,
    ),
    fieldSpec(
      "carrying",
      "반복해서 물건을 옮길 수 있나요?",
      "가능한 작업",
      "select",
      YES_NO,
      true,
    ),
    ...["일반적인 손 사용", "정교한 손동작", "반복적인 손 사용"].map(
      (label, i) =>
        fieldSpec(
          "hands" + i,
          label + "이 가능한가요?",
          "가능한 작업",
          "select",
          SCALE,
          true,
        ),
    ),
    fieldSpec(
      "vision",
      "작은 글씨·물품을 확인할 수 있나요? (안경 사용 가능)",
      "가능한 작업",
      "select",
      SCALE,
      true,
    ),
    fieldSpec(
      "communication",
      "방문객을 안내하거나 응대한 경험이 있나요?",
      "가능한 작업",
      "select",
      YES_NO,
      true,
    ),
    fieldSpec(
      "communicationStory",
      "어떤 안내·응대 경험인가요?",
      "가능한 작업",
      "textarea",
    ),
    fieldSpec(
      "teamwork",
      "다른 사람과 함께 일한 경험이 있나요?",
      "가능한 작업",
      "select",
      YES_NO,
      true,
    ),
    fieldSpec(
      "teamworkStory",
      "함께 어떤 일을 했나요?",
      "가능한 작업",
      "textarea",
    ),
    fieldSpec(
      "office",
      "컴퓨터로 문서를 쓰거나 정보를 찾을 수 있나요?",
      "가능한 작업",
      "select",
      SCALE,
      true,
    ),
    fieldSpec(
      "records",
      "확인·기록할 수 있는 작업",
      "가능한 작업",
      "multi",
      [
        "지시 이해",
        "문서 확인",
        "수량 확인",
        "활동일지 작성",
        "문서 작성",
        "없음",
      ],
      true,
    ),
    fieldSpec(
      "tools",
      "사용할 수 있는 기기·도구",
      "가능한 작업",
      "multi",
      [
        "스마트폰",
        "컴퓨터",
        "키오스크",
        "청소·급식도구",
        "재봉도구",
        "기타",
        "없음",
      ],
      true,
    ),
    fieldSpec("toolsOther", "그 밖에 사용하는 도구", "가능한 작업"),
    fieldSpec(
      "support",
      "피하거나 조정해야 할 환경",
      "가능한 작업",
      "multi",
      [
        "야외활동",
        "반복 작업",
        "소음",
        "더위·추위",
        "중간 휴식",
        "업무 조정",
        "기타",
        "없음",
      ],
      true,
    ),
    fieldSpec("supportOther", "필요한 조정사항", "가능한 작업", "textarea"),
    fieldSpec(
      "regions",
      "희망 근무지역",
      "희망조건",
      "multi",
      [
        "대전 중구",
        "대전 동구",
        "대전 서구",
        "대전 유성구",
        "대전 대덕구",
        "상관없음",
      ],
      true,
      true,
    ),
    fieldSpec(
      "days",
      "가능한 요일",
      "희망조건",
      "multi",
      [...DAYS, "상관없음"],
      true,
      true,
    ),
    fieldSpec(
      "times",
      "가능한 시간대",
      "희망조건",
      "multi",
      ["오전", "오후", "저녁", "상관없음"],
      true,
      true,
    ),
    fieldSpec("weeklyDays", "주당 가능한 근무 일수", "희망조건", "select", [
      "1~2일",
      "3~4일",
      "5일 이상",
    ]),
    fieldSpec("weeklyHours", "주당 가능한 근무 시간", "희망조건", "select", [
      "10시간 이내",
      "10~20시간",
      "20시간 초과",
    ]),
    fieldSpec("startDate", "시작 가능일", "희망조건", "date"),
    fieldSpec(
      "commute",
      "최대 통근 시간",
      "희망조건",
      "select",
      ["15분 이내", "30분 이내", "1시간 이내"],
      true,
    ),
    fieldSpec(
      "transport",
      "출퇴근 수단",
      "희망조건",
      "multi",
      ["도보", "대중교통", "자가용", "기타"],
      true,
    ),
    fieldSpec(
      "commuteLimited",
      "통근에 어려움이 있나요?",
      "희망조건",
      "select",
      YES_NO,
      true,
    ),
    fieldSpec("commuteDetails", "통근 관련 제약사항", "희망조건", "textarea"),
    fieldSpec(
      "preferred",
      "선호하는 작업",
      "희망조건",
      "multi",
      [
        "돌봄",
        "교육",
        "안내",
        "급식 보조",
        "환경정비",
        "제작",
        "배송",
        "상관없음",
      ],
      true,
      true,
    ),
    fieldSpec(
      "avoided",
      "피하고 싶은 작업",
      "희망조건",
      "multi",
      [
        "장거리 이동",
        "무거운 운반",
        "반복 손 작업",
        "대인응대",
        "야외활동",
        "없음",
      ],
      true,
      true,
    ),
    fieldSpec(
      "preferredDetails",
      "하고 싶은 일을 더 알려주세요.",
      "희망조건",
      "textarea",
    ),
    fieldSpec(
      "avoidedDetails",
      "피하고 싶은 일을 더 알려주세요.",
      "희망조건",
      "textarea",
    ),
    ...[
      ["placePreference", "실내·실외", ["실내", "실외", "상관없음"]],
      ["teamPreference", "단독·협업", ["단독", "협업", "상관없음"]],
      [
        "contactPreference",
        "대인접촉 정도",
        ["적은 편", "많은 편", "상관없음"],
      ],
      [
        "varietyPreference",
        "반복·다양한 업무",
        ["반복 업무", "다양한 업무", "상관없음"],
      ],
      ["audiencePreference", "주요 활동 대상", ["아동", "어르신", "상관없음"]],
      [
        "activityPreference",
        "신체활동 수준",
        ["낮은 편", "활동적인 편", "상관없음"],
      ],
    ].map(([k, l, o]) => fieldSpec(k, l + " 선호", "희망조건", "select", o)),
    fieldSpec("motivation", "일하려는 가장 큰 이유", "희망조건", "select", [
      "소득 확보",
      "사회참여",
      "대인교류",
      "경험 활용",
      "기타",
    ]),
    fieldSpec("priority", "가장 중요한 근무조건", "희망조건", "select", [
      "근무시간",
      "거리",
      "업무내용",
      "보수",
    ]),
    fieldSpec("longTerm", "희망 근로 기간", "희망조건", "select", [
      "6개월 이내",
      "6개월~1년",
      "1년 이상",
    ]),
    fieldSpec(
      "learning",
      "새로운 업무를 배울 의향이 있나요?",
      "희망조건",
      "select",
      YES_NO,
    ),
    fieldSpec("workplace", "직장·기관명", "경력·경험"),
    fieldSpec(
      "role",
      "예전에 하셨던 일·역할",
      "경력·경험",
      "text",
      [],
      false,
      true,
    ),
    fieldSpec("period", "경험 기간", "경력·경험", "select", [
      "3년 미만",
      "3~10년",
      "10년 이상",
    ]),
    fieldSpec(
      "tasks",
      "직접 맡아 하신 일 (생활 속 작업도 가능)",
      "경력·경험",
      "textarea",
      [],
      true,
      true,
    ),
    fieldSpec(
      "experience",
      "생활·비공식 경험 분야",
      "경력·경험",
      "multi",
      [
        "요리",
        "돌봄",
        "제작",
        "교육",
        "판매",
        "수리",
        "자원봉사",
        "지역활동",
        "취미",
        "없음",
      ],
      false,
      true,
    ),
    fieldSpec(
      "story",
      "집·동네에서 해온 일과 역할",
      "경력·경험",
      "textarea",
      [],
      false,
      true,
    ),
    fieldSpec(
      "skills",
      "경험에서 확인한 수행 작업·역량",
      "경력·경험",
      "textarea",
      [],
      true,
      true,
    ),
    fieldSpec("course", "교육과정명", "교육·자격"),
    fieldSpec("coursePeriod", "교육기간·이수시간", "교육·자격"),
    fieldSpec("courseIssuer", "교육기관", "교육·자격"),
    fieldSpec("certificate", "자격증·면허명", "교육·자격"),
    fieldSpec("issuer", "자격 발급기관", "교육·자격"),
    fieldSpec("certificateDate", "취득연도", "교육·자격", "year"),
    fieldSpec(
      "privacy",
      "[필수] 개인정보 이용에 동의합니다",
      "확인·동의",
      "consent",
      [],
      true,
      true,
    ),
    fieldSpec(
      "aiConsent",
      "[선택] AI 정리에 동의합니다",
      "확인·동의",
      "consent",
      [],
      false,
      true,
    ),
    fieldSpec(
      "adminConsent",
      "[선택] 행정정보 공동이용에 동의합니다",
      "확인·동의",
      "consent",
    ),
    fieldSpec(
      "optionalConsent",
      "[선택] 선택정보 수집·이용에 동의합니다",
      "확인·동의",
      "consent",
    ),
    fieldSpec(
      "marketing",
      "[선택] 서비스 소식을 받겠습니다",
      "확인·동의",
      "consent",
    ),
  ];
  const PRD_FIELD_BINDINGS = {
    성명: ["name"],
    연락처: ["phone"],
    생년월일: ["birthday"],
    주소: ["address"],
    비상연락처: ["emergency"],
    최종학력: ["education"],
    세대구성: ["household"],
    "참여 희망 사업유형": ["program"],
    "이전 노인일자리 참여 이력": ["previous", "previousDetails"],
    근무지역: ["regions"],
    근무일정: ["days", "times", "weeklyDays", "weeklyHours", "startDate"],
    "통근 가능조건": [
      "commute",
      "transport",
      "commuteLimited",
      "commuteDetails",
    ],
    "보행·이동": ["walking", "movement0", "movement1"],
    "작업 자세": [
      "posture0",
      "duration0",
      "posture1",
      "duration1",
      "posture2",
      "duration2",
    ],
    "물품 운반": ["weight", "carrying"],
    "손 작업": ["hands0", "hands1", "hands2"],
    "시각적 확인": ["vision"],
    "의사소통·대인응대": ["communication", "communicationStory"],
    협업: ["teamwork", "teamworkStory"],
    사무역량: ["office"],
    "정보 확인·기록": ["records"],
    "디지털·도구 활용": ["tools", "toolsOther"],
    "작업환경·조정조건": ["support", "supportOther"],
    "선호·기피 작업": [
      "preferred",
      "avoided",
      "preferredDetails",
      "avoidedDetails",
    ],
    "근무환경 선호": [
      "placePreference",
      "teamPreference",
      "contactPreference",
      "varietyPreference",
      "audiencePreference",
      "activityPreference",
    ],
    "구직 동기": ["motivation"],
    "중요 근무조건": ["priority"],
    "장기 근로 의향": ["longTerm"],
    "새로운 업무 학습 의향": ["learning"],
    "직장명·기관명": ["workplace"],
    "직무·직책": ["role"],
    근무기간: ["period"],
    담당업무: ["tasks"],
    "생활·비공식 경험": ["experience", "story"],
    교육과정명: ["course"],
    교육기간: ["coursePeriod"],
    교육기관: ["courseIssuer"],
    "자격증·면허명": ["certificate"],
    취득기관: ["issuer"],
    취득연도: ["certificateDate"],
    "수행 경험·역량": ["skills"],
    "필수 개인정보 처리 안내·동의 상태": ["privacy"],
    "행정정보 공동이용 동의": ["adminConsent"],
    "선택정보 수집·이용 동의": ["optionalConsent"],
    "인터뷰·AI 처리 관련 동의": ["aiConsent"],
    "마케팅 정보 수신 동의": ["marketing"],
  };
  const DOCUMENT_TYPES = [
    "주민등록 관련 서류",
    "건강보험 관련 서류",
    "연금·수급 관련 서류",
    "장애·보훈 관련 서류",
    "취업지원대상 관련 서류",
    "경력증명서",
    "교육이수증",
    "자격증·면허증",
    "기타 행정서류",
  ];
  const DOCUMENT_STATUSES = ["미제출", "제출"];
  const ADMIN_FIELDS = [
    "공적연금·수급 상태",
    "소득인정액 확인",
    "세대구성 확인",
    "건강보험 자격",
    "장기요양 관련 사항",
    "장애 관련 사항",
    "취업지원대상 여부",
    "폐지수집 여부",
    "신규참여 여부",
  ];
  const JOB_CONDITION_KEYS = [
    "walking",
    "posture0",
    "posture1",
    "posture2",
    "weight",
    "carrying",
    "hands0",
    "hands1",
    "hands2",
    "vision",
    "communication",
    "teamwork",
    "office",
    "records",
    "tools",
  ];
  const nonempty = (v) =>
    Array.isArray(v)
      ? v.length > 0
      : typeof v === "boolean"
        ? v
        : !!String(v ?? "").trim();
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const timestamp = () => new Date().toISOString();
  function newProfile(id) {
    return {
      id,
      values: {},
      meta: {},
      history: [],
      documents: [],
      initialSaved: false,
      agency: {
        applicationStatus: "미신청",
        applicationRecorded: false,
        eligibility: "확인 필요",
        eligibilityRecorded: false,
        selection: "미확인",
        selectionRecorded: false,
        details: {},
      },
    };
  }
  function exampleValues(name = "김영숙") {
    const v = {};
    for (const f of PROFILE_FIELDS.filter((f) => f.required))
      v[f.key] =
        f.type === "multi"
          ? [f.options[0]]
          : f.type === "select"
            ? f.options[0]
            : f.type === "consent"
              ? true
              : "확인한 내용";
    return {
      ...v,
      name,
      phone: "01000000000",
      birthday: "1956-05-12",
      address: "대전 중구 (가상 주소)",
      program: PROGRAMS[0],
      regions: ["대전 중구"],
      days: ["월", "수", "금"],
      times: ["오전"],
      tasks: "급식 준비와 배식, 식기 정리를 했습니다.",
      skills: "재료 손질 · 배식 · 식기 정리",
      role: "급식 보조",
      story: "학교 급식실에서 이웃과 함께 식사를 준비했습니다.",
      period: "3~10년",
      preferred: ["급식 보조"],
      avoided: ["없음"],
      tools: ["청소·급식도구"],
      support: ["없음"],
      commuteLimited: "아니오",
      communication: "아니오",
      teamwork: "아니오",
      walking: "30분 이상",
      hands0: "그렇다",
      hands1: "그렇다",
      hands2: "그렇다",
      vision: "그렇다",
      privacy: true,
    };
  }
  function seedProfile(id, name, overrides = {}) {
    const p = newProfile(id);
    p.values = { ...exampleValues(name), ...overrides };
    p.initialSaved = true;
    for (const key of Object.keys(p.values))
      p.meta[key] = {
        source: "본인 직접 입력",
        selfStatus: "확인 완료",
        at: "2026-11-10T00:00:00.000Z",
      };
    p.agency = {
      applicationStatus: "선발",
      applicationRecorded: true,
      eligibility: "충족",
      eligibilityRecorded: true,
      selection: "선발",
      selectionRecorded: true,
      selectionScore: id === "S-102" ? 85 : id === "S-103" ? 80 : 90,
      tieRank: id === SELF_ID ? 1 : id === "S-101" ? 2 : id === "S-102" ? 3 : 4,
      details: {},
    };
    p.commuteEstimates = Object.fromEntries(
      Array.from({ length: 7 }, (_, i) => [
        "J-0" + (i + 1),
        [
          {
            mode: "도보",
            minutes: 10,
            walkMinutes: 10,
            stairs: false,
            slope: false,
            source: "가상 경로 예시",
            context: commuteContext(p, {
              region: "대전 중구",
              place: "대전 중구 (가상 근무지)",
              days: [3, 4].includes(i) ? ["화", "목"] : ["월", "수", "금"],
              time: [3, 4, 6].includes(i) ? "오후" : "오전",
              hours:
                i === 6
                  ? "13~16시"
                  : [3, 4].includes(i)
                    ? "14~17시"
                    : "09~12시",
            }),
          },
        ],
      ]),
    );
    p.history = [
      {
        key: "privacy",
        before: false,
        after: true,
        source: "본인 직접 입력",
        at: "2026-11-10T00:00:00.000Z",
      },
    ];
    p.documents = [
      { type: DOCUMENT_TYPES[0], name: "가상 제출서류", status: "제출" },
    ];
    return p;
  }
  function initialState() {
    return {
      version: 4,
      interviewPendingKeys: [],
      interviewRetryReady: false,
      interviewSaveKeys: [],
      responseFlowVersion: 2,
      documentReturn: null,
      profileDraftPaused: false,
      profileDraftScreen: null,
      responseModes: {},
      careerVoice: { voice: null, voiceDrafts: {} },
      careerReview: null,
      documentStep: 0,
      pendingDocuments: [],
      pendingDocument: null,
      certificatePhoto: false,
      initialInterviewVersion: 4,
      profilePages: {},
      interviewReviewIndex: 0,
      interviewReviewEditing: null,
      interviewResumeStep: null,
      conversation: newConversation(),
      businessAccounts: {},
      authSessions: {},
      seniorAccounts: {},
      seniorAccountPhone: null,
      authCases: {},
      accountConsents: {},
      role: "senior",
      drafts: {},
      scenario: "normal",
      profileTab: "기본정보",
      careerTab: "경력·경험",
      orgTab: "업무 프로필",
      homeView: null,
      interviewStep: 0,
      interviewMode: "initial",
      interviewKeys: [],
      interviewAnswers: {},
      candidate: null,
      interviewConfirmed: false,
      interests: {},
      consent: false,
      publish: { career: false, skills: false, wishes: false },
      consentHistory: [],
      profiles: {
        [SELF_ID]: newProfile(SELF_ID),
        "S-101": seedProfile("S-101", "박정호", {
          role: "시설 안내",
          tasks: "방문객 안내",
          skills: "안내·대인응대",
          preferred: ["안내"],
        }),
        "S-102": seedProfile("S-102", "이순자", {
          times: ["오후"],
          preferred: ["돌봄"],
        }),
        "S-103": seedProfile("S-103", "정순희"),
      },
      selectedSenior: "S-101",
      selectedJob: "J-01",
      jobs: [
        {
          id: "J-01",
          title: "지역관리도우미",
          program: PROGRAMS[0],
          region: "대전 중구",
          place: "대전 중구 (가상 근무지)",
          days: ["월", "수", "금"],
          time: "오전",
          hours: "09~12시",
          pay: "월 29만 원 (가상 예시)",
          capacity: 2,
          occupied: 0,
          tasks: "시설 환경정비 · 급식 준비·정리",
          conditions: { hands2: "그렇다", posture0: "예" },
          preferred: "급식 보조",
          support: "중간 휴식 제공",
        },
        {
          id: "J-02",
          title: "시니어금융지원도우미",
          program: PROGRAMS[0],
          region: "대전 중구",
          place: "대전 중구 (가상 근무지)",
          days: ["월", "수", "금"],
          time: "오전",
          hours: "09~12시",
          pay: "기관 확인 (가상 예시)",
          capacity: 1,
          occupied: 0,
          tasks: "방문객 안내 · 금융기관 업무 보조",
          conditions: { vision: "그렇다" },
          preferred: "안내",
          support: "직무 교육 제공",
        },
        {
          id: "J-03",
          title: "폐현수막재활용제작",
          program: PROGRAMS[0],
          region: "대전 중구",
          place: "대전 중구 (가상 근무지)",
          days: ["월", "수", "금"],
          time: "오전",
          hours: "09~12시",
          pay: "기관 확인 (가상 예시)",
          capacity: 1,
          occupied: 0,
          tasks: "재단·재봉 · 생활용품 제작",
          conditions: { hands1: "그렇다", hands2: "그렇다", vision: "그렇다" },
          preferred: "제작",
          support: "작업 중 휴식",
        },
        {
          id: "J-04",
          title: "찾아가는 다례교실",
          program: PROGRAMS[1],
          region: "대전 중구",
          place: "대전 중구 (가상 근무지)",
          days: ["화", "목"],
          time: "오후",
          hours: "14~17시",
          pay: "기관 확인 (가상 예시)",
          capacity: 2,
          occupied: 0,
          tasks: "아동 대상 전통예절·다례 체험 진행",
          conditions: { communication: "예" },
          preferred: "교육",
          support: "체험도구·교육 지원",
        },
        {
          id: "J-05",
          title: "노노케어 (실버헬퍼)",
          program: PROGRAMS[0],
          region: "대전 중구",
          place: "대전 중구 (가상 근무지)",
          days: ["화", "목"],
          time: "오후",
          hours: "14~17시",
          pay: "기관 확인 (가상 예시)",
          capacity: 2,
          occupied: 0,
          tasks: "어르신 안부 확인·말벗 · 정서적 지원",
          conditions: { walking: "10~30분", communication: "예" },
          preferred: "돌봄",
          support: "방문 대상·이동 동선 안내",
        },
        {
          id: "J-06",
          title: "ESG자원순환활동",
          program: PROGRAMS[0],
          region: "대전 중구",
          place: "대전 중구 (가상 근무지)",
          days: ["월", "수", "금"],
          time: "오전",
          hours: "09~12시",
          pay: "기관 확인 (가상 예시)",
          capacity: 2,
          occupied: 0,
          tasks: "종이팩·폐건전지 수거 · 협력처 소통·교환물품 전달",
          conditions: {
            walking: "10~30분",
            weight: "3kg 이하",
            carrying: "예",
          },
          preferred: "환경정비",
          support: "이동 동선과 운반 도구 제공",
        },
        {
          id: "J-07",
          title: "시니어택배",
          program: PROGRAMS[2],
          region: "대전 중구",
          place: "대전 중구 (가상 근무지)",
          days: ["월", "수", "금"],
          time: "오후",
          hours: "13~16시",
          pay: "기관 확인 (가상 예시)",
          capacity: 2,
          occupied: 0,
          tasks: "아파트단지 내 택배 분류·운반·배송 · 배송지 확인",
          conditions: {
            walking: "30분 이상",
            weight: "3~5kg",
            records: "문서 확인",
          },
          preferred: "배송",
          support: "운반 도구·배송 구역 안내",
        },
      ],
      proposals: [],
      matchResults: [],
      match: "setup",
      matchSelection: [],
      inquiries: [],
      inquirySent: false,
      inquiryFilter: "전체",
      talent: "P-101",
    };
  }
  function selfProfile() {
    return state.profiles[SELF_ID];
  }
  function currentProfile() {
    const p = state.profiles[state.selectedSenior] || selfProfile();
    if (!profilePreview || current !== "ORG-03") return p;
    const preview = clone(p);
    for (const key of ["birthday", "address", "walking", "days"]) {
      delete preview.values[key];
      delete preview.meta[key];
    }
    return preview;
  }
  function fieldByKey(key) {
    return PROFILE_FIELDS.find((f) => f.key === key);
  }
  function fieldRequired(f, p) {
    const parent = responseParent(f.key);
    if (parent !== f.key && !responseFollowupActive(parent, p.values))
      return false;
    if (
      /^duration\d$/.test(f.key) &&
      p.values["posture" + f.key.slice(-1)] === "아니오"
    )
      return false;
    return f.required;
  }
  function personalProgress(p = selfProfile()) {
    const required = PROFILE_FIELDS.filter((f) => fieldRequired(f, p));
    const missing = required.filter(
      (f) =>
        !nonempty(p.values[f.key]) || p.meta[f.key]?.selfStatus !== "확인 완료",
    );
    return {
      total: required.length,
      done: required.length - missing.length,
      missing,
      complete: missing.length === 0,
    };
  }
  function requiredRowStatus(row, p) {
    const keys = PRD_FIELD_BINDINGS[row.field] || [],
      doc = p.documents.find((d) => d.type === DOCUMENT_TYPES[0]);
    const base = {
      key: row.field,
      label: row.field,
      keys,
      owner: "system",
      complete: false,
    };
    if (keys.length) {
      const required = keys.map(fieldByKey).filter((f) => fieldRequired(f, p));
      const missingKeys = required
        .filter(
          (f) =>
            !nonempty(p.values[f.key]) ||
            p.meta[f.key]?.selfStatus !== "확인 완료",
        )
        .map((f) => f.key);
      return {
        ...base,
        owner: row.input.includes("자동 처리") ? "review" : "self",
        missingKeys,
        complete: !missingKeys.length,
      };
    }
    switch (row.field) {
      case "신청자 식별번호":
        return { ...base, complete: nonempty(p.id) };
      case "현재 신청 상태":
        return {
          ...base,
          owner: "agency",
          complete:
            p.agency.applicationRecorded === true &&
            nonempty(p.agency.applicationStatus),
        };
      case "사업별 참여 자격":
        return {
          ...base,
          owner: "agency",
          complete:
            p.agency.eligibilityRecorded === true &&
            ["충족", "미충족"].includes(p.agency.eligibility),
        };
      case "사업별 공식 선발 결과":
        return {
          ...base,
          owner: "agency",
          complete:
            p.agency.selectionRecorded === true &&
            ["선발", "대기", "탈락"].includes(p.agency.selection),
        };
      case "주민등록 관련 서류":
        return {
          ...base,
          owner: "document",
          complete: !!doc?.name && doc.status === "제출",
        };
      case "서류 관리상태":
        return {
          ...base,
          complete:
            Array.isArray(p.documents) &&
            p.documents.every((d) => DOCUMENT_STATUSES.includes(d.status)),
        };
      case "정보 출처":
        return {
          ...base,
          complete:
            Object.keys(p.values).length > 0 &&
            Object.keys(p.values).every((k) => !!p.meta[k]?.source),
        };
      case "본인 확인 상태":
        return {
          ...base,
          owner: "review",
          complete:
            p.initialSaved &&
            Object.entries(p.values)
              .filter(([k, v]) => fieldByKey(k) && nonempty(v))
              .every(([k]) => p.meta[k]?.selfStatus === "확인 완료"),
        };
      case "수정 이력":
        return { ...base, complete: p.history.length > 0 };
      case "동의 변경 이력":
        return {
          ...base,
          complete: p.history.some(
            (h) => fieldByKey(h.key)?.type === "consent",
          ),
        };
      default:
        throw new Error(
          "Missing completion rule for required PRD row: " + row.field,
        );
    }
  }
  function profileProgress(p = selfProfile()) {
    const rows = PRD_PROFILE_SCHEMA.filter((r) => r.required).map((r) =>
      requiredRowStatus(r, p),
    );
    const missing = rows.filter((r) => !r.complete);
    return {
      total: rows.length,
      done: rows.length - missing.length,
      missing,
      rows,
      complete: missing.length === 0,
    };
  }
  function activeProposal(seniorId) {
    return state.proposals.find(
      (p) =>
        p.seniorId === seniorId &&
        ["수락 대기", "배정 확정"].includes(p.status),
    );
  }
  function assignmentStatus(id) {
    return activeProposal(id)?.status || "미배정";
  }
  function remaining(job, excludeProposal = "") {
    return (
      job.capacity -
      job.occupied -
      state.proposals.filter(
        (p) =>
          p.jobId === job.id &&
          p.id !== excludeProposal &&
          ["수락 대기", "배정 확정"].includes(p.status),
      ).length
    );
  }
  function conditionMatches(key, actual, expected) {
    if (Array.isArray(actual)) return actual.includes(expected);
    const order = {
      walking: ["10분 이내", "10~30분", "30분 이상"],
      weight: ["운반 어려움", "3kg 이하", "3~5kg", "5kg 초과"],
      office: ["아니다", "보통이다", "그렇다"],
    }[key];
    return order
      ? order.includes(actual) &&
          order.includes(expected) &&
          order.indexOf(actual) >= order.indexOf(expected)
      : actual === expected;
  }
  function compareJob(p, job) {
    return evaluateMatch(p, job);
  }
  function proposeAssignment(seniorId, jobId, note = "") {
    const p = state.profiles[seniorId],
      job = state.jobs.find((j) => j.id === jobId);
    if (!p || !job) return "시니어와 일자리를 선택해 주세요.";
    if (activeProposal(seniorId))
      return "이미 수락 대기 또는 확정된 배정이 있습니다.";
    if (remaining(job) <= 0) return "남은 정원이 없어 제안할 수 없습니다.";
    const c = compareJob(p, job);
    if (c.blocked.length) return c.blocked.join(" · ");
    if (profileProgress(p).missing.length)
      return "필수정보 입력·서류 제출·행정·선발 정보 등록을 먼저 완료해 주세요.";
    if (c.pending.length)
      return (
        "추가 확인이 필요한 조합은 제안할 수 없습니다: " + c.pending.join(" · ")
      );
    const proposal = {
      id: "A-" + Date.now() + "-" + state.proposals.length,
      seniorId,
      jobId,
      status: "수락 대기",
      note,
      jobSnapshot: clone(job),
      createdAt: timestamp(),
      history: [{ status: "수락 대기", at: timestamp(), note }],
    };
    state.proposals.push(proposal);
    return "";
  }

  // matching
  const MATCH_LABELS = {
    FEASIBLE: "배치 가능",
    REVIEW: "확인 필요",
    INFEASIBLE: "배치 불가",
  };
  const FIT_PARTS = [
    ["skill", "역량 관련성", 0.4],
    ["preference", "직무 선호", 0.25],
    ["commute", "통근 편의", 0.25],
    ["environment", "근무환경", 0.1],
  ];
  function matchingFlow() {
    return (state.matchingFlow ||= {
      version: 1,
      round: 1,
      stage: "setup",
      ids: [],
      jobIds: [],
      candidates: [],
      exclusions: [],
      holds: [],
      decisions: {},
      runs: [],
      changes: [],
      deadline: "",
      fingerprint: "",
      proposalIds: [],
    });
  }
  function selectionScore(p) {
    const v = p?.agency.selectionScore;
    return v !== "" &&
      v !== null &&
      v !== undefined &&
      Number.isFinite(+v) &&
      +v >= 0
      ? +v
      : null;
  }
  function tieOrder(p) {
    const v = p?.agency.tieRank;
    return Number.isInteger(+v) && +v > 0 ? +v : null;
  }
  function matchingFingerprint() {
    const f = matchingFlow();

    return JSON.stringify({
      profiles: f.ids.map((id) => {
        const p = state.profiles[id];
        return p
          ? {
              ...p,
              history: undefined,
              hasHistory: !!p.history?.length,
              hasConsentHistory: p.history?.some(
                (h) => fieldByKey(h.key)?.type === "consent",
              ),
            }
          : p;
      }),
      jobs: f.jobIds.map((id) => state.jobs.find((j) => j.id === id)),
      proposals: state.proposals.map((p) => [
        p.id,
        p.seniorId,
        p.jobId,
        p.status,
      ]),
      exclusions: f.exclusions,
      holds: f.holds || [],
      interests: state.interests,
    });
  }
  function commuteContext(p, job) {
    return JSON.stringify([
      p.values.address,
      job.place || job.region,
      job.days,
      job.time,
      job.hours,
    ]);
  }
  function commuteAssessment(p, job) {
    const routes = p.commuteEstimates?.[job.id] || [],
      maximum = { "15분 이내": 15, "30분 이내": 30, "1시간 이내": 60 }[
        p.values.commute
      ],
      walk = { "10분 이내": 10, "10~30분": 30, "30분 이상": 60 }[
        p.values.walking
      ];
    if (!routes.length)
      return { status: "REVIEW", reason: "통근 경로 자료 없음", route: null };
    const checked = routes.map((route) => {
      const blocked = [],
        pending = [];
      if (!nonempty(p.values.address) || !nonempty(job.place))
        pending.push("출발지·근무지 정보 부족");
      if (!route.context || route.context !== commuteContext(p, job))
        pending.push("주소·근무시간에 맞는 경로 재확인 필요");
      if (!maximum || !walk || !p.values.transport?.length)
        pending.push("통근 응답 부족");
      if (!p.values.transport?.includes(route.mode))
        blocked.push("이용하지 않는 교통수단");
      if (
        !Number.isFinite(route.minutes) ||
        route.minutes <= 0 ||
        !Number.isFinite(route.walkMinutes) ||
        route.walkMinutes < 0 ||
        route.walkMinutes > route.minutes
      )
        pending.push("이동·연속 보행시간 미확인");
      if (route.minutes > maximum) blocked.push("허용 통근시간 초과");
      if (route.walkMinutes > walk) blocked.push("연속 보행시간 초과");
      for (const [key, flag, label] of [
        ["movement0", "stairs", "계단"],
        ["movement1", "slope", "경사로"],
      ]) {
        if (p.values[key] === "아니오" && route[flag] === true)
          blocked.push(label + " 이동 불가");
        if (p.values[key] === "아니오" && typeof route[flag] !== "boolean")
          pending.push(label + " 접근성 미확인");
      }
      if (p.values.commuteLimited === "예" && !route.constraintsAddressed)
        pending.push("통근 제약에 맞는 경로 자료 필요");
      return {
        status: blocked.length
          ? "INFEASIBLE"
          : pending.length
            ? "REVIEW"
            : "FEASIBLE",
        reason: [...blocked, ...pending].join(" · "),
        route,
      };
    });
    return (
      checked
        .filter((c) => c.status === "FEASIBLE")
        .sort((a, b) => a.route.minutes - b.route.minutes)[0] ||
      checked.find((c) => c.status === "REVIEW") ||
      checked[0]
    );
  }
  function fitAssessment(p, job, commute) {
    // Transparent local demonstration. No LLM, embedding or route API is called.
    const text = [
        p.values.role,
        p.values.tasks,
        p.values.skills,
        p.values.story,
      ]
        .filter(Boolean)
        .join(" "),
      tokens = [
        ...new Set(
          (job.tasks || "").split(/[\s·,]+/).filter((t) => t.length > 1),
        ),
      ];
    const hits = tokens.filter((t) => text.includes(t));
    const skill = nonempty(text)
      ? Math.min(95, 40 + (55 * hits.length) / Math.max(1, tokens.length))
      : null;
    const preferred = p.values.preferred,
      interested = p.id === SELF_ID && state.interests[job.id];
    const preference = preferred?.length
      ? (preferred.includes(job.preferred)
          ? 90
          : preferred.includes("상관없음")
            ? 70
            : 50) + (interested ? 10 : 0)
      : null;
    const maximum = { "15분 이내": 15, "30분 이내": 30, "1시간 이내": 60 }[
      p.values.commute
    ];
    const region =
      p.values.regions?.includes(job.region) ||
      p.values.regions?.includes("상관없음");
    const commuteScore =
      commute.route && maximum
        ? Math.round(
            100 *
              (0.7 * Math.max(0, 1 - commute.route.minutes / maximum) +
                0.3 * (region ? 1 : 0.5)),
          )
        : null;
    const environmentItems = Object.entries(job.environment || {}).filter(
      ([key]) => nonempty(p.values[key]),
    );
    const environment = environmentItems.length
      ? (100 *
          environmentItems.filter(
            ([key, value]) =>
              p.values[key] === "상관없음" || p.values[key] === value,
          ).length) /
        environmentItems.length
      : null;
    const components = {
      skill: skill === null ? null : Math.round(skill),
      preference: preference === null ? null : Math.min(100, preference),
      commute: commuteScore,
      environment: environment === null ? null : Math.round(environment),
    };
    const known = FIT_PARTS.filter(([key]) => components[key] !== null),
      weight = known.reduce((sum, [, , w]) => sum + w, 0);
    return {
      score: weight
        ? Math.round(
            (known.reduce((sum, [key, , w]) => sum + components[key] * w, 0) /
              weight) *
              10,
          ) / 10
        : null,
      components,
      evidence: hits,
      partial: known.length < FIT_PARTS.length,
    };
  }
  function evaluateMatch(p, job) {
    const blocked = [],
      pending = [],
      reasons = [],
      conditions = [],
      v = p.values;
    const add = (label, status, detail) => {
      conditions.push({ label, status, detail });
      if (status === "INFEASIBLE") blocked.push(detail);
      else if (status === "REVIEW") pending.push(detail);
      else reasons.push(detail);
    };
    add(
      "공식 자격·선발",
      p.agency.eligibility === "충족" && p.agency.selection === "선발"
        ? "FEASIBLE"
        : p.agency.eligibility === "미충족" ||
            ["탈락", "대기"].includes(p.agency.selection)
          ? "INFEASIBLE"
          : "REVIEW",
      "공식 참여 자격 " + p.agency.eligibility + " · " + p.agency.selection,
    );
    add(
      "사업유형",
      !v.program
        ? "REVIEW"
        : v.program === job.program
          ? "FEASIBLE"
          : "INFEASIBLE",
      v.program === job.program ? "사업유형 일치" : "희망·선발 사업유형 불일치",
    );
    if (job.status === "CLOSED")
      add("모집 상태", "INFEASIBLE", "모집 종료된 일자리");
    if (p.agency.matchPaused)
      add("참여 의사", "INFEASIBLE", "이번 배정 대상에서 보류");
    if (
      state.proposals.some(
        (q) => q.seniorId === p.id && q.jobId === job.id && q.status === "거절",
      )
    )
      add("거절 이력", "INFEASIBLE", "본인이 이전에 거절한 일자리");
    const exclusion = matchingFlow().exclusions.find(
      (e) => e.seniorId === p.id && e.jobId === job.id,
    );
    const hold = (matchingFlow().holds || []).find(
      (h) => h.seniorId === p.id && h.jobId === job.id,
    );
    if (hold)
      add("배치 추가정보", "REVIEW", hold.category + ": " + hold.reason);
    if (exclusion)
      add(
        "기관 배치 제외",
        "INFEASIBLE",
        exclusion.category + ": " + exclusion.reason,
      );
    if (
      p.strictRegion &&
      !v.regions?.includes("상관없음") &&
      !v.regions?.includes(job.region)
    )
      add("지역 제한", "INFEASIBLE", "명시한 근무지역 제한과 불일치");
    const scheduleKnown =
      v.times?.length && v.days?.length && job.days?.length && job.time;
    const schedule =
      scheduleKnown &&
      (v.times.includes("상관없음") || v.times.includes(job.time)) &&
      (v.days.includes("상관없음") ||
        job.days.every((day) => v.days.includes(day)));
    add(
      "근무일정",
      !scheduleKnown ? "REVIEW" : schedule ? "FEASIBLE" : "INFEASIBLE",
      !scheduleKnown
        ? "근무 요일·시간 미입력"
        : schedule
          ? "근무일정 일치"
          : "근무 요일·시간 불일치",
    );
    for (const [key, expected] of Object.entries(job.conditions || {})) {
      const label = fieldByKey(key)?.label || key;
      // Experience is a fit signal; it is not proof of inability.
      if (
        ["communication", "teamwork"].includes(key) &&
        !job.requiredExperience?.includes(key)
      )
        continue;
      const unknown =
        !nonempty(v[key]) ||
        v[key] === "보통이다" ||
        p.meta[key]?.selfStatus !== "확인 완료";
      add(
        label,
        unknown
          ? "REVIEW"
          : conditionMatches(key, v[key], expected)
            ? "FEASIBLE"
            : "INFEASIBLE",
        label +
          (unknown
            ? " 확인 필요"
            : conditionMatches(key, v[key], expected)
              ? " 충족"
              : " 조건 불일치"),
      );
    }
    const missing = profileProgress(p).missing;
    if (missing.length)
      add("필수정보", "REVIEW", "미완성 필수정보 " + missing.length + "개");
    const commute = commuteAssessment(p, job);
    add(
      "통근",
      commute.status,
      commute.status === "FEASIBLE"
        ? commute.route.mode + " " + commute.route.minutes + "분 · 통근 가능"
        : commute.reason,
    );
    if (v.support?.some((x) => x !== "없음") && !job.support?.trim())
      add("작업환경 조정", "REVIEW", "요청한 지원·업무 조정 내용 없음");
    const status = blocked.length
        ? "INFEASIBLE"
        : pending.length
          ? "REVIEW"
          : "FEASIBLE",
      fit =
        status === "FEASIBLE"
          ? fitAssessment(p, job, commute)
          : { score: null, components: {}, evidence: [], partial: true };
    if (v.preferred?.includes(job.preferred))
      reasons.unshift("선호 작업·경험 연결");
    return {
      seniorId: p.id,
      jobId: job.id,
      status,
      blocked,
      pending,
      reasons,
      conditions,
      commute,
      ...fit,
    };
  }
  function allMatchCandidates(ids, jobIds) {
    return ids.flatMap((id) => {
      const p = state.profiles[id];
      return p
        ? jobIds
            .map((jobId) => state.jobs.find((j) => j.id === jobId))
            .filter(Boolean)
            .map((job) => evaluateMatch(p, job))
        : [];
    });
  }
  function optimizeCandidates(ids, jobIds, candidates, previous = []) {
    const people = [...new Set(ids)]
      .map((id) => state.profiles[id])
      .filter((p) => p && !activeProposal(p.id));
    const jobs = state.jobs.filter((j) => jobIds.includes(j.id)),
      groups = [
        ...new Set(people.map(selectionScore).filter((x) => x !== null)),
      ].sort((a, b) => b - a);
    const ties = [...people].sort(
      (a, b) =>
        (selectionScore(b) ?? -1) - (selectionScore(a) ?? -1) ||
        (tieOrder(a) ?? Infinity) - (tieOrder(b) ?? Infinity) ||
        a.id.localeCompare(b.id),
    );
    const n = people.length,
      bounds = [...groups.map(() => n), n, ...ties.map(() => 1), n, n * 10000];
    const encode = (values) =>
      values.reduce(
        (value, digit, index) =>
          value * BigInt(bounds[index] + 1) + BigInt(digit),
        0n,
      );
    const size = people.length + jobs.length + 2,
      source = size - 2,
      sink = size - 1,
      graph = Array.from({ length: size }, () => []);
    const edge = (from, to, cap, cost) => {
      const forward = { to, cap, cost, rev: graph[to].length },
        reverse = { to: from, cap: 0, cost: -cost, rev: graph[from].length };
      graph[from].push(forward);
      graph[to].push(reverse);
      return forward;
    };
    const links = [];
    people.forEach((p, i) => {
      if (selectionScore(p) === null || tieOrder(p) === null) return;
      const priority = [
        ...groups.map((score) => (score === selectionScore(p) ? 1 : 0)),
        1,
        ...ties.map((t) => (t.id === p.id ? 1 : 0)),
        0,
        0,
      ];
      edge(source, i, 1, encode(priority));
      jobs.forEach((job, j) => {
        const c = candidates.find(
          (c) => c.seniorId === p.id && c.jobId === job.id,
        );
        if (c?.status !== "FEASIBLE") return;
        const values = bounds.map(() => 0);
        values[values.length - 2] =
          matchingFlow().round > 1 &&
          previous.some((r) => r.seniorId === p.id && r.jobId === job.id)
            ? 1
            : 0;
        values[values.length - 1] = Math.round((c.score || 0) * 100);
        links.push({
          seniorId: p.id,
          jobId: job.id,
          edge: edge(i, people.length + j, 1, encode(values)),
          candidate: c,
        });
      });
    });
    jobs.forEach((job, j) =>
      edge(people.length + j, sink, Math.max(0, remaining(job)), 0n),
    );
    // Successive maximum-cost augmenting paths with exact lexicographic BigInt weights.
    for (let flow = 0; flow < n; flow++) {
      const distance = Array(size).fill(null),
        parent = Array(size);
      distance[source] = 0n;
      for (let pass = 0; pass < size - 1; pass++) {
        let changed = false;
        for (let u = 0; u < size; u++) {
          if (distance[u] === null) continue;
          graph[u].forEach((e, k) => {
            if (
              e.cap > 0 &&
              (distance[e.to] === null || distance[e.to] < distance[u] + e.cost)
            ) {
              distance[e.to] = distance[u] + e.cost;
              parent[e.to] = [u, k];
              changed = true;
            }
          });
        }
        if (!changed) break;
      }
      if (distance[sink] === null || distance[sink] <= 0n) break;
      for (let v = sink; v !== source;) {
        const [u, k] = parent[v],
          e = graph[u][k];
        e.cap--;
        graph[v][e.rev].cap++;
        v = u;
      }
    }
    return [...new Set(ids)].map((id) => {
      const selected = links.find(
        (link) => link.seniorId === id && link.edge.cap === 0,
      );
      if (selected)
        return { ...selected.candidate, note: "", decision: "미확인" };
      const p = state.profiles[id],
        options = candidates.filter((c) => c.seniorId === id);
      const reason = activeProposal(id)
        ? "수락 대기·확정 배정 보호"
        : !p
          ? "시니어 정보 없음"
          : selectionScore(p) === null || tieOrder(p) === null
            ? "공식 선발 점수·동점 순번 미등록"
            : options.some((c) => c.status === "FEASIBLE")
              ? "공식 우선순위·잔여 정원에 따라 미배정"
              : options.some((c) => c.status === "REVIEW")
                ? "필수조건·통근 확인 필요"
                : options
                    .flatMap((c) => c.blocked)
                    .filter((v, i, a) => a.indexOf(v) === i)
                    .join(" · ") || "선택한 일자리 없음";
      return {
        seniorId: id,
        jobId: null,
        status: options.some((c) => c.status === "REVIEW")
          ? "REVIEW"
          : "INFEASIBLE",
        reason,
        score: null,
      };
    });
  }
  function prepareMatching(ids, jobIds) {
    const f = matchingFlow();

    if (f.stage === "offered") return "전달한 제안은 보호됩니다.";
    f.ids = [...new Set(ids)];
    f.jobIds = [...new Set(jobIds)];
    f.candidates = allMatchCandidates(f.ids, f.jobIds);
    f.stage = "checked";
    f.decisions = {};
    f.fingerprint = matchingFingerprint();
    f.proposalIds = [];
    state.match = "result";
    return "";
  }
  function computeMatching(reason = "최초 가배정") {
    const f = matchingFlow(),
      previous = state.matchResults || [];
    if (
      !["checked", "result", "approved"].includes(f.stage) ||
      !f.ids.length ||
      !f.jobIds.length
    )
      return "대상을 선택하고 필수조건 검사를 먼저 실행해 주세요.";
    if (f.fingerprint !== matchingFingerprint())
      return "정보가 변경되었습니다. 필수조건 검사를 다시 실행해 주세요.";
    if (
      f.ids.some(
        (id) =>
          !activeProposal(id) &&
          (selectionScore(state.profiles[id]) === null ||
            tieOrder(state.profiles[id]) === null),
      )
    )
      return "행정·선발 탭에서 공식 선발 점수와 동점 순번을 등록해 주세요.";
    const eligible = f.ids
        .map((id) => state.profiles[id])
        .filter((p) => p && !activeProposal(p.id)),
      tieKeys = eligible.map((p) => selectionScore(p) + ":" + tieOrder(p));
    if (new Set(tieKeys).size !== tieKeys.length)
      return "동일 선발 점수의 동점 순번이 중복됩니다. 사전 기준에 맞게 등록해 주세요.";
    state.matchResults = optimizeCandidates(
      f.ids,
      f.jobIds,
      f.candidates,
      previous,
    );
    f.changes = [
      ...new Set([...previous, ...state.matchResults].map((r) => r.seniorId)),
    ]
      .map((id) => ({
        seniorId: id,
        before: previous.find((r) => r.seniorId === id)?.jobId || null,
        after: state.matchResults.find((r) => r.seniorId === id)?.jobId || null,
      }))
      .filter((change) => change.before !== change.after);
    f.runs.push({
      round: f.round,
      reason,
      at: timestamp(),
      assigned: state.matchResults.filter((r) => r.jobId).length,
      fit:
        Math.round(
          state.matchResults.reduce((sum, r) => sum + (r.score || 0), 0) * 10,
        ) / 10,
      results: clone(state.matchResults),
      changes: clone(f.changes),
    });
    f.stage = "result";
    f.decisions = {};
    f.fingerprint = matchingFingerprint();
    f.resultFingerprint = JSON.stringify(state.matchResults);
    return "";
  }
  function recomputeMatching(reason) {
    const f = matchingFlow();

    const error = prepareMatching(f.ids, f.jobIds);
    return error || computeMatching(reason);
  }
  function matchingIsStale() {
    const f = matchingFlow();

    return (
      f.fingerprint !== matchingFingerprint() ||
      (["result", "approved"].includes(f.stage) &&
        f.resultFingerprint !== JSON.stringify(state.matchResults))
    );
  }
  function matchingReady() {
    if (!state.matchResults.some((r) => r.jobId))
      return "제안할 수 있는 가배정이 없습니다.";
    if (matchingIsStale())
      return "정보가 변경되었습니다. 전체 재계산이 필요합니다.";
    return "";
  }
  function approveMatching() {
    const f = matchingFlow();

    if (f.stage !== "result")
      return "가배정 계산 후 전체 배치안을 승인해 주세요.";
    const error = matchingReady();
    if (error) return error;
    if (
      state.matchResults.some(
        (r) => r.jobId && f.decisions[r.seniorId] !== "확인 완료",
      )
    )
      return "추천 상세에서 각 배치안을 확인해 주세요.";
    f.stage = "approved";
    return "";
  }
  function sendMatchingOffers(deadline, note = "") {
    const f = matchingFlow(),
      error = matchingReady();
    if (error) return error;
    if (f.stage !== "approved") return "전체 배치안을 먼저 승인해 주세요.";
    const parsed = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(deadline || "")
      ? new Date(deadline + ":00+09:00")
      : new Date(NaN);
    if (!Number.isFinite(+parsed) || +parsed <= Date.now())
      return "미래의 응답 기한을 입력해 주세요. (한국 시간)";
    const planned = state.matchResults.filter((r) => r.jobId),
      backup = clone(state.proposals),
      created = [];
    for (const r of planned) {
      const failure = proposeAssignment(r.seniorId, r.jobId, note);
      if (failure) {
        state.proposals = backup;
        return failure;
      }
      const proposal = state.proposals.at(-1);
      Object.assign(proposal, {
        round: f.round,
        responseDeadline: parsed.toISOString(),
        commute: clone(r.commute.route),
        matchingRun: f.runs.length,
      });
      created.push(proposal.id);
    }
    f.proposalIds = created;
    f.deadline = parsed.toISOString();
    f.stage = "offered";
    f.fingerprint = matchingFingerprint();
    return "";
  }
  function nextMatchingRound() {
    const f = matchingFlow();

    if (f.stage !== "offered") return "현재 회차의 제안을 먼저 전달해 주세요.";
    if (!f.deadline || Date.now() < new Date(f.deadline).getTime())
      return "응답 기한이 지난 뒤 다음 회차를 시작할 수 있습니다.";
    f.round++;
    f.stage = "setup";
    f.ids = [];
    f.jobIds = [];
    f.candidates = [];
    f.decisions = {};
    f.proposalIds = [];
    state.match = "setup";
    state.matchSelection = visibleProfiles()
      .filter((p) => !activeProposal(p.id) && !p.agency.matchPaused)
      .map((p) => p.id);
    state.drafts["ORG-07"] = {};
    return "";
  }

  // senior
  function displayValue(value) {
    return Array.isArray(value)
      ? value.join(" · ")
      : typeof value === "boolean"
        ? value
          ? "동의"
          : "미동의"
        : String(value ?? "");
  }
  function progressCard(p = selfProfile(), editable = true) {
    const progress = profileProgress(p),
      percent = Math.round((progress.done / progress.total) * 100);
    const owners = {
      self: "본인 작성",
      review: "내용 확인",
      document: "서류 등록",
      agency: "행정·선발 정보 등록",
      system: "자동 기록",
    };
    const item = (f) => {
      if (editable && f.owner === "self")
        return action(
          esc(f.label) + " 작성",
          "edit-field:" + f.missingKeys[0],
          "quiet",
        );
      if (editable && f.owner === "document")
        return action(esc(f.label) + " 등록", "documents", "quiet");
      if (editable && f.owner === "review")
        return action(
          esc(f.label) + " 확인",
          p.initialSaved ? "followup" : "initial",
          "quiet",
        );
      return row(esc(f.label), badge(owners[f.owner] + " 대기", "warn"));
    };
    return box(
      `<div class="row"><h3>내 프로필 작성 현황</h3><strong>${percent}%</strong></div><div class="progress" role="progressbar" aria-label="필수정보 충족률" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100"><i style="width:${percent}%"></i></div><p>${progress.complete ? "필요한 정보를 모두 채웠어요." : `확인할 정보 ${progress.missing.length}개`}</p><div class="missing-list">${progress.missing.slice(0, 3).map(item).join("")}</div><details><summary>전체 현황 보기</summary>${progress.rows.map((f) => row(esc(f.label), badge(f.complete ? "완료" : owners[f.owner] + " 필요", f.complete ? "" : "warn"))).join("")}</details>`,
      "soft",
    );
  }
  function jobDetail(job, proposal = false) {
    return (
      box("<h3>하는 일</h3><p>" + esc(job.tasks) + "</p>") +
      jobConditions(job, proposal)
    );
  }
  function jobConditions(job, proposal = false) {
    return (
      box(
        row("근무지역", esc(job.region)) +
          (job.place ? row("근무장소", esc(job.place)) : "") +
          row(
            "요일·시간",
            job.days.join("·") + " " + job.time + " " + esc(job.hours),
          ) +
          row("보수", esc(job.pay)) +
          row("사업 유형", esc(job.program)) +
          (proposal ? "" : row("남은 인원", remaining(job) + "명")),
      ) +
      box(
        "<h3>근무조건</h3>" +
          Object.entries(job.conditions)
            .map(([key, v]) => row(esc(fieldByKey(key).label), esc(v)))
            .join("") +
          row("받을 수 있는 지원", esc(job.support)),
      )
    );
  }
  function historyValue(value) {
    return value && typeof value === "object"
      ? JSON.stringify(value)
      : displayValue(value);
  }
  function historyView(p, consentsOnly = false) {
    const rows = p.history
      .filter((h) => !consentsOnly || fieldByKey(h.key)?.type === "consent")
      .reverse();
    return `<details class="history"><summary>${consentsOnly ? "동의 변경 이력" : "변경·확인 이력"} (${rows.length})</summary>${rows.length ? rows.map((h) => `<p><small>${new Date(h.at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}</small><br>${esc(h.status || h.label || fieldByKey(h.key)?.label || h.key || "상태 변경")} · ${esc(h.note || (h.before !== undefined ? historyValue(h.before) + " → " : "") + historyValue(h.after))}${h.source ? "<br><small>" + esc(h.source) + "</small>" : ""}</p>`).join("") : "<p>기록이 없습니다.</p>"}</details>`;
  }

  // matching-ui
  function matchSteps(stage) {
    const steps = [
      ["setup", "대상 선택"],
      ["checked", "필수조건 판정"],
      ["result", "가배정·배치안 확인"],
      ["approved", "일괄 제안"],
      ["offered", "응답·다음 회차"],
    ];
    return (
      '<ol class="match-steps" aria-label="매칭 진행 단계">' +
      steps
        .map(
          ([key, label], i) =>
            `<li${key === stage ? ' class="active" aria-current="step"' : ""}><span>${i + 1}</span>${label}</li>`,
        )
        .join("") +
      "</ol>"
    );
  }
  function matchBadge(status) {
    return badge(
      MATCH_LABELS[status] || status,
      status === "FEASIBLE" ? "" : status === "REVIEW" ? "warn" : "",
    );
  }
  function matchJobName(id) {
    return state.jobs.find((j) => j.id === id)?.title || "미배정";
  }
  function matchDate(value) {
    return value
      ? new Date(value).toLocaleString("ko-KR", {
          timeZone: "Asia/Seoul",
          month: "long",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }) + " (한국 시간)"
      : "미정";
  }
  function matchStats(items) {
    return (
      '<div class="stats match-stats">' +
      items
        .map(
          ([label, value]) =>
            `<div class="stat"><small>${label}</small><strong>${esc(value)}</strong></div>`,
        )
        .join("") +
      "</div>"
    );
  }
  function matchingPolicy() {
    return '<details class="match-policy"><summary>배정 기준과 점수 안내</summary><p>공식 선발 점수별 배정 인원 → 전체 배정 인원 → 사전에 등록한 동점 순번 → 전체 적합도 순서로 계산합니다. 2회차부터는 적합도에 앞서 기존 가배정의 불필요한 변경을 줄입니다.</p><p>선발 점수는 기회의 우선순위이며, 적합도는 배치 가능한 조합을 비교하는 값입니다. 적합도는 취업 성공 확률이 아닙니다.</p><p>이 화면은 시연입니다. 적합도는 입력 내용으로 계산한 예시이며 AI·지도 경로 서비스는 연결되지 않았습니다. 가상 인물의 점수·동점 순번·경로는 예시입니다. 실제 사업의 선발·동점 규정은 별도로 적용해야 합니다.</p></details>';
  }
  function matchingScreen() {
    const f = matchingFlow(),
      d = state.drafts["ORG-07"] || {},
      stage = f.stage;
    const head =
      intro(
        "일괄 최적 매칭·결과",
        f.round + "회차 · 공식 선발을 마친 인력의 배치안을 만듭니다.",
      ) + matchSteps(stage);
    if (stage === "setup")
      return (
        head +
        notice(
          "수락 대기·확정 배정은 유지합니다. 배치 가능으로 판정한 조합만 전체 가배정에 사용합니다.",
        ) +
        `<div class="split"><section>` +
        box(
          "<h3>대상 시니어</h3>" +
            visibleProfiles()
              .map((p) =>
                p.agency.selection === "선발" &&
                !activeProposal(p.id) &&
                !p.agency.matchPaused
                  ? check(
                      esc(p.values.name) +
                        " · 선발 " +
                        (selectionScore(p) ?? "미등록") +
                        "점 · 동점 순번 " +
                        (tieOrder(p) ?? "미등록"),
                      "match-senior-" + p.id,
                      !state.matchSelection.length ||
                        state.matchSelection.includes(p.id),
                    )
                  : row(
                      esc(p.values.name),
                      badge(
                        activeProposal(p.id)
                          ? assignmentStatus(p.id)
                          : p.agency.matchPaused
                            ? "배정 보류"
                            : "미선발",
                      ),
                    ),
              )
              .join(""),
        ) +
        "</section><section>" +
        box(
          "<h3>잔여 정원이 있는 일자리</h3>" +
            (selectedJobs()
              .map((j) =>
                check(
                  esc(j.title) + " · " + remaining(j) + "명",
                  "match-job-" + j.id,
                  true,
                ),
              )
              .join("") || "<p>잔여 정원이 없습니다.</p>"),
        ) +
        "</section></div>" +
        matchingPolicy() +
        actions(
          action("필수조건 검사", "runMatch", "primary"),
          go("선발 정보 관리", "ORG-02"),
        )
      );
    if (stage === "offered") {
      const proposals = state.proposals.filter((p) =>
          f.proposalIds.includes(p.id),
        ),
        expired = Date.now() >= new Date(f.deadline).getTime();
      return (
        head +
        matchStats(
          ["수락 대기", "배정 확정", "거절"].map((status) => [
            status,
            proposals.filter((p) => p.status === status).length + "명",
          ]),
        ) +
        notice(
          "응답 기한: " +
            esc(matchDate(f.deadline)) +
            ". 미응답을 자동으로 거절 처리하지 않습니다. 수락 대기 정원도 계속 확보합니다.",
        ) +
        table(
          ["시니어", "제안 일자리", "응답", "응답 내용"],
          proposals.map((p) => [
            esc(state.profiles[p.seniorId]?.values.name),
            esc(p.jobSnapshot.title),
            badge(p.status),
            esc(
              p.status === "수락 대기"
                ? "응답을 기다리고 있습니다."
                : p.history.at(-1)?.note || "본인 수락",
            ),
          ]),
        ) +
        box(
          "<h3>다음 회차 재배정</h3><p>미배정자와 거절한 인력, 잔여 정원을 대상으로 새 배치안을 만듭니다. 거절했던 조합은 제외하며 수락 대기·확정 배정은 보호합니다.</p>" +
            (expired
              ? action("다음 회차 시작", "nextMatchRound", "primary")
              : '<p class="muted">응답 기한이 지나면 다음 회차를 시작할 수 있습니다.</p>'),
        ) +
        matchingPolicy()
      );
    }
    const stale = matchingIsStale();
    const counts = ["FEASIBLE", "REVIEW", "INFEASIBLE"].map((status) => [
      MATCH_LABELS[status] + " 조합",
      f.candidates.filter((c) => c.status === status).length + "건",
    ]);
    const pairs = table(
      ["시니어 → 일자리", "필수조건 판정", "판정 근거", "확인"],
      f.candidates.map((c) => [
        esc(state.profiles[c.seniorId]?.values.name) +
          " → " +
          esc(matchJobName(c.jobId)),
        matchBadge(c.status),
        esc(
          (c.status === "INFEASIBLE"
            ? c.blocked
            : c.status === "REVIEW"
              ? c.pending
              : c.reasons
          ).join(" · "),
        ),
        action("조건·추천 상세", "candidate:" + c.seniorId + ":" + c.jobId),
      ]),
    );
    const changed = stale
      ? notice(
          "프로필·일자리·응답 정보가 변경됐습니다. 전체 재계산 후 배치안을 다시 확인해 주세요.",
          "warn",
        ) + action("최신 정보로 전체 재계산", "recomputeMatch", "primary")
      : "";
    if (stage === "checked")
      return (
        head +
        changed +
        matchStats(counts) +
        notice(
          "확인 필요는 배치 불가와 다릅니다. 빠진 정보·통근 경로를 보완한 뒤 다시 계산할 수 있습니다.",
        ) +
        pairs +
        matchingPolicy() +
        actions(
          action("전체 최적 가배정 계산", "optimizeMatch", "primary"),
          action("대상 다시 선택", "resetMatch"),
        )
      );
    const assigned = state.matchResults.filter((r) => r.jobId),
      confirmed = assigned.filter(
        (r) => f.decisions[r.seniorId] === "확인 완료",
      ),
      last = f.runs.at(-1),
      previous = f.runs.at(-2);
    let comparison = "";
    if (previous)
      comparison = box(
        "<h3>직전 계산과 비교</h3>" +
          row(
            "가배정 인원",
            previous.assigned + "명 → " + last.assigned + "명",
          ) +
          row("적합도 합계 (예시)", previous.fit + " → " + last.fit) +
          row("변경된 배치", f.changes.length + "건") +
          (f.changes.length
            ? table(
                ["시니어", "이전", "현재"],
                f.changes.map((c) => [
                  esc(state.profiles[c.seniorId]?.values.name),
                  esc(matchJobName(c.before)),
                  esc(matchJobName(c.after)),
                ]),
              )
            : "<p>가배정 변경이 없습니다.</p>"),
      );
    const results = table(
      [
        "시니어 / 공식 순위",
        "가배정 일자리",
        "적합도 (예시)",
        "배치안 상태",
        "상세",
      ],
      state.matchResults.map((r) => {
        const p = state.profiles[r.seniorId];
        return [
          esc(p?.values.name) +
            "<br><small>선발 " +
            (selectionScore(p) ?? "미등록") +
            "점 · 동점 " +
            (tieOrder(p) ?? "미등록") +
            "순번</small>",
          esc(matchJobName(r.jobId)) +
            (r.reason ? '<p class="muted">' + esc(r.reason) + "</p>" : ""),
          r.score === null ? "미평가" : r.score + " / 100",
          badge(
            r.jobId
              ? f.decisions[r.seniorId] || "미확인"
              : r.status === "REVIEW"
                ? "추가 확인"
                : "미배정",
            r.jobId && !f.decisions[r.seniorId] ? "warn" : "",
          ),
          r.jobId
            ? action("추천 상세", "candidate:" + r.seniorId + ":" + r.jobId)
            : action("후보 확인", "recommend:" + r.seniorId),
        ];
      }),
    );
    const controls =
      stage === "approved"
        ? box(
            "<h3>배치안 승인 완료 · 일괄 제안</h3><p>" +
              assigned.length +
              "명에게 근무조건과 통근 안내를 전달합니다. 전송 시 정원을 확보하고 본인이 수락하면 확정됩니다.</p>" +
              field(
                "응답 기한 (한국 시간)",
                "match-deadline",
                d["match-deadline"] || "",
                "datetime-local",
              ) +
              area(
                "제안에 함께 전달할 안내 (선택)",
                "match-note",
                d["match-note"] || "",
              ) +
              action(
                assigned.length + "명에게 일괄 제안 보내기",
                "sendMatchOffers",
                "primary",
              ),
          )
        : box(
            "<h3>전체 배치안 확인</h3><p>추천 상세에서 각 배치안을 확인해 주세요. 제외하거나 조건을 바꾸면 전체를 다시 계산하며, 이전 확인은 초기화됩니다.</p>" +
              row(
                "배치안 확인",
                confirmed.length + " / " + assigned.length + "명",
              ) +
              action("전체 배치안 승인", "approveMatch", "primary"),
          );
    return (
      head +
      changed +
      matchStats([
        ["가배정", assigned.length + "명"],
        ["미배정", state.matchResults.length - assigned.length + "명"],
        ["배치안 확인", confirmed.length + " / " + assigned.length],
      ]) +
      results +
      comparison +
      (stale ? "" : controls) +
      '<details class="match-candidates"><summary>전체 후보 조합과 미배정 사유</summary>' +
      matchStats(counts) +
      pairs +
      "</details>" +
      matchingExclusions() +
      matchingPolicy() +
      actions(
        action("전체 재계산", "recomputeMatch"),
        action("대상 다시 선택", "resetMatch"),
      )
    );
  }
  function matchingExclusions() {
    const f = matchingFlow();

    return !f.exclusions.length
      ? ""
      : '<details class="match-candidates"><summary>제외한 조합 ' +
          f.exclusions.length +
          "건</summary>" +
          table(
            ["조합", "사유", "변경"],
            f.exclusions.map((e, i) => [
              esc(state.profiles[e.seniorId]?.values.name) +
                " → " +
                esc(matchJobName(e.jobId)),
              esc(e.category + " · " + e.reason),
              action("제외 해제·재계산", "restoreMatch:" + i),
            ]),
          ) +
          "</details>";
  }
  function recommendation() {
    const f = matchingFlow(),
      p = currentProfile(),
      r = state.matchResults.find((r) => r.seniorId === p.id),
      job = state.jobs.find(
        (j) => j.id === (state.selectedMatchJob || r?.jobId),
      ),
      options = f.candidates.filter((c) => c.seniorId === p.id);
    if (!job)
      return (
        intro(
          esc(p.values.name) + " · 후보 조합",
          "배치 가능한 일자리와 확인할 조건을 살펴봅니다.",
        ) +
        (options.length
          ? table(
              ["일자리", "필수조건", "사유", "상세"],
              options.map((c) => [
                esc(matchJobName(c.jobId)),
                matchBadge(c.status),
                esc(
                  [...c.blocked, ...c.pending].join(" · ") ||
                    "잔여 정원·공식 우선순위로 비교",
                ),
                action("상세", "candidate:" + p.id + ":" + c.jobId),
              ]),
            )
          : notice(
              "일괄 매칭에서 대상과 일자리를 선택한 뒤 필수조건을 검사해 주세요.",
            )) +
        go("일괄 매칭으로", "ORG-07")
      );
    const c = evaluateMatch(p, job),
      d = state.drafts["ORG-08"] || {},
      active = activeProposal(p.id),
      editable =
        ["checked", "result", "approved"].includes(f.stage) &&
        f.ids.includes(p.id) &&
        f.jobIds.includes(job.id) &&
        !active;
    const route = c.commute.route,
      held = (f.holds || []).find(
        (h) => h.seniorId === p.id && h.jobId === job.id,
      );
    const scores = box(
      "<h3>공식 선발과 적합도</h3>" +
        row("공식 선발 점수", String(selectionScore(p) ?? "미등록")) +
        row("사전 등록 동점 순번", String(tieOrder(p) ?? "미등록")) +
        row("적합도 (예시)", c.score === null ? "미평가" : c.score + " / 100") +
        table(
          ["구성", "기준 가중치", "점수"],
          FIT_PARTS.map(([key, label, weight]) => [
            label,
            Math.round(weight * 100) + "%",
            c.components[key] === null || c.components[key] === undefined
              ? "미평가"
              : c.components[key] + " / 100",
          ]),
        ) +
        '<p class="muted">' +
        (c.status !== "FEASIBLE"
          ? "배치 가능한 조합에만 적합도를 계산합니다."
          : c.partial
            ? "빠진 항목은 0점 처리하지 않고 확인된 항목의 가중치를 다시 나눠 계산한 임시 점수입니다."
            : "배치 가능한 조합 사이의 상대적 적합도입니다.") +
        "</p>",
    );
    const reasons = box(
      "<h3>추천 근거</h3>" +
        c.reasons.map((t) => "<p>" + esc(t) + "</p>").join("") +
        (c.evidence.length
          ? "<p>경험·수행 업무의 공통 표현: " +
            esc(c.evidence.join(" · ")) +
            "</p>"
          : "<p>시연 점수는 입력 문구의 겹침과 선호·통근조건을 사용합니다. 실제 경력의 의미를 분석한 AI 결과는 아닙니다.</p>") +
        row(
          "본인 관심",
          p.id === SELF_ID && state.interests[job.id]
            ? "관심 등록"
            : "등록 없음",
        ),
    );
    const commute = box(
      "<h3>통근 경로</h3>" +
        row("출발지", esc(p.values.address || "미입력")) +
        row("근무지", esc(job.place || "상세 주소 미입력")) +
        (route
          ? row(
              "교통수단·예상시간",
              esc(route.mode) + " · " + route.minutes + "분",
            ) +
            row("연속 보행", route.walkMinutes + "분") +
            row(
              "계단 / 경사로",
              (route.stairs === true
                ? "있음"
                : route.stairs === false
                  ? "없음"
                  : "미확인") +
                " / " +
                (route.slope === true
                  ? "있음"
                  : route.slope === false
                    ? "없음"
                    : "미확인"),
            ) +
            row("경로 출처", esc(route.source || "미등록"))
          : "<p>확인된 경로가 없습니다. 지역이 같다는 이유만으로 통근 가능 처리하지 않습니다.</p>") +
        row("본인 허용 통근시간", esc(p.values.commute || "미입력")) +
        matchBadge(c.commute.status),
    );
    let controls = "";
    if (editable) {
      if (
        r?.jobId === job.id &&
        c.status === "FEASIBLE" &&
        f.stage !== "checked"
      )
        controls += box(
          "<h3>이 배치안 확인</h3><p>필수조건과 추천 근거를 확인한 후 전체 배치안에 반영합니다.</p>" +
            action(
              f.decisions[p.id] === "확인 완료"
                ? "배치안 확인 완료"
                : "이 배치안 확인 완료",
              "confirmMatch",
              "primary",
            ),
        );
      controls += box(
        "<h3>조합 제외·추가 확인</h3>" +
          select(
            "처리 사유",
            "match-reason-category",
            [
              "선택해 주세요",
              "통근 경로",
              "근무 일정",
              "직무 수행조건",
              "지원 환경",
              "참여 의사",
              "기타",
            ],
            d["match-reason-category"],
          ) +
          area("구체적인 사유", "match-reason", d["match-reason"] || "") +
          actions(
            action("이 조합 제외·전체 재계산", "excludeMatch"),
            held
              ? action("추가 정보 반영 완료·재계산", "resolveMatchInfo")
              : action("추가 확인 필요·전체 재계산", "holdMatch"),
          ) +
          '<p class="muted">특정 인재를 다른 자리로 강제 배정하지 않고, 조건을 반영해 전체 최적안을 다시 구합니다.</p>',
      );
      controls +=
        '<details class="match-candidates"><summary>통근 경로 자료 입력·변경</summary><p>지도 서비스 대신 확인한 경로를 직접 기록합니다. 가상 예시를 입력하면 출처에 표시해 주세요.</p><div class="fields">' +
        select(
          "교통수단",
          "route-mode",
          ["선택해 주세요", ...(fieldByKey("transport")?.options || [])],
          d["route-mode"] || route?.mode,
        ) +
        field(
          "총 이동시간 (분)",
          "route-minutes",
          d["route-minutes"] ?? route?.minutes ?? "",
          "number",
        ) +
        field(
          "최장 연속 보행시간 (분)",
          "route-walking",
          d["route-walking"] ?? route?.walkMinutes ?? "",
          "number",
        ) +
        select(
          "계단 포함",
          "route-stairs",
          ["미확인", "없음", "있음"],
          d["route-stairs"] ||
            (route?.stairs === true
              ? "있음"
              : route?.stairs === false
                ? "없음"
                : "미확인"),
        ) +
        select(
          "경사로 포함",
          "route-slope",
          ["미확인", "없음", "있음"],
          d["route-slope"] ||
            (route?.slope === true
              ? "있음"
              : route?.slope === false
                ? "없음"
                : "미확인"),
        ) +
        "</div>" +
        field(
          "경로 출처·확인 내용",
          "route-source",
          d["route-source"] || route?.source || "",
        ) +
        check(
          "본인이 기재한 통근 제약을 반영한 경로입니다",
          "route-constraints",
          d["route-constraints"] ?? route?.constraintsAddressed ?? false,
        ) +
        action("경로 저장·전체 재계산", "saveMatchRoute") +
        "</details>";
    }
    return (
      intro(
        esc(p.values.name) + " → " + esc(job.title),
        "필수조건 판정과 추천 근거를 확인합니다.",
      ) +
      matchBadge(c.status) +
      (active
        ? notice("현재 " + active.status + "인 제안은 보호됩니다.")
        : matchingIsStale()
          ? notice("정보가 변경됐습니다. 전체 재계산이 필요합니다.", "warn")
          : "") +
      table(
        ["필수조건", "판정", "근거"],
        c.conditions.map((x) => [
          esc(x.label),
          matchBadge(x.status),
          esc(x.detail),
        ]),
      ) +
      `<div class="split"><section>${scores}</section><section>${reasons}${commute}</section></div>` +
      controls +
      matchingPolicy() +
      actions(
        action("시니어 정보", "senior:" + p.id),
        action("일자리 조건", "orgjob:" + job.id),
        go("전체 배치안으로", "ORG-07", "primary"),
      )
    );
  }
  function handleMatching(name, d) {
    const f = matchingFlow();

    const persist = (before) => {
      if (save()) return true;
      state = before;
      render();
      toast(
        "저장하지 못했습니다. 변경 전 상태를 유지합니다. 다시 시도해 주세요.",
      );
      return false;
    };
    if (name.startsWith("candidate:")) {
      const [, seniorId, jobId] = name.split(":");
      state.selectedSenior = seniorId;
      state.selectedMatchJob = jobId;
      state.drafts["ORG-08"] = {};
      navigate("ORG-08", true);
      return true;
    }
    if (name.startsWith("restoreMatch:")) {
      if (f.stage === "offered") {
        toast("전달한 제안은 다음 회차에서 변경해 주세요.");
        return true;
      }
      const i = Number(name.split(":")[1]);
      if (Number.isInteger(i) && f.exclusions[i]) {
        const before = clone(state);
        f.exclusions.splice(i, 1);
        const error = recomputeMatching("조합 제외 해제");
        if (!persist(before)) return true;
        render();
        if (error) toast(error);
      }
      return true;
    }
    const names = [
      "runMatch",
      "optimizeMatch",
      "recomputeMatch",
      "resetMatch",
      "confirmMatch",
      "approveMatch",
      "sendMatchOffers",
      "nextMatchRound",
      "excludeMatch",
      "holdMatch",
      "resolveMatchInfo",
      "saveMatchRoute",
      "adjustMatch",
      "sendProposal",
      "saveMatch",
    ];
    if (!names.includes(name)) return false;
    if (f.stage === "offered" && name !== "nextMatchRound") {
      toast(
        "전달한 제안은 보호됩니다. 응답 기간 종료 후 다음 회차를 시작해 주세요.",
      );
      return true;
    }
    const before = clone(state);
    let error = "";
    if (name === "runMatch") {
      const ids = Object.keys(d)
          .filter((k) => k.startsWith("match-senior-") && d[k])
          .map((k) => k.slice(13)),
        jobs = Object.keys(d)
          .filter((k) => k.startsWith("match-job-") && d[k])
          .map((k) => k.slice(10));
      if (!ids.length || !jobs.length)
        error = "시니어와 일자리를 각각 선택해 주세요.";
      else prepareMatching(ids, jobs);
    } else if (name === "optimizeMatch") error = computeMatching();
    else if (name === "recomputeMatch")
      error = recomputeMatching("조건 변경·전체 재계산");
    else if (name === "resetMatch") {
      f.stage = "setup";
      f.decisions = {};
      state.match = "setup";
      state.drafts["ORG-07"] = {};
    } else if (name === "approveMatch") error = approveMatching();
    else if (name === "sendMatchOffers")
      error = sendMatchingOffers(d["match-deadline"], d["match-note"]);
    else if (name === "nextMatchRound") error = nextMatchingRound();
    else if (["adjustMatch", "sendProposal"].includes(name))
      error = "전체 배치안을 확인·승인한 뒤 일괄 제안해 주세요.";
    else if (name === "saveMatch") toast("배치안은 자동으로 저장됩니다.");
    else {
      const p = currentProfile(),
        jobId =
          state.selectedMatchJob ||
          state.matchResults.find((r) => r.seniorId === p.id)?.jobId,
        job = state.jobs.find((j) => j.id === jobId);
      if (
        !job ||
        !f.ids.includes(p.id) ||
        !f.jobIds.includes(jobId) ||
        !["checked", "result", "approved"].includes(f.stage)
      )
        error = "필수조건 검사 후 후보 조합을 선택해 주세요.";
      else if (activeProposal(p.id))
        error = "수락 대기·확정 배정은 변경할 수 없습니다.";
      else if (name === "confirmMatch") {
        error = matchingReady();
        if (
          !error &&
          (!state.matchResults.some(
            (r) => r.seniorId === p.id && r.jobId === jobId,
          ) ||
            evaluateMatch(p, job).status !== "FEASIBLE")
        )
          error = "현재 배치 가능한 가배정만 확인할 수 있습니다.";
        if (!error) {
          f.decisions[p.id] = "확인 완료";
          state.drafts["ORG-08"] = {};
          if (!persist(before)) return true;
          navigate("ORG-07", true);
          return true;
        }
      } else if (name === "saveMatchRoute") {
        const mode = d["route-mode"],
          minutes = Number(d["route-minutes"]),
          walkMinutes = Number(d["route-walking"]);
        if (
          !fieldByKey("transport").options.includes(mode) ||
          !String(d["route-minutes"] ?? "").trim() ||
          !String(d["route-walking"] ?? "").trim() ||
          !Number.isFinite(minutes) ||
          minutes <= 0 ||
          !Number.isFinite(walkMinutes) ||
          walkMinutes < 0 ||
          walkMinutes > minutes ||
          !d["route-source"]?.trim()
        )
          error = "교통수단·이동시간·보행시간과 경로 출처를 입력해 주세요.";
        else {
          p.commuteEstimates ||= {};
          p.commuteEstimates[jobId] = [
            {
              mode,
              minutes,
              walkMinutes,
              stairs:
                d["route-stairs"] === "미확인"
                  ? null
                  : d["route-stairs"] === "있음",
              slope:
                d["route-slope"] === "미확인"
                  ? null
                  : d["route-slope"] === "있음",
              source: d["route-source"].trim(),
              constraintsAddressed: !!d["route-constraints"],
              at: timestamp(),
              context: commuteContext(p, job),
            },
          ];
          error = recomputeMatching("통근 경로 변경");
          state.drafts["ORG-08"] = {};
        }
      } else {
        if (
          !d["match-reason"]?.trim() ||
          ![
            "통근 경로",
            "근무 일정",
            "직무 수행조건",
            "지원 환경",
            "참여 의사",
            "기타",
          ].includes(d["match-reason-category"])
        )
          error = "사유 유형과 구체적인 내용을 입력해 주세요.";
        else {
          const record = {
            seniorId: p.id,
            jobId,
            category: d["match-reason-category"],
            reason: d["match-reason"].trim(),
            at: timestamp(),
          };
          f.holds ||= [];
          if (name === "resolveMatchInfo") {
            f.holds = f.holds.filter(
              (h) => h.seniorId !== p.id || h.jobId !== jobId,
            );
            f.infoHistory ||= [];
            f.infoHistory.push(record);
          } else {
            const list = name === "excludeMatch" ? f.exclusions : f.holds;
            const existing = list.findIndex(
              (e) => e.seniorId === p.id && e.jobId === jobId,
            );
            if (existing >= 0) list[existing] = record;
            else list.push(record);
          }
          error = recomputeMatching(
            name === "excludeMatch"
              ? "기관 배치 제외"
              : name === "holdMatch"
                ? "추가 정보 확인 대기"
                : "추가 정보 반영",
          );
          state.drafts["ORG-08"] = {};
          if (!error) {
            if (!persist(before)) return true;
            navigate("ORG-07", true);
            return true;
          }
        }
      }
    }
    if (!persist(before)) return true;
    render();
    if (error) toast(error);
    else if (name === "sendMatchOffers")
      toast("전체 배치안을 전달하고 정원을 확보했습니다.");
    return true;
  }

  // agency
  function visibleProfiles() {
    return Object.values(state.profiles).filter((p) => p.values.name);
  }
  function agencyStats() {
    return [
      [
        "배정 확정",
        state.proposals.filter((p) => p.status === "배정 확정").length,
      ],
      [
        "수락 대기",
        state.proposals.filter((p) => p.status === "수락 대기").length,
      ],
      ["미배정", visibleProfiles().filter((p) => !activeProposal(p.id)).length],
      ["남은 정원", state.jobs.reduce((n, j) => n + remaining(j), 0)],
    ]
      .map(
        ([l, n]) =>
          `<div class="stat"><small>${l}</small><strong>${n}</strong></div>`,
      )
      .join("");
  }
  function agencyDashboard() {
    return (
      intro("오늘 확인할 업무", "대전중구시니어클럽") +
      `<div class="stats">${agencyStats()}</div><div class="split"><section>` +
      box(
        "<h3>일괄 매칭과 배정 제안</h3><p>선발된 인력과 확보된 일자리의 조건을 비교해 제안하고, 시니어가 수락하면 배정이 확정됩니다.</p>" +
          go("매칭 시작하기", "ORG-07", "primary"),
        "soft",
      ) +
      box(
        "<h3>배정 진행 현황</h3>" +
          state.proposals
            .slice(-4)
            .map((p) =>
              row(
                esc(state.profiles[p.seniorId]?.values.name),
                badge(p.status),
              ),
            )
            .join("") +
          go("인력풀에서 확인", "ORG-02"),
      ) +
      "</section><section>" +
      box(
        "<h3>민간 수요처 문의</h3><p>접수된 문의와 처리 현황을 확인합니다.</p>" +
          inquirySummary(true) +
          action("전체 문의 관리", "inquiries:전체"),
      ) +
      "</section></div>"
    );
  }
  function agencyList() {
    const d = state.drafts["ORG-02"] || {};
    const list = visibleProfiles().filter(
      (p) =>
        (p.values.name + " " + p.values.tasks).includes(
          d["senior-query"] || "",
        ) &&
        (!d.selection ||
          d.selection === "전체" ||
          p.agency.selection === d.selection) &&
        (!d.assignmentStatus ||
          d.assignmentStatus === "전체" ||
          assignmentStatus(p.id) === d.assignmentStatus) &&
        (!d.profileStatus ||
          d.profileStatus === "전체" ||
          (d.profileStatus === "작성 완료"
            ? personalProgress(p).complete
            : !personalProgress(p).complete)),
    );
    return (
      intro(
        "시니어 인력풀",
        "프로필 작성·공식 선발·배정 상태를 구분해 관리합니다.",
      ) +
      `<div class="fields">${field("이름·경력 검색", "senior-query", d["senior-query"] || "")}${select("공식 선발 상태", "selection", ["전체", "선발", "심사", "대기", "탈락"], d.selection)}${select("프로필 작성 상태", "profileStatus", ["전체", "작성 완료", "작성 중"], d.profileStatus)}${select("배정 상태", "assignmentStatus", ["전체", "배정 확정", "수락 대기", "미배정"], d.assignmentStatus)}</div>` +
      action("조건으로 조회", "searchSeniors") +
      (state.scenario === "empty" || !list.length
        ? '<div class="empty">검색 결과가 없습니다.</div>'
        : table(
            [
              "재매칭 선택",
              "시니어",
              "경험·희망",
              "공식 선발",
              "프로필 작성",
              "배정 상태",
              "상세",
            ],
            list.map((p) => [
              activeProposal(p.id)
                ? "—"
                : check(
                    "선택",
                    "rematch-" + p.id,
                    state.matchSelection.includes(p.id),
                  ),
              esc(p.values.name),
              esc(p.values.role || p.values.tasks || "작성 중"),
              p.agency.selection,
              badge(
                personalProgress(p).complete ? "작성 완료" : "작성 중",
                personalProgress(p).complete ? "" : "warn",
              ),
              badge(assignmentStatus(p.id)),
              action("열람", "senior:" + p.id),
            ]),
          )) +
      actions(
        action("선택한 미배정 인력 재매칭", "chooseRematch", "primary"),
        go("일괄 매칭", "ORG-07"),
      )
    );
  }
  function agencyProfile() {
    const p = currentProfile(),
      v = p.values;
    let body = "";
    if (state.orgTab === "업무 프로필")
      body =
        box(
          "<h3>경력·경험·희망조건</h3>" +
            [
              "name",
              "role",
              "tasks",
              "story",
              "skills",
              "regions",
              "days",
              "times",
              "preferred",
              "avoided",
            ]
              .map((k) =>
                row(
                  esc(fieldByKey(k).label),
                  esc(displayValue(v[k]) || "미입력"),
                ),
              )
              .join(""),
        ) + progressCard(p, false);
    else if (state.orgTab === "수행조건")
      body = table(
        ["수행조건", "본인 응답"],
        PROFILE_FIELDS.filter(
          (f) => f.group === "가능한 작업" && nonempty(v[f.key]),
        ).map((f) => [esc(f.label), esc(displayValue(v[f.key]))]),
      );
    else if (state.orgTab === "행정·선발")
      body =
        select(
          "현재 신청 상태",
          "application-status",
          ["미신청", "접수", "심사", "선발", "대기", "탈락"],
          p.agency.applicationStatus || "미신청",
        ) +
        select(
          "공식 참여 자격",
          "eligibility",
          ["확인 필요", "충족", "미충족"],
          p.agency.eligibility,
        ) +
        select(
          "공식 선발 결과",
          "official-status",
          ["미확인", "선발", "대기", "탈락"],
          p.agency.selection,
        ) +
        box(
          "<h3>배정 우선순위</h3><p>공식 선발 결과의 점수와 사전에 정한 동점 순번을 기록합니다. 적합도 점수와는 별개입니다.</p>" +
            field(
              "공식 선발 점수",
              "selection-score",
              p.agency.selectionScore ?? "",
              "number",
            ) +
            field(
              "동점 처리 순번 (1부터)",
              "tie-rank",
              p.agency.tieRank ?? "",
              "number",
            ),
        ) +
        `<div class="fields">${ADMIN_FIELDS.map((label, i) => field(label + " (해당 시)", "admin-" + i, p.agency.details[i] || "")).join("")}</div>`;
    else if (state.orgTab === "제출서류·출처")
      body =
        table(
          ["정보", "출처", "본인 확인"],
          Object.entries(p.meta)
            .sort(([a], [b]) =>
              a === "privacy" ? 1 : b === "privacy" ? -1 : 0,
            )
            .map(([k, m]) => [
              esc(fieldByKey(k)?.label || k),
              esc(m.source),
              esc(m.selfStatus),
            ]),
        ) +
        box(
          "<h3>제출서류</h3>" +
            p.documents
              .map((doc) =>
                row(esc(doc.type) + " · " + esc(doc.name), badge(doc.status)),
              )
              .join("") +
            (p.documents.length ? "" : "<p>제출한 서류가 없습니다.</p>"),
        ) +
        historyView(p);
    else body = proposalHistory(p.id);
    return (
      intro(
        esc(v.name || "작성 중인 시니어") + " · 상세",
        p.id + " · 본인 프로필과 연결된 정보",
      ) +
      tabs(
        "orgTab",
        ["업무 프로필", "수행조건", "행정·선발", "제출서류·출처", "배정 이력"],
        state.orgTab,
      ) +
      (profilePreview
        ? notice("미완료 화면 예시입니다. 실제 프로필은 변경되지 않습니다.")
        : "") +
      body +
      (state.orgTab === "업무 프로필"
        ? actions(
            action(
              profilePreview
                ? "실제 프로필로 돌아가기"
                : "미완료 화면 예시 보기",
              profilePreview ? "closeProfilePreview" : "previewIncomplete",
              "quiet",
            ),
          )
        : "") +
      actions(
        ...(state.orgTab === "행정·선발" && !profilePreview
          ? [action("행정·선발 정보 저장", "saveAdministration", "primary")]
          : []),
        go("인력풀로", "ORG-02", "quiet"),
      )
    );
  }
  function proposalHistory(id) {
    const rows = state.proposals.filter((p) => p.seniorId === id);
    return box(
      "<h3>제안·응답 이력</h3>" +
        (!rows.length
          ? "<p>아직 배정 제안이 없습니다.</p>"
          : rows
              .map(
                (p) =>
                  `<h3>${esc(p.jobSnapshot.title)}</h3>` +
                  badge(p.status) +
                  historyView({ history: p.history }),
              )
              .join("")),
    );
  }
  function agencyJobs() {
    const d = state.drafts["ORG-04"] || {};
    const jobs = state.jobs.filter((j) =>
      (j.title + j.tasks).includes(d["org-job-query"] || ""),
    );
    return (
      intro("일자리풀", "수락 대기 중인 제안도 정원을 확보합니다.") +
      actions(action("새 일자리 등록", "newJob", "primary")) +
      field("일자리·업무 검색", "org-job-query", d["org-job-query"] || "") +
      action("일자리 조회", "searchOrgJobs") +
      (state.scenario === "empty" || !jobs.length
        ? '<div class="empty">일자리가 없습니다.</div>'
        : table(
            [
              "일자리",
              "시간",
              "정원",
              "기배치",
              "수락 대기",
              "확정",
              "남은 인원",
              "상세",
            ],
            jobs.map((j) => [
              esc(j.title),
              j.days.join("·") + " " + j.time,
              j.capacity,
              j.occupied,
              state.proposals.filter(
                (p) => p.jobId === j.id && p.status === "수락 대기",
              ).length,
              state.proposals.filter(
                (p) => p.jobId === j.id && p.status === "배정 확정",
              ).length,
              remaining(j),
              action("열람", "orgjob:" + j.id),
            ]),
          )) +
      go("일괄 매칭", "ORG-07")
    );
  }
  function jobEditor() {
    const job = state.jobs.find((j) => j.id === state.editJob) || {
      title: "",
      program: PROGRAMS[0],
      region: "대전 중구",
      days: [],
      time: "오전",
      hours: "",
      pay: "",
      capacity: 1,
      occupied: 0,
      tasks: "",
      conditions: {},
      preferred: "",
      support: "",
    };
    return (
      intro(
        state.editJob ? "일자리 수정" : "새 일자리 등록",
        "공식 자격·직무 필수조건·선호조건을 구분합니다.",
      ) +
      `<div class="fields">${field("일자리명", "job-title", job.title)}${select("모집 상태", "job-status", ["모집 중", "모집 종료"], job.status === "CLOSED" ? "모집 종료" : "모집 중")}${field("근무지·상세 주소 (통근 판정에 필요)", "job-place", job.place || "")}${select("사업 유형", "job-program", PROGRAMS, job.program)}${select("근무지역", "job-region", fieldByKey("regions").options, job.region)}${select("근무 시간대", "job-time", ["오전", "오후", "저녁"], job.time)}${field("상세 시간", "job-hours", job.hours)}${field("총 정원", "capacity", job.capacity, "number")}${field("기배치 인원", "occupied", job.occupied, "number")}</div>` +
      `<fieldset class="choice-field"><legend>근무 요일</legend><div class="chips">${DAYS.map((day) => `<label><input type="checkbox" name="job-days" value="${day}" data-multi ${job.days.includes(day) ? "checked" : ""}>${day}</label>`).join("")}</div></fieldset>` +
      area("구체적인 수행 작업", "job-tasks", job.tasks) +
      box(
        "<h3>직무 필수조건</h3><p>시니어 프로필의 같은 항목과 비교합니다. 대인 응대·협업 경험의 유무만으로는 배치 불가 처리하지 않습니다.</p>" +
          JOB_CONDITION_KEYS.map((key) =>
            select(
              fieldByKey(key).label,
              "condition-" + key,
              ["요구하지 않음", ...fieldByKey(key).options],
              job.conditions[key] || "요구하지 않음",
            ),
          ).join(""),
      ) +
      select(
        "선호 작업·경험",
        "job-preferred",
        [
          "상관없음",
          ...fieldByKey("preferred").options.filter((x) => x !== "상관없음"),
        ],
        job.preferred,
      ) +
      area("제공 가능한 지원·업무 조정", "job-support", job.support) +
      field("활동비·보수 안내", "job-pay", job.pay) +
      actions(
        action("일자리 저장", "saveJob", "primary"),
        action("임시저장", "draftJob"),
        go("목록", "ORG-04", "quiet"),
      )
    );
  }
  function selectedJobs() {
    return state.jobs.filter((j) => remaining(j) > 0 && j.status !== "CLOSED");
  }
  function agencyContent(id) {
    switch (id) {
      case "ORG-01":
        return agencyDashboard();
      case "ORG-02":
        return agencyList();
      case "ORG-03":
        return agencyProfile();
      case "ORG-04":
        return agencyJobs();
      case "ORG-05":
        return jobEditor();
      case "ORG-06": {
        const j =
          state.jobs.find((j) => j.id === state.selectedJob) || state.jobs[0];
        return (
          intro(esc(j.title), "일자리 요구조건과 배정 가능 인원") +
          jobDetail(j) +
          actions(
            action("요구조건 수정", "editJob"),
            go("일괄 매칭", "ORG-07", "primary"),
            go("목록", "ORG-04"),
          )
        );
      }
      case "ORG-07":
        return matchingScreen();
      case "ORG-08":
        return recommendation();
    }
  }
  function handleAgency(name, d) {
    if (name === "previewIncomplete") {
      profilePreview = true;
      navigate("ORG-03", true);
      return true;
    }
    if (name === "closeProfilePreview") {
      profilePreview = false;
      navigate("ORG-03", true);
      return true;
    }
    if (handleMatching(name, d)) return true;
    if (name.startsWith("senior:") || name.startsWith("recommend:")) {
      profilePreview = false;
      if (name.startsWith("senior:")) state.orgTab = "업무 프로필";
      state.selectedSenior = name.split(":")[1];
      state.selectedMatchJob = null;
      state.drafts["ORG-03"] = {};
      state.drafts["ORG-08"] = {};
      navigate(name.startsWith("senior:") ? "ORG-03" : "ORG-08");
      return true;
    }
    if (name.startsWith("orgjob:")) {
      state.selectedJob = name.slice(7);
      navigate("ORG-06");
      return true;
    }
    switch (name) {
      case "searchSeniors":
      case "searchOrgJobs":
        render();
        break;
      case "chooseRematch":
        if (matchingFlow().stage === "offered") {
          navigate("ORG-07");
          break;
        }
        matchingFlow().stage = "setup";
        state.matchSelection = Object.keys(d)
          .filter((k) => k.startsWith("rematch-") && d[k])
          .map((k) => k.slice(8));
        if (!state.matchSelection.length) {
          toast("재매칭할 미배정 인력을 선택해 주세요.");
          break;
        }
        state.match = "setup";
        state.drafts["ORG-07"] = {};
        navigate("ORG-07");
        break;
      case "saveAdministration": {
        if (profilePreview) {
          toast("예시 화면에서는 정보를 저장하지 않습니다.");
          break;
        }
        const p = currentProfile();
        if (
          Object.hasOwn(d, "selection-score") &&
          String(d["selection-score"]).trim() &&
          (!Number.isFinite(+d["selection-score"]) || +d["selection-score"] < 0)
        ) {
          toast("선발 점수는 0 이상의 숫자로 입력해 주세요.");
          break;
        }
        if (
          Object.hasOwn(d, "tie-rank") &&
          String(d["tie-rank"]).trim() &&
          (!Number.isInteger(+d["tie-rank"]) || +d["tie-rank"] < 1)
        ) {
          toast("동점 순번은 1 이상의 정수로 입력해 주세요.");
          break;
        }
        if (Object.hasOwn(d, "selection-score"))
          p.agency.selectionScore = String(d["selection-score"]).trim()
            ? +d["selection-score"]
            : null;
        if (Object.hasOwn(d, "tie-rank"))
          p.agency.tieRank = String(d["tie-rank"]).trim()
            ? +d["tie-rank"]
            : null;
        if (Object.hasOwn(d, "application-status")) {
          p.agency.applicationStatus = d["application-status"];
          p.agency.applicationRecorded = true;
        }
        if (Object.hasOwn(d, "eligibility")) {
          p.agency.eligibility = d.eligibility;
          p.agency.eligibilityRecorded = ["충족", "미충족"].includes(
            d.eligibility,
          );
        }
        if (Object.hasOwn(d, "official-status")) {
          p.agency.selection = d["official-status"];
          p.agency.selectionRecorded = ["선발", "대기", "탈락"].includes(
            d["official-status"],
          );
        }
        state.homeView = null;
        for (let i = 0; i < ADMIN_FIELDS.length; i++)
          if (Object.hasOwn(d, "admin-" + i))
            p.agency.details[i] = d["admin-" + i];
        state.drafts["ORG-03"] = {};
        save();
        render();
        toast("행정·선발 정보를 저장했습니다.");
        break;
      }
      case "newJob":
        state.editJob = null;
        state.drafts["ORG-05"] = clone(state.jobDrafts?.new || {});
        navigate("ORG-05");
        break;
      case "editJob":
        state.editJob = state.selectedJob;
        state.drafts["ORG-05"] = clone(state.jobDrafts?.[state.editJob] || {});
        navigate("ORG-05");
        break;
      case "saveJob": {
        if (
          !["job-title", "job-tasks", "job-region", "job-hours"].every((k) =>
            d[k]?.trim(),
          ) ||
          !d["job-days"]?.length ||
          !Number.isInteger(+d.capacity) ||
          +d.capacity < 1 ||
          !Number.isInteger(+d.occupied) ||
          +d.occupied < 0 ||
          +d.occupied > +d.capacity
        ) {
          toast("필수 항목과 정원·기배치 인원·요일을 확인해 주세요.");
          break;
        }
        if (
          state.editJob &&
          state.proposals.some(
            (p) =>
              p.jobId === state.editJob &&
              ["수락 대기", "배정 확정"].includes(p.status),
          )
        ) {
          toast("진행 중인 제안·확정 배정이 있어 조건을 변경할 수 없습니다.");
          break;
        }
        const job = {
          id: state.editJob || "J-" + Date.now(),
          title: d["job-title"],
          place: d["job-place"]?.trim() || "",
          status: d["job-status"] === "모집 종료" ? "CLOSED" : "OPEN",
          program: d["job-program"],
          region: d["job-region"],
          days: d["job-days"],
          time: d["job-time"],
          hours: d["job-hours"],
          capacity: +d.capacity,
          occupied: +d.occupied,
          tasks: d["job-tasks"],
          conditions: {},
          preferred: d["job-preferred"],
          support: d["job-support"],
          pay: d["job-pay"] || "기관 확인",
        };
        for (const key of JOB_CONDITION_KEYS)
          if (
            d["condition-" + key] &&
            d["condition-" + key] !== "요구하지 않음"
          )
            job.conditions[key] = d["condition-" + key];
        const index = state.jobs.findIndex((j) => j.id === job.id);
        if (index < 0) state.jobs.push(job);
        else state.jobs[index] = job;
        delete state.jobDrafts?.[state.editJob || "new"];
        state.selectedJob = job.id;
        if (matchingFlow().stage !== "offered") {
          matchingFlow().stage = "setup";
          matchingFlow().decisions = {};
          state.match = "setup";
        }
        state.drafts["ORG-05"] = {};
        save();
        navigate("ORG-06", true);
        toast("일자리 조건과 정원을 저장했습니다.");
        break;
      }
      case "draftJob":
        save();
        toast("작성 중인 일자리를 임시저장했습니다.");
        break;
      default:
        return false;
    }
    save();
    return true;
  }
  const INQUIRY_STATUSES = ["신규", "처리 중", "보류", "완료"];
  function inquiryStatus(value) {
    return (
      { "연락 중": "처리 중", "연계 완료": "완료", 종료: "완료" }[value] ||
      (INQUIRY_STATUSES.includes(value) ? value : "신규")
    );
  }
  function migrateInquiryState(data) {
    for (const q of data.inquiries || []) {
      const prior = q.status;
      q.status = inquiryStatus(prior);
      if (prior && prior !== q.status) q.legacyStatus ||= prior;
      q.history ||= [
        {
          status: q.status,
          at: q.status === "신규" ? q.at : null,
          actor: q.status === "신규" ? "문의 접수" : "기존 기록",
          note: q.legacyStatus ? "이전 상태: " + q.legacyStatus : "",
        },
      ];
    }
    if (data.inquiryFilter && data.inquiryFilter !== "전체")
      data.inquiryFilter = inquiryStatus(data.inquiryFilter);
    const d = data.drafts?.["ORG-09"],
      q =
        (data.inquiries || []).find((q) => q.id === data.selectedInquiry) ||
        (data.inquiries || [])[0];
    if (d && q && Object.hasOwn(d, "inquiry-note")) {
      d["inquiry-note-" + q.id] ??= d["inquiry-note"];
      delete d["inquiry-note"];
    }
    if (d) delete d["inquiry-status"];
  }
  function inquiryCounts() {
    const counts = {
      전체: state.inquiries.length,
      ...Object.fromEntries(INQUIRY_STATUSES.map((s) => [s, 0])),
    };
    for (const q of state.inquiries) counts[inquiryStatus(q.status)]++;
    return counts;
  }
  function inquirySummary(compact = false) {
    const counts = inquiryCounts(),
      filter = state.inquiryFilter || "전체";
    return (
      `<div class="inquiry-summary${compact ? " compact" : ""}" aria-label="문의 상태별 건수">` +
      ["전체", ...INQUIRY_STATUSES]
        .map(
          (status) =>
            `<button class="inquiry-stat${!compact && filter === status ? " active" : ""}" data-action="inquiries:${status}"${compact ? "" : ` aria-pressed="${filter === status}"`}><span>${status === "전체" ? "전체 문의" : status}</span><strong>${counts[status]}<small>건</small></strong></button>`,
        )
        .join("") +
      "</div>"
    );
  }
  function inquiryBadge(q) {
    const status = inquiryStatus(q.status);
    return badge(
      status,
      status === "신규"
        ? "warn"
        : status === "처리 중"
          ? "blue"
          : status === "보류"
            ? "purple"
            : "",
    );
  }
  function filteredInquiries() {
    const filter = state.inquiryFilter || "전체";
    return state.inquiries
      .filter((q) => filter === "전체" || inquiryStatus(q.status) === filter)
      .slice()
      .sort(
        (a, b) =>
          String(b.at || "").localeCompare(String(a.at || "")) ||
          b.id.localeCompare(a.id),
      );
  }
  function selectedAgencyInquiry() {
    const list = filteredInquiries();
    return list.find((q) => q.id === state.selectedInquiry) || list[0];
  }
  function inquiryDate(value) {
    if (!value) return "기록 없음";
    const date = new Date(value);
    return Number.isFinite(+date)
      ? date.toLocaleString("ko-KR", {
          timeZone: "Asia/Seoul",
          year: "numeric",
          month: "numeric",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        })
      : "기록 없음";
  }
  function inquiryHandler() {
    return desktopSignedIn("org")
      ? state.drafts["ORG-JOIN"]?.name?.trim() || "기관 담당자"
      : "기관 담당자 (시연)";
  }
  function agencyInquiries() {
    const list = filteredInquiries(),
      q = selectedAgencyInquiry(),
      d = state.drafts["ORG-09"] || {},
      filter = state.inquiryFilter || "전체";
    const listing = list.length
      ? table(
          [
            "접수번호·접수일",
            "기업·기관",
            "문의 유형",
            "관심 인재",
            "상태",
            "상세",
          ],
          list.map((item) => [
            esc(item.id) +
              "<br><small>" +
              esc(inquiryDate(item.at)) +
              "</small>",
            esc(item.company),
            item.kind === "employment" || item.talentId
              ? "고용 문의"
              : "지원사업 문의",
            esc(item.talentId || "일반 문의"),
            inquiryBadge(item),
            action(
              item.id === q?.id ? "선택됨" : "보기",
              "inquiry:" + item.id,
              item.id === q?.id ? "active" : "",
            ),
          ]),
        )
      : `<div class="empty">${state.inquiries.length ? esc(filter) + " 상태의 문의가 없습니다." : "접수된 문의가 없습니다. 고용 문의를 접수하면 이곳에 나타납니다."}</div>`;
    let detail = "";
    if (q) {
      const status = inquiryStatus(q.status),
        noteKey = "inquiry-note-" + q.id,
        holdKey = "inquiry-hold-" + q.id;
      const controls =
        status === "신규"
          ? action("처리 시작", "startInquiry:" + q.id, "primary")
          : status === "처리 중"
            ? action("처리 완료", "completeInquiry:" + q.id, "primary")
            : status === "보류"
              ? action("처리 재개", "resumeInquiry:" + q.id, "primary")
              : action("다시 처리", "reopenInquiry:" + q.id);
      const hold = ["신규", "처리 중"].includes(status)
        ? '<details class="inquiry-hold"><summary>보류하기</summary>' +
          area("보류 사유 (필수)", holdKey, d[holdKey] || "") +
          action("보류로 변경", "holdInquiry:" + q.id) +
          "</details>"
        : "";
      detail = box(
        '<div class="inquiry-detail-heading"><h3>문의 상세 · ' +
          esc(q.id) +
          "</h3>" +
          inquiryBadge(q) +
          "</div>" +
          row("기업·기관", esc(q.company)) +
          row("문의 담당자", esc(q.contactName)) +
          row("회신 연락처", esc(q.phone)) +
          row("이메일", esc(q.email || "없음")) +
          row(
            "문의 유형",
            q.kind === "employment" || q.talentId
              ? "고용 문의"
              : "지원사업 문의",
          ) +
          row("문의 내용", esc(q.body)) +
          row("지원사업 상담", q.support ? "요청" : "미요청") +
          row("접수일", esc(inquiryDate(q.at))) +
          (q.handledBy ? row("처리 담당자", esc(q.handledBy)) : "") +
          (q.startedAt ? row("처리 시작", esc(inquiryDate(q.startedAt))) : "") +
          (q.completedAt
            ? row("처리 완료", esc(inquiryDate(q.completedAt)))
            : "") +
          (status === "보류"
            ? notice(
                "보류 사유: " +
                  esc(q.holdReason || "기존 기록에 사유가 없습니다."),
                "warn",
              )
            : "") +
          (q.seniorId
            ? action("관심 인재의 기관 프로필", "senior:" + q.seniorId)
            : "") +
          area("연락·상담 메모", noteKey, d[noteKey] ?? q.note ?? "") +
          actions(controls, action("메모 저장", "saveInquiryNote:" + q.id)) +
          hold +
          '<details class="inquiry-history"><summary>처리 이력</summary>' +
          table(
            ["상태", "처리 시각", "담당자", "기록"],
            (q.history || []).map((h) => [
              esc(inquiryStatus(h.status)),
              esc(inquiryDate(h.at)),
              esc(h.actor || "기관 담당자"),
              esc(h.note || "—"),
            ]),
          ) +
          "</details>",
      );
    }
    return (
      intro(
        "민간 수요처 문의 관리",
        "문의 내용을 확인하고 처리 시작·보류·완료를 기록합니다.",
      ) +
      inquirySummary() +
      listing +
      detail +
      notice("시니어 연락처는 기업에 자동 공개되지 않습니다.")
    );
  }
  function handleInquiryManagement(name, d) {
    if (name.startsWith("inquiries:")) {
      const filter = name.slice(10);
      if (!["전체", ...INQUIRY_STATUSES].includes(filter)) return true;
      state.inquiryFilter = filter;
      state.selectedInquiry = null;
      if (current === "ORG-09") render();
      else navigate("ORG-09");
      return true;
    }
    if (name.startsWith("inquiry:")) {
      const id = name.slice(8);
      if (filteredInquiries().some((q) => q.id === id)) {
        state.selectedInquiry = id;
        render();
      }
      return true;
    }
    const [operation, id] = name.split(":");
    if (
      ![
        "startInquiry",
        "completeInquiry",
        "holdInquiry",
        "resumeInquiry",
        "reopenInquiry",
        "saveInquiryNote",
      ].includes(operation)
    )
      return false;
    if (
      current !== "ORG-09" ||
      !entryAllows("ORG-09") ||
      (ENTRY !== "review" && !desktopSignedIn("org"))
    ) {
      toast("기관 문의 관리 화면에서 처리해 주세요.");
      return true;
    }
    const q = selectedAgencyInquiry();
    if (!q || q.id !== id) {
      toast("처리할 문의를 다시 선택해 주세요.");
      return true;
    }
    const status = inquiryStatus(q.status),
      transitions = {
        startInquiry: ["신규", "처리 중"],
        completeInquiry: ["처리 중", "완료"],
        resumeInquiry: ["보류", "처리 중"],
        reopenInquiry: ["완료", "처리 중"],
      };
    if (
      (operation === "holdInquiry" && !["신규", "처리 중"].includes(status)) ||
      (transitions[operation] && transitions[operation][0] !== status)
    ) {
      toast("이미 처리되었거나 현재 상태에서 사용할 수 없는 작업입니다.");
      return true;
    }
    const holdKey = "inquiry-hold-" + id,
      noteKey = "inquiry-note-" + id,
      holdReason = String(d[holdKey] || "").trim();
    if (operation === "holdInquiry" && !holdReason) {
      toast("보류 사유를 입력해 주세요.");
      return true;
    }
    const before = clone(state),
      at = timestamp(),
      actor = inquiryHandler(),
      next =
        operation === "holdInquiry"
          ? "보류"
          : transitions[operation]?.[1] || status;
    q.history ||= [];
    q.note = Object.hasOwn(d, noteKey)
      ? String(d[noteKey]).trim()
      : q.note || "";
    if (operation !== "saveInquiryNote") {
      q.status = next;
      q.updatedAt = at;
      if (next === "처리 중") {
        q.startedAt ||= at;
        q.handledBy = actor;
        q.completedAt = null;
        q.completedBy = null;
      }
      if (next === "완료") {
        q.completedAt = at;
        q.completedBy = actor;
      }
      if (next === "보류") {
        q.holdReason = holdReason;
        q.heldAt = at;
        q.heldBy = actor;
      }
      q.history.push({
        status: next,
        at,
        actor,
        note:
          operation === "holdInquiry"
            ? holdReason
            : operation === "reopenInquiry"
              ? "완료 문의 다시 처리"
              : operation === "resumeInquiry"
                ? "보류 문의 처리 재개"
                : q.note,
      });
    } else if (
      q.note !== (before.inquiries.find((item) => item.id === id)?.note || "")
    ) {
      q.updatedAt = at;
      q.history.push({ status, at, actor, note: "메모 저장: " + q.note });
    }
    // Keep the same inquiry visible after a status-specific list would otherwise hide it.
    if (
      operation !== "saveInquiryNote" &&
      state.inquiryFilter &&
      state.inquiryFilter !== "전체"
    )
      state.inquiryFilter = next;
    state.selectedInquiry = id;
    delete state.drafts["ORG-09"]?.[noteKey];
    if (operation === "holdInquiry") delete state.drafts["ORG-09"]?.[holdKey];
    if (!save()) {
      state = before;
      render();
      toast("저장하지 못했습니다. 문의 상태를 유지했으니 다시 시도해 주세요.");
      return true;
    }
    render();
    toast(
      operation === "saveInquiryNote"
        ? "상담 메모를 저장했습니다."
        : next + " 상태로 변경했습니다.",
    );
    return true;
  }

  // auth
  const AUTH_ROLES = {
    senior: {
      prefix: "SEN",
      label: "어르신",
      home: "SEN-01",
      login: "SEN-LOGIN",
      settings: "SEN-02",
    },
    org: {
      prefix: "ORG",
      label: "중개기관",
      home: "ORG-01",
      login: "ORG-LOGIN",
      join: "ORG-JOIN",
      terms: "ORG-TERMS",
      settings: "ORG-SETTINGS",
    },
    business: {
      prefix: "BUS",
      label: "민간 수요처",
      home: "BUS-01",
      login: "BUS-LOGIN",
      join: "BUS-JOIN",
      terms: "BUS-TERMS",
      settings: "BUS-SETTINGS",
    },
  };
  function authRole(id) {
    return id.startsWith("SEN-")
      ? "senior"
      : id.startsWith("ORG-")
        ? "org"
        : id.startsWith("BUS-")
          ? "business"
          : "desktop";
  }
  function normalizedPhone(value) {
    return String(value || "").replace(/\D/g, "");
  }
  function authStep(role, step) {
    return `<div class="stepper">${["기본정보", "약관 동의"].map((t, i) => `<span class="${i === step ? "on" : ""}">${i + 1}. ${t}</span>`).join("")}</div>`;
  }
  function termsText(role) {
    const name = AUTH_ROLES[role].label;
    return `<details class="terms-detail"><summary>${name} 서비스 이용약관 보기</summary><p>${role === "senior" ? "본인의 경험·희망조건을 작성하고 일자리를 살펴볼 수 있습니다. 관심 등록은 지원이나 배치 확정과 구분됩니다." : role === "org" ? "소속 기관의 상담·선발·배정 지원 업무를 위해 서비스를 이용합니다. 담당자는 인력과 일자리 정보를 관리하고 배정 제안을 보냅니다." : "공개에 동의한 업무 프로필을 열람하고 고용 문의를 남길 수 있습니다. 기관에서 실제 고용 연계를 안내합니다."}</p></details><details class="terms-detail"><summary>개인정보 수집·이용 내용 보기</summary><p>${role === "senior" ? "이름과 인증 연락처는 계정 관리에 이용합니다. 프로필은 본인과 담당 기관이 확인합니다. 업무 정보의 외부 공개는 별도 동의를 받습니다." : role === "org" ? "소속 기관, 담당자 이름과 인증 연락처는 기관 회원가입 및 계정 관리에 이용합니다." : "기업·기관명, 담당자 이름과 인증 연락처는 계정 관리 및 고용 문의 연결에 이용합니다."}</p></details>`;
  }
  function accountTerms(role) {
    const consent = state.accountConsents?.[role];
    return box(
      `<h3>${AUTH_ROLES[role].label} 약관·동의</h3>` +
        row(
          "필수 동의",
          badge(consent?.terms ? "동의 완료" : "동의 내역 확인"),
        ) +
        termsText(role) +
        check(
          "[선택] 서비스 소식·혜택 수신",
          "marketing",
          !!consent?.marketing,
        ) +
        actions(action("선택 동의 저장", "auth-save-consents", "primary")),
    );
  }
  function authFrame(id, c) {
    const role = authRole(id),
      label = AUTH_ROLES[role]?.label || "중개기관·민간 수요처";
    return `<div class="screen desktop auth-desktop" data-screen="${id}">${desktopChrome(id)}<header class="auth-header"><span class="brand">JOB담</span><small>${label} 서비스</small></header><div class="auth-layout"><aside class="auth-aside"><div class="eyebrow">JOBDAM / ${role === "business" ? "BUSINESS" : role === "org" ? "PARTNER" : "WORKSPACE"}</div><h2>${role === "business" ? "경험 있는 인재와<br>새로운 가능성을." : "한 사람의 경험을,<br>알맞은 일자리로."}</h2><p>${role === "business" ? "필요한 업무를 함께 할 인재를 살펴보고 중개기관과 고용을 연결하세요." : "경험과 수행조건을 이해하고 기관의 상담·배치 판단을 지원합니다."}</p><div class="auth-aside-steps"><span>01　${role === "business" ? "공개 인재 탐색" : "프로필 정보 확인"}</span><span>02　${role === "business" ? "업무 역량 살펴보기" : "일자리 조건 비교"}</span><span>03　${role === "business" ? "기관에 고용 문의" : "배정 제안 보내기"}</span></div></aside><div class="screen-body">${c}</div></div></div>`;
  }

  function orgChallenge(id = current) {
    const key = ["ORG-JOIN", "ORG-TERMS"].includes(id) ? "join" : "login";
    state.orgChallenges ||= {};
    return (state.orgChallenges[key] ||= {
      phone: "",
      sentAt: 0,
      verified: false,
      failures: 0,
    });
  }
  function resetOrgChallenge(id, clearPhone = false) {
    const a = orgChallenge(id);
    Object.assign(a, { sentAt: 0, verified: false, failures: 0 });
    const draft = (state.drafts[id] ||= {});
    delete draft.otp;
    if (clearPhone) {
      a.phone = "";
      delete draft.phone;
    }
  }
  function enterOrgScreen(id, from, initial = false) {
    if (ENTRY !== "org") return business?.enterScreen(id, from, initial);
    if (id === "ORG-LOGIN" && (initial || from !== id)) resetOrgChallenge(id);
    if (id === "ORG-JOIN" && (initial || from !== id)) {
      const resume = initial ? state.orgJoinResume : from === "ORG-TERMS";
      if (!resume) resetOrgChallenge(id, true);
      if (initial) delete state.orgJoinResume;
      else state.orgJoinResume = resume;
    }
    if (id === "ORG-07" && (initial || from !== id)) {
      const resume = initial ? state.orgMatchingResume : from === "ORG-08";
      if (!resume && matchingFlow().stage !== "offered") {
        matchingFlow().stage = "setup";
        matchingFlow().decisions = {};
        state.match = "setup";
        state.matchSelection = [];
        state.drafts["ORG-07"] = {};
      }
      if (initial) delete state.orgMatchingResume;
      else state.orgMatchingResume = resume;
    }
  }
  function invalidateOrgCode(text) {
    const a = orgChallenge();
    a.sentAt = 0;
    a.verified = false;
    delete state.drafts[current]?.otp;
    render();
    authError(text);
    save();
  }
  function historyLabel(key) {
    const [group, field, detail] = key.split(".");
    if (group === "values") return fieldByKey(field)?.label || field;
    if (group === "meta")
      return (
        (fieldByKey(field)?.label || field) +
        " · " +
        ({ source: "정보 출처", selfStatus: "본인 확인", at: "확인 시각" }[
          detail
        ] || detail)
      );
    if (group === "agency")
      return (
        {
          applicationStatus: "현재 신청 상태",
          applicationRecorded: "신청 상태 확인",
          eligibility: "공식 참여 자격",
          eligibilityRecorded: "참여 자격 확인",
          selection: "공식 선발 결과",
          selectionRecorded: "선발 결과 확인",
          selectionScore: "공식 선발 점수",
          tieRank: "동점 처리 순번",
          details: ADMIN_FIELDS[Number(detail)] || "행정정보",
          matchPaused: "배정 보류",
        }[field] || "행정·선발 · " + field
      );
    if (group === "documents") return "제출서류";
    if (group === "commuteEstimates") return "통근 경로";
    return key === "initialSaved" ? "프로필 저장 확인" : key;
  }
  function syncLocalSenior() {
    if (ENTRY !== "org" || !options.storage) return false;
    try {
      const raw = options.storage.getItem(SENIOR_STORAGE_KEY);
      return raw
        ? syncCommittedSenior(state, JSON.parse(raw), newProfile, historyLabel)
        : false;
    } catch {
      return false;
    }
  }
  function authenticationFields(id) {
    const a = orgChallenge(id),
      d = state.drafts[id] || {};
    if (a.verified && id === "ORG-JOIN")
      return box(
        badge("본인 인증 완료") +
          row("휴대전화", esc(a.phone)) +
          action("다른 번호로 인증", "auth-change-phone", "quiet"),
        "soft",
      );
    return `<div class="auth-methods">${field("휴대전화 번호", "phone", d.phone || a.phone, "tel")}${action(a.sentAt ? "인증번호 다시 받기" : "인증번호 받기", "auth-send-code", a.sentAt ? "" : "primary")}${a.sentAt ? field("인증번호 6자리", "otp") + '<small data-auth-timer="org">3분 이내에 입력해 주세요.</small>' + notice("화면 확인용 인증번호: 123456 · 실제 문자는 발송하지 않습니다.") + actions(action(id === "ORG-JOIN" ? "본인 인증 확인" : "로그인하기", "auth-verify-code", "primary")) : ""}<p class="error" role="alert" id="auth-error"></p></div>`;
  }
  function authContent(id) {
    const d = state.drafts[id] || {},
      joined = state.drafts["ORG-JOIN"] || {};
    if (id === "ORG-LOGIN")
      return (
        intro(
          "중개기관 로그인",
          "담당 시니어와 일자리 연결을 한곳에서 관리하세요.",
        ) +
        authenticationFields(id) +
        actions(go("아직 계정이 없으신가요? 회원가입", "ORG-JOIN", "primary"))
      );
    if (id === "ORG-JOIN")
      return (
        intro(
          "중개기관 회원가입",
          "중개기관 계정에 필요한 기본정보를 입력해 주세요.",
        ) +
        authStep("org", 0) +
        badge("중개기관 계정") +
        field("소속 기관명 (필수)", "organization", d.organization || "") +
        field("담당자 이름 (필수)", "name", d.name || "") +
        authenticationFields(id) +
        field("업무 이메일 (선택)", "email", d.email || "", "email") +
        actions(
          action("다음 · 약관 확인", "auth-join-next", "primary"),
          go("로그인으로 돌아가기", "ORG-LOGIN", "quiet"),
        )
      );
    if (id === "ORG-TERMS")
      return (
        intro(
          "중개기관 약관 동의",
          "필수 항목을 확인하면 가입을 마칠 수 있습니다.",
        ) +
        authStep("org", 1) +
        box(
          check("[필수] 중개기관 서비스 이용약관에 동의합니다", "terms") +
            check("[필수] 개인정보 수집·이용에 동의합니다", "privacy") +
            termsText("org"),
        ) +
        box(
          check("[선택] 서비스 소식·혜택 안내를 받겠습니다", "marketing") +
            "<small>선택 항목에 동의하지 않아도 서비스를 이용할 수 있어요.</small>",
        ) +
        notice(
          "가입을 마치면 인력풀·일자리풀과 매칭 기능을 바로 이용할 수 있습니다.",
        ) +
        actions(
          action("동의하고 가입 완료", "auth-complete", "primary"),
          go("이전 · 기본정보 수정", "ORG-JOIN", "quiet"),
        )
      );
    return (
      intro(
        "중개기관 계정·동의 설정",
        "계정 정보와 서비스 이용 동의를 관리합니다.",
      ) +
      '<div class="split"><section>' +
      box(
        "<h3>계정 정보</h3>" +
          row("계정 유형", "중개기관") +
          row("소속 기관", esc(joined.organization || "대전중구시니어클럽")) +
          row("담당자", esc(joined.name || "이담당")),
      ) +
      actions(
        go("서비스 홈", "ORG-01"),
        action("로그아웃", "auth-logout", "quiet"),
      ) +
      "</section><section>" +
      accountTerms("org") +
      historyView({ history: state.consentHistory || [] }) +
      "</section></div>"
    );
  }
  function handleAuth(name, d) {
    const a = orgChallenge();
    if (name === "auth-send-code") {
      const phone = normalizedPhone(d.phone);
      if (!/^01[016789]\d{7,8}$/.test(phone)) {
        authError("휴대전화 번호를 확인해 주세요.");
        return true;
      }
      if (a.sentAt && Date.now() - a.sentAt < 60000) {
        authError("인증번호는 60초 뒤 다시 받을 수 있습니다.");
        return true;
      }
      Object.assign(a, {
        phone,
        sentAt: Date.now(),
        verified: false,
        failures: 0,
      });
      render();
      toast("화면 확인용 인증번호는 123456입니다.");
    } else if (name === "auth-verify-code") {
      if (a.failures >= 5)
        invalidateOrgCode(
          "5회 실패하여 인증번호가 무효화되었습니다. 다시 받아주세요.",
        );
      else if (!a.sentAt || Date.now() - a.sentAt > 180000)
        invalidateOrgCode("인증번호가 만료되었습니다. 다시 받아주세요.");
      else if (normalizedPhone(d.phone) !== a.phone)
        authError("인증번호를 받은 휴대전화 번호를 입력해 주세요.");
      else if (d.otp !== "123456") {
        a.failures++;
        if (a.failures >= 5)
          invalidateOrgCode(
            "5회 실패하여 인증번호가 무효화되었습니다. 다시 받아주세요.",
          );
        else authError(`인증번호가 맞지 않아요. (${a.failures}/5회)`);
      } else {
        a.verified = true;
        delete state.drafts[current]?.otp;
        if (current === "ORG-JOIN") {
          render();
          toast("본인 인증을 확인했습니다. 기본정보 입력을 이어가세요.");
        } else if (state.accountConsents.org?.terms) {
          Object.assign(authSession("org"), {
            phone: a.phone,
            verified: true,
            signedIn: true,
          });
          navigate("ORG-01", true);
        } else navigate("ORG-JOIN", true);
      }
    } else if (name === "auth-change-phone") {
      a.verified = false;
      a.sentAt = 0;
      render();
    } else if (name === "auth-join-next") {
      if (!d.organization?.trim() || !d.name?.trim())
        toast("소속 기관명과 담당자 이름을 입력해 주세요.");
      else if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email))
        toast("업무 이메일을 확인해 주세요.");
      else if (!a.verified) toast("휴대전화 본인 인증을 완료해 주세요.");
      else navigate("ORG-TERMS");
    } else if (name === "auth-complete") {
      if (
        !a.verified ||
        !state.drafts["ORG-JOIN"]?.organization?.trim() ||
        !state.drafts["ORG-JOIN"]?.name?.trim()
      ) {
        toast("기본정보 입력과 본인 인증을 먼저 완료해 주세요.");
        navigate("ORG-JOIN");
      } else if (!d.terms || !d.privacy)
        toast("두 가지 필수 약관에 동의해 주세요.");
      else {
        state.accountConsents.org = {
          terms: true,
          privacy: true,
          marketing: !!d.marketing,
        };
        state.consentHistory.push({
          key: "privacy",
          after: "기관 약관·개인정보 동의",
          at: timestamp(),
          source: "본인 직접 동의",
        });
        Object.assign(authSession("org"), {
          phone: a.phone,
          verified: true,
          signedIn: true,
        });
        navigate("ORG-01");
        toast("가입을 완료했습니다.");
      }
    } else if (name === "auth-save-consents") {
      const before = !!state.accountConsents.org?.marketing;
      state.accountConsents.org = {
        ...state.accountConsents.org,
        marketing: !!d.marketing,
      };
      state.consentHistory.push({
        key: "marketing",
        before,
        after: !!d.marketing,
        at: timestamp(),
        source: "본인 직접 변경",
      });
      save();
      render();
      toast("선택 동의를 저장했습니다.");
    } else if (name === "auth-logout") {
      state.authSessions.org = {
        verified: false,
        signedIn: false,
        phone: "",
        sentAt: 0,
        failures: 0,
      };
      navigate("ORG-LOGIN");
      toast("로그아웃했습니다.");
    } else return false;
    save();
    return true;
  }
  function screenContent() {
    if (business) return business.content(current);
    if (current === "ORG-03" && !state.profiles[state.selectedSenior])
      return missing("시니어 정보를 찾을 수 없습니다.", "ORG-02");
    if (
      (current === "ORG-06" || (current === "ORG-05" && state.editJob)) &&
      !state.jobs.some(
        (j) =>
          j.id === (current === "ORG-05" ? state.editJob : state.selectedJob),
      )
    )
      return missing("일자리 정보를 찾을 수 없습니다.", "ORG-04");
    if (current === "ORG-08" && !state.profiles[state.selectedSenior])
      return missing("추천 정보를 찾을 수 없습니다.", "ORG-07");
    if (
      ["ORG-LOGIN", "ORG-JOIN", "ORG-TERMS", "ORG-SETTINGS"].includes(current)
    )
      return authContent(current);
    if (current === "ORG-09") return agencyInquiries();
    return agencyContent(current);
  }
  const missing = (text, id) => intro(text) + go("목록으로", id);
  function render() {
    if (!root) return;
    current = guardScreen(current);
    const html = screenContent();
    if (business) root.innerHTML = business.shell(current, html);
    else if (["ORG-LOGIN", "ORG-JOIN", "ORG-TERMS"].includes(current))
      root.innerHTML = authFrame(current, html);
    else {
      const active =
        current === "ORG-03"
          ? "ORG-02"
          : ["ORG-05", "ORG-06"].includes(current)
            ? "ORG-04"
            : current === "ORG-08"
              ? "ORG-07"
              : current;
      root.innerHTML = `<div class="screen desktop" data-screen="${current}"><aside class="sidebar"><a class="brand" href="/org" data-go="ORG-01">JOB담</a><small>${esc(state.drafts["ORG-JOIN"]?.organization || "대전중구시니어클럽")}</small><nav aria-label="기관 업무 메뉴">${nav.map(([id, label]) => go(label, id, active === id ? "current" : "")).join("")}<hr>${go("계정·동의 설정", "ORG-SETTINGS", current === "ORG-SETTINGS" ? "current" : "quiet")}</nav></aside><section class="workspace-main"><header class="desk-head"><span>기관 업무 공간 / ${titles[current]}</span><span>${esc(state.drafts["ORG-JOIN"]?.name || "이담당")} 실무자</span></header><main class="screen-body" id="org-content">${html}</main></section></div>`;
    }
    root.insertAdjacentHTML(
      "afterbegin",
      '<a class="skip-link" href="#org-content">본문으로 건너뛰기</a>',
    );
    const body = root.querySelector(".screen-body");
    if (body) {
      body.id = "org-content";
      body.tabIndex = -1;
    }
    restoreDrafts();
    root.ownerDocument.title = `${titles[current]} · JOB담 ${ENTRY === "business" ? "민간 수요처" : "기관"}`;
    if (storageFailed)
      toast(
        "저장 공간을 사용할 수 없습니다. 현재 변경은 새로고침하면 사라질 수 있습니다.",
      );
  }
  function dispatch(name, data) {
    data = data || collect();
    refreshState();
    if (data) state.drafts[current] = { ...state.drafts[current], ...data };
    if (current === "ORG-05") {
      state.jobDrafts ||= {};
      state.jobDrafts[state.editJob || "new"] = clone(
        state.drafts[current] || {},
      );
    }
    const d = data || collect();
    const before = clone(state);
    message = "";
    if (business) business.handle(name, d);
    else if (!handleAuth(name, d) && !handleAgency(name, d))
      handleInquiryManagement(name, d);
    if (!save()) {
      state = before;
      render();
      toast(
        "저장하지 못했습니다. 변경 전 상태를 유지했으니 다시 시도해 주세요.",
      );
    }
    return message;
  }
  function onClick(event) {
    const target = event.target.closest("[data-go], [data-action], [data-tab]");
    if (!target || !root.contains(target)) return;
    event.preventDefault();
    if (target.dataset.go) {
      refreshState();
      navigate(target.dataset.go);
    } else if (target.dataset.action) dispatch(target.dataset.action);
    else {
      collect();
      state[target.dataset.tab] = target.dataset.value;
      save();
      render();
      root
        .querySelector(
          `[data-tab="${target.dataset.tab}"][data-value="${target.dataset.value}"]`,
        )
        ?.focus();
    }
  }
  function onChange() {
    refreshState();
    collect();
    save();
  }
  function onInput() {
    refreshState();
    collect();
    save();
  }
  const timer = () => {
    const el = root?.querySelector("[data-auth-timer]");
    if (!el) return;
    const elapsed = Math.floor(
        (Date.now() -
          (el.dataset.authTimer === "business"
            ? authSession("business")
            : orgChallenge()
          ).sentAt) /
          1000,
      ),
      remaining = Math.max(0, 180 - elapsed);
    if (!remaining) {
      if (el.dataset.authTimer === "business") {
        business.invalidateCode("인증번호가 만료되었습니다. 다시 받아주세요.");
        save();
      } else invalidateOrgCode("인증번호가 만료되었습니다. 다시 받아주세요.");
      return;
    }
    el.textContent = remaining
      ? `유효시간 ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")} · ${elapsed < 60 ? `${60 - elapsed}초 후 재발송 가능` : "재발송 가능"}`
      : "인증번호가 만료되었습니다. 다시 받아주세요.";
  };
  function refreshState() {
    if (!options.storage) return;
    try {
      const latest = JSON.parse(
        options.storage.getItem(ORG_STORAGE_KEY) || "null",
      );
      if (
        latest?.version !== 4 ||
        !latest.profiles ||
        !latest.drafts ||
        !Array.isArray(latest.jobs) ||
        !Array.isArray(latest.inquiries) ||
        !Array.isArray(latest.proposals)
      )
        return;
      const keys =
        ENTRY === "business"
          ? ["talent", "inquiryTalent", "inquiryOwner", "inquirySent"]
          : [
              "selectedSenior",
              "selectedJob",
              "selectedMatchJob",
              "editJob",
              "orgTab",
            ];
      const view = Object.fromEntries(keys.map((key) => [key, state[key]]));
      state = { ...state, ...latest, ...view };
      auditBaseline = profileSnapshot(state.profiles);
    } catch {
      storageFailed = true;
    }
  }
  function onStorage(event) {
    if (event.key === SENIOR_STORAGE_KEY) {
      refreshState();
      if (syncLocalSenior()) save();
      render();
      return;
    }
    if (event.key !== ORG_STORAGE_KEY) return;
    const identity = JSON.stringify(state.authSessions[ENTRY]);
    refreshState();
    if (
      identity === JSON.stringify(state.authSessions[ENTRY]) &&
      root?.contains(root.ownerDocument.activeElement) &&
      root.ownerDocument.activeElement.matches("input,select,textarea")
    )
      return;
    const scroll = root?.querySelector(".screen-body")?.scrollTop || 0;
    render();
    const body = root?.querySelector(".screen-body");
    if (body) body.scrollTop = scroll;
  }
  state = initialState();
  try {
    const stored =
      options.savedState ||
      JSON.parse(options.storage?.getItem(ORG_STORAGE_KEY) || "null");
    if (
      stored?.version === 4 &&
      Array.isArray(stored.jobs) &&
      stored.profiles &&
      stored.drafts &&
      Array.isArray(stored.proposals) &&
      Array.isArray(stored.inquiries)
    )
      state = { ...state, ...stored };
  } catch {
    storageFailed = true;
  }
  auditBaseline = profileSnapshot(state.profiles);
  migrateInquiryState(state);
  state.jobDrafts ||= state.drafts["ORG-05"]
    ? { [state.editJob || "new"]: clone(state.drafts["ORG-05"]) }
    : {};
  if (ENTRY === "business")
    business = createBusinessScreens({
      getState: () => state,
      current: () => current,
      esc,
      go,
      action,
      box,
      badge,
      notice,
      actions,
      field,
      area,
      check,
      row,
      intro,
      termsText,
      authStep,
      authFrame,
      toast,
      navigate,
      authError,
      render,
    });
  current =
    resolvePath(
      options.path || (ENTRY === "business" ? "/business" : "/org"),
    ) || "ORG-01";
  current = guardScreen(current);
  enterOrgScreen(current, null, true);
  if (syncLocalSenior() || ENTRY === "org" || ENTRY === "business") save();
  root?.ownerDocument.defaultView?.addEventListener("storage", onStorage);
  root?.addEventListener("click", onClick);
  root?.addEventListener("change", onChange);
  root?.addEventListener("input", onInput);
  const interval = root ? setInterval(timer, 1000) : null;
  render();
  return {
    updatePath(path) {
      collect();
      const resolved = resolvePath(path);
      const next = resolved ? guardScreen(resolved) : null;
      if (!next) {
        current = "ORG-01";
        render();
        return;
      }
      if (next !== current) {
        enterOrgScreen(next, current);
        save();
      }
      current = next;
      render();
      root?.querySelector(".screen-body")?.scrollTo(0, 0);
    },
    getState: () => state,
    dispatch,
    renderToString: screenContent,
    profileProgress: () => profileProgress(selfProfile()),
    requiredQuestionKeys: () =>
      PROFILE_FIELDS.filter(
        (f) => f.required && !f.automatic && f.type !== "consent",
      ).map((f) => f.key),
    show(id) {
      current = id;
      render();
    },
    dispose() {
      root?.ownerDocument.defaultView?.removeEventListener(
        "storage",
        onStorage,
      );
      if (interval) clearInterval(interval);
      clearTimeout(toastTimeout);
      root?.removeEventListener("click", onClick);
      root?.removeEventListener("change", onChange);
      root?.removeEventListener("input", onInput);
      if (root) root.innerHTML = "";
    },
  };
}
