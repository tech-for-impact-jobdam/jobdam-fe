"use server";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "../auth/senior-service";
import { beFetch, BeHttpError } from "../../lib/server/be-fetch";
import type { ServiceResult } from "./contracts";
export async function transcribeVoice(
  form: FormData,
): Promise<ServiceResult<{ text: string }>> {
  const fail = (
    status: number,
    message: string,
  ): ServiceResult<{ text: string }> => ({
    ok: false,
    error: { status, code: "TRANSCRIBE_FAILED", message },
  });
  const session = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!session) return fail(401, "로그인이 필요합니다.");
  const file = form.get("file"),
    questionCode = form.get("questionCode");
  if (!(file instanceof File) || file.size === 0)
    return fail(422, "녹음을 먼저 해 주세요.");
  if (file.size > 10 * 1024 * 1024)
    return fail(413, "녹음이 너무 길어요. 짧게 나누어 말씀해 주세요.");
  if (
    questionCode !== null &&
    !["ROLE", "STORY", "TASKS"].includes(String(questionCode))
  )
    return fail(422, "질문을 다시 확인해 주세요.");
  const body = new FormData();
  body.set("file", file);
  if (questionCode) body.set("questionCode", String(questionCode));
  try {
    const r = await beFetch("/v1/seniors/me/interview/transcribe", {
      pathBase: "origin",
      method: "POST",
      headers: { Cookie: SESSION_COOKIE + "=" + session },
      body,
      timeoutMs: 45_000,
    });
    if (r.status !== 200) throw Error();
    const result: unknown = await r.json();
    if (
      !result ||
      typeof result !== "object" ||
      !("text" in result) ||
      typeof result.text !== "string"
    )
      throw Error();
    return { ok: true, data: { text: result.text.trim() } };
  } catch (error) {
    if (error instanceof BeHttpError) {
      const texts: Record<number, string> = {
        401: "로그인이 만료됐어요. 다시 로그인해 주세요.",
        403: "인터뷰·AI 처리 동의를 먼저 확인해 주세요.",
        404: "음성인식 서비스가 아직 배포되지 않았어요. 직접 쓰기로 답할 수 있어요.",
        409: "이름을 먼저 저장해 주세요.",
        413: "녹음이 너무 길어요. 짧게 나누어 말씀해 주세요.",
        415: "이 녹음 형식을 지원하지 않아요. 다른 브라우저나 직접 쓰기를 이용해 주세요.",
        422: "녹음 파일을 확인해 주세요.",
        502: "음성을 읽지 못했어요. 다시 시도하거나 직접 써 주세요.",
        504: "음성을 읽는 데 시간이 걸려요. 다시 시도하거나 직접 써 주세요.",
      };
      return fail(
        error.status,
        texts[error.status] || "음성을 변환하지 못했어요. 다시 시도해 주세요.",
      );
    }
    return fail(
      503,
      "음성 변환 결과를 확인하지 못했어요. 다시 시도하거나 직접 써 주세요.",
    );
  }
}
