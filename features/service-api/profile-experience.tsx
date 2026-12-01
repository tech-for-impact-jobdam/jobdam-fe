"use client";
import Link from "next/link";
import { InterviewCandidates } from "./profile-ai";
import { ProfileEvidence, EvidencePhoto } from "./profile-evidence";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  useService,
  useMutation,
  service,
  LoadState,
  ServiceError,
  label,
} from "./client";
import { ContractInput, type InputSchema } from "./profile-fields";
import { experiencePatch } from "./profile-model";
import type { ProfileData, ProfileInputs } from "./profile-contracts";
import metadata from "./profile-metadata.json";
import s from "../senior/senior.module.css";
type Experience = ProfileData["experiences"]["experiences"][number];
type Kind = Experience["experienceType"];
const kinds: Record<Kind, string> = {
  CAREER: "경력",
  LIFE: "생활 경험",
  EDUCATION: "교육",
  LICENSE: "자격·면허",
};
const fields: Record<string, string> = {
  title: "맡았던 일·역할",
  organizationName: "직장·기관명",
  periodRange: "경험 기간",
  acquiredYear: "취득연도",
  periodNote: "교육기간·이수시간",
  description: "직접 해본 일",
  skills: "할 수 있는 작업·역량",
  categoryItemCode: "관련 업무",
};
export function ApiExperience() {
  const [tab, setTab] = useState(0);
  const query = useService("experiences", {});
  return (
    <>
      <h1>경력·경험</h1>
      <div className={s.tabs} role="tablist" aria-label="경력과 서류">
        {["경력·경험", "교육·자격", "증빙서류"].map((name, index) => (
          <button
            key={name}
            role="tab"
            aria-selected={tab === index}
            onClick={() => setTab(index)}
          >
            {name}
          </button>
        ))}
      </div>
      <LoadState {...query} retry={query.refresh} />
      {tab === 0 && <InterviewCandidates refresh={query.refresh} />}
      {tab === 2 ? (
        <>
          <ProfileEvidence refresh={query.refresh} />
          {query.data?.experiences
            .filter((item) => item.hasFile)
            .map((item) => (
              <section className={s.card} key={item.id}>
                <h2>{item.title}</h2>
                <EvidencePhoto id={item.id} />
              </section>
            ))}
        </>
      ) : (
        query.data && (
          <ExperienceList
            key={tab}
            kind={tab === 1 ? "EDUCATION" : "CAREER"}
            items={query.data.experiences.filter((item) =>
              tab === 1
                ? ["EDUCATION", "LICENSE"].includes(item.experienceType)
                : ["CAREER", "LIFE"].includes(item.experienceType),
            )}
            refresh={query.refresh}
          />
        )
      )}
      <Link href="/senior/profile" className={s.textButton}>
        내 정보로
      </Link>
    </>
  );
}
function ExperienceList({
  kind,
  items,
  refresh,
}: {
  kind: Kind;
  items: Experience[];
  refresh: () => void;
}) {
  const [editor, setEditor] = useState<Experience | null | undefined>(
      undefined,
    ),
    [remove, setRemove] = useState<Experience | null>(null),
    [photo, setPhoto] = useState<Experience | null>(null),
    m = useMutation(),
    router = useRouter(),
    dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      {items.length ? (
        items.map((item) => (
          <section className={s.card} key={item.id}>
            <h2>{item.title}</h2>
            {item.organizationName && <p>{item.organizationName}</p>}
            {item.description && <p>{item.description}</p>}
            {item.skills && <p>{item.skills}</p>}
            <p className={s.muted}>
              {label(item.source)}
              {item.acquiredYear ? " · " + item.acquiredYear + "년" : ""}
            </p>
            {item.hasFile && <EvidencePhoto id={item.id} />}
            {item.experienceType !== "LIFE" && (
              <button
                className={s.textButton}
                disabled={m.pending}
                onClick={() => setPhoto(item)}
              >
                {item.hasFile ? "증빙 사진 변경" : "증빙 사진 등록"}
              </button>
            )}
            <div className={s.nav}>
              <button
                className={s.secondary}
                disabled={m.pending}
                onClick={() => setEditor(item)}
              >
                수정하기
              </button>
              <button
                className={s.secondary}
                disabled={m.pending}
                onClick={() => {
                  setRemove(item);
                  dialog.current?.showModal();
                }}
              >
                삭제하기
              </button>
            </div>
          </section>
        ))
      ) : (
        <p>등록한 {kinds[kind]}이 없어요.</p>
      )}
      {photo && (
        <section className={s.card}>
          <h2>{photo.title} · 증빙 사진</h2>
          <ProfileEvidence
            key={photo.id}
            existing={photo}
            refresh={() => {
              setPhoto(null);
              refresh();
              router.refresh();
            }}
          />
          <button className={s.textButton} onClick={() => setPhoto(null)}>
            닫기
          </button>
        </section>
      )}
      {editor === undefined ? (
        <button className={s.button} onClick={() => setEditor(null)}>
          {kinds[kind]} 추가하기
        </button>
      ) : (
        <ExperienceEditor
          key={editor?.id ?? "new"}
          kind={editor?.experienceType ?? kind}
          item={editor}
          onClose={() => setEditor(undefined)}
          refresh={() => {
            setEditor(undefined);
            refresh();
            router.refresh();
          }}
        />
      )}
      <dialog ref={dialog} className={s.dialog}>
        <h2>이 내용을 삭제할까요?</h2>
        <p>{remove?.title}</p>
        <div className={s.nav}>
          <button
            className={s.secondary}
            disabled={m.pending}
            onClick={() => dialog.current?.close()}
          >
            아니오
          </button>
          <button
            className={s.button}
            disabled={m.pending}
            onClick={() =>
              m.run(async () => {
                if (!remove) return;
                await service("deleteExperience", {
                  params: { id: remove.id },
                });
                dialog.current?.close();
                setRemove(null);
                refresh();
                router.refresh();
              })
            }
          >
            삭제
          </button>
        </div>
        {m.message && <p role="alert">{m.message}</p>}
      </dialog>
    </>
  );
}
function ExperienceEditor({
  kind,
  item,
  onClose,
  refresh,
}: {
  kind: Kind;
  item: Experience | null;
  onClose: () => void;
  refresh: () => void;
}) {
  const [values, setValues] = useState<Record<string, unknown>>(item ?? {}),
    m = useMutation(),
    [uncertain, setUncertain] = useState(false),
    [step, setStep] = useState(0),
    [entryKind, setEntryKind] = useState(kind),
    [detach, setDetach] = useState(false);
  const names = (
    entryKind === "CAREER" || entryKind === "LIFE"
      ? [
          "organizationName",
          "title",
          "description",
          "periodRange",
          "skills",
          "categoryItemCode",
        ]
      : entryKind === "EDUCATION"
        ? ["title", "periodNote", "organizationName", "description", "skills"]
        : ["title", "organizationName", "acquiredYear", "description", "skills"]
  ).filter(
    (k) =>
      (k !== "periodRange" || ["CAREER", "LIFE"].includes(entryKind)) &&
      (k !== "acquiredYear" || ["EDUCATION", "LICENSE"].includes(entryKind)) &&
      (k !== "periodNote" || entryKind === "EDUCATION"),
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (step < names.length - 1) {
          setStep(step + 1);
          return;
        }
        m.run(async () => {
          if (!String(values.title ?? "").trim())
            throw Error("이름을 입력해 주세요.");
          const body = Object.fromEntries(
            names
              .filter((k) => Object.hasOwn(values, k))
              .map((k) => [k, values[k]]),
          );
          try {
            if (item) {
              const patch = experiencePatch(body, item);
              if (detach) patch.fileKey = null;
              if (Object.keys(patch).length)
                await service("saveExperience", {
                  params: { id: item.id },
                  body: patch,
                });
            } else
              await service("createExperiences", {
                body: {
                  experiences: [
                    {
                      ...body,
                      title: String(values.title).trim(),
                      experienceType: entryKind,
                      source: "SELF",
                    } as ProfileInputs["createExperiences"]["body"]["experiences"][number],
                  ],
                },
              });
          } catch (error) {
            if (!item && error instanceof ServiceError && error.status >= 500) {
              setUncertain(true);
            }
            throw error;
          }
          refresh();
        });
      }}
    >
      {!item && step === 0 && (
        <div className={s.tabs} role="tablist" aria-label="등록 종류">
          {(kind === "CAREER"
            ? (["CAREER", "LIFE"] as const)
            : (["EDUCATION", "LICENSE"] as const)
          ).map((type) => (
            <button
              type="button"
              key={type}
              role="tab"
              aria-selected={entryKind === type}
              onClick={() => setEntryKind(type)}
            >
              {kinds[type]}
            </button>
          ))}
        </div>
      )}
      <p className={s.muted}>
        {step + 1} / {names.length}
      </p>
      <fieldset disabled={m.pending || uncertain}>
        {names.slice(step, step + 1).map((name) => (
          <ContractInput
            key={name}
            name={name}
            title={
              name === "title" && entryKind === "EDUCATION"
                ? "교육과정명"
                : name === "title" && entryKind === "LICENSE"
                  ? "자격증·면허명"
                  : name === "organizationName" && entryKind === "EDUCATION"
                    ? "교육기관"
                    : name === "organizationName" && entryKind === "LICENSE"
                      ? "자격 발급기관"
                      : fields[name]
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
      {item?.hasFile && (
        <label className={s.check}>
          <input
            type="checkbox"
            checked={detach}
            disabled={m.pending}
            onChange={(e) => setDetach(e.target.checked)}
          />
          증빙 사진 연결 해제
        </label>
      )}
      <div className={s.nav}>
        <button
          className={s.secondary}
          type="button"
          disabled={m.pending || step === 0}
          onClick={() => setStep(step - 1)}
        >
          이전
        </button>
        <button className={s.button} disabled={m.pending || uncertain}>
          {step === names.length - 1 ? "저장" : "다음"}
        </button>
      </div>
      <button
        className={s.secondary}
        type="button"
        disabled={m.pending}
        onClick={onClose}
      >
        취소
      </button>
      {uncertain && (
        <>
          <p role="alert">
            저장 결과를 확인하지 못했어요. 중복 등록을 피하려면 목록을 먼저
            확인해 주세요.
          </p>
          <button className={s.secondary} type="button" onClick={refresh}>
            목록 다시 확인
          </button>
        </>
      )}
      {m.message && (
        <p role="alert" className={s.error}>
          {m.message}
        </p>
      )}
    </form>
  );
}
