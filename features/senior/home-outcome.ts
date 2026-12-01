type OrganizationState = {
  profiles?: Record<
    string,
    {
      values?: { phone?: string };
      assignmentOutcome?: {
        status?: string;
        reasonCode?: string;
        accountPhone?: string;
      };
    }
  >;
};
// A provisional matching result is never a senior-facing notification. Read only
// the outcome published by the agency's completed batch, for this account.
export function publishedOutcome(organization: unknown, phone: string) {
  const profile = (organization as OrganizationState | null)?.profiles?.[
    "S-SELF"
  ];
  const normalized = phone.replace(/\D/g, "");
  if (!normalized || normalized !== profile?.values?.phone?.replace(/\D/g, ""))
    return null;
  if (profile.assignmentOutcome?.accountPhone !== normalized) return null;
  return profile.assignmentOutcome?.status === "unassigned"
    ? profile.assignmentOutcome
    : null;
}
