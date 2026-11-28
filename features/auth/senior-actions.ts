"use server";
import { cookies } from "next/headers";
import { createSeniorAuth } from "./senior-service";
import type { AuthResult } from "./contracts";
function disabled<T>(): AuthResult<T> {
  return {
    ok: false,
    error: { code: "API_MODE_DISABLED", message: "현재는 화면 시연 모드예요." },
  };
}
export async function sendSeniorOtp(input: unknown) {
  if (process.env.SENIOR_AUTH_MODE !== "api") return disabled<never>();
  return createSeniorAuth(await cookies()).send(input);
}
export async function verifySeniorOtp(input: unknown) {
  if (process.env.SENIOR_AUTH_MODE !== "api") return disabled<never>();
  return createSeniorAuth(await cookies()).verify(input);
}
export async function registerSenior(input: unknown) {
  if (process.env.SENIOR_AUTH_MODE !== "api") return disabled<never>();
  return createSeniorAuth(await cookies()).register(input);
}
export async function resetSeniorSignup() {
  if (process.env.SENIOR_AUTH_MODE !== "api") return;
  createSeniorAuth(await cookies()).clearSignup();
}

export async function logoutSenior() {
  if (process.env.SENIOR_AUTH_MODE !== "api") return disabled<never>();
  return createSeniorAuth(await cookies()).logout();
}
export async function checkSeniorSession() {
  if (process.env.SENIOR_AUTH_MODE !== "api") return disabled<never>();
  return createSeniorAuth(await cookies()).session();
}
