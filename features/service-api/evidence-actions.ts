"use server";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "../auth/senior-service";
import { beFetch, BeHttpError } from "../../lib/server/be-fetch";
import { valid, project } from "./server";
import schema from "./evidence-schema.json";
import { evidenceError } from "./evidence-policy";
import type { EvidenceUpload } from "./profile-contracts";
import type { ServiceResult } from "./contracts";

export async function uploadEvidence(
  form: FormData,
): Promise<ServiceResult<EvidenceUpload>> {
  const fail = (
    status: number,
    message: string,
  ): ServiceResult<EvidenceUpload> => ({
    ok: false,
    error: { status, code: "UPLOAD_FAILED", message },
  });
  const session = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!session) return fail(401, "로그인이 필요합니다.");
  const file = form.get("file"),
    docType = String(form.get("docType") || "");
  if (!(file instanceof File)) return fail(422, "사진을 선택해 주세요.");
  const error = evidenceError(file, docType);
  if (error) return fail(422, error);
  const body = new FormData();
  body.set("file", file);
  body.set("docType", docType);
  body.set("ocr", form.get("ocr") === "false" ? "false" : "true");
  try {
    const response = await beFetch("/v1/seniors/me/evidence-files", {
      pathBase: "origin",
      method: "POST",
      headers: { Cookie: SESSION_COOKIE + "=" + session },
      body,
      timeoutMs: 45_000,
    });
    if (response.status !== 201) throw Error();
    const data: unknown = await response.json();
    if (!valid(data, schema)) throw Error();
    return { ok: true, data: project(data, schema) as EvidenceUpload };
  } catch (error) {
    if (error instanceof BeHttpError) {
      const messages: Record<number, string> = {
        401: "로그인이 만료되었습니다. 다시 로그인해 주세요.",
        403: "이 사진을 등록할 권한이 없습니다.",
        404: "사진 등록 서비스를 사용할 수 없습니다. 잠시 후 다시 시도해 주세요.",
        409: "이름과 프로필·AI 처리 동의를 먼저 확인해 주세요.",
        413: "10MB 이하의 사진을 선택해 주세요.",
        415: "JPG·PNG·WEBP·HEIC 사진을 선택해 주세요.",
        429: "요청이 많습니다. 잠시 후 다시 시도해 주세요.",
      };
      return fail(
        error.status,
        messages[error.status] ||
          "사진을 올리지 못했어요. 입력한 내용은 유지됩니다. 다시 시도해 주세요.",
      );
    }
    return fail(503, "사진 등록 결과를 확인하지 못했어요. 다시 시도해 주세요.");
  }
}
