"use client";
import Link from "next/link";
import { PublicConsentDialog } from "../senior/public-consent-dialog";
import { useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useService,
  useMutation,
  service,
  LoadState,
  ServiceError,
} from "./client";
import type { ProfileData } from "./profile-contracts";
import { ContractInput, type InputSchema } from "./profile-fields";
import {
  changeAnswerLevel,
  basicLabels,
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
  return (
    <>
      <LoadState {...p} retry={p.refresh} />
      <LoadState {...q} retry={q.refresh} />
      <LoadState {...r} retry={r.refresh} />
      <LoadState {...i} retry={i.refresh} />
      {p.data && q.data && r.data && i.data && (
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
    [notes, setNotes] = useState<Record<string, string>>(
      Object.fromEntries(
        profile.answers
          .filter((a) => a.textValue !== null)
          .map((a) => [a.itemCode, a.textValue!]),
      ),
    ),
    [regionAny, setRegionAny] = useState(profile.workRegion.regionAny),
    [ids, setIds] = useState(profile.workRegion.regionIds),
    [text, setText] = useState(""),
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
  const step = steps[index];
  const visible = (step: Step, values: typeof levels) =>
    step.kind !== "question" ||
    step.question.items.some((i) => dependentVisible(i.code, values));
  const lastStep = !steps
    .slice(index + 1)
    .some((next) => visible(next, levels));
  function advance() {
    let next = index + 1;
    while (next < steps.length && !visible(steps[next], levels)) next++;
    setIndex(next);
    setText("");
  }
  async function saveStep() {
    if (!step) return;
    if (step.kind === "basic") {
      if (step.code === "name" && !String(nameValues.name || "").trim())
        throw Error("이름을 입력해 주세요.");
      if (
        ["birthDate", "address", "programType"].includes(step.code) &&
        !nameValues[step.code]
      )
        throw Error("필수정보를 입력해 주세요.");
      const result = await service("saveBasicInfo", {
        body: { [step.code]: nameValues[step.code] },
      });
      setProfile((old) => ({ ...old, ...result }));
    } else if (step.kind === "region") {
      if (!regionAny && !ids.length)
        throw Error(
          "지역을 하나 이상 선택하거나 어디든 괜찮아요를 선택해 주세요.",
        );
      const result = await service("saveProfileRegions", {
        body: { regionAny, regionIds: regionAny ? [] : ids },
      });
      setProfile((old) => ({ ...old, ...result }));
    } else if (step.kind === "question") {
      const body = {
        answers: questionPayload(step.question, levels, notes, p.answers),
      };
      const result = await service("saveProfileAnswers", { body });
      setProfile((old) => ({ ...old, completeness: result.completeness }));
    } else {
      if (!text.trim())
        throw Error("답변을 입력하거나 다음에 답하기를 선택해 주세요.");
      if (!ai)
        throw Error(
          "답변 원문 저장에 필요한 인터뷰·AI 처리 동의를 확인해 주세요.",
        );
      if (!p.consents.aiProcessing.agreed) {
        const result = await service("saveProfileConsents", {
          body: { aiProcessing: true },
        });
        setProfile((old) => ({ ...old, consents: result.consents }));
      }
      try {
        await service("createInterview", {
          body: {
            questionCode: step.code,
            inputMode: "TEXT",
            rawText: text.trim(),
          },
        });
      } catch (error) {
        if (error instanceof ServiceError && error.status >= 500)
          setUncertain(true);
        throw error;
      }
    }
  }
  function finish(shared: boolean) {
    if (uncertain) {
      publicDialog.current?.close();
      return;
    }
    m.run(async () => {
      if (!finalSaved) {
        await saveStep();
        setFinalSaved(true);
      }
      await service("saveProfileConsents", { body: { publicProfile: shared } });
      publicDialog.current?.close();
      router.push("/senior/profile");
      router.refresh();
    });
  }
  const title = !step
    ? "입력한 정보를 저장했어요"
    : step.kind === "basic"
      ? basicLabels[step.code]
      : step.kind === "story"
        ? stories[step.code]
        : step.kind === "region"
          ? "일하고 싶은 지역"
          : step.name;
  return (
    <>
      <h1 id="interview-title">{title}</h1>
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
                    aria-selected="false"
                    disabled
                  >
                    말로 하기
                  </button>
                  <button type="button" role="tab" aria-selected="true">
                    직접 쓰기
                  </button>
                </div>
                <p className={s.muted}>
                  음성 녹음은 준비 중이에요. 지금은 직접 쓴 답변을 저장할 수
                  있어요.
                </p>
                <label className={s.field}>
                  자유롭게 적어주세요.
                  <textarea
                    maxLength={5000}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                  />
                </label>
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
                  onClick={advance}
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
            {step.kind === "question" &&
              step.question.items
                .filter((item) => dependentVisible(item.code, levels))
                .map((item) => (
                  <fieldset key={item.code} className={s.field}>
                    <legend>
                      {item.label}
                      {step.required ? " (필수)" : ""}
                    </legend>
                    {step.question.responseType === "MULTI_CHOICE" ? (
                      <label className={s.check}>
                        <input
                          type="checkbox"
                          checked={levels[item.code] === 1}
                          onChange={(e) =>
                            setLevels((old) => {
                              const next = { ...old };
                              for (const it of step.question.items)
                                next[it.code] ??= 0;
                              next[item.code] = e.target.checked ? 1 : 0;
                              return next;
                            })
                          }
                        />
                        선택
                      </label>
                    ) : (
                      <div className={s.options}>
                        {(item.options.length
                          ? item.options
                          : step.question.responseType === "YES_NO"
                            ? [
                                { level: 1, label: "예" },
                                { level: 0, label: "아니오" },
                              ]
                            : []
                        ).map((option) => (
                          <label key={option.level}>
                            <input
                              type="radio"
                              name={item.code}
                              checked={levels[item.code] === option.level}
                              onChange={() =>
                                setLevels((old) =>
                                  changeAnswerLevel(
                                    item.code,
                                    option.level,
                                    old,
                                  ),
                                )
                              }
                            />
                            {option.label}
                          </label>
                        ))}
                      </div>
                    )}
                    {item.hasText && (levels[item.code] ?? 0) > 0 && (
                      <label className={s.field}>
                        더 알려주세요.
                        <textarea
                          maxLength={1000}
                          value={notes[item.code] ?? ""}
                          onChange={(e) =>
                            setNotes((old) => ({
                              ...old,
                              [item.code]: e.target.value,
                            }))
                          }
                        />
                      </label>
                    )}
                  </fieldset>
                ))}
          </fieldset>
          <div className={s.nav}>
            <button
              className={s.secondary}
              disabled={m.pending || uncertain || finalSaved || index === 0}
              onClick={() => {
                setIndex((n) => n - 1);
                setText("");
              }}
            >
              이전
            </button>
            <button
              className={s.button}
              disabled={m.pending || uncertain}
              onClick={() => {
                if (lastStep) publicDialog.current?.showModal();
                else
                  m.run(async () => {
                    await saveStep();
                    advance();
                  });
              }}
            >
              {lastStep ? "저장" : "다음"}
            </button>
          </div>
          <button
            className={`${s.textButton} ${s.exit}`}
            disabled={m.pending || uncertain}
            onClick={() => exit.current?.showModal()}
          >
            나가기
          </button>
        </>
      )}
      {!step && (
        <>
          <p>현재까지 입력한 내용은 서버에 저장됐어요.</p>
          {!p.completeness.isComplete && (
            <p>
              남은 필수정보는 내 정보에서 확인할 수 있어요. 경력·경험도 확인해
              주세요.
            </p>
          )}
          <Link href="/senior/experience" className={s.secondary}>
            경력·경험 입력하기
          </Link>
          <button
            className={s.button}
            disabled={m.pending || uncertain}
            onClick={() => publicDialog.current?.showModal()}
          >
            저장
          </button>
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
      <PublicConsentDialog
        dialog={publicDialog}
        onDecision={finish}
        error={m.message}
        busy={m.pending}
      />
      <dialog ref={exit} className={s.dialog}>
        <button
          className={s.dialogClose}
          aria-label="닫기"
          onClick={() => exit.current?.close()}
        >
          ×
        </button>
        <h2>입력 중인 답변을 저장할까요?</h2>
        <p>이전 질문에서 저장한 내용은 유지됩니다.</p>
        <div className={s.nav}>
          <button
            className={s.secondary}
            disabled={m.pending || uncertain}
            onClick={() => {
              exit.current?.close();
              router.push("/senior/home");
            }}
          >
            아니오
          </button>
          <button
            className={s.button}
            disabled={m.pending || uncertain}
            onClick={() =>
              m.run(async () => {
                await saveStep();
                exit.current?.close();
                router.push("/senior/home");
                router.refresh();
              })
            }
          >
            저장
          </button>
        </div>
        {m.message && <p role="alert">{m.message}</p>}
      </dialog>
    </>
  );
}
