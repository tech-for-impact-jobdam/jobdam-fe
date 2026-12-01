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
  const session = await createSeniorAuth(jar).session();
  return (
    <SeniorAuthProvider
      value={{
        mode: "api",
        hasSession: session.ok && session.data,
        sessionError: session.ok ? null : session.error.message,
        allowTestPhones: allowsTestPhones(),
        registrationPending: !!jar.get(SIGNUP_COOKIE)?.value,
      }}
    >
      <SeniorShell>{children}</SeniorShell>
    </SeniorAuthProvider>
  );
}
