"use server";
import { requestService } from "./server";
export async function serviceAction(operation: unknown, input: unknown) {
  return requestService(operation, input);
}
