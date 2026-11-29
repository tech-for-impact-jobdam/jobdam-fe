import { seniorDeadline } from "./deadline";
import s from "./senior.module.css";
export function DeadlineNotice({
  value,
  proposal = false,
}: {
  value?: string;
  proposal?: boolean;
}) {
  const deadline = seniorDeadline(value);
  return (
    <section className={`${s.card} ${s.deadline}`}>
      <h2>{proposal ? "일자리 수락 기한" : "프로필 등록 마감"}</h2>
      <p>
        {deadline ? (
          deadline.expired ? (
            <>
              <strong>
                {proposal
                  ? "일자리 수락 기한이 지났어요."
                  : "프로필 등록 기한이 지났어요."}
              </strong>
              <br />
              담당 기관에 문의해 주세요.
            </>
          ) : (
            <>
              <strong>{deadline.label}까지</strong>
              <br />
              {proposal
                ? "일자리 수락을 완료해야 해요."
                : "프로필 등록을 완료해야 해요."}
            </>
          )
        ) : (
          <>
            {proposal
              ? "담당 기관에서 안내한 기한까지"
              : "담당 기관에서 안내한 마감일까지"}
            <br />
            {proposal
              ? "일자리 수락을 완료해 주세요."
              : "프로필 등록을 완료해 주세요."}
          </>
        )}
      </p>
      {proposal && deadline && (
        <p className={s.deadlineDate}>
          응답 기한:{" "}
          {new Date(deadline.value).toLocaleString("ko-KR", {
            timeZone: "Asia/Seoul",
            month: "long",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          })}{" "}
          (한국 시간)
        </p>
      )}
      {proposal && (
        <p className={s.declineWarning}>
          거절 시 다시 배정이 어려울 수 있어요.
        </p>
      )}
    </section>
  );
}
