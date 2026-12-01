import { answered, type Answers } from "./questions.ts";

// Previously saved qualifications used title and organization_name too.
export function educationFormValues(values: Answers): Answers {
  if (
    values.experience_type !== "LICENSE" &&
    values.experience_kind !== "자격·면허"
  )
    return values;
  return {
    ...values,
    title: "",
    organization_name: "",
    license_title: values.license_title || values.title || "",
    license_issuer: values.license_issuer || values.organization_name || "",
  };
}

export function educationEntries(values: Answers): Answers[] {
  const entries: Answers[] = [];
  if (answered(values.title))
    entries.push({
      title: values.title,
      organization_name: values.organization_name || "",
      period_note: values.period_note || "",
      experience_type: "EDUCATION",
      source: values.source || "SELF",
    });
  if (answered(values.license_title))
    entries.push({
      title: values.license_title,
      organization_name: values.license_issuer || "",
      acquired_year: values.acquired_year || "",
      experience_type: "LICENSE",
      source: values.source || "SELF",
    });
  return entries;
}
