export function otpRemaining(issuedAt: number, now: number) {
  return {
    valid: Math.max(0, Math.ceil((issuedAt + 180000 - now) / 1000)),
    resend: Math.max(0, Math.ceil((issuedAt + 60000 - now) / 1000)),
  };
}
export function formatOtpTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
