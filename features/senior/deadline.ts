export function seniorDeadline(
  value: string | null | undefined,
  now = Date.now(),
) {
  if (typeof value !== "string") return null;
  const match = value.match(
    /^(\d{4}-\d{2}-\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/,
  );
  if (!match) return null;
  const calendar = new Date(match[1] + "T00:00:00Z");
  if (
    !Number.isFinite(+calendar) ||
    calendar.toISOString().slice(0, 10) !== match[1]
  )
    return null;
  const dated =
    value.length === 10
      ? value + "T23:59:59.999+09:00"
      : /(?:Z|[+-]\d{2}:\d{2})$/.test(value)
        ? value
        : value + "+09:00";
  const date = new Date(dated);
  if (!Number.isFinite(+date)) return null;
  return {
    value: date.toISOString(),
    label: date.toLocaleDateString("ko-KR", {
      timeZone: "Asia/Seoul",
      month: "long",
      day: "numeric",
    }),
    expired: +date < now,
  };
}
