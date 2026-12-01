import { connection } from "next/server";
import { beFetch } from "@/lib/server/be-fetch";

// A fixed health check, not a general-purpose proxy to arbitrary BE endpoints.
export async function GET() {
  await connection();
  try {
    const response = await beFetch("/health");
    const health: unknown = await response.json();
    if (
      !health ||
      typeof health !== "object" ||
      !("status" in health) ||
      health.status !== "ok" ||
      !("service" in health) ||
      health.service !== "jobdam-be"
    ) {
      throw new Error("Unexpected BE health response");
    }
    return Response.json(
      { status: "ok", service: "jobdam-fe", backend: "ok" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      { status: "unavailable", service: "jobdam-fe" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
