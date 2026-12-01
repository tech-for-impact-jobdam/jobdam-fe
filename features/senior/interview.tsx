"use client";
import { useSeniorAuth } from "../auth/senior-context";
import { ApiInterview } from "../service-api/profile-interview";
import { useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { pendingInterviewSteps, resumeAnswers } from "./interview-queue";
import { Field } from "./field";
import { PublicConsentDialog } from "./public-consent-dialog";
import { interviewCommit } from "./interview-save";
import { VoicePanel } from "./voice-panel";
import { useSenior } from "./store";
import {
  initialQuestions,
  profileQuestions,
  storyQuestions,
  questionVisible,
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
        "예전에 하셨던 일·역할",
        "집이나 동네에서 하신 일·역할",
        "직접 맡아 하신 일·역할",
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
  return useSeniorAuth().mode === "api" ? <ApiInterview /> : <DemoInterview />;
}
function DemoInterview() {
  const { bfcacheId, push } = useRouter();
  const store = useSenior();
  const [saveError, setSaveError] = useState("");
  const publicDialog = useRef<HTMLDialogElement>(null);
  if (!store.ready) return <p role="status">정보를 불러오고 있어요.</p>;
  if (store.error)
    return (
      <p role="alert" className={s.error}>
        {store.error}
      </p>
    );
  const initial = resumeAnswers(store.data.answers, store.data.draft);
  const started = store.data.interviewSaved || !!store.data.draft;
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
          onClick={() => publicDialog.current?.showModal()}
        >
          작성한 답변 저장하기
        </button>
        <PublicConsentDialog
          dialog={publicDialog}
          error={saveError}
          onDecision={(shared) => {
            if (store.save(interviewCommit(store.data, initial, shared))) {
              publicDialog.current?.close();
              push("/senior/home");
            } else setSaveError("저장하지 못했어요. 다시 시도해 주세요.");
          }}
        />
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
    [editingSummary, setEditingSummary] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const publicDialog = useRef<HTMLDialogElement>(null);
  const step = queue[index],
    q = step.question;
  function change(code: string, value: Answer) {
    setAnswers((prev) => ({ ...prev, [code]: value }));
  }
  function move(next: number) {
    const direction = next > index ? 1 : -1;
    while (
      queue[next] &&
      (!questionVisible(queue[next].question, answers) ||
        (queue[next].summary && !answered(answers[queue[next].question.code])))
    )
      next += direction;
    setIndex(Math.max(0, Math.min(next, queue.length - 1)));
    setError("");
    setVoice(true);
    setEditingSummary(false);
    document.getElementById("interview-title")?.focus();
  }
  function advance() {
    if (index === queue.length - 1) finish(false);
    else move(index + 1);
  }
  function finish(draft: boolean, shared?: boolean) {
    if (!draft && shared === undefined) {
      publicDialog.current?.showModal();
      return;
    }
    const update = draft
      ? {
          draft: answers,
          draftStep: index,
          draftQueue: queue.map((step) => steps.indexOf(step)),
        }
      : interviewCommit(store.data, answers, shared === true);
    if (!store.save(update)) {
      setError("저장하지 못했어요. 입력 내용은 유지돼요. 다시 시도해 주세요.");
      return;
    }
    dialog.current?.close();
    publicDialog.current?.close();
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
        <>
          <p>직장에서 하신 일, 집안일이나 이웃을 도왔던 경험을 들려주세요.</p>
          <p>
            세 가지 질문에 말로 하거나 직접 써 주세요. 생각나지 않으면 다음으로
            넘어가도 괜찮아요.
          </p>
        </>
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
            <section className={s.voicePanel} aria-label="음성으로 답하기">
              <VoicePanel key={q.code} />
            </section>
          ) : (
            <Field
              question={{ ...q, label: "경험 이야기 답변", type: "textarea" }}
              answers={answers}
              onChange={change}
            />
          )}
          {!q.required && (
            <button
              className={`${s.textButton} ${s.exit}`}
              onClick={() => advance()}
            >
              다음에 답하기
            </button>
          )}
        </>
      ) : step.summary ? (
        <section className={s.card}>
          <h2>{q.label}</h2>
          {editingSummary ? (
            <label className={s.field}>
              <textarea
                aria-label={q.label + " 수정"}
                value={String(answers[q.code] ?? "")}
                onChange={(e) => change(q.code, e.target.value)}
              />
            </label>
          ) : (
            <p className={s.answerText}>{String(answers[q.code] ?? "")}</p>
          )}
          <button
            className={s.secondary}
            onClick={() => setEditingSummary((previous) => !previous)}
          >
            {editingSummary ? "수정 완료" : "수정하기"}
          </button>
        </section>
      ) : (
        <Field key={q.code} question={q} answers={answers} onChange={change} />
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
          {index === queue.length - 1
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
      <PublicConsentDialog
        dialog={publicDialog}
        error={error}
        onDecision={(shared) => finish(false, shared)}
      />
      <dialog ref={dialog} className={s.dialog} aria-labelledby="exit-title">
        <h2 id="exit-title">작성한 내용을 저장할까요?</h2>
        <p>저장하지 않으면 지금까지 작성한 내용은 모두 사라집니다.</p>
        <button
          type="button"
          className={s.dialogClose}
          aria-label="닫기"
          onClick={() => dialog.current?.close()}
        >
          ×
        </button>
        <div className={s.nav}>
          <button
            className={s.secondary}
            onClick={() => {
              dialog.current?.close();
              router.push("/senior/home");
            }}
          >
            아니오
          </button>
          <button className={s.button} onClick={() => finish(true)}>
            저장
          </button>
        </div>
      </dialog>
    </>
  );
}
