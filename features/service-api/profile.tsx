"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useService, useMutation, service, LoadState, label } from "./client";
import { ConsentEvents, Consents } from "./senior";
import { SeniorLogout } from "../auth/senior-logout";
import {
  ContractInput,
  profileTitles,
  type InputSchema,
} from "./profile-fields";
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
      <SeniorLogout />
    </>
  );
}
export function CompletionStatus({
  value,
  fields = [],
}: {
  value: ProfileData["seniorProfile"]["completeness"];
  fields?: ProfileData["profileQuestions"]["fields"];
}) {
  const missing = [
    ...value.missingBasicInfo.map((k) => basicLabels[k]),
    ...value.missingFields.map(
      (k) =>
        fields.find((f) => f.code === k)?.name || "아직 작성하지 않은 필수정보",
    ),
  ];
  return (
    <section className={`${s.card} ${s.highlight}`}>
      <h2>
        {value.isComplete
          ? "필수정보 등록을 완료했어요"
          : "프로필 등록을 완료해 주세요"}
      </h2>
      {!value.isComplete && (
        <p>인터뷰를 마치면 내 정보를 한눈에 볼 수 있어요.</p>
      )}
      {value.percent !== undefined && (
        <>
          <div className={s.progress}>
            <span>필수정보 완성도</span>
            <strong>{value.percent}%</strong>
          </div>
          <progress
            aria-label="필수정보 완성도"
            max={100}
            value={value.percent}
          />
          {value.completedCount !== undefined &&
            value.requiredCount !== undefined && (
              <p>
                필수정보 {value.requiredCount}개 중 {value.completedCount}개
                완료
              </p>
            )}
        </>
      )}
      {!value.isComplete && (
        <>
          <p>남은 필수정보 {missing.length}개</p>
          <ul>
            {missing.map((name, i) => (
              <li key={i}>{name}</li>
            ))}
          </ul>
          <Link href="/senior/interview" className={s.button}>
            프로필 완성하러 가기
          </Link>
        </>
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
      <CompletionStatus value={p.completeness} fields={fields} />
      {p.profileId && (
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
              <dl>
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
      {p.profileId && (
        <section className={s.card}>
          <h2>내가 알려드린 정보</h2>
          {fields.map((field) => (
            <details key={field.code}>
              <summary>{field.name}</summary>
              {field.questions
                .flatMap((q) => q.items)
                .map((item) => {
                  const answer = p.answers.find(
                    (a) => a.itemCode === item.code,
                  );
                  return answer ? (
                    <p key={item.code}>
                      {item.label} ·{" "}
                      {item.options.find((o) => o.level === answer.level)
                        ?.label ?? (answer.level === 1 ? "예" : "아니오")}
                      {answer.textValue ? " · " + answer.textValue : ""}
                    </p>
                  ) : null;
                })}
            </details>
          ))}
          <p>
            희망지역:{" "}
            {p.workRegion.regionAny
              ? "어디든 괜찮아요"
              : p.workRegion.regionIds
                  .map((id) => {
                    const region = regions.find((r) => r.id === id);
                    return region
                      ? [region.sido, region.sigungu, region.dong]
                          .filter(Boolean)
                          .join(" ")
                      : "등록된 지역";
                  })
                  .join(" · ") || "미입력"}
          </p>
          <Link href="/senior/interview?all=1" className={s.secondary}>
            작성한 답변 수정하기
          </Link>
          <Link href="/senior/experience" className={s.secondary}>
            경력·경험 수정하기
          </Link>
        </section>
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
            <p>
              {p.consents.publicProfile.agreed
                ? "현재 프로필은 공개 상태예요."
                : "현재 프로필은 비공개예요."}
            </p>
            <details>
              <summary>프로필 공개 동의 이력</summary>
              <ConsentEvents purpose="PUBLIC_PROFILE" />
            </details>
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
