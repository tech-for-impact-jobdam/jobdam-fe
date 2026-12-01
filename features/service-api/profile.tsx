"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useService, useMutation, service, LoadState, label } from "./client";
import { ConsentHistory, Consents } from "./senior";
import {
  ContractInput,
  profileTitles,
  type InputSchema,
} from "./profile-fields";
import { ProfileSummary } from "./profile-summary";
import { completionPercent } from "./profile-completion";
import { basicLabels } from "./profile-model";
import metadata from "./profile-metadata.json";
import type { ProfileData } from "./profile-contracts";
import s from "../senior/senior.module.css";
export function ApiProfileContent() {
  const query = useService("seniorProfile", {}),
    definitions = useService("profileQuestions", {}),
    regions = useService("profileRegions", {});
  return (
    <>
      <h1>내 정보</h1>
      <LoadState {...query} retry={query.refresh} />
      {query.data && (
        <ProfileContent
          key={JSON.stringify(query.data)}
          profile={query.data}
          fields={definitions.data?.fields || []}
          regions={regions.data?.regions || []}
          refresh={query.refresh}
        />
      )}
    </>
  );
}
export function CompletionStatus({
  value,
  fields = [],
  home = false,
}: {
  value: ProfileData["seniorProfile"]["completeness"];
  fields?: ProfileData["profileQuestions"]["fields"];
  home?: boolean;
}) {
  const percent = completionPercent(value, fields);
  return (
    <section className={`${s.card} ${s.highlight}`}>
      {home && (
        <p className={value.isComplete ? s.eligible : s.warning}>
          {value.isComplete
            ? "일자리 지원 가능"
            : "아직 일자리에 지원할 수 없어요"}
        </p>
      )}
      <h2>
        {home
          ? value.isComplete
            ? "필수 프로필 작성 완료"
            : "프로필 작성 중"
          : value.isComplete
            ? "필수정보 등록을 완료했어요"
            : "프로필 등록을 완료해 주세요"}
      </h2>
      {!value.isComplete && (
        <p>
          {home ? (
            <>
              필수정보를 모두 채우면
              <br />
              일자리에 지원할 수 있어요.
            </>
          ) : (
            "인터뷰를 마치면 내 정보를 한눈에 볼 수 있어요."
          )}
        </p>
      )}
      {percent !== undefined && (
        <>
          <div className={s.progress}>
            <span>필수정보 완성도</span>
            <strong>{percent}%</strong>
          </div>
          <progress aria-label="필수정보 완성도" max={100} value={percent} />
        </>
      )}
      {!value.isComplete ? (
        <Link href="/senior/interview" className={s.button}>
          프로필 완성하러 가기
        </Link>
      ) : (
        home && (
          <>
            <Link href="/senior/jobs" className={s.button}>
              일자리 살펴보기
            </Link>
            <Link href="/senior/profile" className={s.secondary}>
              내 프로필 보기
            </Link>
          </>
        )
      )}
    </section>
  );
}
function ProfileContent({
  profile: p,
  fields,
  regions,
  refresh,
}: {
  profile: ProfileData["seniorProfile"];
  fields: ProfileData["profileQuestions"]["fields"];
  regions: ProfileData["profileRegions"]["regions"];
  refresh: () => void;
}) {
  const [editing, setEditing] = useState(false),
    [values, setValues] = useState<Record<string, unknown>>(p.basicInfo),
    [sharing, setSharing] = useState(p.consents.publicProfile.agreed);
  const m = useMutation(),
    router = useRouter();
  const basicFields = Object.entries(metadata.basic) as Array<
    [string, InputSchema]
  >;
  return (
    <>
      {!p.completeness.isComplete && (
        <CompletionStatus value={p.completeness} fields={fields} />
      )}
      {p.profileId && p.completeness.isComplete && (
        <section className={s.card}>
          <h2>기본정보</h2>
          {editing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                m.run(async () => {
                  const patch = Object.fromEntries(
                    basicFields
                      .filter(
                        ([k]) =>
                          values[k] !==
                          p.basicInfo[k as keyof typeof p.basicInfo],
                      )
                      .map(([k]) => [k, values[k]]),
                  );
                  if (!Object.keys(patch).length) {
                    setEditing(false);
                    return;
                  }
                  await service("saveBasicInfo", { body: patch });
                  setEditing(false);
                  refresh();
                  router.refresh();
                });
              }}
            >
              <fieldset disabled={m.pending}>
                {basicFields.map(([k, schema]) => (
                  <ContractInput
                    key={k}
                    name={k}
                    title={basicLabels[k]}
                    schema={schema}
                    value={values[k]}
                    required={k === "name"}
                    onChange={(v) => setValues((old) => ({ ...old, [k]: v }))}
                  />
                ))}
              </fieldset>
              <button className={s.button} disabled={m.pending}>
                저장
              </button>
              <button
                type="button"
                className={s.secondary}
                disabled={m.pending}
                onClick={() => {
                  setValues(p.basicInfo);
                  setEditing(false);
                }}
              >
                취소
              </button>
            </form>
          ) : (
            <>
              <dl className={s.profileSummary}>
                {basicFields
                  .filter(
                    ([k]) =>
                      p.basicInfo[k as keyof typeof p.basicInfo] !== null,
                  )
                  .map(([k, schema]) => (
                    <div key={k}>
                      <dt>{basicLabels[k]}</dt>
                      <dd>
                        {typeof p.basicInfo[k as keyof typeof p.basicInfo] ===
                        "boolean"
                          ? p.basicInfo[k as keyof typeof p.basicInfo]
                            ? "예"
                            : "아니오"
                          : schema.enum
                            ? profileTitles[
                                String(
                                  p.basicInfo[k as keyof typeof p.basicInfo],
                                )
                              ] ||
                              label(
                                String(
                                  p.basicInfo[k as keyof typeof p.basicInfo],
                                ),
                              )
                            : String(
                                p.basicInfo[k as keyof typeof p.basicInfo],
                              )}
                      </dd>
                    </div>
                  ))}
              </dl>
              <button className={s.secondary} onClick={() => setEditing(true)}>
                정보 수정하기
              </button>
            </>
          )}
        </section>
      )}
      {p.profileId && p.completeness.isComplete && (
        <ProfileSummary profile={p} fields={fields} regions={regions} />
      )}
      <hr className={s.settingsDivider} />
      <h2>설정</h2>
      {p.profileId && (
        <section className={s.card}>
          <details>
            <summary>민간 기업에 프로필 공개</summary>
            <p>이름·연락처는 공개하지 않아요.</p>
            <label className={s.check}>
              <input
                type="checkbox"
                checked={sharing}
                onChange={(e) => setSharing(e.target.checked)}
                disabled={m.pending}
              />
              아래 정보를 민간 기업에 공개합니다
            </label>
            <ul>
              <li>경력 요약</li>
              <li>할 수 있는 일</li>
              <li>희망 일자리·지역·시간</li>
            </ul>
            <button
              className={s.button}
              disabled={m.pending}
              onClick={() =>
                m.run(async () => {
                  await service("saveProfileConsents", {
                    body: { publicProfile: sharing },
                  });
                  refresh();
                })
              }
            >
              공개 설정 저장
            </button>
            <ConsentHistory purpose="PUBLIC_PROFILE" />
          </details>
        </section>
      )}
      <Consents />
      {m.message && (
        <p role="alert" className={s.error}>
          {m.message}
        </p>
      )}
    </>
  );
}
