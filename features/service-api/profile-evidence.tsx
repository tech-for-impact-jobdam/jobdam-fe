"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { uploadEvidence } from "./evidence-actions";
import { evidenceError, EVIDENCE_TYPES } from "./evidence-policy";
import { service, useMutation, ServiceError } from "./client";
import { ContractInput, type InputSchema } from "./profile-fields";
import type {
  EvidenceUpload,
  ProfileInputs,
  ProfileData,
} from "./profile-contracts";
import metadata from "./profile-metadata.json";
import s from "../senior/senior.module.css";
export function EvidencePhoto({ id }: { id: string }) {
  return (
    <a
      className={s.textButton}
      href={`/senior/experience/evidence/${encodeURIComponent(id)}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      증빙 사진 보기
    </a>
  );
}
export function ProfileEvidence({
  refresh,
  existing,
}: {
  refresh: () => void;
  existing?: ProfileData["experiences"]["experiences"][number];
}) {
  const [docType, setDocType] = useState<(typeof EVIDENCE_TYPES)[number]>(
      existing?.experienceType === "CAREER"
        ? "CAREER"
        : existing?.experienceType === "EDUCATION"
          ? "EDUCATION"
          : "LICENSE",
    ),
    [step, setStep] = useState(existing ? 1 : 0),
    [file, setFile] = useState<File | null>(null),
    [upload, setUpload] = useState<EvidenceUpload | null>(null),
    [values, setValues] = useState<Record<string, unknown>>({}),
    [uncertain, setUncertain] = useState(false);
  const input = useRef<HTMLInputElement>(null),
    camera = useRef<HTMLInputElement>(null),
    m = useMutation(),
    router = useRouter();
  const titles = {
    LICENSE: "자격증·면허증",
    EDUCATION: "교육이수증",
    CAREER: "경력증명서",
  };
  function apply(result: EvidenceUpload) {
    setUpload(result);
    const c = result.ocr.candidate;
    setValues({
      title: c?.title || existing?.title || "",
      organizationName: c?.organizationName || existing?.organizationName || "",
      ...(docType === "LICENSE"
        ? { acquiredYear: c?.acquiredYear ?? existing?.acquiredYear ?? null }
        : docType === "EDUCATION"
          ? {
              periodNote: c?.periodNote ?? existing?.periodNote ?? null,
              acquiredYear: c?.acquiredYear ?? existing?.acquiredYear ?? null,
            }
          : {}),
    });
  }
  function choose(f: File | undefined) {
    if (!f) return;
    const error = evidenceError(f, docType);
    m.setMessage(error);
    if (!error) {
      setFile(f);
      setUpload(null);
    }
  }
  const names =
    docType === "LICENSE"
      ? ["title", "organizationName", "acquiredYear"]
      : docType === "EDUCATION"
        ? ["title", "organizationName", "acquiredYear", "periodNote"]
        : ["title", "organizationName"];
  return (
    <>
      {!upload ? (
        <>
          {step === 0 ? (
            <fieldset className={s.options} disabled={m.pending}>
              <legend>어떤 서류인가요?</legend>
              {EVIDENCE_TYPES.map((type) => (
                <label key={type}>
                  <input
                    type="radio"
                    name="document-kind"
                    checked={docType === type}
                    onChange={() => {
                      setDocType(type);
                      setFile(null);
                    }}
                  />
                  {titles[type]}
                </label>
              ))}
            </fieldset>
          ) : (
            <section className={s.upload}>
              <h2>{titles[docType]}을 올려주세요.</h2>
              <input
                ref={input}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic,.heic"
                hidden
                onChange={(e) => choose(e.target.files?.[0])}
              />
              <input
                ref={camera}
                type="file"
                accept="image/*"
                capture="environment"
                hidden
                onChange={(e) => choose(e.target.files?.[0])}
              />
              <button
                className={s.secondary}
                disabled={m.pending}
                onClick={() => camera.current?.click()}
              >
                사진 찍기
              </button>
              <button
                className={s.secondary}
                disabled={m.pending}
                onClick={() => input.current?.click()}
              >
                파일 올리기
              </button>
              <p className={s.muted}>JPG·PNG·WEBP·HEIC · 최대 10MB</p>
              <p className={s.muted}>
                WEBP·HEIC 사진은 글자 인식을 지원하지 않아 직접 입력해야 해요.
              </p>
              {file && <p>{file.name}</p>}
            </section>
          )}
          <div className={s.nav}>
            <button
              className={s.secondary}
              disabled={m.pending || step === 0 || !!existing}
              onClick={() => setStep(0)}
            >
              이전
            </button>
            <button
              className={s.button}
              disabled={m.pending || (step === 1 && !file)}
              onClick={() => {
                if (!step) {
                  setStep(1);
                  return;
                }
                m.run(async () => {
                  if (!file) return;
                  const form = new FormData();
                  form.set("file", file);
                  form.set("docType", docType);
                  form.set("ocr", "true");
                  const result = await uploadEvidence(form);
                  if (!result.ok)
                    throw new ServiceError(
                      result.error.status,
                      result.error.message,
                    );
                  apply(result.data);
                });
              }}
            >
              {m.pending ? "사진을 확인하고 있어요…" : "다음"}
            </button>
          </div>
        </>
      ) : (
        <section className={s.card}>
          <span className={s.badge}>내용 확인</span>
          <h2>서류 내용을 확인해 주세요.</h2>
          <p>사진에서 읽은 내용이 맞는지 확인하고 수정해 주세요.</p>
          {upload.ocr.status !== "DONE" && (
            <p role="status">
              글자를 읽지 못했어요. 내용을 직접 입력하거나 다시 시도해 주세요.
            </p>
          )}
          {upload.ocr.lowConfidenceFields.length > 0 && (
            <p>흐리게 읽힌 항목이 있어요. 사진과 내용을 다시 확인해 주세요.</p>
          )}
          <fieldset disabled={m.pending || uncertain}>
            {names.map((name) => (
              <ContractInput
                key={name}
                name={name}
                title={
                  name === "title"
                    ? docType === "LICENSE"
                      ? "자격증·면허명"
                      : docType === "EDUCATION"
                        ? "교육과정명"
                        : "맡았던 일·역할"
                    : name === "organizationName"
                      ? "직장·발급기관"
                      : name === "acquiredYear"
                        ? "취득연도"
                        : "교육기간·이수시간"
                }
                schema={
                  metadata.experience[
                    name as keyof typeof metadata.experience
                  ] as InputSchema
                }
                value={values[name]}
                required={name === "title"}
                onChange={(v) => setValues((old) => ({ ...old, [name]: v }))}
              />
            ))}
          </fieldset>
          <button
            className={s.secondary}
            disabled={m.pending || uncertain}
            onClick={() =>
              m.run(async () => {
                const result = await service("retryEvidenceOcr", {
                  params: { fileKey: upload.fileKey },
                });
                setUpload({ ...upload, ocr: result.ocr });
                m.setMessage(
                  result.ocr.status === "DONE"
                    ? "다시 읽었어요. 입력한 내용은 유지됩니다. 아래 인식 원문을 참고해 수정해 주세요."
                    : "다시 읽지 못했어요. 직접 입력할 수 있어요.",
                );
              })
            }
          >
            글자 인식 다시 시도
          </button>
          {upload.ocr.rawText && (
            <details>
              <summary>인식 원문 보기</summary>
              <p style={{ whiteSpace: "pre-wrap" }}>{upload.ocr.rawText}</p>
            </details>
          )}
          <button
            className={s.button}
            disabled={m.pending || uncertain}
            onClick={() =>
              m.run(async () => {
                if (!String(values.title || "").trim())
                  throw Error("이름을 입력해 주세요.");
                if (Date.parse(upload.expiresAt) <= Date.now())
                  throw Error(
                    "사진 등록 시간이 지났어요. 사진을 다시 올려 주세요.",
                  );
                try {
                  if (existing) {
                    await service("saveExperience", {
                      params: { id: existing.id },
                      body: {
                        ...values,
                        title: String(values.title).trim(),
                        fileKey: upload.fileKey,
                      } as ProfileInputs["saveExperience"]["body"],
                    });
                  } else {
                    await service("createExperiences", {
                      body: {
                        experiences: [
                          {
                            ...values,
                            title: String(values.title).trim(),
                            experienceType: docType,
                            fileKey: upload.fileKey,
                            source:
                              upload.ocr.status === "DONE" ? "OCR" : "SELF",
                          } as ProfileInputs["createExperiences"]["body"]["experiences"][number],
                        ],
                      },
                    });
                  }
                } catch (error) {
                  if (error instanceof ServiceError && error.status >= 500)
                    setUncertain(true);
                  throw error;
                }
                setUpload(null);
                setFile(null);
                setStep(0);
                refresh();
                router.refresh();
              })
            }
          >
            내용이 맞아요 · 프로필 반영
          </button>
          {uncertain && (
            <>
              <p role="alert">
                저장 결과를 확인하지 못했어요. 중복 저장을 피하려면 목록에서
                확인해 주세요.
              </p>
              <button
                className={s.secondary}
                onClick={() => {
                  setUpload(null);
                  setFile(null);
                  setStep(0);
                  setUncertain(false);
                  refresh();
                }}
              >
                목록 다시 확인
              </button>
            </>
          )}
          <button
            className={s.textButton}
            disabled={m.pending}
            onClick={() => {
              setUpload(null);
              setUncertain(false);
              m.setMessage("");
            }}
          >
            사진 다시 선택
          </button>
        </section>
      )}
      {m.message && (
        <p role="alert" className={s.error}>
          {m.message}
        </p>
      )}
    </>
  );
}
