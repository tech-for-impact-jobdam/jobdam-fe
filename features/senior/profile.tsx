"use client";
import { useSeniorAuth } from "../auth/senior-context";
import { ApiProfile } from "../service-api/senior";
import Link from "next/link";
import { SeniorLogout } from "../auth/senior-logout";
import { useState, useRef } from "react";
import { useSenior } from "./store";
import { completion } from "./completion";
import { publicProfileShared } from "../org-workspace/profile-history.mjs";
import { ServiceTerms, PrivacyConsent } from "./policies";
import { Field } from "./field";
import {
  basicQuestions,
  initialQuestions,
  storyQuestions,
  remainingQuestions,
  workQuestions,
  preferenceQuestions,
  type Answers,
  type Answer,
} from "./questions";
import s from "./senior.module.css";
export function Profile(props: { initialEditing?: boolean }) {
  return useSeniorAuth().mode === "api" ? (
    <ApiProfile />
  ) : (
    <DemoProfile {...props} />
  );
}
function DemoProfile({ initialEditing = false }: { initialEditing?: boolean }) {
  const store = useSenior();
  const [editing, setEditing] = useState(initialEditing),
    [tab, setTab] = useState(0),
    [index, setIndex] = useState(0),
    [values, setValues] = useState<Answers>({}),
    [message, setMessage] = useState(""),
    [publicDraft, setPublicDraft] = useState<string[] | null>(null);
  const exit = useRef<HTMLDialogElement>(null);
  if (!store.ready) return <p role="status">정보를 불러오고 있어요.</p>;
  if (store.error)
    return (
      <p role="alert" className={s.error}>
        {store.error}
      </p>
    );
  const d = store.data,
    progress = completion(d, store.organizationState),
    groups = [
      basicQuestions,
      workQuestions,
      preferenceQuestions,
      [
        ...storyQuestions.map((label, i) => ({
          code: `story_${i}`,
          label,
          type: "textarea" as const,
          required: i === 2,
        })),
        initialQuestions[2],
      ],
    ],
    questions = groups[tab],
    q = questions[index];
  function recordConsent(
    subject: string,
    value: string,
    change: Parameters<typeof store.save>[0],
  ) {
    const ok = store.save({
      ...change,
      consentHistory: [
        ...(d.consentHistory ?? []),
        {
          subject,
          value,
          at: new Date().toISOString(),
          version: d.consentVersion,
        },
      ],
    });
    setMessage(ok ? "설정을 저장했어요." : "저장하지 못했어요.");
    return ok;
  }
  function save() {
    if (!store.save({ answers: { ...d.answers, ...values } })) {
      setMessage("저장하지 못했어요. 입력 내용은 유지돼요.");
      return;
    }
    exit.current?.close();
    setEditing(false);
    setMessage("정보를 저장했어요.");
  }
  function change(code: string, value: Answer) {
    setValues((prev) => ({ ...prev, [code]: value }));
  }
  const show = (code: string) =>
    Array.isArray(d.answers[code])
      ? (d.answers[code] as string[]).join(" · ")
      : d.answers[code] || "미입력";
  return (
    <>
      <h1>내 정보</h1>
      {editing ? (
        <>
          <div role="tablist" aria-label="정보 종류" className={s.tabs}>
            {["기본정보", "가능한 작업", "희망조건", "경험 이야기"].map(
              (name, i) => (
                <button
                  key={name}
                  role="tab"
                  aria-selected={tab === i}
                  onClick={() => {
                    setTab(i);
                    setIndex(0);
                  }}
                >
                  {name}
                </button>
              ),
            )}
          </div>
          <p className={s.muted}>
            {index + 1} / {questions.length}
          </p>
          <Field
            question={q}
            answers={{ ...d.answers, ...values }}
            onChange={change}
          />
          <div className={s.nav}>
            <button
              className={s.secondary}
              disabled={index === 0}
              onClick={() => setIndex(index - 1)}
            >
              이전
            </button>
            <button
              className={s.button}
              onClick={() =>
                index === questions.length - 1 ? save() : setIndex(index + 1)
              }
            >
              {index === questions.length - 1 ? "저장" : "다음"}
            </button>
          </div>
          <button
            className={`${s.textButton} ${s.exit}`}
            onClick={() => exit.current?.showModal()}
          >
            나가기
          </button>
          <Link href="/senior/experience" className={s.secondary}>
            경력·자격·서류 보기
          </Link>
        </>
      ) : (
        <>
          {progress.percent < 100 && (
            <section className={`${s.card} ${s.highlight}`}>
              <h2>프로필 등록을 완료해 주세요</h2>
              <div className={s.progress}>
                <span>필수정보 완성도</span>
                <strong>{progress.percent}%</strong>
              </div>
              <progress
                aria-label="필수정보 완성도"
                value={progress.percent}
                max={100}
              />
              <p>
                {remainingQuestions(d.answers).length
                  ? "아직 작성하지 않은 정보를 이어서 알려주세요."
                  : "작성은 마쳤어요. 기관 확인·서류 확인이 남아 있어요."}
              </p>
              <Link
                className={s.button}
                href={
                  remainingQuestions(d.answers).length || d.draft
                    ? "/senior/interview"
                    : "/senior/experience"
                }
              >
                {remainingQuestions(d.answers).length || d.draft
                  ? "남은 질문 이어서 작성하기"
                  : "서류 확인하기"}
              </Link>
            </section>
          )}
          {d.interviewSaved && progress.complete && (
            <>
              {[
                [
                  "기본정보",
                  [
                    ["성함", "name"],
                    ["연락처", "phone"],
                    ["생년월일", "birth_date"],
                    ["주소", "address"],
                  ],
                ],
                ["경력·경험", [["직접 맡아 하신 일", "story_2"]]],
                [
                  "희망 근무조건",
                  [
                    ["근무지역", "regions"],
                    ["가능한 요일", "WORK_DAYS"],
                    ["시간대", "WORK_SLOTS"],
                    ["하고 싶은 일", "PREFERRED_TASKS"],
                    ["출퇴근", "COMMUTE_MODES"],
                  ],
                ],
                [
                  "작업·환경",
                  [
                    ["편하게 걷는 시간", "WALK_DURATION"],
                    ["옮길 수 있는 무게", "CARRY_WEIGHT"],
                    ["피하거나 조정할 환경", "ENV_SUPPORT"],
                  ],
                ],
              ].map(([title, fields]) => (
                <section className={s.card} key={String(title)}>
                  <h2>{String(title)}</h2>
                  <dl>
                    {(fields as string[][]).map(([label, code]) => (
                      <div key={code}>
                        <dt>{label}</dt>
                        <dd>{show(code)}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
              {progress.percent === 100 && (
                <>
                  <div className={s.progress}>
                    <span>필수정보 완성도</span>
                    <strong>100%</strong>
                  </div>
                  <progress
                    aria-label="필수정보 완성도"
                    value={100}
                    max={100}
                  />
                </>
              )}
            </>
          )}
          {progress.complete && (
            <button
              className={s.button}
              onClick={() => {
                setValues(d.answers);
                setTab(0);
                setIndex(0);
                setEditing(true);
                setMessage("");
              }}
            >
              정보 수정하기
            </button>
          )}
          {progress.complete && (
            <Link className={s.secondary} href="/senior/experience">
              경력·경험 수정하기
            </Link>
          )}
          <section className={s.card}>
            <h2>설정</h2>
            <details>
              <summary>민간 기업에 프로필 공개</summary>
              <p>이름·연락처는 공개하지 않아요.</p>
              <label className={`${s.check} ${s.field}`}>
                <input
                  type="checkbox"
                  checked={
                    publicDraft !== null
                      ? publicDraft.length > 0
                      : publicProfileShared(d)
                  }
                  onChange={(e) => {
                    setPublicDraft(
                      e.target.checked
                        ? ["경력·경험 요약", "업무 역량", "희망 근무조건"]
                        : [],
                    );
                    setMessage("");
                  }}
                />
                <span>아래 정보를 민간 기업에 공개합니다</span>
              </label>
              <ul>
                <li>경력 요약</li>
                <li>할 수 있는 일</li>
                <li>희망 일자리·지역·시간</li>
              </ul>
              <button
                className={s.button}
                onClick={() => {
                  const selected =
                    publicDraft ??
                    (publicProfileShared(d)
                      ? ["경력·경험 요약", "업무 역량", "희망 근무조건"]
                      : []);
                  if (
                    recordConsent(
                      "프로필 공개 범위",
                      selected.length ? selected.join(" · ") : "비공개",
                      {
                        publicFields: selected,
                        publicShared: selected.length > 0,
                      },
                    )
                  ) {
                    setPublicDraft(null);
                    setMessage(
                      "공개 설정을 저장했어요. 현재는 시연용으로만 저장되며 외부에 전달되지 않아요.",
                    );
                  }
                }}
              >
                공개 설정 저장
              </button>
              {publicProfileShared(d) && (
                <button
                  className={s.secondary}
                  onClick={() => {
                    if (
                      recordConsent("프로필 공개 범위", "비공개", {
                        publicShared: false,
                        publicFields: [],
                      })
                    )
                      setPublicDraft(null);
                  }}
                >
                  공개 중단하기
                </button>
              )}
              {publicDraft !== null && (
                <p className={s.muted}>
                  선택한 내용은 저장 버튼을 눌러야 반영돼요.
                </p>
              )}
              <p className={s.muted}>
                {publicProfileShared(d)
                  ? "아래 업무 정보를 공개하는 데 동의했어요."
                  : "현재 프로필은 비공개예요."}
              </p>
            </details>
            <details>
              <summary>약관·동의</summary>
              <p>
                필수 이용약관·개인정보 이용:{" "}
                {d.termsAt ? "동의 완료" : "미동의"}
              </p>
              <details>
                <summary>이용약관 보기</summary>
                <ServiceTerms />
              </details>
              <details>
                <summary>개인정보 수집·이용 내용 보기</summary>
                <PrivacyConsent />
              </details>
              <label className={`${s.check} ${s.field}`}>
                <input
                  type="checkbox"
                  checked={d.marketing}
                  onChange={(e) =>
                    recordConsent(
                      "서비스 소식·혜택 안내",
                      e.target.checked ? "동의" : "철회",
                      { marketing: e.target.checked },
                    )
                  }
                />
                <span>[선택] 서비스 소식·혜택 안내</span>
              </label>
              <label className={`${s.check} ${s.field}`}>
                <input
                  type="checkbox"
                  checked={d.aiConsent}
                  onChange={(e) =>
                    recordConsent(
                      "인터뷰 AI 분석",
                      e.target.checked ? "동의" : "철회",
                      { aiConsent: e.target.checked },
                    )
                  }
                />
                <span>[선택] 인터뷰 AI 분석</span>
              </label>
              <p className={s.muted}>
                선택 항목에 동의하지 않아도 이용할 수 있어요. 현재 문자 안내·AI
                분석은 실행되지 않아요.
              </p>
              <details>
                <summary>동의 변경 이력</summary>
                {d.termsAt && (
                  <p className={s.muted}>
                    필수 약관 최근 동의:{" "}
                    {new Date(d.termsAt).toLocaleString("ko-KR", {
                      timeZone: "Asia/Seoul",
                    })}
                  </p>
                )}
                {d.consentHistory?.length ? (
                  <ul>
                    {[...d.consentHistory].reverse().map((entry, i) => (
                      <li key={`${entry.at}-${i}`}>
                        <strong>
                          {entry.subject}: {entry.value}
                        </strong>
                        <br />
                        <small>
                          {new Date(entry.at).toLocaleString("ko-KR", {
                            timeZone: "Asia/Seoul",
                          })}
                          {entry.version
                            ? ` · ${entry.version.replace("local-draft-", "약관 초안 ")}`
                            : ""}
                        </small>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    아직 기록된 변경 이력이 없어요. 이전의 변경 내역은 소급해서
                    생성하지 않아요.
                  </p>
                )}
              </details>
            </details>
          </section>
        </>
      )}
      {!editing && <SeniorLogout />}
      {message && (
        <p role="status" className={s.notice}>
          {message}
        </p>
      )}
      <dialog ref={exit} className={s.dialog} aria-labelledby="profile-exit">
        <h2 id="profile-exit">수정한 내용을 저장할까요?</h2>
        <button className={s.button} onClick={save}>
          저장하고 나가기
        </button>
        <button
          className={s.secondary}
          onClick={() => {
            exit.current?.close();
            setEditing(false);
          }}
        >
          아니오 · 저장하지 않고 나가기
        </button>
        <button className={s.textButton} onClick={() => exit.current?.close()}>
          계속 작성하기
        </button>
      </dialog>
    </>
  );
}
