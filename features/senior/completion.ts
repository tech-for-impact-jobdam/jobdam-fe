import { createAgencyWorkspace } from "../org-workspace/workspace-engine.mjs";
import { SENIOR_STORAGE_KEY } from "../org-workspace/profile-history.mjs";
import type { SeniorData } from "./store";
// Both audiences use the wireframe's same required-row rules. The evaluator
// uses an isolated storage adapter and never writes to browser storage.
export function completion(
  data: SeniorData,
  organizationState?: object | null,
) {
  const app = createAgencyWorkspace(null, {
    profileOnly: true,
    savedState: organizationState
      ? structuredClone(organizationState)
      : undefined,
    storage: {
      getItem: (key: string) =>
        key === SENIOR_STORAGE_KEY
          ? JSON.stringify({ ...data, interviewSaved: true })
          : null,
      setItem() {},
    },
  });
  const result = app.profileProgress();
  return {
    ...result,
    completed: result.done,
    percent: result.total
      ? Math.round((result.done / result.total) * 100)
      : 100,
    institutionPending: result.missing.some(
      (row: { owner: string }) =>
        row.owner === "agency" || row.owner === "document",
    ),
  };
}
export function canAccept(status: string | undefined, checked: boolean) {
  return status === "PENDING" && checked;
}
