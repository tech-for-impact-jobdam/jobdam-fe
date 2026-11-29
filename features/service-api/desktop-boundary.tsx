import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import {
  createSeniorAuth,
  SIGNUP_COOKIE,
  SESSION_COOKIE,
} from "../auth/senior-service";
import { DesktopApiProvider } from "./desktop-context";
export async function DesktopApiBoundary({
  audience,
  children,
}: {
  audience: "org" | "business";
  children: React.ReactNode;
}) {
  const api =
    (audience === "org"
      ? process.env.ORG_AUTH_MODE
      : process.env.BUSINESS_AUTH_MODE) === "api";
  if (!api)
    return (
      <DesktopApiProvider
        value={{
          audience,
          api: false,
          hasSession: false,
          registrationPending: false,
          sessionError: null,
        }}
      >
        {children}
      </DesktopApiProvider>
    );
  const jar = await cookies(),
    session = await createSeniorAuth(jar).session();
  return (
    <DesktopApiProvider
      value={{
        audience,
        api,
        hasSession: session.ok && session.data,
        registrationPending: !!jar.get(SIGNUP_COOKIE)?.value,
        sessionError: session.ok ? null : session.error.message,
        draftScope:
          session.ok && session.data
            ? createHash("sha256")
                .update("jobdam-job-draft:" + jar.get(SESSION_COOKIE)!.value)
                .digest("hex")
            : undefined,
      }}
    >
      {children}
    </DesktopApiProvider>
  );
}
