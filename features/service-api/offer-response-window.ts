import { seniorDeadline } from "../senior/deadline.ts";
// Until the API publishes a deadline, retain the existing response flow.
export function offerResponseExpired(
  value: string | null | undefined,
  now = Date.now(),
) {
  return seniorDeadline(value, now)?.expired === true;
}
