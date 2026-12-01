"use client";
import { useSeniorAuth } from "../auth/senior-context";
import { ApiExperience } from "../service-api/profile-experience";
import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSenior } from "./store";
import { Field } from "./field";
import { educationEntries, educationFormValues } from "./education";
import {
  experienceQuestions,
  type Question,
  type Answers,
  type Answer,
  answered,
} from "./questions";
import s from "./senior.module.css";
const education: Question[] = [
  { code: "title", label: "교육과정명", type: "text" },
  { code: "period_note", label: "교육기간·이수시간", type: "text" },
  { code: "organization_name", label: "교육기관", type: "text" },
  { code: "license_title", label: "자격증·면허명", type: "text" },
  { code: "license_issuer", label: "자격 발급기관", type: "text" },
  { code: "acquired_year", label: "취득연도", type: "text" },
];
const documentTypes = [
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
export function Experience() {
  return useSeniorAuth().mode === "api" ? (
    <ApiExperience />
  ) : (
    <DemoExperience />
  );
}
function DemoExperience() {
  const store = useSenior();
  if (!store.ready) return <p>정보를 불러오고 있어요.</p>;
  if (store.error)
    return (
      <p role="alert" className={s.error}>
        {store.error}
      </p>
    );
  return <ExperienceForm />;
}
function ExperienceForm() {
  const store = useSenior(),
    router = useRouter();
  const draft = store.data.experienceDraft;
  const [tab, setTab] = useState(draft?.tab ?? 0),
    [step, setStep] = useState(draft?.step ?? 0),
    [values, setValues] = useState<Answers>(
      draft?.tab === 1
        ? educationFormValues(draft.answers)
        : (draft?.answers ?? {}),
    ),
    [message, updateMessage] = useState(""),
    [messageError, setMessageError] = useState(false),
    [documentKind, setDocumentKind] = useState(
      draft?.documentKind ?? documentTypes[0],
    ),
    [file, setFile] = useState(""),
    [qualificationPhoto, setQualificationPhoto] = useState(false),
    [ocr, setOcr] = useState(false),
    [license, setLicense] = useState("한식조리기능사"),
    [year, setYear] = useState("2015"),
    [editId, setEditId] = useState<number | null>(draft?.editId ?? null);
  const exit = useRef<HTMLDialogElement>(null);
  const fileInput = useRef<HTMLInputElement>(null),
    cameraInput = useRef<HTMLInputElement>(null);
  const tabDrafts = useRef<NonNullable<NonNullable<typeof draft>["tabs"]>>(
    draft?.tabs ?? {},
  );
  function setMessage(text: string, error = false) {
    updateMessage(text);
    setMessageError(error);
  }
  function selectTab(next: number) {
    setQualificationPhoto(false);
    if (next === tab) {
      if (next === 2) {
        setStep(0);
        setOcr(false);
        setMessage("");
      }
      return;
    }
    tabDrafts.current[tab] = { answers: values, step, editId };
    const nextDraft = tabDrafts.current[next];
    setTab(next);
    setStep(next === 2 ? 0 : (nextDraft?.step ?? 0));
    setValues(
      next === 1
        ? educationFormValues(nextDraft?.answers ?? {})
        : (nextDraft?.answers ?? {}),
    );
    setEditId(nextDraft?.editId ?? null);
    setOcr(false);
    setMessage("");
  }
  const feedback = message ? (
    <p
      role={messageError ? "alert" : "status"}
      className={messageError ? s.error : s.notice}
    >
      {message}
    </p>
  ) : null;
  const questions = tab === 1 ? education : experienceQuestions,
    q = questions[Math.min(step, questions.length - 1)];
  function change(code: string, value: Answer) {
    setValues((prev) => ({ ...prev, [code]: value }));
  }
  function saveExperience(data: Answers = values) {
    const educationItems = tab === 1 ? educationEntries(data) : [];
    if (
      tab === 1
        ? !educationItems.length
        : !answered(data.title) && !answered(data.description)
    ) {
      setMessage(
        tab === 1
          ? "교육과정명이나 자격증·면허명을 하나 이상 적어 주세요."
          : "경험 내용이나 이름을 하나 이상 적어 주세요.",
        true,
      );
      return false;
    }
    const list = store.data.experiences.slice();
    const entry = {
      ...data,
      experience_type: data.experience_type || "CAREER",
      source: data.source || "SELF",
    };
    const entries = tab === 1 ? educationItems : [entry];
    if (editId === null) list.push(...entries);
    else list.splice(editId, 1, ...entries);
    if (!store.save({ experiences: list, experienceDraft: undefined })) {
      setMessage("저장하지 못했어요. 입력 내용은 유지돼요.", true);
      return false;
    }
    setValues({});
    setStep(0);
    setEditId(null);
    delete tabDrafts.current[tab];
    setOcr(false);
    setMessage("확인한 내용을 프로필에 저장했어요.");
    return true;
  }
  function chooseFile(f: File | undefined) {
    if (!f) return;
    if (
      !["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(
        f.type,
      ) ||
      f.size > 10 * 1024 * 1024
    ) {
      setMessage("10MB 이하의 JPG·PNG·WEBP·PDF 파일을 선택해 주세요.", true);
      return;
    }
    setFile(f.name);
    setOcr(false);
    setMessage(
      "파일을 선택했어요. 실제 업로드·OCR은 연결 전이에요. 예시로 결과 확인 과정을 체험할 수 있어요.",
    );
  }
  return (
    <>
      <h1>경력·자격·서류</h1>
      <div role="tablist" aria-label="경력·자격·서류" className={s.tabs}>
        {["경력·경험", "교육·자격", "증빙서류"].map((name, i) => (
          <button
            key={name}
            role="tab"
            aria-selected={tab === i}
            onClick={() => selectTab(i)}
          >
            {name}
          </button>
        ))}
      </div>
      {tab !== 2 && (
        <>
          <p className={s.muted}>
            {step + 1} / {questions.length}
          </p>
          <Field question={q} answers={values} onChange={change} />
          <button
            className={s.secondary}
            onClick={() => {
              const qualification = tab === 1 && q.code === "license_title";
              selectTab(2);
              if (qualification) {
                setDocumentKind("자격증·면허증");
                setQualificationPhoto(true);
                setStep(1);
              }
            }}
          >
            {tab === 1 && q.code === "license_title"
              ? "사진으로 입력하기"
              : "서류로 등록하기"}
          </button>
          <div className={s.nav}>
            <button
              className={s.secondary}
              disabled={!step}
              onClick={() => setStep(step - 1)}
            >
              이전
            </button>
            <button
              className={s.button}
              onClick={() =>
                step === questions.length - 1
                  ? saveExperience()
                  : setStep(step + 1)
              }
            >
              {step === questions.length - 1 ? "저장" : "다음"}
            </button>
          </div>
          {!ocr && feedback}
        </>
      )}
      {tab === 2 && (
        <>
          {step === 0 ? (
            <Field
              clearable={false}
              question={{
                code: "document_kind",
                label: "어떤 서류인가요?",
                type: "single",
                options: documentTypes,
              }}
              answers={{ document_kind: documentKind }}
              onChange={(_, value) => {
                setDocumentKind(String(value));
                setMessage("");
              }}
            />
          ) : (
            <section className={s.upload}>
              <h2>
                {qualificationPhoto
                  ? "자격증을 사진으로 올려주세요."
                  : `${documentKind}${documentKind.endsWith("증") ? "을" : "를"} 올려주세요.`}
              </h2>
              <input
                ref={cameraInput}
                type="file"
                accept="image/*"
                capture="environment"
                style={{ display: "none" }}
                onChange={(e) => chooseFile(e.target.files?.[0])}
              />
              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                style={{ display: "none" }}
                onChange={(e) => chooseFile(e.target.files?.[0])}
              />
              <button
                className={s.secondary}
                onClick={() => cameraInput.current?.click()}
              >
                사진 찍기
              </button>
              <button
                className={s.secondary}
                onClick={() => fileInput.current?.click()}
              >
                파일 올리기
              </button>
              <p className={s.muted}>사진 · PDF · 최대 10MB</p>
              {file && <p>{file} · 업로드 전</p>}
            </section>
          )}
          <button
            className={`${s.textButton} ${s.centerLink}`}
            onClick={() => router.push("/senior/profile")}
          >
            서류는 나중에 등록하기
          </button>
          <div className={s.nav}>
            <button
              className={s.secondary}
              onClick={() =>
                qualificationPhoto
                  ? selectTab(1)
                  : step
                    ? setStep(0)
                    : selectTab(0)
              }
            >
              이전
            </button>
            <button
              className={s.button}
              onClick={() => {
                if (!step) {
                  if (!documentKind) {
                    setMessage("서류 종류를 선택해 주세요.", true);
                    return;
                  }
                  setStep(1);
                  setMessage("");
                } else
                  setMessage(
                    file
                      ? "실제 업로드·OCR은 연결 준비 중이에요. 아래 예시 체험으로 확인 과정을 볼 수 있어요."
                      : "사진을 찍거나 파일을 선택해 주세요.",
                    !file,
                  );
              }}
            >
              다음
            </button>
          </div>
          {!ocr && feedback}
          {step > 0 && (
            <details>
              <summary>OCR 예시 체험 (실제 분석 아님)</summary>
              <p className={s.muted}>
                선택한 서류를 분석하지 않고 가상 결과를 보여줘요.
              </p>
              <button
                className={s.secondary}
                onClick={() => {
                  setOcr(true);
                  setMessage(
                    "가상 서류의 예시 결과예요. 선택한 파일을 분석한 결과가 아니에요.",
                  );
                }}
              >
                예시 서류로 OCR 확인
              </button>
            </details>
          )}
        </>
      )}
      {ocr && (
        <section className={s.card}>
          <span className={s.badge}>OCR 추출 예시 · 확인 전</span>
          <label className={s.field}>
            추출된 자격명
            <input
              value={license}
              onChange={(e) => setLicense(e.target.value)}
            />
          </label>
          <label className={s.field}>
            취득연도
            <input
              inputMode="numeric"
              value={year}
              onChange={(e) => setYear(e.target.value)}
            />
          </label>
          <button
            className={s.button}
            onClick={() => {
              if (
                !license.trim() ||
                !/^\d{4}$/.test(year) ||
                Number(year) > new Date().getFullYear()
              ) {
                setMessage("자격명과 올바른 취득연도를 입력해 주세요.", true);
                return;
              }
              const item = {
                title: license.trim(),
                acquired_year: year,
                experience_type: "LICENSE",
                source: "OCR",
                confirmed: "true",
              };
              if (
                store.save({ experiences: [...store.data.experiences, item] })
              ) {
                setOcr(false);
                setMessage("확인한 자격을 프로필에 반영했어요.");
              } else setMessage("저장하지 못했어요. 다시 시도해 주세요.");
            }}
          >
            내용이 맞아요 · 프로필 반영
          </button>
          {feedback}
        </section>
      )}
      <Link
        className={`${s.textButton} ${s.centerLink}`}
        href="/senior/profile"
      >
        기본정보·희망조건 보기
      </Link>
      <button
        className={`${s.textButton} ${s.exit}`}
        onClick={() => exit.current?.showModal()}
      >
        나가기
      </button>
      {store.data.experiences.length > 0 && (
        <section className={s.card}>
          <h2>저장한 경력·자격</h2>
          {store.data.experiences.map((e, i) => (
            <details key={i}>
              <summary>{e.title || "생활 경험"}</summary>
              <p>{e.description || e.acquired_year || "상세 내용 미입력"}</p>
              <p className={s.muted}>
                {e.source === "OCR" ? "OCR 추출 · 본인 확인" : "본인 입력"} ·
                기관 미검토
              </p>
              <button
                className={s.textButton}
                onClick={() => {
                  setValues(educationFormValues(e));
                  setEditId(i);
                  setTab(
                    ["LICENSE", "EDUCATION"].includes(String(e.experience_type))
                      ? 1
                      : 0,
                  );
                  setStep(0);
                  setMessage("저장한 내용을 수정하고 있어요.");
                }}
              >
                수정하기
              </button>
            </details>
          ))}
        </section>
      )}
      <dialog ref={exit} className={s.dialog} aria-labelledby="experience-exit">
        <h2 id="experience-exit">작성한 내용을 저장할까요?</h2>
        <button
          className={s.button}
          onClick={() => {
            if (
              store.save({
                experienceDraft: {
                  answers: values,
                  step,
                  tab,
                  editId,
                  documentKind,
                  tabs: {
                    ...tabDrafts.current,
                    [tab]: { answers: values, step, editId },
                  },
                },
              })
            ) {
              exit.current?.close();
              router.push("/senior/profile");
            } else {
              exit.current?.close();
              setMessage("임시저장하지 못했어요. 다시 시도해 주세요.");
            }
          }}
        >
          저장하고 나가기
        </button>
        <button
          className={s.secondary}
          onClick={() => {
            exit.current?.close();
            router.push("/senior/profile");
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
