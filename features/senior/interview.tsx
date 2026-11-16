"use client";
import { useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Field } from "./field";
import { useSenior } from "./store";
import {
  initialQuestions,
  storyQuestions,
  answered,
  type Answers,
  type Answer,
  type Question,
} from "./questions";
import s from "./senior.module.css";
type Step = { question: Question; stage: number; summary?: boolean };
const steps: Step[] = [
  { question: initialQuestions[0], stage: 1 },
  {
    question: {
      code: "intro",
      label: "경험 이야기",
      title: initialQuestions[1].title,
      type: "intro",
    },
    stage: 2,
  },
  ...storyQuestions.map((label, i) => ({
    question: { code: `story_${i}`, label, type: "story" as const },
    stage: 2,
  })),
  ...storyQuestions.map((_, i) => ({
    question: {
      code: `story_${i}`,
      label: [
        "직장에서 하신 일",
        "집이나 동네에서 하신 일",
        "直接 맡아 하신 일",
      ][i],
      title: "정리한 내용을 확인해 주세요.",
      type: "textarea" as const,
    },
    stage: 2,
    summary: true,
  })),
  ...initialQuestions
    .slice(2)
    .map((question, i) => ({ question, stage: i + 3 })),
];
export function Interview() {
  const store = useSenior();
  if (!store.ready) return <p role="status">정보를 불러오고 있어요.</p>;
  if (store.error)
    return (
      <p role="alert" className={s.error}>
        {store.error}
      </p>
    );
  if (
    store.data.interviewSaved &&
    !store.data.draft &&
    steps
      .filter((step) => step.question.type !== "intro" && !step.summary)
      .every((step) => answered(store.data.answers[step.question.code]))
  )
    return (
      <>
        <h1>인터뷰 답변을 모두 저장했어요.</h1>
        <p>추가 정보는 내 정보에서 수정할 수 있어요.</p>
        <Link className={s.button} href="/senior/profile">
          내 정보 확인하기
        </Link>
      </>
    );
  return (
    <InterviewForm
      initial={store.data.draft ?? store.data.answers}
      start={store.data.draft ? store.data.draftStep : 0}
      saved={store.data.interviewSaved}
    />
  );
}
function InterviewForm({
  initial,
  start,
  saved,
}: {
  initial: Answers;
  start: number;
  saved: boolean;
}) {
  const store = useSenior(),
    router = useRouter();
  const [answers, setAnswers] = useState<Answers>(initial);
  const [pending] = useState(() =>
    saved && !store.data.draft
      ? steps.filter(
          (step) =>
            step.question.type !== "intro" &&
            !step.summary &&
            !answered(initial[step.question.code]),
        )
      : store.data.draftQueue
        ? store.data.draftQueue.map((i) => steps[i]).filter(Boolean)
        : steps,
  );
  const queue = pending.length ? pending : steps;
  const [index, setIndex] = useState(Math.min(start, queue.length - 1)),
    [error, setError] = useState(""),
    [voice, setVoice] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const step = queue[index],
    q = step.question;
  function change(code: string, value: Answer) {
    setAnswers((prev) => ({ ...prev, [code]: value }));
  }
  function finish(draft: boolean) {
    const update = draft
      ? {
          draft: answers,
          draftStep: index,
          draftQueue: queue.map((step) => steps.indexOf(step)),
        }
      : {
          answers,
          draft: null,
          draftStep: 0,
          draftQueue: undefined,
          interviewSaved: true,
        };
    if (!store.save(update)) {
      setError("저장하지 못했어요. 입력 내용은 유지돼요. 다시 시도해 주세요.");
      return;
    }
    dialog.current?.close();
    router.push("/senior/home");
  }
  return (
    <>
      <h1 tabIndex={-1} id="interview-title">
        {q.title ??
          (q.type === "story"
            ? q.label
            : q.code === "LIFE_EXPERIENCE"
              ? q.label
              : "내 정보 채우기")}
      </h1>
      <div className={s.progress}>
        <span>{step.stage} / 11</span>
        <span>프로필 인터뷰</span>
      </div>
      <progress aria-label="인터뷰 진행" value={step.stage} max={11} />
      {q.type === "intro" ? (
        <p>
          직장에서 하신 일, 집안일이나 이웃을 도왔던 경험을 들려주세요. 세 가지
          질문에 말로 하거나 직접 써 주세요. 생각나지 않으면 다음으로 넘어가도
          괜찮아요.
        </p>
      ) : q.type === "story" ? (
        <>
          <p className={s.eyebrow}>
            경험 이야기 {Number(q.code.slice(-1)) + 1} / 3
          </p>
          <div className={s.tabs} role="tablist" aria-label="답변 방법">
            <button
              role="tab"
              aria-selected={voice}
              onClick={() => setVoice(true)}
            >
              말로 하기
            </button>
            <button
              role="tab"
              aria-selected={!voice}
              onClick={() => setVoice(false)}
            >
              직접 쓰기
            </button>
          </div>
          {voice ? (
            <section className={s.card}>
              <p>음성 입력은 아직 연결되지 않았어요.</p>
              <button className={s.secondary} onClick={() => setVoice(false)}>
                직접 쓰기로 답하기
              </button>
            </section>
          ) : (
            <Field
              question={{ ...q, type: "textarea" }}
              answers={answers}
              onChange={change}
            />
          )}
          <details>
            <summary>AI 분석 선택 동의</summary>
            <label className={s.check}>
              <input
                type="checkbox"
                checked={store.data.aiConsent}
                onChange={(e) => {
                  if (!store.save({ aiConsent: e.target.checked }))
                    setError("동의를 저장하지 못했어요.");
                }}
              />
              <span>
                [선택] 답변을 AI로 분석해 프로필을 정리하는 데 동의합니다
              </span>
            </label>
            <p className={s.muted}>
              현재는 AI를 호출하지 않고 직접 입력한 원문을 확인해요.
            </p>
          </details>
        </>
      ) : (
        <>
          {step.summary && (
            <p className={s.muted}>
              자동 분석은 연결 전이에요. 입력하신 내용을 확인하고 수정해 주세요.
            </p>
          )}
          <Field question={q} answers={answers} onChange={change} />
        </>
      )}
      {error && (
        <p className={s.error} role="alert">
          {error}
        </p>
      )}
      <div className={s.nav}>
        <button
          className={s.secondary}
          disabled={index === 0}
          onClick={() => {
            setIndex(index - 1);
            setError("");
          }}
        >
          이전
        </button>
        <button
          className={s.button}
          onClick={() => {
            if (index === queue.length - 1) finish(false);
            else {
              setIndex(index + 1);
              setError("");
              setVoice(false);
              document.getElementById("interview-title")?.focus();
            }
          }}
        >
          {index === queue.length - 1 ? "저장" : "다음"}
        </button>
      </div>
      <button
        className={`${s.textButton} ${s.exit}`}
        onClick={() => dialog.current?.showModal()}
      >
        나가기
      </button>
      <dialog ref={dialog} className={s.dialog} aria-labelledby="exit-title">
        <h2 id="exit-title">작성한 내용을 저장할까요?</h2>
        <p>저장하면 지금 작성 중인 단계부터 이어갈 수 있어요.</p>
        <button className={s.button} onClick={() => finish(true)}>
          저장하고 나가기
        </button>
        <button
          className={s.secondary}
          onClick={() => {
            dialog.current?.close();
            router.push("/senior/home");
          }}
        >
          아니오 · 저장하지 않고 나가기
        </button>
        <button
          className={s.textButton}
          onClick={() => dialog.current?.close()}
        >
          계속 작성하기
        </button>
      </dialog>
    </>
  );
}
