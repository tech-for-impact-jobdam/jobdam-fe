import "server-only";
import { cookies } from "next/headers";
import { SeniorAuthProvider } from "./senior-context";
import {
  SIGNUP_COOKIE,
  allowsTestPhones,
  createSeniorAuth,
} from "./senior-service";
import { SeniorShell } from "../senior/shell";
export async function SeniorAuthBoundary({
  children,
}: {
  children: React.ReactNode;
}) {
  const jar = await cookies();
  const mode = process.env.SENIOR_AUTH_MODE === "api" ? "api" : "demo";
  const session =
    mode === "api"
      ? await createSeniorAuth(jar).session()
      : { ok: true as const, data: false };
  return (
    <SeniorAuthProvider
      value={{
        mode,
        hasSession: session.ok && session.data,
        sessionError: session.ok ? null : session.error.message,
        allowTestPhones: mode === "api" && allowsTestPhones(),
        registrationPending: !!jar.get(SIGNUP_COOKIE)?.value,
      }}
    >
      <SeniorShell>{children}</SeniorShell>
    </SeniorAuthProvider>
  );
}
