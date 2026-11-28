"use server";
import { cookies } from "next/headers";
import { createSeniorAuth } from "./senior-service";
function roleConfig(audience: unknown) {
  if (audience === "org" && process.env.ORG_AUTH_MODE === "api")
    return "ORG_STAFF" as const;
  if (audience === "business" && process.env.BUSINESS_AUTH_MODE === "api")
    return "BUSINESS" as const;
  return null;
}
const disabled = () => ({
  ok: false as const,
  error: { code: "API_MODE_DISABLED", message: "현재는 화면 시연 모드입니다." },
});
export async function sendDesktopOtp(audience: unknown, input: unknown) {
  const role = roleConfig(audience);
  return role
    ? createSeniorAuth(await cookies(), undefined, role).send(input)
    : disabled();
}
export async function verifyDesktopOtp(audience: unknown, input: unknown) {
  const role = roleConfig(audience);
  return role
    ? createSeniorAuth(await cookies(), undefined, role).verify(input)
    : disabled();
}
export async function registerDesktop(audience: unknown, input: unknown) {
  const role = roleConfig(audience);
  return role
    ? createSeniorAuth(await cookies(), undefined, role).register(input)
    : disabled();
}
export async function logoutDesktop(audience: unknown) {
  const role = roleConfig(audience);
  return role
    ? createSeniorAuth(await cookies(), undefined, role).logout()
    : disabled();
}
