"use client";
import { useRef, useState } from "react";
import { service, useMutation } from "./client";
export function InstitutionConnection({ onSaved }: { onSaved: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const mutation = useMutation();
  const [updatedCount, setUpdatedCount] = useState<number | null>(null);
  return (
    <>
      <button
        ref={trigger}
        className="button primary"
        disabled={mutation.pending}
        onClick={() => dialog.current?.showModal()}
      >
        기관 정보 연결
      </button>
      <dialog
        ref={dialog}
        className="institution-dialog"
        aria-labelledby="institution-connection-title"
        aria-describedby="institution-connection-description"
        onCancel={(event) => {
          if (mutation.pending) event.preventDefault();
        }}
        onClose={() => {
          setUpdatedCount(null);
          mutation.setMessage("");
          trigger.current?.focus();
        }}
      >
        <h3 id="institution-connection-title">
          {updatedCount === null
            ? "기관 정보를 연결할까요?"
            : "기관 정보 연결 완료"}
        </h3>
        <p id="institution-connection-description">
          {updatedCount === null
            ? "소속 시니어 전체의 참여 유형·사업 유형과 선발 점수를 다시 배정합니다. 작성 중인 시니어도 포함하며, 기존 유형과 점수도 변경됩니다."
            : `${updatedCount.toLocaleString("ko-KR")}명의 시니어 정보를 갱신했습니다.`}
        </p>
        {mutation.message && (
          <p className="notice" role="alert">
            {mutation.message}
          </p>
        )}
        <div className="actions">
          {updatedCount === null ? (
            <>
              <button
                className="button"
                disabled={mutation.pending}
                onClick={() => dialog.current?.close()}
              >
                취소
              </button>
              <button
                className="button primary"
                disabled={mutation.pending}
                onClick={() =>
                  mutation.run(async () => {
                    const result = await service("connectOrgSeniors", {});
                    if (!result.connected)
                      throw new Error(
                        "기관 정보를 연결하지 못했습니다. 다시 확인해 주세요.",
                      );
                    setUpdatedCount(result.updatedCount);
                    onSaved();
                  })
                }
              >
                {mutation.pending ? "연결 중…" : "전체 정보 연결"}
              </button>
            </>
          ) : (
            <button
              className="button primary"
              autoFocus
              onClick={() => dialog.current?.close()}
            >
              확인
            </button>
          )}
        </div>
      </dialog>
    </>
  );
}
