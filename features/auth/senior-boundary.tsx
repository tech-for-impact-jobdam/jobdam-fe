import "server-only";
import { cookies } from "next/headers";
import { SeniorAuthProvider } from "./senior-context";
import {
  SIGNUP_COOKIE,
  SESSION_COOKIE,
  createSeniorAuth,
} from "./senior-service";
import { SeniorShell } from "../senior/shell";
import { beFetch } from "../../lib/server/be-fetch";
export async function SeniorAuthBoundary({
  children,
}: {
  children: React.ReactNode;
}) {
  const jar = await cookies();
  const session = await createSeniorAuth(jar).session();
  let displayName = "";
  if (session.ok && session.data) {
    try {
      const response = await beFetch("/v1/seniors/me/summary", {
        pathBase: "origin",
        headers: {
          Cookie: SESSION_COOKIE + "=" + jar.get(SESSION_COOKIE)!.value,
        },
      });
      if (response.status === 200) {
        const data: unknown = await response.json();
        if (
          data &&
          typeof data === "object" &&
          "displayName" in data &&
          typeof data.displayName === "string"
        )
          displayName = data.displayName.trim();
      }
    } catch {
      // A decorative header must not block the existing authentication/content flow.
    }
  }
  return (
    <SeniorAuthProvider
      value={{
        mode: "api",
        hasSession: session.ok && session.data,
        sessionError: session.ok ? null : session.error.message,
        allowTestPhones: true,
        registrationPending: !!jar.get(SIGNUP_COOKIE)?.value,
      }}
    >
      <SeniorShell displayName={displayName}>{children}</SeniorShell>
    </SeniorAuthProvider>
  );
}
