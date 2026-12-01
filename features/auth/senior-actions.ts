"use server";
import { cookies } from "next/headers";
import { createSeniorAuth } from "./senior-service";
export async function sendSeniorOtp(input: unknown) {
  return createSeniorAuth(await cookies()).send(input);
}
export async function verifySeniorOtp(input: unknown) {
  return createSeniorAuth(await cookies()).verify(input);
}
export async function registerSenior(input: unknown) {
  return createSeniorAuth(await cookies()).register(input);
}
export async function resetSeniorSignup() {
  createSeniorAuth(await cookies()).clearSignup();
}

export async function logoutSenior() {
  return createSeniorAuth(await cookies()).logout();
}
export async function checkSeniorSession() {
  return createSeniorAuth(await cookies()).session();
}
