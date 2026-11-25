import "server-only";
import { cookies } from "next/headers";
import { SeniorAuthProvider } from "./senior-context";
import { SESSION_COOKIE, SIGNUP_COOKIE } from "./senior-service";
import { SeniorShell } from "../senior/shell";
export async function SeniorAuthBoundary({
  children,
}: {
  children: React.ReactNode;
}) {
  const jar = await cookies();
  const mode = process.env.SENIOR_AUTH_MODE === "api" ? "api" : "demo";
  // Presence only controls prototype navigation. Protected BE calls must still
  // validate the opaque session; a /me/session validation API is not specified yet.
  return (
    <SeniorAuthProvider
      value={{
        mode,
        hasSession: !!jar.get(SESSION_COOKIE)?.value,
        registrationPending: !!jar.get(SIGNUP_COOKIE)?.value,
      }}
    >
      <SeniorShell>{children}</SeniorShell>
    </SeniorAuthProvider>
  );
}
