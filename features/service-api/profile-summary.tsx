import Link from "next/link";
import type { ProfileData } from "./profile-contracts";
import { profileTitles } from "./profile-fields";
import s from "../senior/senior.module.css";
export function ProfileSummary({
  profile,
  fields,
  regions,
}: {
  profile: ProfileData["seniorProfile"];
  fields: ProfileData["profileQuestions"]["fields"];
  regions: ProfileData["profileRegions"]["regions"];
}) {
  const questions = fields.flatMap((field) => field.questions);
  const answer = (...codes: string[]) =>
    codes
      .flatMap((code) => {
        const question = questions.find((q) => q.questionCode === code);
        return (question?.items || []).flatMap((item) => {
          const saved = profile.answers.find(
            (row) => row.itemCode === item.code,
          );
          if (!saved) return [];
          if (question?.responseType === "MULTI_CHOICE")
            return saved.level === 1 ? [item.label] : [];
          return [
            item.options.find((option) => option.level === saved.level)
              ?.label || (saved.level === 1 ? "예" : "아니오"),
          ];
        });
      })
      .join(" · ");
  const exp = (type: string) =>
    profile.experiences.filter((row) => row.experienceType === type);
  const region = profile.workRegion.regionAny
    ? "상관없음"
    : profile.workRegion.regionIds
        .map((id) => {
          const row = regions.find((region) => region.id === id);
          return row
            ? [row.sido, row.sigungu, row.dong].filter(Boolean).join(" ")
            : "";
        })
        .filter(Boolean)
        .join(" · ");
  const groups: Array<[string, Array<[string, string]>]> = [
    [
      "경력·경험",
      [
        [
          "해오신 일",
          exp("CAREER")
            .map((row) => row.title)
            .join(" · "),
        ],
        [
          "일하신 기간",
          profile.experiences
            .map((row) =>
              row.periodRange
                ? profileTitles[row.periodRange]
                : row.periodNote || "",
            )
            .filter(Boolean)
            .join(" · "),
        ],
        [
          "집·동네에서 해온 일",
          exp("LIFE")
            .map((row) => row.title)
            .join(" · "),
        ],
        [
          "직접 맡아 하신 일",
          profile.experiences
            .map((row) => row.description || row.skills || "")
            .filter(Boolean)
            .join(" · "),
        ],
        [
          "자격증",
          exp("LICENSE")
            .map((row) => row.title)
            .join(" · "),
        ],
      ],
    ],
    [
      "희망 근무조건",
      [
        ["근무지역", region],
        ["요일·시간대", answer("WORK_DAYS", "WORK_SLOTS")],
        ["주당 근무 일수", answer("WORK_DAYS_PER_WEEK")],
        ["하고 싶은 일", answer("PREFERRED_TASKS")],
        ["출퇴근", answer("COMMUTE_MODES", "COMMUTE_MAX_TIME")],
      ],
    ],
    [
      "작업·환경",
      [
        ["편하게 걷는 시간", answer("WALK_DURATION")],
        ["옮길 수 있는 무게", answer("CARRY_WEIGHT")],
        ["피하거나 조정할 환경", answer("ENV_SUPPORT")],
        [
          "필요한 배려",
          profile.answers.find((row) => row.itemCode === "ENV_OTHER")
            ?.textValue || "",
        ],
      ],
    ],
  ];
  return (
    <>
      {groups
        .filter(([, rows]) => rows.some(([, value]) => value))
        .map(([title, rows]) => (
          <section key={title} className={s.card}>
            <h2>{title}</h2>
            <dl className={s.profileSummary}>
              {rows
                .filter(([, value]) => value)
                .map(([name, value]) => (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
            </dl>
          </section>
        ))}
      <Link href="/senior/interview?all=1" className={s.secondary}>
        작성한 답변 수정하기
      </Link>
      <Link href="/senior/experience" className={s.secondary}>
        경력·경험 수정하기
      </Link>
    </>
  );
}
