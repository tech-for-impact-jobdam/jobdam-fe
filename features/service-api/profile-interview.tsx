"use client";
import { VoiceRecorder } from "./voice-recorder";
import Link from "next/link";
import { storyText } from "./profile-ai";
import {
  ProfileQuestionFields,
  questionTitle,
} from "./profile-question-fields";
import { PublicConsentDialog } from "../senior/public-consent-dialog";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { needsExperienceOnly } from "./profile-completion";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useService,
  useMutation,
  service,
  LoadState,
  ServiceError,
} from "./client";
import type { ProfileData, SpeakingCode } from "./profile-contracts";
import { ContractInput, type InputSchema } from "./profile-fields";
import {
  basicLabels,
  canSaveOnExit,
  dependentVisible,
  questionDone,
  questionPayload,
  type Definition,
} from "./profile-model";
import metadata from "./profile-metadata.json";
import s from "../senior/senior.module.css";
type Step =
  | { kind: "basic"; code: string }
  | { kind: "story"; code: "ROLE" | "STORY" | "TASKS" }
  | { kind: "region" }
  | { kind: "question"; question: Definition; name: string; required: boolean };
const stories = {
  ROLE: "예전에 하셨던 일·역할",
  STORY: "집·동네에서 해온 일과 역할",
  TASKS: "직접 맡아 하신 일은 무엇인가요? 생활 속에서 하신 일도 좋아요.",
};
export function ApiInterview() {
  const p = useService("seniorProfile", {}),
    q = useService("profileQuestions", {}),
    r = useService("profileRegions", {}),
    i = useService("interviewState", {}),
    search = useSearchParams();
  const queries = [p, q, r, i];
  const error = queries.find((query) => query.error)?.error || "";
  const router = useRouter();
  const experienceOnly =
    search.get("all") !== "1" &&
    !!p.data &&
    needsExperienceOnly(p.data.completeness);
  useEffect(() => {
    if (experienceOnly) router.replace("/senior/experience");
  }, [experienceOnly, router]);
  return (
    <>
      <LoadState
        loading={!error && queries.some((query) => query.loading)}
        error={error}
        retry={() =>
          queries
            .filter((query) => query.error)
            .forEach((query) => query.refresh())
        }
      />
      {!experienceOnly && p.data && q.data && r.data && i.data && (
        <InterviewForm
          profile={p.data}
          definitions={q.data}
          regions={r.data}
          interview={i.data}
          all={search.get("all") === "1"}
        />
      )}
    </>
  );
}
function InterviewForm({
  profile,
  definitions,
  regions,
  interview,
  all,
}: {
  profile: ProfileData["seniorProfile"];
  definitions: ProfileData["profileQuestions"];
  regions: ProfileData["profileRegions"];
  interview: ProfileData["interviewState"];
  all: boolean;
}) {
  const router = useRouter(),
    m = useMutation(),
    exit = useRef<HTMLDialogElement>(null),
    publicDialog = useRef<HTMLDialogElement>(null);
  const [p, setProfile] = useState(profile),
    [ai, setAi] = useState(interview.aiConsent),
    [nameValues, setBasic] = useState<Record<string, unknown>>(
      profile.basicInfo,
    ),
    [levels, setLevels] = useState<Record<string, number | undefined>>(
      Object.fromEntries(profile.answers.map((a) => [a.itemCode, a.level])),
    ),
    [notes, setNotes] = useState<Record<string, string>>({
      ...Object.fromEntries(
        profile.answers
          .filter((a) => a.textValue !== null)
          .map((a) => [a.itemCode, a.textValue!]),
      ),
      PREFERRED_TASKS: profile.basicInfo.preferredTaskNote || "",
      AVOIDED_TASKS: profile.basicInfo.avoidedTaskNote || "",
    }),
    [regionAny, setRegionAny] = useState(profile.workRegion.regionAny),
    [ids, setIds] = useState(profile.workRegion.regionIds),
    [text, setText] = useState(""),
    [voice, setVoice] = useState(false),
    [voiceBusy, setVoiceBusy] = useState(false),
    [usedVoice, setUsedVoice] = useState(false),
    [followUp, setFollowUp] = useState<string | null>(null),
    [followAnswer, setFollowAnswer] = useState(""),
    [followAsked, setFollowAsked] = useState<
      Partial<Record<SpeakingCode, boolean>>
    >({}),
    [index, setIndex] = useState(0),
    [uncertain, setUncertain] = useState(false),
    [finalSaved, setFinalSaved] = useState(false);
  const [steps] = useState<Step[]>(() => [
    ...(!profile.basicInfo.name
      ? [{ kind: "basic" as const, code: "name" }]
      : []),
    ...(["birthDate", "address", "programType"] as const)
      .filter((k) => all || profile.completeness.missingBasicInfo.includes(k))
      .map((code) => ({ kind: "basic" as const, code })),
    ...interview.speakingQuestions
      .filter((q) => all || !q.answered)
      .map((q) => ({ kind: "story" as const, code: q.questionCode })),
    ...(all ||
    (!profile.workRegion.regionAny && !profile.workRegion.regionIds.length)
      ? [{ kind: "region" as const }]
      : []),
    ...definitions.fields.flatMap((f) =>
      f.questions
        .filter(
          (q) => q.items.length && (all || !questionDone(q, profile.answers)),
        )
        .map((question) => ({
          kind: "question" as const,
          question,
          name: f.name,
          required: f.isRequired,
        })),
    ),
  ]);
  const [completed, setCompleted] = useState(false);
  const [exitTo, setExitTo] = useState("/senior/home");
  const [saveProgress, setSaveProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const questionHeading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const heading = questionHeading.current;
    // All questions share one route; reset the actual nested scroll viewport.
    heading
      ?.closest("main")
      ?.scrollTo({ top: 0, left: 0, behavior: "instant" });
    heading?.focus({ preventScroll: true });
  }, [index, completed]);
  const step = steps[index];
  const visible = (step: Step | undefined, values: typeof levels) =>
    !!step &&
    (step.kind !== "question" ||
      step.question.items.some((i) => dependentVisible(i.code, values)));
  const lastStep = !steps
    .slice(index + 1)
    .some((next) => visible(next, levels));
  const storyDrafts = useRef(
    new Map<
      number,
      {
        text: string;
        usedVoice: boolean;
        followUp: string | null;
        followAnswer: string;
      }
    >(),
  );
  function goTo(next: number) {
    if (step?.kind === "story")
      storyDrafts.current.set(index, {
        text,
        usedVoice,
        followUp,
        followAnswer,
      });
    const draft = storyDrafts.current.get(next);
    setIndex(next);
    setText(draft?.text ?? "");
    setUsedVoice(draft?.usedVoice ?? false);
    setFollowUp(draft?.followUp ?? null);
    setFollowAnswer(draft?.followAnswer ?? "");
  }
  function advance() {
    let next = index + 1;
    while (next < steps.length && !visible(steps[next], levels)) next++;
    goTo(next);
  }
  const drafts = useRef(new Map<number, () => Promise<void>>());
  async function saveStep(commit = true) {
    // Validation runs during navigation; API calls run only after explicit save.
    if (!step) return;
    if (step.kind === "basic") {
      if (step.code === "name" && !String(nameValues.name || "").trim())
        throw Error("이름을 입력해 주세요.");
      if (
        ["birthDate", "address", "programType"].includes(step.code) &&
        !nameValues[step.code]
      )
        throw Error("필수정보를 입력해 주세요.");
      if (!commit) return;
      const result = await service("saveBasicInfo", {
        body: { [step.code]: nameValues[step.code] },
      });
      setProfile((old) => ({ ...old, ...result }));
    } else if (step.kind === "region") {
      if (!regionAny && !ids.length)
        throw Error(
          "지역을 하나 이상 선택하거나 어디든 괜찮아요를 선택해 주세요.",
        );
      if (!commit) return;
      const result = await service("saveProfileRegions", {
        body: { regionAny, regionIds: regionAny ? [] : ids },
      });
      setProfile((old) => ({ ...old, ...result }));
    } else if (step.kind === "question") {
      const body = {
        answers: questionPayload(step.question, levels, notes, p.answers),
      };
      if (!commit) return;
      const result = await service("saveProfileAnswers", { body });
      if (commit)
        setProfile((old) => ({ ...old, completeness: result.completeness }));
      const noteKey =
        step.question.questionCode === "PREFERRED_TASKS"
          ? "preferredTaskNote"
          : step.question.questionCode === "AVOIDED_TASKS"
            ? "avoidedTaskNote"
            : null;
      if (
        noteKey &&
        Object.hasOwn(notes, step.question.questionCode) &&
        notes[step.question.questionCode] !== (p.basicInfo[noteKey] || "")
      ) {
        const saved = await service("saveBasicInfo", {
          body: { [noteKey]: notes[step.question.questionCode] || null },
        });
        setProfile((old) => ({ ...old, ...saved }));
      }
    } else {
      if (!text.trim())
        throw Error("답변을 입력하거나 다음에 답하기를 선택해 주세요.");
      if (!ai)
        throw Error(
          "답변 원문 저장에 필요한 인터뷰·AI 처리 동의를 확인해 주세요.",
        );
      if (!commit) return;
      if (!p.consents.aiProcessing.agreed) {
        const result = await service("saveProfileConsents", {
          body: { aiProcessing: true },
        });
        if (commit)
          setProfile((old) => ({ ...old, consents: result.consents }));
      }
      try {
        await service("createInterview", {
          body: {
            questionCode: step.code,
            inputMode: usedVoice ? "VOICE" : "TEXT",
            rawText: storyText(text, followUp, followAnswer),
          },
        });
      } catch (error) {
        if (error instanceof ServiceError && error.status >= 500)
          setUncertain(true);
        throw error;
      }
    }
  }
  async function stageStep() {
    // The completion screen has no question to stage.
    if (!step) return;
    await saveStep(false);
    drafts.current.set(index, () => saveStep(true));
  }
  async function saveDrafts() {
    const pending = [...drafts.current].filter(([key]) => {
      if (visible(steps[key], levels)) return true;
      drafts.current.delete(key);
      return false;
    });
    setSaveProgress({ done: 0, total: pending.length });
    questionHeading.current
      ?.closest("main")
      ?.scrollTo({ top: 0, behavior: "instant" });
    try {
      for (const [position, [key, save]] of pending.entries()) {
        await save();
        drafts.current.delete(key);
        setSaveProgress({ done: position + 1, total: pending.length });
      }
    } finally {
      setSaveProgress(null);
    }
  }

  function leave() {
    drafts.current.clear();
    exit.current?.close();
    router.push(exitTo);
    router.refresh();
  }
  function saveAndLeave() {
    m.run(async () => {
      const value = !step
        ? null
        : step.kind === "basic"
          ? nameValues[step.code]
          : step.kind === "region"
            ? regionAny
              ? true
              : ids
            : step.kind === "story"
              ? text
              : step.question.items
                  .filter((item) => dependentVisible(item.code, levels))
                  .map((item) => levels[item.code]);
      if (
        step &&
        !uncertain &&
        !finalSaved &&
        canSaveOnExit(step.kind, value, step.kind !== "story" || ai)
      )
        await stageStep();
      await saveDrafts();
      leave();
    });
  }
  function finish(shared: boolean) {
    if (uncertain) {
      publicDialog.current?.close();
      return;
    }
    m.run(async () => {
      if (!finalSaved) {
        await stageStep();
        await saveDrafts();
        setFinalSaved(true);
      }
      await service("saveProfileConsents", {
        body: { publicProfile: shared },
      });
      publicDialog.current?.close();
      setCompleted(true);
    });
  }
  const title = completed
    ? "인터뷰 답변을 모두 저장했어요."
    : !step
      ? "작성한 답변을 저장해 주세요."
      : step.kind === "basic"
        ? basicLabels[step.code]
        : step.kind === "story"
          ? stories[step.code]
          : step.kind === "region"
            ? "일하고 싶은 지역"
            : questionTitle(step.question, step.name);
  return (
    <>
      <h1
        ref={questionHeading}
        className={s.interviewTitle}
        tabIndex={-1}
        id="interview-title"
      >
        {step && step.kind !== "story" ? "내 정보 채우기" : title}
      </h1>
      {saveProgress && (
        <section
          className={s.highlight}
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          <p>작성한 내용을 저장하고 있어요.</p>
          <p>
            {saveProgress.total}개 중 {saveProgress.done}개 저장 완료
          </p>
          <progress
            aria-label="답변 저장 진행"
            value={saveProgress.done}
            max={Math.max(1, saveProgress.total)}
          />
          <p>답변이 많으면 시간이 걸릴 수 있어요. 잠시 기다려 주세요.</p>
        </section>
      )}
      {step && (
        <>
          <div className={s.progress}>
            <span>
              {index + 1} / {steps.length}
            </span>
          </div>
          <progress
            aria-label="인터뷰 진행"
            value={index + 1}
            max={steps.length}
          />
          <fieldset disabled={m.pending || uncertain || finalSaved}>
            {step.kind === "basic" && (
              <ContractInput
                name={step.code}
                title={basicLabels[step.code]}
                schema={
                  metadata.basic[
                    step.code as keyof typeof metadata.basic
                  ] as InputSchema
                }
                value={nameValues[step.code]}
                required
                onChange={(v) =>
                  setBasic((old) => ({ ...old, [step.code]: v }))
                }
              />
            )}
            {step.kind === "story" && (
              <>
                <div className={s.tabs} role="tablist" aria-label="답변 방법">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={voice}
                    disabled={voiceBusy}
                    onClick={() => setVoice(true)}
                  >
                    말로 하기
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={!voice}
                    disabled={voiceBusy}
                    onClick={() => setVoice(false)}
                  >
                    직접 쓰기
                  </button>
                </div>
                {voice && (
                  <VoiceRecorder
                    key={step.code}
                    questionCode={step.code}
                    onBusyChange={setVoiceBusy}
                    beforeStart={async () => {
                      if (!ai)
                        throw Error(
                          "인터뷰·AI 처리 동의를 먼저 확인해 주세요.",
                        );
                      if (!p.consents.aiProcessing.agreed) {
                        const result = await service("saveProfileConsents", {
                          body: { aiProcessing: true },
                        });
                        setProfile((old) => ({
                          ...old,
                          consents: result.consents,
                        }));
                      }
                    }}
                    onText={(transcript) => {
                      const value = text.trim()
                        ? text.trim() + "\n" + transcript
                        : transcript;
                      if (value.length > 5000)
                        throw Error(
                          "답변이 너무 길어요. 기존 글을 줄인 뒤 다시 시도해 주세요.",
                        );
                      setText(value);
                      setUsedVoice(true);
                    }}
                  />
                )}
                <label className={s.field}>
                  {voice
                    ? "말씀하신 내용 · 수정할 수 있어요"
                    : "자유롭게 적어주세요."}
                  <textarea
                    maxLength={5000}
                    value={text}
                    onChange={(e) => {
                      setText(e.target.value);
                    }}
                  />
                </label>
                {followUp && (
                  <label className={s.field}>
                    {followUp}
                    <textarea
                      maxLength={1000}
                      value={followAnswer}
                      onChange={(e) => setFollowAnswer(e.target.value)}
                    />
                  </label>
                )}
                {!followAsked[step.code] && (
                  <button
                    type="button"
                    className={s.secondary}
                    disabled={
                      voiceBusy ||
                      !text.trim() ||
                      text.trim().length > 1000 ||
                      !ai
                    }
                    onClick={() =>
                      m.run(async () => {
                        if (!p.consents.aiProcessing.agreed) {
                          const result = await service("saveProfileConsents", {
                            body: { aiProcessing: true },
                          });
                          setProfile((old) => ({
                            ...old,
                            consents: result.consents,
                          }));
                        }
                        const result = await service("interviewFollowUp", {
                          body: {
                            questionCode: step.code,
                            turns: [
                              {
                                question: stories[step.code],
                                answer: text.trim(),
                              },
                            ],
                          },
                        });
                        setFollowUp(result.followUpQuestion);
                        setFollowAsked((old) => ({
                          ...old,
                          [step.code]: true,
                        }));
                      })
                    }
                  >
                    추가 질문 받기
                  </button>
                )}
                {text.trim().length > 1000 && (
                  <p className={s.muted}>
                    추가 질문을 받으려면 답변을 1,000자 이내로 줄여 주세요.
                  </p>
                )}
                {followAsked[step.code] && !followUp && (
                  <p>추가 질문이 없어요. 다음으로 진행해 주세요.</p>
                )}
                {!p.consents.aiProcessing.agreed && (
                  <label className={s.check}>
                    <input
                      type="checkbox"
                      checked={ai}
                      onChange={(e) => setAi(e.target.checked)}
                    />
                    입력한 이야기의 저장과 인터뷰·AI 처리에 동의합니다.
                  </label>
                )}
                <button
                  className={s.textButton}
                  type="button"
                  disabled={voiceBusy}
                  onClick={() => {
                    drafts.current.delete(index);
                    advance();
                  }}
                >
                  다음에 답하기
                </button>
              </>
            )}
            {step.kind === "region" && (
              <>
                <label className={s.check}>
                  <input
                    type="checkbox"
                    checked={regionAny}
                    onChange={(e) => {
                      setRegionAny(e.target.checked);
                      if (e.target.checked) setIds([]);
                    }}
                  />
                  어디든 괜찮아요
                </label>
                <div className={s.options}>
                  {regions.regions.map((region) => (
                    <label key={region.id}>
                      <input
                        type="checkbox"
                        disabled={regionAny}
                        checked={ids.includes(region.id)}
                        onChange={(e) =>
                          setIds((old) =>
                            e.target.checked
                              ? [...old, region.id]
                              : old.filter((id) => id !== region.id),
                          )
                        }
                      />
                      {[region.sido, region.sigungu, region.dong]
                        .filter(Boolean)
                        .join(" ")}
                    </label>
                  ))}
                </div>
              </>
            )}
            {step.kind === "question" && (
              <ProfileQuestionFields
                question={step.question}
                title={step.name}
                required={step.required}
                levels={levels}
                notes={notes}
                setLevels={setLevels}
                setNotes={setNotes}
              />
            )}
          </fieldset>
          <div className={s.nav}>
            <button
              className={s.secondary}
              disabled={
                m.pending || voiceBusy || uncertain || finalSaved || index === 0
              }
              onClick={() => {
                let previous = index - 1;
                while (previous > 0 && !visible(steps[previous], levels))
                  previous--;
                goTo(previous);
              }}
            >
              이전
            </button>
            <button
              className={s.button}
              disabled={m.pending || voiceBusy || uncertain}
              onClick={() => {
                if (lastStep)
                  m.run(async () => {
                    await stageStep();
                    setIndex(steps.length);
                    setText("");
                  });
                else
                  m.run(async () => {
                    await stageStep();
                    advance();
                  });
              }}
            >
              다음
            </button>
          </div>
          <button
            className={`${s.textButton} ${s.exit}`}
            disabled={m.pending || voiceBusy}
            onClick={() => {
              m.setMessage("");
              setExitTo("/senior/home");
              if (!exit.current?.open) exit.current?.showModal();
            }}
          >
            나가기
          </button>
        </>
      )}
      {!step && !completed && (
        <>
          <p>작성한 답변을 저장하면 프로필에 반영돼요.</p>
          <button
            className={s.button}
            disabled={m.pending || voiceBusy || uncertain}
            onClick={() => publicDialog.current?.showModal()}
          >
            {m.pending ? "저장 중…" : "작성한 답변 저장하기"}
          </button>
          <button
            className={s.secondary}
            disabled={m.pending}
            onClick={() => {
              m.setMessage("");
              setExitTo("/senior/experience");
              exit.current?.showModal();
            }}
          >
            경력·경험 입력하기
          </button>
          <button
            className={s.textButton}
            disabled={m.pending}
            onClick={() => {
              setExitTo("/senior/home");
              exit.current?.showModal();
            }}
          >
            나가기
          </button>
        </>
      )}
      {completed && (
        <>
          <p>저장한 내용은 내 정보에서 확인하고 수정할 수 있어요.</p>
          <Link href="/senior/experience" className={s.secondary}>
            경력·경험 입력하기
          </Link>
          <Link href="/senior/profile" className={s.button}>
            내 정보 확인하기
          </Link>
        </>
      )}
      {m.message && (
        <p role="alert" className={s.error}>
          {m.message}
        </p>
      )}
      {uncertain && (
        <section className={s.card}>
          <p role="alert">
            저장 결과를 확인하지 못했어요. 같은 답변을 중복 저장하지 않도록 먼저
            저장 상태를 확인해 주세요.
          </p>
          <button
            type="button"
            className={s.secondary}
            disabled={m.pending}
            onClick={() =>
              m.run(async () => {
                const latest = await service("interviewState", {});
                if (step?.kind !== "story") return;
                const before = interview.speakingQuestions.find(
                  (q) => q.questionCode === step.code,
                )?.interviewId;
                const after = latest.speakingQuestions.find(
                  (q) => q.questionCode === step.code,
                )?.interviewId;
                if (after && before !== after) {
                  setUncertain(false);
                  advance();
                } else
                  m.setMessage(
                    "아직 새 답변의 저장을 확인할 수 없어요. 입력한 답변은 유지됩니다. 잠시 후 다시 확인해 주세요.",
                  );
              })
            }
          >
            저장 상태 다시 확인
          </button>
        </section>
      )}
      <dialog
        ref={exit}
        className={s.dialog}
        aria-labelledby="interview-exit-title"
        onCancel={(event) => {
          if (m.pending) event.preventDefault();
        }}
      >
        <button
          type="button"
          className={s.dialogClose}
          aria-label="닫기"
          disabled={m.pending}
          onClick={() => exit.current?.close()}
        >
          ×
        </button>
        <h2 id="interview-exit-title">작성한 내용을 저장할까요?</h2>
        <p>저장하지 않으면 지금까지 작성한 내용은 모두 사라집니다.</p>
        <div className={s.nav}>
          <button
            type="button"
            className={s.secondary}
            disabled={m.pending}
            onClick={leave}
          >
            아니오
          </button>
          <button
            type="button"
            className={s.button}
            disabled={m.pending}
            onClick={saveAndLeave}
          >
            저장
          </button>
        </div>
        {saveProgress && (
          <p role="status" aria-live="polite">
            저장 중… {saveProgress.total}개 중 {saveProgress.done}개 저장 완료
          </p>
        )}
        {m.message && (
          <p role="alert" className={s.error}>
            {m.message}
          </p>
        )}
      </dialog>
      <PublicConsentDialog
        dialog={publicDialog}
        onDecision={finish}
        error={m.message}
        busy={m.pending}
        progress={saveProgress}
      />
    </>
  );
}
