"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSenior } from "./store";
import { Field } from "./field";
import {
  experienceQuestions,
  type Question,
  type Answers,
  type Answer,
  answered,
} from "./questions";
import s from "./senior.module.css";
const education: Question[] = [
  {
    code: "experience_kind",
    label: "등록할 정보의 종류",
    type: "single",
    options: ["교육 이수", "자격·면허"],
  },
  { code: "title", label: "교육과정·자격증명", type: "text" },
  { code: "organization_name", label: "교육·발급기관", type: "text" },
  { code: "acquired_year", label: "취득·이수 연도", type: "text" },
  { code: "period_note", label: "교육기간·이수시간", type: "text" },
];
export function Experience() {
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
    [values, setValues] = useState<Answers>(draft?.answers ?? {}),
    [message, setMessage] = useState(""),
    [file, setFile] = useState(""),
    [ocr, setOcr] = useState(false),
    [license, setLicense] = useState("한식조리기능사"),
    [year, setYear] = useState("2015"),
    [editId, setEditId] = useState<number | null>(draft?.editId ?? null);
  const exit = useRef<HTMLDialogElement>(null);
  const questions = tab === 1 ? education : experienceQuestions,
    q = questions[Math.min(step, questions.length - 1)];
  function change(code: string, value: Answer) {
    setValues((prev) => ({ ...prev, [code]: value }));
  }
  function saveExperience(data: Answers = values) {
    if (!answered(data.title) && !answered(data.description)) {
      setMessage("경험 내용이나 이름을 하나 이상 적어 주세요.");
      return false;
    }
    const list = store.data.experiences.slice();
    const entry = {
      ...data,
      experience_type:
        data.experience_type || (tab === 1 ? "LICENSE" : "CAREER"),
      source: data.source || "SELF",
    };
    if (editId === null) list.push(entry);
    else list[editId] = entry;
    if (!store.save({ experiences: list, experienceDraft: undefined })) {
      setMessage("저장하지 못했어요. 입력 내용은 유지돼요.");
      return false;
    }
    setValues({});
    setStep(0);
    setEditId(null);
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
      setMessage("10MB 이하의 JPG·PNG·WEBP·PDF 파일을 선택해 주세요.");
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
            onClick={() => {
              if (Object.values(values).some(answered) && tab !== i) {
                setMessage(
                  "작성 중인 내용을 저장하거나 나가기에서 임시저장한 뒤 종류를 바꿔주세요.",
                );
                return;
              }
              setTab(i);
              setStep(0);
              setValues({});
              setOcr(false);
              setEditId(null);
              setMessage("");
            }}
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
          <details>
            <summary>서류로 등록하기</summary>
            <p>서류를 선택하고 추출된 내용을 한 항목씩 확인해 주세요.</p>
            <label className={s.field}>
              사진·PDF 선택
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => chooseFile(e.target.files?.[0])}
              />
            </label>
          </details>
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
        </>
      )}
      {tab === 2 && (
        <section className={s.upload}>
          <h2>서류에서 정보 가져오기</h2>
          <label className={s.field}>
            사진·PDF 선택
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => chooseFile(e.target.files?.[0])}
            />
          </label>
          <label className={s.field}>
            카메라로 촬영
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => chooseFile(e.target.files?.[0])}
            />
          </label>
        </section>
      )}
      {file && <p>{file} · 업로드 전</p>}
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
                setMessage("자격명과 올바른 취득연도를 입력해 주세요.");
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
        </section>
      )}
      <button
        className={`${s.textButton} ${s.exit}`}
        onClick={() => exit.current?.showModal()}
      >
        나가기
      </button>
      <Link className={s.secondary} href="/senior/profile">
        기본정보·희망조건 보기
      </Link>
      {message && (
        <p role="status" className={s.notice}>
          {message}
        </p>
      )}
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
                  setValues({
                    ...e,
                    experience_kind:
                      e.experience_type === "EDUCATION"
                        ? "교육 이수"
                        : "자격·면허",
                  });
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
                experienceDraft: { answers: values, step, tab, editId },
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
