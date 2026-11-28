import "server-only";
import { cookies } from "next/headers";
import { createSeniorAuth, SIGNUP_COOKIE } from "../auth/senior-service";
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
      }}
    >
      {children}
    </DesktopApiProvider>
  );
}
