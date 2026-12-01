"use server";
import { cookies } from "next/headers";
import { createSeniorAuth } from "./senior-service";
function roleConfig(audience: unknown) {
  if (audience === "org") return "ORG_STAFF" as const;
  if (audience === "business") return "BUSINESS" as const;
  return null;
}
const disabled = () => ({
  ok: false as const,
  error: {
    code: "INVALID_AUDIENCE",
    message: "로그인할 서비스를 확인해 주세요.",
  },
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
