"use client";
import { useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { pendingInterviewSteps, resumeAnswers } from "./interview-queue";
import { Field } from "./field";
import { useSenior } from "./store";
import {
  initialQuestions,
  profileQuestions,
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
    question: {
      code: `story_${i}`,
      label,
      type: "story" as const,
      required: i === 2,
    },
    stage: 2,
  })),
  ...storyQuestions.map((_, i) => ({
    question: {
      code: `story_${i}`,
      label: [
        "직장에서 하신 일",
        "집이나 동네에서 하신 일",
        "직접 맡아 하신 일",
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
const existingCodes = new Set(steps.map((step) => step.question.code));
steps.push(
  ...profileQuestions
    .filter((q) => !existingCodes.has(q.code))
    .map((question, i) => ({ question, stage: 12 + i })),
);
export function Interview() {
  const { bfcacheId } = useRouter();
  const store = useSenior();
  const [saveError, setSaveError] = useState("");
  if (!store.ready) return <p role="status">정보를 불러오고 있어요.</p>;
  if (store.error)
    return (
      <p role="alert" className={s.error}>
        {store.error}
      </p>
    );
  const initial = resumeAnswers(store.data.answers, store.data.draft);
  const started =
    store.data.interviewSaved ||
    !!store.data.draft ||
    Object.entries(initial).some(
      ([code, value]) => code !== "phone" && answered(value),
    );
  if (
    !pendingInterviewSteps(steps, initial, started).length &&
    store.data.draft
  )
    return (
      <>
        <h1>작성한 답변을 저장해 주세요.</h1>
        <p>미응답 질문은 없어요. 작성한 답변을 저장하면 프로필에 반영돼요.</p>
        {saveError && (
          <p className={s.error} role="alert">
            {saveError}
          </p>
        )}
        <button
          className={s.button}
          onClick={() => {
            if (
              !store.save({
                answers: initial,
                draft: null,
                draftStep: 0,
                draftQueue: undefined,
                interviewSaved: true,
              })
            )
              setSaveError("저장하지 못했어요. 다시 시도해 주세요.");
          }}
        >
          작성한 답변 저장하기
        </button>
      </>
    );
  if (!pendingInterviewSteps(steps, initial, started).length)
    return (
      <>
        <h1>인터뷰 답변을 모두 저장했어요.</h1>
        <p>추가 정보는 내 정보에서 수정할 수 있어요.</p>
        <Link className={s.button} href="/senior/profile">
          내 정보 확인하기
        </Link>
      </>
    );
  // A new entry must rebuild the pending queue from storage. Next.js preserves
  // this route's local state between navigations unless its form key changes.
  return <InterviewForm key={bfcacheId} initial={initial} saved={started} />;
}
function InterviewForm({
  initial,
  saved,
}: {
  initial: Answers;
  saved: boolean;
}) {
  const store = useSenior(),
    router = useRouter();
  const [answers, setAnswers] = useState<Answers>(initial);
  const [queue] = useState(() => pendingInterviewSteps(steps, initial, saved));
  const [index, setIndex] = useState(0),
    [error, setError] = useState(""),
    [voice, setVoice] = useState(true),
    [voiceNotice, setVoiceNotice] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const step = queue[index],
    q = step.question;
  function change(code: string, value: Answer) {
    setAnswers((prev) => ({ ...prev, [code]: value }));
  }
  function move(next: number) {
    const direction = next > index ? 1 : -1;
    while (
      queue[next]?.summary &&
      !answered(answers[queue[next].question.code])
    )
      next += direction;
    setIndex(Math.max(0, Math.min(next, queue.length - 1)));
    setError("");
    setVoice(true);
    setVoiceNotice(false);
    document.getElementById("interview-title")?.focus();
  }
  function advance(skip = false) {
    if (!skip && q.required && !answered(answers[q.code])) {
      setError(
        q.type === "story"
          ? "답변을 입력해 주세요. 경험이 없다면 ‘없음’이라고 적어 주세요."
          : `${q.label} 항목을 입력하거나 선택해 주세요.`,
      );
      return;
    }
    if (index === queue.length - 1) finish(false);
    else move(index + 1);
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
      <h1 className={s.interviewTitle} tabIndex={-1} id="interview-title">
        {q.title ??
          (q.type === "story"
            ? q.label
            : q.code === "LIFE_EXPERIENCE"
              ? q.label
              : "내 정보 채우기")}
      </h1>
      <div className={s.progress}>
        <span>
          {saved ? `${index + 1} / ${queue.length}` : `${step.stage} / 11`}
        </span>
        <span>프로필 인터뷰</span>
      </div>
      {saved && !queue.some((step) => step.question.required) && (
        <p className={s.muted}>
          필수정보 등록을 완료했어요. 추가 질문은 원할 때 답할 수 있어요.
        </p>
      )}
      <progress
        aria-label="인터뷰 진행"
        value={saved ? index + 1 : step.stage}
        max={saved ? queue.length : 11}
      />
      {q.type === "intro" ? (
        <p>
          직장에서 하신 일, 집안일이나 이웃을 도왔던 경험을 들려주세요. 세 가지
          질문에 말로 하거나 직접 써 주세요. 앞의 두 질문은 나중에 답할 수
          있어요. 마지막 질문에는 직접 해보신 일을 한 가지 이상 적어 주세요.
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
            <section
              className={`${s.card} ${s.voicePanel}`}
              aria-label="음성으로 답하기"
            >
              <p>마이크 버튼을 누르고 말씀해 주세요</p>
              <button
                className={s.microphone}
                aria-label="말하기 시작"
                onClick={() => setVoiceNotice(true)}
              >
                <svg aria-hidden="true" viewBox="0 0 32 32" fill="none">
                  <rect
                    x="11"
                    y="3"
                    width="10"
                    height="17"
                    rx="5"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M6 15v2a10 10 0 0020 0v-2M16 27v4M10 31h12"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  />
                </svg>
              </button>
              <strong>누르면 말하기 시작</strong>
              {voiceNotice && (
                <p className={s.muted} role="status">
                  음성 연결을 준비 중이에요. 지금은 ‘직접 쓰기’로 답할 수
                  있어요.
                </p>
              )}
            </section>
          ) : (
            <Field
              question={{ ...q, label: "경험 이야기 답변", type: "textarea" }}
              answers={answers}
              onChange={change}
            />
          )}
          {q.required ? (
            <p className={s.notice}>
              필수 질문이에요. 직접 해보신 일을 한 가지 이상 알려주세요. 경험이
              없다면 ‘없음’이라고 적어 주세요.
            </p>
          ) : (
            <button
              className={`${s.textButton} ${s.exit}`}
              onClick={() => advance(true)}
            >
              다음에 답하기
            </button>
          )}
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
          onClick={() => move(index - 1)}
        >
          이전
        </button>
        <button className={s.button} onClick={() => advance()}>
          {q.type === "intro"
            ? "이야기 시작하기"
            : step.summary
              ? "내용 확인"
              : index === queue.length - 1
                ? "저장하기"
                : q.code === "name"
                  ? "성명 입력 완료"
                  : "다음"}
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
        <p>저장하지 않으면 지금까지 작성한 내용은 모두 사라집니다.</p>
        <p className={s.muted}>이전에 저장한 답변과 초안은 그대로 보관돼요.</p>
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
