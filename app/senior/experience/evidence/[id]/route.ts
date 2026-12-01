import { cookies } from "next/headers";
import { SESSION_COOKIE } from "../../../../../features/auth/senior-service";
import { beFetch, BeHttpError } from "../../../../../lib/server/be-fetch";
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[1-9][0-9]*$/.test(id))
    return new Response("사진을 찾을 수 없습니다.", { status: 404 });
  const session = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!session) return new Response("로그인이 필요합니다.", { status: 401 });
  try {
    const response = await beFetch(`/v1/seniors/me/experiences/${id}/file`, {
      pathBase: "origin",
      headers: { Cookie: SESSION_COOKIE + "=" + session },
    });
    const type = response.headers.get("Content-Type")?.split(";")[0] || "";
    if (!["image/jpeg", "image/png", "image/webp", "image/heic"].includes(type))
      throw Error();
    return new Response(response.body, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": `inline; filename="evidence-${id}.${type.split("/")[1]}"`,
      },
    });
  } catch (error) {
    return new Response(
      "사진을 불러오지 못했어요. 목록으로 돌아가 다시 시도해 주세요.",
      {
        status: error instanceof BeHttpError ? error.status : 503,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
