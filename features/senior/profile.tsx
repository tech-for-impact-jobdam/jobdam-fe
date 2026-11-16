"use client";
import Link from "next/link";
import { useState, useRef } from "react";
import { useSenior } from "./store";
import { completion } from "./completion";
import { Field } from "./field";
import {
  basicQuestions,
  workQuestions,
  preferenceQuestions,
  type Answers,
  type Answer,
} from "./questions";
import s from "./senior.module.css";
export function Profile() {
  const store = useSenior();
  const [editing, setEditing] = useState(false),
    [tab, setTab] = useState(0),
    [index, setIndex] = useState(0),
    [values, setValues] = useState<Answers>({}),
    [message, setMessage] = useState("");
  const exit = useRef<HTMLDialogElement>(null);
  if (!store.ready) return <p role="status">정보를 불러오고 있어요.</p>;
  if (store.error)
    return (
      <p role="alert" className={s.error}>
        {store.error}
      </p>
    );
  const d = store.data,
    progress = completion(d.answers, d.termsAt, d.homeState !== "incomplete"),
    groups = [basicQuestions, workQuestions, preferenceQuestions],
    questions = groups[tab],
    q = questions[index];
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
            {["기본정보", "가능한 작업", "희망조건"].map((name, i) => (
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
            ))}
          </div>
          <p className={s.muted}>
            {index + 1} / {questions.length}
          </p>
          <Field question={q} answers={values} onChange={change} />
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
          {!d.interviewSaved ? (
            <section className={`${s.card} ${s.highlight}`}>
              <h2>
                프로필 등록을
                <br />
                완료해 주세요
              </h2>
              <p>
                인터뷰를 마치면
                <br />내 정보를 한눈에 볼 수 있어요.
              </p>
              <div className={s.progress}>
                <span>필수정보 완성도</span>
                <strong>{progress.percent}%</strong>
              </div>
              <progress
                aria-label="내 프로필 완성도"
                value={progress.percent}
                max={100}
              />
              <Link className={s.button} href="/senior/interview">
                프로필 완성하러 가기
              </Link>
            </section>
          ) : (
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
              <p className={s.notice}>
                필수정보 완성도 {progress.percent}% ·{" "}
                {progress.institutionPending
                  ? "기관 확인·서류 확인 전"
                  : "필수정보 확인 완료"}
              </p>
            </>
          )}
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
          <Link className={s.secondary} href="/senior/experience">
            경력·경험 수정하기
          </Link>
          <section className={s.card}>
            <h2>설정</h2>
            <details>
              <summary>민간 기업에 프로필 공개</summary>
              <p>
                공개할 항목을 직접 선택해 주세요. 이름·연락처·작업 수행조건·원본
                서류·인터뷰는 공개하지 않아요.
              </p>
              {["경력·경험 요약", "업무 역량", "희망 근무조건"].map((field) => (
                <label className={`${s.check} ${s.field}`} key={field}>
                  <input
                    type="checkbox"
                    checked={d.publicFields.includes(field)}
                    onChange={(e) => {
                      const fields = e.target.checked
                        ? [...d.publicFields, field]
                        : d.publicFields.filter((f) => f !== field);
                      setMessage(
                        store.save({ publicFields: fields })
                          ? "공개 범위를 저장했어요."
                          : "저장하지 못했어요.",
                      );
                    }}
                  />
                  <span>{field} 공개에 동의합니다</span>
                </label>
              ))}
              <p className={s.muted}>
                {d.publicFields.length
                  ? "선택한 항목만 공개에 동의했어요."
                  : "현재 프로필은 비공개예요."}
              </p>
            </details>
            <details>
              <summary>약관·동의</summary>
              <p>
                필수 이용약관·개인정보 이용:{" "}
                {d.termsAt ? "동의 완료" : "미동의"}
              </p>
              <label className={`${s.check} ${s.field}`}>
                <input
                  type="checkbox"
                  checked={d.marketing}
                  onChange={(e) =>
                    setMessage(
                      store.save({ marketing: e.target.checked })
                        ? "동의를 저장했어요."
                        : "저장하지 못했어요.",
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
                    setMessage(
                      store.save({ aiConsent: e.target.checked })
                        ? "동의를 저장했어요."
                        : "저장하지 못했어요.",
                    )
                  }
                />
                <span>[선택] 인터뷰 AI 분석</span>
              </label>
              <p className={s.muted}>
                선택 항목에 동의하지 않아도 이용할 수 있어요.
              </p>
            </details>
          </section>
        </>
      )}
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
