import "server-only";
import { validProfileInput } from "./profile-input";
import { matchingResponse } from "./matching-response";
import { cookies } from "next/headers";
import { beFetch, BeHttpError } from "../../lib/server/be-fetch";
import { SESSION_COOKIE } from "../auth/senior-service";
import catalogJson from "./catalog.json";
import type { ServiceOperation, ServiceResult } from "./contracts";

type Schema = {
  type?: string;
  nullable?: boolean;
  enum?: unknown[];
  oneOf?: Schema[];
  properties?: Record<string, Schema>;
  required?: string[];
  additionalProperties?: boolean;
  items?: Schema;
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  maxItems?: number;
  uniqueItems?: boolean;
  minimum?: number;
  maximum?: number;
  minProperties?: number;
  pattern?: string;
};
type Entry = {
  method: string;
  path: string;
  role: string;
  public: boolean;
  status: number;
  statuses?: number[];
  body: Schema | null;
  params: Schema;
  query: Schema;
  response: Schema | null;
  idempotent: boolean;
};
const catalog = catalogJson as unknown as Record<ServiceOperation, Entry>;
export function valid(value: unknown, s: Schema): boolean {
  if (value === null) return !!s.nullable || !!s.enum?.includes(null);
  if (s.oneOf) return s.oneOf.some((option) => valid(value, option));
  if (s.enum && !s.enum.includes(value)) return false;
  if (s.type === "string")
    return (
      typeof value === "string" &&
      (s.minLength === undefined || value.length >= s.minLength) &&
      (s.maxLength === undefined || value.length <= s.maxLength) &&
      (!s.pattern || new RegExp(s.pattern).test(value))
    );
  if (s.type === "integer" || s.type === "number")
    return (
      typeof value === "number" &&
      Number.isFinite(value) &&
      (s.type !== "integer" || Number.isInteger(value)) &&
      (s.minimum === undefined || value >= s.minimum) &&
      (s.maximum === undefined || value <= s.maximum)
    );
  if (s.type === "boolean") return typeof value === "boolean";
  if (s.type === "array")
    return (
      Array.isArray(value) &&
      (s.minItems === undefined || value.length >= s.minItems) &&
      (s.maxItems === undefined || value.length <= s.maxItems) &&
      (!s.uniqueItems ||
        new Set(value.map((item) => JSON.stringify(item))).size ===
          value.length) &&
      value.every((item) => !s.items || valid(item, s.items))
    );
  if (s.type === "object") {
    if (!value || typeof value !== "object" || Array.isArray(value))
      return false;
    const v = value as Record<string, unknown>;
    return (
      (!s.minProperties || Object.keys(v).length >= s.minProperties) &&
      (s.required || []).every((key) => Object.hasOwn(v, key)) &&
      Object.entries(v).every(([key, item]) =>
        s.properties?.[key]
          ? valid(item, s.properties[key])
          : s.additionalProperties !== false,
      )
    );
  }
  return true;
}
// Return only documented response fields, never accidental upstream additions.
export function project(value: unknown, schema: Schema): unknown {
  if (value === null) return null;
  if (schema.oneOf)
    return project(
      value,
      schema.oneOf.find((s) => valid(value, s))!,
    );
  if (schema.type === "array")
    return (value as unknown[]).map((item) =>
      schema.items ? project(item, schema.items) : item,
    );
  if (schema.type === "object") {
    const record = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(schema.properties || {})
        .filter(([key]) => Object.hasOwn(record, key))
        .map(([key, s]) => [key, project(record[key], s)]),
    );
  }
  return value;
}
const fail = (
  status: number,
  code: string,
  message: string,
): ServiceResult<never> => ({ ok: false, error: { status, code, message } });
export async function requestService(
  operation: unknown,
  input: unknown,
): Promise<ServiceResult<unknown>> {
  if (typeof operation !== "string" || !Object.hasOwn(catalog, operation))
    return fail(400, "INVALID_OPERATION", "요청할 작업을 확인해 주세요.");
  const entry = catalog[operation as ServiceOperation];
  if (!input || typeof input !== "object" || Array.isArray(input))
    return fail(422, "VALIDATION_FAILED", "입력 내용을 확인해 주세요.");
  const data = input as {
    params?: Record<string, string>;
    query?: Record<string, unknown>;
    body?: unknown;
    idempotencyKey?: string;
  };
  if (
    !valid(data.params || {}, entry.params) ||
    !valid(data.query || {}, entry.query) ||
    (entry.body && !valid(data.body, entry.body))
  )
    return fail(
      422,
      "VALIDATION_FAILED",
      "필수 항목과 입력 형식을 확인해 주세요.",
    );
  if (!validProfileInput(operation, data.body))
    return fail(
      422,
      "VALIDATION_FAILED",
      "입력한 날짜·유형·선택 항목을 확인해 주세요.",
    );
  if (operation === "saveInquiryMemo") {
    const memo = (data.body as { memo: string | null }).memo;
    if (memo !== null && new TextEncoder().encode(memo).byteLength > 65535)
      return fail(
        422,
        "VALIDATION_FAILED",
        "상담 메모가 너무 깁니다. 내용을 줄여 주세요.",
      );
  }
  if (
    entry.idempotent &&
    (!data.idempotencyKey ||
      !/^[a-zA-Z0-9-]{16,100}$/.test(data.idempotencyKey))
  )
    return fail(422, "VALIDATION_FAILED", "요청을 다시 시도해 주세요.");
  if (
    process.env.BE_BASE_URL?.startsWith("https://jobdam-api-dev.duckdns.org") &&
    !process.env.DEV_API_KEY
  )
    return fail(
      503,
      "CONFIGURATION_REQUIRED",
      "서비스 연결 설정이 아직 완료되지 않았습니다.",
    );
  const session = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!entry.public && !session)
    return fail(401, "UNAUTHENTICATED", "로그인이 필요합니다.");
  const headers: Record<string, string> = {};
  if (session) headers.Cookie = SESSION_COOKIE + "=" + session;
  if (entry.body) headers["Content-Type"] = "application/json";
  if (entry.idempotent) headers["Idempotency-Key"] = data.idempotencyKey!;
  let path = entry.path.replace(/\{([^}]+)\}/g, (_, key) =>
    encodeURIComponent(data.params![key]),
  );
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(data.query || {}))
    if (value !== undefined && value !== null) query.set(key, String(value));
  if (query.size) path += "?" + query;
  try {
    const response = await beFetch(path, {
      pathBase: "origin",
      method: entry.method,
      headers,
      ...([
        "interviewFollowUp",
        "extractInterviews",
        "retryEvidenceOcr",
      ].includes(operation)
        ? { timeoutMs: 45_000 }
        : {}),
      ...(operation === "createMatchingRun" ? { timeoutMs: 120_000 } : {}),
      ...(entry.body ? { body: JSON.stringify(data.body) } : {}),
    });
    if (!(entry.statuses || [entry.status]).includes(response.status))
      throw Error("Unexpected service status");
    if (!entry.response) return { ok: true, data: null };
    const result = matchingResponse(
      operation,
      await response.json(),
      Number(data.query?.limit || 100),
      data.query?.recruitmentId,
    );
    if (!valid(result, entry.response)) throw Error("Unexpected service shape");
    return { ok: true, data: project(result, entry.response) };
  } catch (error) {
    if (error instanceof BeHttpError) {
      if (error.status === 401) {
        (await cookies()).set(SESSION_COOKIE, "", {
          httpOnly: true,
          secure: true,
          sameSite: "lax",
          path: "/",
          maxAge: 0,
        });
      }
      const specific: Record<string, string> = {
        UNREVIEWED_RESULTS:
          "확인하지 않은 가배정 결과가 있습니다. 전체 결과를 확인해 주세요.",
        NO_APPROVABLE_RESULTS:
          "승인할 배정 결과가 없습니다. 최신 결과를 확인해 주세요.",
        NO_PENDING_APPROVAL:
          "제안할 승인 배정이 없습니다. 최신 상태를 확인해 주세요.",
        PARENT_RUN_NOT_COMPLETED:
          "기준 실행이 아직 완료되지 않았습니다. 실행 상태를 다시 확인해 주세요.",
        INVALID_PARENT_RUN:
          "기준 실행을 확인해 주세요. 검사를 마친 뒤 가배정을 계산하고, 가배정 결과에서 재계산할 수 있습니다.",
        PROFILE_NOT_CREATED: "이름을 먼저 저장해 프로필을 만들어 주세요.",
        CONSENT_REQUIRED:
          "답변 원문을 저장하려면 인터뷰·AI 처리 동의를 먼저 확인해 주세요.",
        ACTIVE_ASSIGNMENT:
          "진행 중인 배정이 있어 근무조건을 변경할 수 없습니다. 배정 상태를 먼저 확인해 주세요.",
        INVALID_TRANSITION:
          "현재 상태에서는 선택한 처리로 변경할 수 없습니다. 최신 문의 상태를 다시 확인해 주세요.",
        OFFER_ALREADY_CLOSED:
          "이미 응답했거나 기관에서 종료한 제안입니다. 최신 상태를 확인해 주세요.",
        TALENT_NOT_AVAILABLE:
          "이 인재는 현재 공개되어 있지 않습니다. 인재풀에서 다시 선택해 주세요.",
        NO_RECEIVING_ORG:
          "이 인재의 문의를 받을 소속 기관이 없습니다. 담당 기관에 확인해 주세요.",
        IDEMPOTENCY_KEY_CONFLICT:
          "이전 제출과 요청 내용이 다릅니다. 최초 제출 결과와 내용을 확인해 주세요.",
      };
      const messages: Record<number, string> = {
        401: "로그인이 만료되었습니다. 다시 로그인해 주세요.",
        403: "이 요청의 이용 권한을 확인하지 못했습니다. 담당자에게 문의해 주세요.",
        404: "정보를 찾을 수 없습니다.",
        409: "정보 상태가 변경되었습니다. 새로 불러온 뒤 다시 시도해 주세요.",
        410: "요청 기한이 지났습니다.",
        422: "입력 내용을 확인해 주세요.",
        429: "요청이 많습니다. 잠시 후 다시 시도해 주세요.",
        502: "분석하지 못했어요. 입력한 내용은 유지됩니다. 다시 시도하거나 직접 입력해 주세요.",
        504: "응답이 늦어지고 있어요. 다시 시도하거나 직접 입력해 주세요.",
      };
      return fail(
        error.status,
        error.code || "REQUEST_FAILED",
        specific[error.code || ""] ||
          messages[error.status] ||
          "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.",
      );
    }
    return fail(
      503,
      "SERVICE_UNAVAILABLE",
      "정보를 불러오지 못했습니다. 연결 상태를 확인한 뒤 다시 시도해 주세요.",
    );
  }
}
