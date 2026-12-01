"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ContractInput, type InputSchema } from "./profile-fields";
import metadata from "./profile-metadata.json";
import { service, useMutation, ServiceError } from "./client";
import type { AiData, ExperienceCandidate } from "./profile-contracts";
import s from "../senior/senior.module.css";
export function InterviewCandidates({ refresh }: { refresh?: () => void }) {
  const [result, setResult] = useState<AiData["extractInterviews"] | null>(
      null,
    ),
    [selected, setSelected] = useState<string[]>([]),
    [saved, setSaved] = useState<string[]>([]),
    [uncertain, setUncertain] = useState(false),
    [answerLabels, setAnswerLabels] = useState<Record<string, string>>({});
  const m = useMutation(),
    router = useRouter();
  function toggle(key: string) {
    setSelected((old) =>
      old.includes(key) ? old.filter((k) => k !== key) : [...old, key],
    );
  }
  return (
    <section className={s.card}>
      <h2>이야기에서 찾은 경력·경험</h2>
      {!result ? (
        <>
          <p>저장한 이야기에서 경력과 할 수 있는 일을 찾아볼 수 있어요.</p>
          <button
            className={s.secondary}
            disabled={m.pending}
            onClick={() =>
              m.run(async () => {
                const state = await service("interviewState", {});
                if (!state.aiConsent)
                  throw Error("인터뷰에서 AI 처리 동의를 먼저 확인해 주세요.");
                const ids = state.speakingQuestions
                  .filter((q) => q.interviewId)
                  .map((q) => q.interviewId!);
                if (!ids.length)
                  throw Error("인터뷰에서 이야기를 먼저 저장해 주세요.");
                const [data, defs, profile] = await Promise.all([
                  service("extractInterviews", { body: { interviewIds: ids } }),
                  service("profileQuestions", {}),
                  service("seniorProfile", {}),
                ]);
                const labels = Object.fromEntries(
                  defs.fields.flatMap((f) =>
                    f.questions.flatMap((q) =>
                      q.items.map((i) => [i.code, i.label]),
                    ),
                  ),
                );
                setAnswerLabels(labels);
                setResult({
                  ...data,
                  candidates: {
                    ...data.candidates,
                    experiences: data.candidates.experiences.filter(
                      (candidate) =>
                        !profile.experiences?.some(
                          (old) =>
                            old.interviewId === candidate.interviewId &&
                            old.experienceType === candidate.experienceType &&
                            old.title === candidate.title,
                        ),
                    ),
                    answers: data.candidates.answers.filter(
                      (a, index, list) =>
                        list.findIndex(
                          (other) => other.itemCode === a.itemCode,
                        ) === index &&
                        labels[a.itemCode] &&
                        !profile.answers.some(
                          (old) => old.itemCode === a.itemCode,
                        ),
                    ),
                  },
                });
                setSaved([]);
                setSelected([]);
              })
            }
          >
            {m.pending ? "이야기를 확인하고 있어요…" : "이야기에서 찾아보기"}
          </button>
        </>
      ) : (
        <>
          <p>맞는 내용만 선택하고, 수정한 뒤 저장해 주세요.</p>
          {result.candidates.experiences.map((candidate, index) => {
            const key = "e" + index;
            return (
              <div key={key}>
                <label className={s.check}>
                  <input
                    type="checkbox"
                    checked={selected.includes(key)}
                    disabled={m.pending || saved.includes(key) || uncertain}
                    onChange={() => toggle(key)}
                  />
                  {saved.includes(key) ? "저장됨 · " : ""}
                  {candidate.title}
                </label>
                {selected.includes(key) && (
                  <fieldset
                    disabled={m.pending || saved.includes(key) || uncertain}
                  >
                    {(
                      [
                        "title",
                        "organizationName",
                        "description",
                        "skills",
                      ] as const
                    ).map((name) => (
                      <label className={s.field} key={name}>
                        {
                          {
                            title: "맡았던 일·역할",
                            organizationName: "직장·기관명",
                            description: "직접 해본 일",
                            skills: "할 수 있는 일",
                          }[name]
                        }
                        <input
                          maxLength={
                            name === "description"
                              ? 2000
                              : name === "skills"
                                ? 500
                                : 100
                          }
                          value={candidate[name] || ""}
                          onChange={(e) =>
                            setResult(
                              (old) =>
                                old && {
                                  ...old,
                                  candidates: {
                                    ...old.candidates,
                                    experiences: old.candidates.experiences.map(
                                      (c, n) =>
                                        n === index
                                          ? { ...c, [name]: e.target.value }
                                          : c,
                                    ),
                                  },
                                },
                            )
                          }
                        />
                      </label>
                    ))}
                    {(["periodRange", "categoryItemCode"] as const).map(
                      (name) => (
                        <ContractInput
                          key={name}
                          name={name}
                          title={
                            name === "periodRange" ? "경험 기간" : "관련 업무"
                          }
                          schema={metadata.experience[name] as InputSchema}
                          value={candidate[name]}
                          onChange={(value) =>
                            setResult(
                              (old) =>
                                old && {
                                  ...old,
                                  candidates: {
                                    ...old.candidates,
                                    experiences: old.candidates.experiences.map(
                                      (c, n) =>
                                        n === index
                                          ? { ...c, [name]: value }
                                          : c,
                                    ),
                                  },
                                },
                            )
                          }
                        />
                      ),
                    )}
                  </fieldset>
                )}
              </div>
            );
          })}
          {result.candidates.answers.map((a, index) => {
            const key = "a" + index;
            return (
              <label className={s.check} key={key}>
                <input
                  type="checkbox"
                  checked={selected.includes(key)}
                  disabled={m.pending || saved.includes(key) || uncertain}
                  onChange={() => toggle(key)}
                />
                {saved.includes(key) ? "저장됨 · " : ""}
                {answerLabels[a.itemCode]}
              </label>
            );
          })}
          {!result.candidates.experiences.length &&
            !result.candidates.answers.length && (
              <p>추가할 내용을 찾지 못했어요. 직접 입력할 수도 있어요.</p>
            )}
          <button
            className={s.button}
            disabled={
              m.pending ||
              uncertain ||
              !selected.some((key) => !saved.includes(key))
            }
            onClick={() =>
              m.run(async () => {
                let done = [...saved];
                try {
                  for (const [
                    index,
                    candidate,
                  ] of result.candidates.experiences.entries()) {
                    const key = "e" + index;
                    if (!selected.includes(key) || done.includes(key)) continue;
                    if (!candidate.title.trim())
                      throw Error("경력 이름을 입력해 주세요.");
                    await service("createExperiences", {
                      body: {
                        experiences: [
                          {
                            ...candidate,
                            title: candidate.title.trim(),
                            source: "INTERVIEW",
                          },
                        ],
                      },
                    });
                    done = [...done, key];
                    setSaved(done);
                  }
                  const answers = result.candidates.answers.filter(
                    (_, i) =>
                      selected.includes("a" + i) && !done.includes("a" + i),
                  );
                  if (answers.length) {
                    const latest = await service("seniorProfile", {});
                    if (
                      answers.some((a) =>
                        latest.answers.some(
                          (old) => old.itemCode === a.itemCode,
                        ),
                      )
                    )
                      throw Error(
                        "이미 입력한 답변이 있어요. 내 정보에서 확인해 주세요.",
                      );
                    await service("saveProfileAnswers", {
                      body: {
                        answers: answers.map((a) => ({
                          itemCode: a.itemCode,
                          level: a.level,
                          textValue: a.textValue,
                          source: "AI",
                        })),
                      },
                    });
                    setSaved([
                      ...done,
                      ...result.candidates.answers.flatMap((_, i) =>
                        selected.includes("a" + i) ? ["a" + i] : [],
                      ),
                    ]);
                  }
                  refresh?.();
                  router.refresh();
                } catch (error) {
                  if (error instanceof ServiceError && error.status >= 500)
                    setUncertain(true);
                  throw error;
                }
              })
            }
          >
            선택한 내용 저장
          </button>
          {uncertain && (
            <p role="alert">
              일부 내용의 저장 결과를 확인하지 못했어요. 중복 저장을 피하려면
              경력 목록과 내 정보를 먼저 확인해 주세요.
            </p>
          )}
          <button
            className={s.textButton}
            disabled={m.pending}
            onClick={() => {
              setResult(null);
              setSelected([]);
              setUncertain(false);
              m.setMessage("");
            }}
          >
            닫기
          </button>
        </>
      )}
      {m.message && (
        <p className={s.error} role="alert">
          {m.message}
        </p>
      )}
    </section>
  );
}
export function storyText(
  text: string,
  question: string | null,
  answer: string,
) {
  return question && answer.trim()
    ? `${text.trim()}\n\n${question}\n${answer.trim()}`
    : text.trim();
}
// Candidate data stays editable and is never automatically written to the profile.
export type { ExperienceCandidate };
