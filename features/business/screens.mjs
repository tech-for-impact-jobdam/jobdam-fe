// Local-only business screens, adapted from the supplied JOB담 wireframe.
export const BUSINESS_ROUTES = {
  "BUS-01": "/business",
  "BUS-02": "/business/talents",
  "BUS-03": "/business/inquiry",
  "BUS-LOGIN": "/business/login",
  "BUS-JOIN": "/business/join",
  "BUS-TERMS": "/business/terms",
  "BUS-SETTINGS": "/business/settings",
};
export const BUSINESS_TITLES = {
  "BUS-01": "공개 인재풀",
  "BUS-02": "인재 프로필 상세",
  "BUS-03": "고용 문의·지원사업 안내",
  "BUS-LOGIN": "민간 수요처 로그인",
  "BUS-JOIN": "민간 수요처 회원가입",
  "BUS-TERMS": "민간 수요처 약관 동의",
  "BUS-SETTINGS": "기업 계정·동의 설정",
};

export function createBusinessScreens(ctx) {
  const {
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
  } = ctx;
  const state = () => ctx.getState();
  const now = () => new Date().toISOString();
  const phone = (value) => String(value || "").replace(/\D/g, "");
  const display = (value) =>
    Array.isArray(value) ? value.join(" · ") : String(value || "");
  const session = () =>
    (state().authSessions.business ||= {
      verified: false,
      signedIn: false,
      phone: "",
      sentAt: 0,
      failures: 0,
    });
  const member = () =>
    session().signedIn && session().verified
      ? state().businessAccounts[phone(session().phone)] || null
      : null;
  function enterScreen(id, from, initial = false) {
    if (!["BUS-LOGIN", "BUS-JOIN"].includes(id) || (!initial && id === from))
      return;
    const resume =
      id === "BUS-JOIN" &&
      (initial
        ? state().businessJoinResume
        : from === "BUS-TERMS" || (from === "BUS-LOGIN" && session().verified));
    if (!resume) {
      Object.assign(session(), {
        sentAt: 0,
        failures: 0,
        verified: false,
        signedIn: false,
      });
      delete state().drafts[id]?.otp;
    }
    if (initial) delete state().businessJoinResume;
    else state().businessJoinResume = !!resume;
  }
  function invalidateCode(text) {
    Object.assign(session(), { sentAt: 0, verified: false });
    delete state().drafts[ctx.current()]?.otp;
    render();
    authError(text);
  }
  function guard(id) {
    if (
      ["BUS-01", "BUS-02", "BUS-03", "BUS-SETTINGS"].includes(id) &&
      !member()
    ) {
      state().businessReturnScreen = id;
      return "BUS-LOGIN";
    }
    return id;
  }
  function afterLogin() {
    const next = state().businessReturnScreen || "BUS-01";
    delete state().businessReturnScreen;
    navigate(next, true);
  }
  function publicProfiles() {
    const s = state();
    return Object.values(s.profiles).flatMap((p) => {
      const self = p.id === "S-SELF";
      const publication = self
        ? { consent: s.consent && p.initialSaved, ...s.publish }
        : s.publications?.[p.id] ||
          (["S-101", "S-102", "S-103"].includes(p.id)
            ? { consent: true, career: true, skills: true, wishes: true }
            : null);
      if (!publication?.consent) return [];
      const v = p.values,
        projection = {
          id: self ? "P-SELF" : "P-" + p.id.slice(2),
          seniorId: p.id,
        };
      if (publication.career) projection.career = v.role || v.tasks || "";
      if (publication.skills) projection.skills = v.skills || "";
      if (publication.wishes)
        projection.wishes = display(v.regions) + " · " + display(v.times);
      return [projection];
    });
  }
  function card(p) {
    return box(
      `<small>공개 인재 ${esc(p.id)}</small><h3>${esc(p.career || p.skills || "업무 프로필")}</h3>` +
        (p.skills ? "<p>" + esc(p.skills) + "</p>" : "") +
        (p.wishes ? '<p class="muted">' + esc(p.wishes) + "</p>" : "") +
        actions(
          action("공개 프로필 보기", "talent:" + p.id),
          action("인재 문의", "inquire:" + p.id, "primary"),
        ),
    );
  }
  function owner() {
    return member() ? phone(session().phone) : "";
  }
  function clearInquiry() {
    const s = state();
    s.drafts["BUS-03"] = {};
    s.inquirySent = false;
    s.inquiryOwner = "";
  }
  function startInquiry(id = null) {
    if (id && !publicProfiles().some((p) => p.id === id)) {
      toast("공개가 종료된 인재입니다. 인재풀에서 다시 선택해 주세요.");
      return;
    }
    clearInquiry();
    const s = state();
    s.inquiryTalent = id;
    if (id) s.talent = id;
    s.inquiryOwner = owner();
    s.drafts["BUS-03"] = {};
    navigate("BUS-03", true);
  }
  function talentSummary(id) {
    if (!id)
      return box(
        "<h3>고용지원사업 상담</h3><p>참여할 수 있는 지원사업과 대상 요건, 모집 시기, 신청 절차를 문의해 주세요.</p>",
        "soft",
      );
    const p = publicProfiles().find((p) => p.id === id);
    if (!p)
      return notice(
        "공개가 종료된 인재입니다. 인재풀에서 다시 선택해 주세요.",
        "warn",
      );
    return box(
      "<h3>문의할 인재</h3>" +
        row("공개 인재 번호", esc(p.id)) +
        [
          ["경력·경험", p.career],
          ["업무 역량", p.skills],
          ["희망조건", p.wishes],
        ]
          .filter(([, v]) => v)
          .map(([label, v]) => row(label, esc(v)))
          .join(""),
      "soft",
    );
  }
  function content(id) {
    if (guard(id) !== id) return authContent("BUS-LOGIN");
    const s = state();
    if (id === "BUS-03" && (s.inquiryOwner || "") !== owner()) {
      clearInquiry();
      s.inquiryOwner = owner();
    }
    const d = s.drafts[id] || {};
    if (id === "BUS-01") {
      const list = publicProfiles().filter((p) =>
        [p.career, p.skills, p.wishes]
          .join(" ")
          .includes(d["talent-query"] || ""),
      );
      return (
        intro(
          "경험 있는 인재를 만나보세요.",
          "공개에 동의한 업무 정보를 보고 담당 기관에 문의하세요.",
        ) +
        field("업무·경험·지역 검색", "talent-query", d["talent-query"] || "") +
        action("인재 찾기", "searchTalent", "primary") +
        notice(
          "회원 계정으로 인재를 살펴보고 문의할 수 있습니다. 시니어의 이름·연락처·건강·서류·인터뷰 원문은 공개되지 않습니다.",
        ) +
        (list.length
          ? `<div class="cards">${list.map(card).join("")}</div>`
          : '<div class="empty">조건에 맞는 공개 인재가 없습니다.</div>') +
        actions(action("지원사업 문의", "generalInquiry", "quiet"))
      );
    }
    if (id === "BUS-02") {
      const p = publicProfiles().find((p) => p.id === s.talent);
      if (!p)
        return (
          intro(
            "공개되지 않은 프로필입니다.",
            "공개 동의가 철회되었거나 더 이상 열람할 수 없습니다.",
          ) + go("공개 인재풀로", "BUS-01")
        );
      return (
        intro("공개 인재 " + esc(p.id), "공개에 동의한 항목만 표시됩니다.") +
        (p.career
          ? box("<h3>경력·경험 요약</h3><p>" + esc(p.career) + "</p>")
          : "") +
        (p.skills
          ? box("<h3>업무 역량</h3><p>" + esc(p.skills) + "</p>")
          : "") +
        (p.wishes
          ? box("<h3>근무 희망조건</h3><p>" + esc(p.wishes) + "</p>")
          : "") +
        notice("고용 문의는 담당 중개기관이 연결합니다.") +
        actions(
          action("인재 문의", "inquire:" + p.id, "primary"),
          go("인재풀로", "BUS-01", "quiet"),
        )
      );
    }
    if (id === "BUS-03") {
      const sent = s.inquiries.find((q) => q.id === s.inquirySent);
      if (sent)
        return (
          intro(
            (sent.kind === "support" ? "지원사업 문의" : "고용 문의") +
              "가 접수되었습니다.",
            "담당 기관에서 내용을 확인한 후 안내합니다.",
          ) +
          notice("시연 접수이며 실제 기관에는 전달되지 않습니다.") +
          box(
            row("문의번호", esc(sent.id)) +
              row(
                "문의 유형",
                sent.kind === "support" ? "지원사업 문의" : "고용 문의",
              ) +
              (sent.talentId ? row("관심 인재", esc(sent.talentId)) : "") +
              row("진행 상태", badge(sent.status)) +
              row("기업·기관명", esc(sent.company)) +
              row("담당자명", esc(sent.contactName)) +
              row("전화번호", esc(sent.phone)) +
              row("이메일", esc(sent.email || "미입력")) +
              row("필요한 업무·근무조건", esc(sent.body)) +
              row("고용지원사업 상담", sent.support ? "희망" : "희망하지 않음"),
          ) +
          actions(
            go("인재풀로", "BUS-01", "primary"),
            action("새 문의 작성", "newInquiry"),
          )
        );
      const v = d,
        m = member();
      if (!m?.company || !m.name || !m.phone)
        return (
          intro("계정 정보를 먼저 등록해 주세요.") +
          go("계정 정보 등록", "BUS-JOIN")
        );
      const talentInquiry = !!s.inquiryTalent;
      return (
        intro(
          talentInquiry ? "고용 문의" : "지원사업 문의",
          "문의 내용은 담당 중개기관에 전달됩니다.",
        ) +
        talentSummary(s.inquiryTalent) +
        box(
          "<h3>문의 담당자 정보</h3><p>계정에 등록된 정보를 사용합니다. 따로 입력하지 않아도 됩니다.</p>" +
            row("기업·기관명", esc(m.company)) +
            row("담당자명", esc(m.name)) +
            row("전화번호", esc(m.phone)) +
            row("이메일", esc(m.email || "미등록")),
        ) +
        area(
          talentInquiry
            ? "필요한 업무·근무조건 (필수)"
            : "지원사업 문의 내용 (필수)",
          "inquiry-body",
          v["inquiry-body"],
        ) +
        (talentInquiry
          ? check(
              "고용지원사업 상담도 받고 싶습니다",
              "support-request",
              !!v["support-request"],
            )
          : "") +
        box(
          "<h3>고용지원사업 안내</h3><p>근무 형태와 기업의 채용 여건에 맞춰 담당 기관이 대상 요건·모집 시기·참여 절차를 확인해 안내합니다.</p>",
        ) +
        check(
          "[필수] 문의 대응을 위한 연락처 수집·이용에 동의합니다",
          "inquiry-consent",
          !!v["inquiry-consent"],
        ) +
        actions(
          action("기관에 문의 접수", "submitInquiry", "primary"),
          go("인재풀로", "BUS-01", "quiet"),
        )
      );
    }
    return authContent(id);
  }
  function authenticationFields(id) {
    const a = session(),
      d = state().drafts[id] || {};
    if (a.verified && id === "BUS-JOIN")
      return box(
        badge("본인 인증 완료") +
          row("휴대전화", esc(a.phone)) +
          action("다른 번호로 인증", "auth-change-phone", "quiet"),
        "soft",
      );
    return `<div class="auth-methods">${field("휴대전화 번호", "phone", d.phone || a.phone, "tel")}${action(a.sentAt ? "인증번호 다시 받기" : "인증번호 받기", "auth-send-code", a.sentAt ? "" : "primary")}${a.sentAt ? field("인증번호 6자리", "otp") + '<small data-auth-timer="business">3분 이내에 입력해 주세요.</small>' + notice("화면 확인용 인증번호: 123456 · 실제 문자는 발송하지 않습니다.") + actions(action(id === "BUS-JOIN" ? "본인 인증 확인" : "로그인하기", "auth-verify-code", "primary")) : ""}<p class="error" role="alert" id="auth-error"></p></div>`;
  }
  function authContent(id) {
    const s = state(),
      d = s.drafts[id] || {},
      m = member(),
      consent = m?.consents || {};
    if (id === "BUS-LOGIN" || (id === "BUS-SETTINGS" && !m))
      return (
        intro(
          "민간 수요처 로그인",
          "공개 인재를 탐색하고 담당 기관과 연결하세요.",
        ) +
        authenticationFields("BUS-LOGIN") +
        actions(go("아직 계정이 없으신가요? 회원가입", "BUS-JOIN", "primary"))
      );
    if (id === "BUS-JOIN")
      return (
        intro(
          "민간 수요처 회원가입",
          "민간 수요처 계정에 필요한 기본정보를 입력해 주세요.",
        ) +
        authStep("business", 0) +
        badge("민간 수요처 계정") +
        field("기업·기관명 (필수)", "company", d.company || "") +
        field("담당자 이름 (필수)", "name", d.name || "") +
        authenticationFields(id) +
        field("업무 이메일 (선택)", "email", d.email || "", "email") +
        actions(
          action("다음 · 약관 확인", "auth-join-next", "primary"),
          go("로그인으로 돌아가기", "BUS-LOGIN", "quiet"),
        )
      );
    if (id === "BUS-TERMS")
      return (
        intro(
          "민간 수요처 약관 동의",
          "필수 항목을 확인하면 가입을 마칠 수 있습니다.",
        ) +
        authStep("business", 1) +
        box(
          check("[필수] 민간 수요처 서비스 이용약관에 동의합니다", "terms") +
            check("[필수] 개인정보 수집·이용에 동의합니다", "privacy") +
            termsText("business"),
        ) +
        box(
          check("[선택] 서비스 소식·혜택 안내를 받겠습니다", "marketing") +
            "<small>선택 항목에 동의하지 않아도 서비스를 이용할 수 있어요.</small>",
        ) +
        notice("공개 인재를 탐색하고 담당 기관에 문의할 수 있습니다.") +
        actions(
          action("동의하고 가입 완료", "auth-complete", "primary"),
          go("이전 · 기본정보 수정", "BUS-JOIN", "quiet"),
        )
      );
    return (
      intro(
        "민간 수요처 계정·동의 설정",
        "계정 정보와 서비스 이용 동의를 관리합니다.",
      ) +
      '<div class="split"><section>' +
      box(
        "<h3>계정 정보</h3>" +
          row("계정 유형", "민간 수요처") +
          row("기업·기관명", esc(m.company)) +
          row("담당자", esc(m.name)),
      ) +
      actions(
        go("서비스 홈", "BUS-01"),
        action("로그아웃", "auth-logout", "quiet"),
      ) +
      "</section><section>" +
      box(
        "<h3>민간 수요처 약관·동의</h3>" +
          row(
            "필수 동의",
            badge(consent.terms ? "동의 완료" : "동의 내역 확인"),
          ) +
          termsText("business") +
          check(
            "[선택] 서비스 소식·혜택 수신",
            "marketing",
            !!consent.marketing,
          ) +
          actions(action("선택 동의 저장", "auth-save-consents", "primary")),
      ) +
      "</section></div>"
    );
  }
  function handleAuth(name, d) {
    if (!name.startsWith("auth-")) return false;
    const s = state(),
      a = session();
    if (name === "auth-send-code") {
      const number = phone(d.phone);
      if (!/^01[016789]\d{7,8}$/.test(number)) {
        authError("휴대전화 번호를 올바르게 입력해 주세요.");
        return true;
      }
      if (a.sentAt && Date.now() - a.sentAt < 60000) {
        authError("60초 후 인증번호를 다시 받을 수 있어요.");
        return true;
      }
      clearInquiry();
      if (a.phone !== number) s.drafts["BUS-SETTINGS"] = {};
      if (a.phone !== number && ctx.current() === "BUS-LOGIN") {
        s.drafts["BUS-JOIN"] = {};
        s.drafts["BUS-TERMS"] = {};
      }
      Object.assign(a, {
        phone: number,
        sentAt: Date.now(),
        verified: false,
        signedIn: false,
        failures: 0,
      });
      render();
      toast("화면 확인용 인증번호는 123456입니다.");
    } else if (name === "auth-verify-code") {
      if (!a.sentAt || Date.now() - a.sentAt > 180000)
        invalidateCode("인증번호가 만료되었습니다. 다시 받아주세요.");
      else if (a.failures >= 5)
        invalidateCode(
          "5회 실패하여 인증번호가 무효화되었습니다. 다시 받아주세요.",
        );
      else if (phone(d.phone) !== a.phone)
        authError("번호가 변경되었습니다. 인증번호를 다시 받아주세요.");
      else if (d.otp !== "123456") {
        a.failures++;
        if (a.failures >= 5) {
          invalidateCode(
            "5회 실패하여 인증번호가 무효화되었습니다. 다시 받아주세요.",
          );
        } else authError(`인증번호가 맞지 않아요. (${a.failures}/5회)`);
      } else {
        a.verified = true;
        delete s.drafts[ctx.current()]?.otp;
        if (ctx.current() === "BUS-JOIN") {
          render();
          toast("본인 인증을 확인했습니다. 기본정보 입력을 이어가세요.");
        } else if (
          s.businessAccounts[a.phone]?.consents?.terms &&
          s.businessAccounts[a.phone]?.consents?.privacy
        ) {
          a.signedIn = true;
          clearInquiry();
          afterLogin();
        } else navigate("BUS-JOIN", true);
      }
    } else if (name === "auth-change-phone") {
      a.verified = false;
      a.signedIn = false;
      a.sentAt = 0;
      render();
    } else if (name === "auth-join-next") {
      if (!a.verified) toast("휴대전화 인증을 먼저 완료해 주세요.");
      else if (
        !d.company?.trim() ||
        !d.name?.trim() ||
        (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email))
      )
        toast("이름·소속 정보와 이메일 형식을 확인해 주세요.");
      else navigate("BUS-TERMS");
    } else if (name === "auth-complete") {
      const joined = s.drafts["BUS-JOIN"] || {};
      if (!a.verified || !joined.company?.trim() || !joined.name?.trim()) {
        toast("기본정보 입력과 본인 인증을 먼저 완료해 주세요.");
        navigate("BUS-JOIN");
      } else if (!d.terms || !d.privacy)
        toast("필수 약관과 개인정보 동의를 확인해 주세요.");
      else {
        s.businessAccounts[a.phone] = {
          company: joined.company.trim(),
          name: joined.name.trim(),
          phone: a.phone,
          email: joined.email?.trim() || "",
          consents: { terms: true, privacy: true, marketing: !!d.marketing },
          history: [
            {
              at: now(),
              action: "가입 동의",
              terms: true,
              privacy: true,
              marketing: !!d.marketing,
            },
          ],
        };
        a.signedIn = true;
        clearInquiry();
        afterLogin();
        toast("회원가입을 완료했습니다.");
      }
    } else if (name === "auth-save-consents") {
      const m = member();
      if (!m) {
        toast("로그인이 필요합니다.");
        navigate("BUS-LOGIN");
        return true;
      }
      m.consents = { ...m.consents, marketing: !!d.marketing };
      (m.history ||= []).push({
        at: now(),
        action: "선택 동의 변경",
        marketing: !!d.marketing,
      });
      render();
      toast("민간 수요처 계정의 선택 동의를 저장했습니다.");
    } else if (name === "auth-logout") {
      clearInquiry();
      s.drafts["BUS-JOIN"] = {};
      s.drafts["BUS-LOGIN"] = {};
      s.drafts["BUS-TERMS"] = {};
      s.drafts["BUS-SETTINGS"] = {};
      s.authSessions.business = {
        verified: false,
        signedIn: false,
        phone: "",
        sentAt: 0,
        failures: 0,
      };
      navigate("BUS-LOGIN");
    } else return false;
    return true;
  }
  function handle(name, d) {
    if (handleAuth(name, d)) return true;
    if (!member()) {
      state().businessReturnScreen =
        name.startsWith("inquire:") ||
        name === "generalInquiry" ||
        name === "submitInquiry"
          ? "BUS-03"
          : "BUS-01";
      if (name.startsWith("inquire:")) state().inquiryTalent = name.slice(8);
      navigate("BUS-LOGIN", true);
      toast("로그인 후 이용해 주세요.");
      return true;
    }
    const s = state();
    if (ctx.current() === "BUS-03" && (s.inquiryOwner || "") !== owner()) {
      clearInquiry();
      s.inquiryOwner = owner();
      render();
      toast("로그인 계정이 변경되었습니다. 문의 연락처를 다시 확인해 주세요.");
      return true;
    }
    if (name.startsWith("talent:")) {
      s.talent = name.slice(7);
      navigate("BUS-02");
      return true;
    }
    if (name.startsWith("inquire:")) {
      startInquiry(name.slice(8));
      return true;
    }
    if (name === "generalInquiry") {
      startInquiry();
      return true;
    }
    if (name === "newInquiry") {
      startInquiry(s.inquiryTalent);
      return true;
    }
    if (name === "searchTalent") {
      render();
      return true;
    }
    if (name !== "submitInquiry") return false;
    if (s.inquirySent && s.inquiries.some((q) => q.id === s.inquirySent)) {
      render();
      return true;
    }
    const m = member();
    if (!m?.company || !m.name || !/^0\d{8,10}$/.test(phone(m.phone))) {
      toast("계정 정보를 먼저 등록해 주세요.");
      navigate("BUS-JOIN");
      return true;
    }
    if (!d["inquiry-body"]?.trim() || !d["inquiry-consent"]) {
      toast("문의 내용과 문의 동의를 확인해 주세요.");
      return true;
    }
    const p = publicProfiles().find((p) => p.id === s.inquiryTalent);
    if (s.inquiryTalent && !p) {
      toast("공개가 종료된 인재입니다. 인재풀에서 다시 선택해 주세요.");
      return true;
    }
    const at = now(),
      q = {
        id: "DEMO-" + String(s.inquiries.length + 1).padStart(3, "0"),
        talentId: p?.id || null,
        seniorId: p?.seniorId || null,
        company: m.company,
        contactName: m.name,
        phone: phone(m.phone),
        email: m.email || "",
        body: d["inquiry-body"].trim(),
        kind: p ? "employment" : "support",
        support: !p || !!d["support-request"],
        status: "신규",
        at,
        history: [{ status: "신규", at, actor: "문의 접수", note: "" }],
        consentAt: at,
      };
    s.inquiries.push(q);
    s.inquirySent = q.id;
    render();
    return true;
  }
  function resolvePath(path) {
    const clean = path.split("?")[0].replace(/\/$/, "") || "/business";
    for (const [id, url] of Object.entries(BUSINESS_ROUTES))
      if (url === clean) return guard(id);
    const talent = clean.match(/^\/business\/talents\/([^/]+)$/);
    if (talent) {
      state().talent = decodeURIComponent(talent[1]);
      return guard("BUS-02");
    }
    return guard("BUS-01");
  }
  function targetPath(id) {
    return id === "BUS-02"
      ? "/business/talents/" + encodeURIComponent(state().talent)
      : BUSINESS_ROUTES[id] || "/business";
  }
  function shell(id, html) {
    id = guard(id);
    if (
      ["BUS-LOGIN", "BUS-JOIN", "BUS-TERMS"].includes(id) ||
      (id === "BUS-SETTINGS" && !member())
    )
      return authFrame(id === "BUS-SETTINGS" ? "BUS-LOGIN" : id, html);
    return `<div class="screen desktop public" data-screen="${id}"><header class="app-head"><a class="brand" href="/business" data-go="BUS-01">JOB담</a><nav aria-label="민간 수요처 메뉴">${go("공개 인재풀", "BUS-01", "quiet")} ${action("문의", "generalInquiry", "quiet")} ${go(member() ? "계정·동의 설정" : "로그인", member() ? "BUS-SETTINGS" : "BUS-LOGIN", "quiet")}</nav></header><main class="screen-body" id="org-content">${html}</main></div>`;
  }
  return {
    content,
    handle,
    resolvePath,
    targetPath,
    shell,
    publicProfiles,
    enterScreen,
    invalidateCode,
    guard,
  };
}
